// ============================================================================
// provider-onboarding — server-authoritative Phase 1 provider onboarding.
//
// The customer selects a supported provider, reviews permissions, accepts six
// consents, and connects only through an approved official method. The server
// decides every state:
//   * The caller comes from the verified JWT; a user id in the body is ignored.
//   * Only registered providers are accepted.
//   * A provider that is planned, unavailable or unsupported cannot connect.
//   * Consents are six strict JSON booleans; nothing is inferred.
//   * Connect is refused unless the registry says a real method exists.
//   * Disconnect revokes every permission and writes an audit event.
//   * Live execution is reported as disabled and is never offered.
//
// No credential, password, token, balance or capital is read or stored.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { requireUser, UnauthorizedError } from "../_shared/tradovate/auth.ts";
import { readJsonBody } from "../_shared/http.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import { getPlan, PLAN_IDS } from "../_shared/plans.ts";
import {
  CONSENT_VERSION,
  buildConsentRecord,
  canConnect,
  consentsAccepted,
  connectionStateFor,
  defaultConnectionMethod,
  isProviderId,
  permissionsForMode,
  readProviderEnv,
  resolveProvider,
  validateConsents,
  type ProviderRecord,
} from "../_shared/providers/registry.ts";

const limiter = createRateLimiter({ windowMs: 60_000, max: 90 });

const ROW_FIELDS = [
  "id",
  "provider_id",
  "status",
  "mode",
  "connection_method",
  "granted_permissions",
  "last_sync_at",
  "connected_at",
  "disconnected_at",
  "consents",
  "plan_id",
  "updated_at",
].join(", ");

interface OnboardingRow {
  id: string;
  provider_id: string;
  status: string;
  mode: string;
  connection_method: string;
  granted_permissions: string[] | null;
  last_sync_at: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  consents: unknown;
  plan_id: string | null;
  updated_at: string | null;
}

function present(row: OnboardingRow | null, provider: ProviderRecord | null) {
  if (!row) return null;
  return {
    id: row.id,
    providerId: row.provider_id,
    providerName: provider?.name ?? row.provider_id,
    status: row.status,
    mode: row.mode,
    connectionMethod: row.connection_method,
    grantedPermissions: row.granted_permissions ?? [],
    lastSyncAt: row.last_sync_at,
    connectedAt: row.connected_at,
    disconnectedAt: row.disconnected_at,
    consentsAccepted: consentsAccepted(row.consents),
    consentVersion: CONSENT_VERSION,
    planId: row.plan_id,
    updatedAt: row.updated_at,
  };
}

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || /does not exist/i.test(error.message ?? "");
}

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const json = (body: Record<string, unknown>, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }
  if (limiter.hit(`ip:${clientIp(req)}`)) return json({ error: "rate_limited" }, 429);

  let ctx;
  try {
    ctx = await requireUser(req);
  } catch (e) {
    if (e instanceof UnauthorizedError) return json({ error: "unauthorized" }, 401);
    return json({ error: "unauthorized" }, 401);
  }
  if (limiter.hit(`user:${ctx.user.id}`)) return json({ error: "rate_limited" }, 429);

  const userId = ctx.user.id;
  const env = readProviderEnv();

  const readRow = async (): Promise<{ row: OnboardingRow | null; error: { code?: string; message?: string } | null }> => {
    const { data, error } = await ctx.admin
      .from("provider_onboarding")
      .select(ROW_FIELDS)
      .eq("user_id", userId)
      .maybeSingle();
    return { row: (data as unknown as OnboardingRow | null) ?? null, error };
  };

  const audit = async (
    providerId: string,
    event: string,
    from: string | null,
    to: string,
    reason: string,
  ): Promise<void> => {
    const { error } = await ctx.admin.from("provider_onboarding_events").insert({
      user_id: userId,
      provider_id: providerId,
      event,
      previous_status: from,
      new_status: to,
      reason: reason.slice(0, 200),
    });
    if (error && !isMissingTable(error)) {
      console.error("provider_onboarding_audit_failed", { event, error: error.message });
    }
  };

  if (req.method === "GET") {
    const { row, error } = await readRow();
    if (error && isMissingTable(error)) {
      return json({ ok: false, error: "onboarding_unavailable" }, 503);
    }
    if (error) {
      console.error("provider_onboarding_read_failed");
      return json({ error: "read_failed" }, 500);
    }
    const provider = row ? resolveProvider(row.provider_id, env) : null;
    return json({
      ok: true,
      onboarding: present(row, provider),
      provider,
      execution: { enabled: false, implemented: false },
    });
  }

  const bodyResult = await readJsonBody<Record<string, unknown>>(req, 8 * 1024);
  if (!bodyResult.ok) return json({ error: bodyResult.error }, bodyResult.error === "payload_too_large" ? 413 : 400);
  const body = bodyResult.value;
  const action = body.action;

  const { row: current, error: readError } = await readRow();
  if (readError && isMissingTable(readError)) {
    return json({ ok: false, error: "onboarding_unavailable" }, 503);
  }
  if (readError) {
    console.error("provider_onboarding_read_failed");
    return json({ error: "read_failed" }, 500);
  }

  if (action === "select_provider") {
    if (!isProviderId(body.providerId)) return json({ error: "invalid_provider" }, 400);
    const provider = resolveProvider(body.providerId, env);
    if (!provider) return json({ error: "invalid_provider" }, 400);
    if (provider.state === "not_supported" || provider.state === "integration_unavailable") {
      return json({ error: "provider_not_supported", message: provider.explanation }, 409);
    }

    if (current && current.provider_id !== provider.id && ["demo_connected", "read_only_connected"].includes(current.status)) {
      return json({ error: "disconnect_required" }, 409);
    }

    const status = connectionStateFor(provider);
    const mode = status === "not_connected" ? "disabled" : "signals_only";
    const { data, error } = await ctx.admin
      .from("provider_onboarding")
      .upsert(
        {
          user_id: userId,
          provider_id: provider.id,
          status,
          mode,
          connection_method: "none",
          granted_permissions: permissionsForMode(mode),
          connected_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )
      .select(ROW_FIELDS)
      .maybeSingle();
    if (error) {
      console.error("provider_onboarding_select_failed");
      return json({ error: "write_failed" }, 500);
    }
    await audit(provider.id, "provider_selected", current?.status ?? null, status, "provider selected");
    return json({ ok: true, onboarding: present(data as unknown as OnboardingRow, provider), provider });
  }

  if (action === "accept_consents") {
    if (!current) return json({ error: "provider_not_selected" }, 409);
    if (!validateConsents(body.consents as Record<string, unknown>)) {
      return json({ error: "consents_required" }, 400);
    }
    const record = buildConsentRecord();
    const { data, error } = await ctx.admin
      .from("provider_onboarding")
      .update({ consents: record, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .select(ROW_FIELDS)
      .maybeSingle();
    if (error) {
      console.error("provider_onboarding_consents_failed");
      return json({ error: "write_failed" }, 500);
    }
    const provider = resolveProvider(current.provider_id, env);
    await audit(current.provider_id, "consents_accepted", current.status, current.status, "six consents accepted");
    return json({ ok: true, onboarding: present(data as unknown as OnboardingRow, provider), provider });
  }

  if (action === "connect") {
    if (!current) return json({ error: "provider_not_selected" }, 409);
    if (!consentsAccepted(current.consents)) return json({ error: "consents_required" }, 403);
    const provider = resolveProvider(current.provider_id, env);
    if (!provider) return json({ error: "invalid_provider" }, 400);
    if (!canConnect(provider)) {
      return json(
        {
          ok: false,
          error: provider.state,
          message: provider.explanation,
          execution: { enabled: false, implemented: false },
        },
        409,
      );
    }
    // No Lucid API is implemented in this release. Never claim a connection.
    if (provider.id === "lucid") {
      return json(
        {
          ok: false,
          error: "integration_not_implemented",
          message:
            "No Lucid API integration is implemented in this release. Lucid remains planned or read-only pending provider approval.",
          execution: { enabled: false, implemented: false },
        },
        409,
      );
    }

    // Tradovate is connected through the existing official demo integration.
    // A real, connected integration row must exist before we report a connection.
    const { data: integration, error: integrationError } = await ctx.admin
      .from("integrations")
      .select("id, environment, status, last_synced_at")
      .eq("user_id", userId)
      .eq("provider", "tradovate")
      .eq("status", "connected")
      .order("last_verified_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (integrationError) {
      console.error("provider_onboarding_integration_read_failed");
      return json({ error: "read_failed" }, 500);
    }
    if (!integration) {
      return json(
        {
          ok: false,
          error: "connection_required",
          message:
            "Connect Tradovate through the official demo integration on the Integrations page first. Braxel never asks for a plaintext broker password here.",
          integrationsPath: "/dashboard/integrations",
          execution: { enabled: false, implemented: false },
        },
        409,
      );
    }

    const mode = provider.connection;
    const status = mode === "demo" ? "demo_connected" : "read_only_connected";
    const method = defaultConnectionMethod(provider);
    const { data, error } = await ctx.admin
      .from("provider_onboarding")
      .update({
        status,
        mode,
        connection_method: method,
        granted_permissions: permissionsForMode(mode),
        connected_at: new Date().toISOString(),
        last_sync_at: integration.last_synced_at ?? null,
        disconnected_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .select(ROW_FIELDS)
      .maybeSingle();
    if (error) {
      console.error("provider_onboarding_connect_failed");
      return json({ error: "write_failed" }, 500);
    }
    await audit(provider.id, "provider_connected", current.status, status, `connected ${mode}`);
    return json({ ok: true, onboarding: present(data as unknown as OnboardingRow, provider), provider });
  }

  if (action === "disconnect") {
    if (!current) return json({ error: "provider_not_selected" }, 409);
    const { data, error } = await ctx.admin
      .from("provider_onboarding")
      .update({
        status: "disconnected",
        mode: "disabled",
        connection_method: "none",
        granted_permissions: [],
        disconnected_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .select(ROW_FIELDS)
      .maybeSingle();
    if (error) {
      console.error("provider_onboarding_disconnect_failed");
      return json({ error: "write_failed" }, 500);
    }
    const provider = resolveProvider(current.provider_id, env);
    await audit(current.provider_id, "provider_disconnected", current.status, "disconnected", "access revoked by customer");
    return json({ ok: true, onboarding: present(data as unknown as OnboardingRow, provider), provider });
  }

  if (action === "select_plan") {
    if (!current) return json({ error: "provider_not_selected" }, 409);
    if (typeof body.planId !== "string" || !(PLAN_IDS as readonly string[]).includes(body.planId)) {
      return json({ error: "invalid_plan" }, 400);
    }
    const plan = getPlan(body.planId);
    const { data, error } = await ctx.admin
      .from("provider_onboarding")
      .update({ plan_id: plan.id, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .select(ROW_FIELDS)
      .maybeSingle();
    if (error) {
      console.error("provider_onboarding_plan_failed");
      return json({ error: "write_failed" }, 500);
    }
    const provider = resolveProvider(current.provider_id, env);
    await audit(current.provider_id, "plan_selected", current.status, current.status, "plan selected");
    return json({ ok: true, onboarding: present(data as unknown as OnboardingRow, provider), provider });
  }

  return json({ error: "unknown_action" }, 400);
});
