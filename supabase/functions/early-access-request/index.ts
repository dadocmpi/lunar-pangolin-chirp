// ============================================================================
// early-access-request — the Phase 1 access-request workflow.
//
// Public endpoint (verify_jwt = false): a visitor who has not created an
// account must be able to request early access. It accepts ONLY contact and
// qualification fields. It never accepts a password, card number, bank detail,
// wallet address, broker credential, capital amount or payment status.
//
// Validation is server-side and fail-closed:
//   - full name 2..120, valid email, known plan (or "unsure"), ISO country,
//     experience level, privacy consent, bounded message;
//   - honeypot fields must be empty;
//   - per-instance rate limit per IP and per email;
//   - a repeated request for the same email + plan within 24h returns the
//     existing id (duplicate protection) without creating a second row.
//
// The row is written with the service role. The table has no client policy.
// A delivery failure to the owner inbox never turns a stored request into a
// false failure: the request is durable, the notification is best-effort.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeadersFor } from "../_shared/cors.ts";
import { EMAIL_PATTERN, notifyOwnerInBackground } from "../_shared/email.ts";
import { readJsonBody } from "../_shared/http.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { isKnownCountryCode } from "../_shared/profile/countries.ts";
import { PLAN_IDS } from "../_shared/plans.ts";

const MAX_BODY_BYTES = 16 * 1024;
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;
const EXPERIENCE_LEVELS = ["beginner", "intermediate", "advanced", "professional"] as const;

const ipLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });
const emailLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 2 });

interface RequestBody {
  fullName?: unknown;
  email?: unknown;
  planId?: unknown;
  country?: unknown;
  experienceLevel?: unknown;
  message?: unknown;
  privacyAccepted?: unknown;
  locale?: unknown;
  website?: unknown;
  honeypot?: unknown;
  company?: unknown;
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const json = (body: Record<string, unknown>, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  if (Deno.env.get("EARLY_ACCESS_REQUESTS_ENABLED") === "false") {
    return json({ ok: false, error: "feature_disabled" }, 503);
  }

  const ip = clientIp(req);
  if (ipLimiter.hit(`ip:${ip}`)) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }

  const parsed = await readJsonBody<RequestBody>(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400);
  }
  const body = parsed.value;

  // Honeypot: answer success so bots learn nothing, but never store or notify.
  if ([body.website, body.honeypot, body.company].some((v) => text(v) !== "")) {
    return json({ ok: true, dropped: true }, 202);
  }

  const fullName = text(body.fullName).slice(0, 120);
  const email = text(body.email).toLowerCase().slice(0, 254);
  const planId = text(body.planId).slice(0, 40);
  const country = text(body.country).toUpperCase().slice(0, 2);
  const experienceLevel = text(body.experienceLevel).slice(0, 20);
  const message = text(body.message).slice(0, 2000);
  const locale = text(body.locale).slice(0, 16) || "en";

  const missing: string[] = [];
  if (!fullName) missing.push("fullName");
  if (!email) missing.push("email");
  if (!planId) missing.push("planId");
  if (!country) missing.push("country");
  if (!experienceLevel) missing.push("experienceLevel");
  if (missing.length) {
    return json({ ok: false, error: "missing_fields", fields: missing }, 400);
  }

  if (fullName.length < 2) return json({ ok: false, error: "invalid_name" }, 400);
  if (!EMAIL_PATTERN.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
  if (planId !== "unsure" && !PLAN_IDS.includes(planId as (typeof PLAN_IDS)[number])) {
    return json({ ok: false, error: "invalid_plan" }, 400);
  }
  if (!isKnownCountryCode(country)) return json({ ok: false, error: "invalid_country" }, 400);
  if (!(EXPERIENCE_LEVELS as readonly string[]).includes(experienceLevel)) {
    return json({ ok: false, error: "invalid_experience" }, 400);
  }
  if (message.length < 10) return json({ ok: false, error: "message_too_short" }, 400);
  if (body.privacyAccepted !== true) {
    return json({ ok: false, error: "privacy_required" }, 400);
  }
  if (emailLimiter.hit(`email:${email}`)) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    console.error("[early-access-request] server_misconfigured");
    return json({ ok: false, error: "server_misconfigured" }, 500);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
    const { data: existing, error: lookupError } = await admin
      .from("early_access_requests")
      .select("id")
      .eq("email", email)
      .eq("plan_id", planId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lookupError) {
      console.error("[early-access-request] lookup_failed", { code: lookupError.code });
      return json({ ok: false, error: "request_failed" }, 500);
    }
    if (existing?.id) {
      return json({ ok: true, duplicate: true, id: existing.id }, 200);
    }

    const requestKey = `${email}:${planId}:${new Date().toISOString().slice(0, 10)}`;
    const { data: inserted, error: insertError } = await admin
      .from("early_access_requests")
      .insert({
        request_key: requestKey,
        full_name: fullName,
        email,
        plan_id: planId,
        country,
        experience_level: experienceLevel,
        message: message || null,
        privacy_accepted_at: new Date().toISOString(),
        status: "received",
        source: "website",
        locale,
      })
      .select("id")
      .single();
    if (insertError?.code === "23505") {
      const { data: raced } = await admin
        .from("early_access_requests")
        .select("id")
        .eq("request_key", requestKey)
        .maybeSingle();
      if (raced?.id) return json({ ok: true, duplicate: true, id: raced.id }, 200);
    }
    if (insertError || !inserted?.id) {
      console.error("[early-access-request] insert_failed", { code: insertError?.code });
      return json({ ok: false, error: "request_failed" }, 500);
    }

    // Fire-and-forget: the request is already stored. A notification failure
    // must not report the submission as failed.
    notifyOwnerInBackground({
      type: "novo_lead",
      subject: `Early access request — ${planId}`,
      data: {
        full_name: fullName,
        email,
        plan_id: planId,
        country,
        experience_level: experienceLevel,
        message: message || "—",
        locale,
        request_id: inserted.id,
      },
      replyTo: email,
      idempotencyKey: `early-access:${inserted.id}`,
    });

    return json({ ok: true, id: inserted.id }, 201);
  } catch (error) {
    // Value-free log: never the body, email or provider response.
    console.error("[early-access-request] unexpected_failure", {
      name: error instanceof Error ? error.name : "unknown",
    });
    return json({ ok: false, error: "request_failed" }, 500);
  }
});
