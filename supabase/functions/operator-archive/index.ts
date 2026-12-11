// ============================================================================
// operator-archive — safe test-account cleanup.
//
// Operator-only. The customer dashboard never calls this function.
//
// Contract:
//   * preview is a dry run. It lists exactly which records would be archived.
//   * archive requires an explicit confirmation string and explicit record ids.
//   * records are archived (`archived_at`), never deleted.
//   * every archived record gets an append-only payment_audit_log event.
//   * a record without server-written test evidence is refused.
//   * a request is capped, so a single call cannot bulk-delete the database.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  ForbiddenError,
  requireOperator,
  UnauthorizedError,
} from "../_shared/activation/operator.ts";
import {
  ARCHIVE_CONFIRMATION,
  ARCHIVE_ENTITIES,
  MAX_ARCHIVE_RECORDS,
  buildArchiveCandidates,
  selectArchiveTargets,
  selectionCount,
  type AccountLinkArchiveRow,
  type ArchiveEntity,
  type ArchiveSelection,
  type PaymentArchiveRow,
  type PlanActivationArchiveRow,
  type ServiceArchiveRow,
} from "../_shared/operator/archive.ts";
import { boundedString, readJsonBody } from "../_shared/http.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { corsHeadersFor } from "../_shared/cors.ts";

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const MAX_PREVIEW_ROWS = 200;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PAYMENT_COLUMNS =
  "id,user_id,plan_id,plan_name,amount_cents,currency,method,status,status_enum,metadata,created_at,archived_at";
const PLAN_COLUMNS =
  "id,user_id,payment_id,plan_key,plan_name,account_id,status,source,created_at,archived_at";
const LINK_COLUMNS =
  "id,user_id,payment_id,firm,plan_name,status,created_at,archived_at";
const SERVICE_COLUMNS =
  "id,user_id,plan_id,plan_name,account_id,status,activated,is_test,source_payment_id,created_at,archived_at";

interface ArchiveInputRows {
  payments: PaymentArchiveRow[];
  planActivations: PlanActivationArchiveRow[];
  accountLinks: AccountLinkArchiveRow[];
  services: ServiceArchiveRow[];
}

function dedupeById<T extends { id: string }>(rows: T[]): T[] {
  const map = new Map<string, T>();
  for (const row of rows) map.set(row.id, row);
  return Array.from(map.values());
}

async function readAll(
  admin: SupabaseClient,
  table: ArchiveEntity,
  columns: string,
  options: { userId?: string | null; includeArchived?: boolean; limit?: number } = {},
): Promise<unknown[]> {
  let query = admin
    .from(table)
    .select(columns)
    .order("created_at", { ascending: false })
    .limit(options.limit ?? MAX_PREVIEW_ROWS);
  if (options.userId) query = query.eq("user_id", options.userId);
  if (options.includeArchived !== true) query = query.is("archived_at", null);
  const { data, error } = await query;
  if (error) throw new Error(`${table}_read_failed`);
  return (data as unknown[] | null) ?? [];
}

async function readSelectionRows(
  admin: SupabaseClient,
  table: ArchiveEntity,
  columns: string,
  ids: string[],
): Promise<unknown[]> {
  if (ids.length === 0) return [];
  const { data, error } = await admin.from(table).select(columns).in("id", ids);
  if (error) throw new Error(`${table}_read_failed`);
  return (data as unknown[] | null) ?? [];
}

async function loadInput(
  admin: SupabaseClient,
  options: {
    userId?: string | null;
    includeArchived?: boolean;
    selection?: ArchiveSelection;
  },
): Promise<ArchiveInputRows> {
  if (!options.selection) {
    const [payments, planActivations, accountLinks, services] = await Promise.all([
      readAll(admin, "pending_payments", PAYMENT_COLUMNS, options),
      readAll(admin, "plan_activations", PLAN_COLUMNS, options),
      readAll(admin, "account_activations", LINK_COLUMNS, options),
      readAll(admin, "services", SERVICE_COLUMNS, options),
    ]);
    return {
      payments: payments as PaymentArchiveRow[],
      planActivations: planActivations as PlanActivationArchiveRow[],
      accountLinks: accountLinks as AccountLinkArchiveRow[],
      services: services as ServiceArchiveRow[],
    };
  }

  const selection = options.selection;
  const [seedPayments, seedPlans, seedLinks, seedServices] = await Promise.all([
    readSelectionRows(admin, "pending_payments", PAYMENT_COLUMNS, selection.pending_payments ?? []),
    readSelectionRows(admin, "plan_activations", PLAN_COLUMNS, selection.plan_activations ?? []),
    readSelectionRows(admin, "account_activations", LINK_COLUMNS, selection.account_activations ?? []),
    readSelectionRows(admin, "services", SERVICE_COLUMNS, selection.services ?? []),
  ]);

  const seedRows = [
    ...(seedPayments as PaymentArchiveRow[]),
    ...(seedPlans as PlanActivationArchiveRow[]),
    ...(seedLinks as AccountLinkArchiveRow[]),
    ...(seedServices as ServiceArchiveRow[]),
  ];
  const userIds = Array.from(
    new Set(seedRows.map((row) => row.user_id).filter((id): id is string => Boolean(id))),
  );

  const all = await Promise.all(
    userIds.map((userId) =>
      loadInput(admin, { userId, includeArchived: true, selection: undefined })
    ),
  );

  return {
    payments: dedupeById([
      ...(seedPayments as PaymentArchiveRow[]),
      ...all.flatMap((set) => set.payments),
    ]),
    planActivations: dedupeById([
      ...(seedPlans as PlanActivationArchiveRow[]),
      ...all.flatMap((set) => set.planActivations),
    ]),
    accountLinks: dedupeById([
      ...(seedLinks as AccountLinkArchiveRow[]),
      ...all.flatMap((set) => set.accountLinks),
    ]),
    services: dedupeById([
      ...(seedServices as ServiceArchiveRow[]),
      ...all.flatMap((set) => set.services),
    ]),
  };
}

function readIds(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_ARCHIVE_RECORDS) return null;
  const ids: string[] = [];
  for (const raw of value) {
    if (typeof raw !== "string" || !UUID_RE.test(raw)) return null;
    ids.push(raw);
  }
  return Array.from(new Set(ids));
}

function readSelection(body: Record<string, unknown>): ArchiveSelection | null {
  const selection: ArchiveSelection = {};
  let total = 0;
  for (const entity of ARCHIVE_ENTITIES) {
    const ids = readIds(body[entity]);
    if (ids === null) return null;
    selection[entity] = ids;
    total += ids.length;
  }
  if (total === 0 || total > MAX_ARCHIVE_RECORDS) return null;
  return selection;
}

async function audit(
  admin: SupabaseClient,
  target: { entity: ArchiveEntity; id: string; userId: string | null; status: string | null },
  operator: { id: string; email?: string | null },
  reason: string,
): Promise<void> {
  const { error } = await admin.from("payment_audit_log").insert({
    payment_table: target.entity,
    payment_id: target.id,
    user_id: target.userId,
    actor: "operator",
    actor_id: operator.id,
    source: "admin",
    event_id: `archive:${target.entity}:${target.id}`,
    previous_status: target.status,
    new_status: "archived",
    reason: `test_account_archive: ${reason}`.slice(0, 200),
    created_at: new Date().toISOString(),
  });
  if (error && error.code !== "23505") {
    console.error("operator_archive_audit_failed", {
      entity: target.entity,
      code: error.code,
    });
  }
}

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const json = (body: Record<string, unknown>, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (limiter.hit(`ip:${clientIp(req)}`)) return json({ error: "rate_limited" }, 429);

  let ctx;
  try {
    ctx = await requireOperator(req);
  } catch (e) {
    if (e instanceof ForbiddenError) return json({ error: "forbidden" }, 403);
    if (e instanceof UnauthorizedError) return json({ error: "unauthorized" }, 401);
    return json({ error: "unauthorized" }, 401);
  }
  if (limiter.hit(`operator:${ctx.user.id}`)) {
    return json({ error: "rate_limited" }, 429);
  }

  const parsed = await readJsonBody<Record<string, unknown>>(req, 32 * 1024);
  if (!parsed.ok) {
    return json({ error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400);
  }

  const action = parsed.value.action;
  if (action === "preview") {
    const rawUserId = parsed.value.userId;
    if (rawUserId !== undefined && rawUserId !== null && rawUserId !== "") {
      if (typeof rawUserId !== "string" || !UUID_RE.test(rawUserId)) {
        return json({ error: "invalid_user_id" }, 400);
      }
    }
    const userId = typeof rawUserId === "string" && rawUserId ? rawUserId : null;
    try {
      const input = await loadInput(ctx.admin, {
        userId,
        includeArchived: parsed.value.includeArchived === true,
      });
      const preview = buildArchiveCandidates(input, {
        includeArchived: parsed.value.includeArchived === true,
        limit: MAX_PREVIEW_ROWS,
      });
      return json({
        ok: true,
        generated_at: new Date().toISOString(),
        confirmation_required: ARCHIVE_CONFIRMATION,
        max_records: MAX_ARCHIVE_RECORDS,
        ...preview,
      });
    } catch {
      console.error("operator_archive_preview_failed");
      return json({ error: "read_failed" }, 500);
    }
  }

  if (action === "archive") {
    if (parsed.value.confirmation !== ARCHIVE_CONFIRMATION) {
      return json({ error: "confirmation_required" }, 400);
    }
    const reason = boundedString(parsed.value.reason, 200);
    if (!reason) return json({ error: "reason_required" }, 400);

    const selection = readSelection(parsed.value);
    if (!selection) return json({ error: "invalid_selection" }, 400);
    if (selectionCount(selection) > MAX_ARCHIVE_RECORDS) {
      return json({ error: "too_many_records" }, 413);
    }

    let input: ArchiveInputRows;
    try {
      input = await loadInput(ctx.admin, { selection });
    } catch {
      console.error("operator_archive_read_failed");
      return json({ error: "read_failed" }, 500);
    }

    const resolved = selectArchiveTargets(selection, input);
    if (!resolved.ok) {
      return json({
        error: resolved.tooMany ? "too_many_records" : "not_test_record",
        invalid: resolved.invalid,
      }, resolved.tooMany ? 413 : 409);
    }
    if (resolved.targets.length === 0) return json({ error: "nothing_to_archive" }, 409);

    const now = new Date().toISOString();
    const archived: Array<{ entity: ArchiveEntity; id: string; userId: string | null }> = [];
    for (const target of resolved.targets) {
      if (target.archivedAt) continue;
      const { data, error } = await ctx.admin
        .from(target.entity)
        .update({
          archived_at: now,
          archived_by: ctx.user.id,
          archive_reason: reason,
        })
        .eq("id", target.id)
        .is("archived_at", null)
        .select("id")
        .maybeSingle();

      if (error) {
        console.error("operator_archive_write_failed", { entity: target.entity, code: error.code });
        return json({
          error: "archive_failed",
          archived_count: archived.length,
        }, 500);
      }
      if (!data) continue;

      archived.push({ entity: target.entity, id: target.id, userId: target.userId });
      await audit(ctx.admin, {
        entity: target.entity,
        id: target.id,
        userId: target.userId,
        status: target.status,
      }, ctx.user, reason);
    }

    return json({
      ok: true,
      archived_count: archived.length,
      archived,
      skipped: resolved.skipped,
    });
  }

  return json({ error: "invalid_action" }, 400);
});
