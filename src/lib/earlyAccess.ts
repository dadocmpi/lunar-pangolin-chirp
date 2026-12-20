// ============================================================================
// Browser helper for the Phase 1 early-access request form.
//
// The server (`early-access-request`) re-validates every field. This module
// provides immediate inline validation and never sends a password, card, bank,
// wallet or broker credential — the form has no such field.
// ============================================================================

import { functionsUrl, isSupabaseConfigured } from "@/integrations/supabase/client";
import { isKnownPlanKey } from "@/lib/plans";

const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

export const EXPERIENCE_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
  "professional",
] as const;

export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export interface EarlyAccessInput {
  fullName: string;
  email: string;
  planId: string;
  country: string;
  experienceLevel: string;
  message: string;
  privacyAccepted: boolean;
  locale: string;
  website?: string;
}

export type EarlyAccessField =
  | "fullName"
  | "email"
  | "planId"
  | "country"
  | "experienceLevel"
  | "message"
  | "privacyAccepted";

export interface EarlyAccessValidation {
  ok: boolean;
  fields?: EarlyAccessField[];
}

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

/** Pure validation shared by the form and the contract test. */
export function validateEarlyAccess(input: EarlyAccessInput): EarlyAccessValidation {
  const fields: EarlyAccessField[] = [];
  const name = input.fullName.trim();
  if (name.length < 2 || name.length > 120) fields.push("fullName");
  if (!EMAIL.test(input.email.trim()) || input.email.trim().length > 254) fields.push("email");
  if (input.planId !== "unsure" && !isKnownPlanKey(input.planId)) fields.push("planId");
  if (!/^[A-Za-z]{2}$/.test(input.country.trim())) fields.push("country");
  if (!(EXPERIENCE_LEVELS as readonly string[]).includes(input.experienceLevel)) {
    fields.push("experienceLevel");
  }
  if (input.message.trim().length < 10 || input.message.trim().length > 2000) fields.push("message");
  if (input.privacyAccepted !== true) fields.push("privacyAccepted");
  return fields.length ? { ok: false, fields } : { ok: true };
}

export interface EarlyAccessResult {
  ok: boolean;
  id?: string;
  duplicate?: boolean;
  error?: "not_configured" | "validation" | "rate_limited" | "request_failed";
  fields?: EarlyAccessField[];
}

/**
 * Submit the request. Resolves with a result the form can render; it never
 * throws, so the UI can always show success, duplicate, failure and retry.
 */
export async function submitEarlyAccessRequest(input: EarlyAccessInput): Promise<EarlyAccessResult> {
  const validation = validateEarlyAccess(input);
  if (!validation.ok) return { ok: false, error: "validation", fields: validation.fields };
  if (!isSupabaseConfigured()) return { ok: false, error: "not_configured" };

  try {
    const res = await fetch(functionsUrl("early-access-request"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        planId: input.planId,
        country: input.country.trim().toUpperCase(),
        experienceLevel: input.experienceLevel,
        message: input.message.trim(),
        privacyAccepted: input.privacyAccepted,
        locale: input.locale,
        website: input.website ?? "",
      }),
    });
    if (res.status === 429) return { ok: false, error: "rate_limited" };
    const json = await res.json().catch(() => null) as
      | { ok?: boolean; id?: string; duplicate?: boolean }
      | null;
    if (!res.ok || !json?.ok || typeof json.id !== "string") {
      return { ok: false, error: "request_failed" };
    }
    return { ok: true, id: json.id, duplicate: json.duplicate === true };
  } catch {
    return { ok: false, error: "request_failed" };
  }
}
