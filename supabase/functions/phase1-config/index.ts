// ============================================================================
// phase1-config — public, value-free Phase 1 configuration.
//
// The marketing site needs to know which capabilities are enabled so it never
// renders a payment, deposit, withdrawal, live-trading or managed-capital
// action the server would refuse. This endpoint exposes BOOLEANS and the
// Tradovate mode only. It never returns a secret, an address, a price, a
// customer record or a provider credential.
//
// verify_jwt = false (see supabase/config.toml): a visitor must be able to
// read it. It is read-only and cannot change any state.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import { phase1PublicConfig } from "../_shared/phase1.ts";

serve((req) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify(phase1PublicConfig()), {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=60",
    },
  });
});
