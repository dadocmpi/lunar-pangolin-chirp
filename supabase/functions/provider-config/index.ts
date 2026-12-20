// ============================================================================
// provider-config — public, value-free provider compatibility report.
//
// The marketing site and the compatibility screen must know which providers
// are supported, planned or unavailable without a signed-in user. This
// endpoint exposes provider records, modes and booleans only. It never returns
// an affiliate URL, secret, credential, address or customer record.
//
// verify_jwt = false (see supabase/config.toml). Read-only; cannot change state.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import { providerPublicConfig, readProviderEnv } from "../_shared/providers/registry.ts";

serve((req) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify(providerPublicConfig(readProviderEnv())), {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=60",
    },
  });
});
