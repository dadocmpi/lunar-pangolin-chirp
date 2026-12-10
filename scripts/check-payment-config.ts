// ============================================================================
// Payment destination configuration check (startup / pre-deploy).
//
// Usage:
//   deno run -A scripts/check-payment-config.ts            # report only
//   deno run -A scripts/check-payment-config.ts --strict   # exit 1 on invalid
//
// Reads the Edge Function secrets from the environment and reports, for every
// crypto network and for Wise, whether the destination is:
//   * missing  — nothing configured (manual-review state; the UI says so)
//   * invalid  — configured but malformed (a real misconfiguration to fix)
//   * ready    — configured and well-formed
//
// It NEVER prints a destination value: only the status and a stable reason.
// Run it with the same environment as the Edge Functions (e.g. `supabase
// secrets` / the deployment shell) before enabling live payments.
// ============================================================================

import {
  describePaymentConfiguration,
  type DestinationStatus,
} from "../supabase/functions/_shared/payment-destinations.ts";

const strict = Deno.args.includes("--strict");
const testMode = Deno.env.get("TEST_PAYMENT_MODE") === "true";

const report = describePaymentConfiguration(
  (name) => Deno.env.get(name) ?? null,
  testMode,
);

const label: Record<DestinationStatus, string> = {
  missing: "MISSING",
  invalid: "INVALID",
  unsupported: "UNSUPPORTED",
  ready: "READY",
};

console.log(`Payment destination configuration (${testMode ? "TEST" : "LIVE"} mode)`);
console.log(`  crypto: ${label[report.crypto.status]}`);
for (const network of report.crypto.networks) {
  console.log(
    `    ${network.asset.padEnd(6)} ${network.network_label.padEnd(16)} ${label[network.status]}`,
  );
}
console.log(`  wise:   ${label[report.wise.status]}${report.wise.reason ? ` (${report.wise.reason})` : ""}`);

const invalid = report.crypto.status === "invalid" || report.wise.status === "invalid";
if (invalid) {
  console.error(
    "\nInvalid payment destination configuration detected. Fix the malformed value before enabling live payments.",
  );
  if (strict) Deno.exit(1);
} else if (report.crypto.status === "missing" && report.wise.status === "missing") {
  console.log(
    "\nNo destination configured. This is a valid production state: crypto and bank transfer are handled by manual review until the owner supplies real destinations.",
  );
}
