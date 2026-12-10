// ============================================================================
// crypto-wise-checkout-tests — the crypto and Wise/bank manual-review flows.
//
// Run: deno run -A supabase/functions/_test/crypto-wise-checkout-tests.ts
//
// Proves, without network or DB:
//   * only configured, well-formed crypto destinations are offered;
//   * both CRYPTO_DESTINATION_<ASSET>_<NETWORK> and CRYPTO_DESTINATION_<NETWORK>
//     resolve, with an optional label and allowlists;
//   * a missing/invalid destination is reported as such (never invented);
//   * the canonical plan/amount/currency are derived server-side and a browser
//     amount/currency/plan is ignored or rejected;
//   * the customer action can only reach pending_manual, never confirmed;
//   * duplicate submissions are idempotent;
//   * Wise resolves a payment link and/or bank details, recipient, reference
//     instructions and approved currency;
//   * operator approval/rejection transitions and authorization rules;
//   * audit events, ownership scoping and safe localized errors;
//   * no destination secret appears in the browser bundle or in logs.
// ============================================================================

import {
  cryptoAddressEnvCandidates,
  cryptoDestinationCheck,
  describePaymentConfiguration,
  isPlausibleCryptoAddress,
  resolveCryptoAddress,
  resolveCryptoDestination,
  resolveWiseDestination,
  wiseDestinationCheck,
  type DestinationEnvReader,
} from "../_shared/payment-destinations.ts";
import {
  CRYPTO_NETWORKS,
  TEST_PLACEHOLDER_WALLET,
  validateCryptoAddress,
} from "../_shared/crypto/networks.ts";
import {
  PaymentError,
  toPublicPaymentSummary,
  validateCheckoutInput,
  type PendingPaymentRow,
} from "../_shared/option_a/payments.ts";
import {
  canTransition,
  getPlan,
  PLANS,
} from "../_shared/option_a/plans.ts";
import {
  canSubmitForManualReview,
  isBlockedManualReviewStatus,
  isManualReviewMethod,
  MANUAL_REVIEW_LIFECYCLE,
  MANUAL_REVIEW_TARGET_STATUS,
  mergeManualReviewMetadata,
} from "../_shared/payments/manualReview.ts";
import {
  checkoutErrorKey,
  cryptoNetworkLabel,
  destinationMissingKey,
  isManualReviewCode,
} from "../_shared/checkout/logic.ts";
import { isOperatorMeta } from "../_shared/activation/operator.ts";
import { activatePlanFromVerifiedPayment } from "../_shared/activation/activationService.ts";

const ROOT = new URL("../../../", import.meta.url);
const read = (p: string) => Deno.readTextFileSync(new URL(p, ROOT));

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function section(name: string) {
  console.log(`\n${name}`);
}

function envFrom(map: Record<string, string>): DestinationEnvReader {
  return (name) => (name in map ? map[name] : null);
}

const CRYPTO_FN = read("supabase/functions/crypto-checkout/index.ts");
const WISE_FN = read("supabase/functions/wise-checkout/index.ts");
const MANUAL_FN = read("supabase/functions/manual-payment-submit/index.ts");
const OPERATOR_FN = read("supabase/functions/operator-payments/index.ts");
const PAYMENTS_SHARED = read("supabase/functions/_shared/option_a/payments.ts");
const CONFIG_SHARED = read("supabase/functions/_shared/checkout/config.ts");
const CRYPTO_PANEL = read("src/components/checkout/CryptoPaymentPanel.tsx");
const BANK_PANEL = read("src/components/checkout/BankTransferPanel.tsx");
const CHECKOUT_PAGE = read("src/pages/Checkout.tsx");
const CLIENT_CHECKOUT = read("src/lib/checkout.ts");
const I18N = read("src/i18n.ts");
const LOCALES = ["en", "pt", "it", "es", "fr", "de", "ru", "zh", "ja", "ar", "he"];

// ---------------------------------------------------------------------------
section("[1] Missing crypto destination");
const emptyEnv = envFrom({});
check("no secret -> null", resolveCryptoDestination("BTC", emptyEnv) === null);
check("legacy resolver agrees", resolveCryptoAddress("BTC", emptyEnv) === null);
const missingCheck = cryptoDestinationCheck("BTC", emptyEnv);
check("status is missing", missingCheck.status === "missing");
check("reason is value-free", missingCheck.reason === "crypto_destination_missing");
const emptyReport = describePaymentConfiguration(emptyEnv, false);
check("crypto configuration status is missing", emptyReport.crypto.status === "missing");
check("wise configuration status is missing", emptyReport.wise.status === "missing");

// ---------------------------------------------------------------------------
section("[2] Configured crypto destination (asset_network and network forms)");
const usdtEnv = envFrom({
  CRYPTO_DESTINATION_USDT_TRC20: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
  CRYPTO_DESTINATION_USDT_TRC20_LABEL: "USDT on Tron (TRC20)",
  CRYPTO_DESTINATION_BTC: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
});
const usdt = resolveCryptoDestination("TRC20", usdtEnv);
check("asset_network variable resolves", usdt?.address === "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE");
check("asset is USDT", usdt?.asset === "USDT");
check("network is TRC20", usdt?.network === "TRC20");
check("label is returned", usdt?.label === "USDT on Tron (TRC20)");
check("env_var is the name, not the value", usdt?.env_var === "CRYPTO_DESTINATION_USDT_TRC20");
const btc = resolveCryptoDestination("BTC", usdtEnv);
check("legacy network variable resolves", btc?.address === "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh");
check("legacy label is null when unset", btc?.label === null);
const readyReport = describePaymentConfiguration(usdtEnv, false);
check("crypto configuration status is ready", readyReport.crypto.status === "ready");
check(
  "TRC20 reports ready",
  readyReport.crypto.networks.find((n) => n.id === "TRC20")?.status === "ready",
);
check(
  "ETH stays missing when unset",
  readyReport.crypto.networks.find((n) => n.id === "ETH")?.status === "missing",
);

// ---------------------------------------------------------------------------
section("[3] Invalid asset / network / address");
const badNetwork = cryptoDestinationCheck("DOGE", emptyEnv);
check("unknown network is unsupported", badNetwork.status === "unsupported");
check("unknown network reason", badNetwork.reason === "unknown_network");
const badAddressEnv = envFrom({ CRYPTO_DESTINATION_BTC: "not a real address" });
const badAddress = cryptoDestinationCheck("BTC", badAddressEnv);
check("whitespace address is invalid", badAddress.status === "invalid");
check("invalid address reason", badAddress.reason === "crypto_address_invalid");
check("invalid address resolves to null", resolveCryptoDestination("BTC", badAddressEnv) === null);
const shortEnv = envFrom({ CRYPTO_DESTINATION_ETH: "0x123" });
check("truncated address is invalid", cryptoDestinationCheck("ETH", shortEnv).status === "invalid");
const allowEnv = envFrom({
  CRYPTO_DESTINATION_BTC: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
  CRYPTO_ALLOWED_NETWORKS: "ETH,TRC20",
});
check("allowlist excludes BTC", cryptoDestinationCheck("BTC", allowEnv).status === "unsupported");
check(
  "allowlist reason",
  cryptoDestinationCheck("BTC", allowEnv).reason === "network_not_allowed",
);
const assetEnv = envFrom({
  CRYPTO_DESTINATION_BTC: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
  CRYPTO_ALLOWED_ASSETS: "USDT",
});
check("asset allowlist excludes BTC", cryptoDestinationCheck("BTC", assetEnv).status === "unsupported");
check("plausible address accepts a Tron address", isPlausibleCryptoAddress("TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"));
check("plausible address rejects short", !isPlausibleCryptoAddress("abc"));
check(
  "env candidates put asset_network first",
  cryptoAddressEnvCandidates("TRC20")[0] === "CRYPTO_DESTINATION_USDT_TRC20",
);
check(
  "env candidates include the legacy variable",
  cryptoAddressEnvCandidates("TRC20").includes("CRYPTO_DESTINATION_TRC20"),
);

// ---------------------------------------------------------------------------
section("[4] Canonical plan / amount / currency (browser values ignored)");
const validated = validateCheckoutInput({
  planId: "professional",
  clientAmountCents: 1,
  clientCurrency: "USD",
  network: "TRC20",
  idempotencyKey: "idem-12345678",
});
check("amount comes from the server plan", validated.amountCents === getPlan("professional").priceCents);
check("client amount is ignored", validated.amountCents !== 1);
check("currency is canonical USD", validated.currency === "USD");
check("network is validated", validated.network?.id === "TRC20");
let rejectedCurrency = false;
try {
  validateCheckoutInput({ planId: "starter", clientCurrency: "EUR", idempotencyKey: "idem-12345678" });
} catch (e) {
  rejectedCurrency = e instanceof PaymentError && e.code === "invalid_currency";
}
check("non-USD currency is rejected", rejectedCurrency);
let rejectedPlan = false;
try {
  validateCheckoutInput({ planId: "free", clientCurrency: "USD", idempotencyKey: "idem-12345678" });
} catch (e) {
  rejectedPlan = e instanceof PaymentError && e.code === "invalid_plan_id";
}
check("unknown plan is rejected", rejectedPlan);
let rejectedNetwork = false;
try {
  validateCheckoutInput({ planId: "starter", clientCurrency: "USD", network: "DOGE", idempotencyKey: "idem-12345678" });
} catch (e) {
  rejectedNetwork = e instanceof PaymentError && e.code === "invalid_network";
}
check("unknown network is rejected", rejectedNetwork);
check("every plan resolves server-side", Object.keys(PLANS).every((p) => getPlan(p).priceCents > 0));

// ---------------------------------------------------------------------------
section("[5] Duplicate crypto submission is idempotent");
check("upsert helper scopes on user_id", PAYMENTS_SHARED.includes('.eq("user_id", params.userId)'));
check("upsert helper scopes on idempotency_key", PAYMENTS_SHARED.includes('.eq("idempotency_key", params.idempotencyKey)'));
check("upsert helper handles the unique violation", PAYMENTS_SHARED.includes('"23505"'));
check("upsert helper persists plan_id", /plan_id:\s*params\.planId/.test(PAYMENTS_SHARED));
const metadataA = mergeManualReviewMetadata(null, {
  reference: "0xabc",
  note: "sent",
  method: "crypto",
  submittedAt: "2026-01-01T00:00:00.000Z",
});
const metadataB = mergeManualReviewMetadata(metadataA, {
  reference: "0xabc",
  note: "sent",
  method: "crypto",
  submittedAt: "2026-01-01T00:00:00.000Z",
});
check("re-submitting is idempotent", JSON.stringify(metadataA) === JSON.stringify(metadataB));
check("reference is mirrored to the top level", metadataA.reference === "0xabc");

// ---------------------------------------------------------------------------
section("[6] 'I have sent the payment' stays in manual review");
check("target status is pending_manual", MANUAL_REVIEW_TARGET_STATUS === "pending_manual");
check("target status is not confirmed", (MANUAL_REVIEW_TARGET_STATUS as string) !== "confirmed");
check("lifecycle is manual_review", MANUAL_REVIEW_LIFECYCLE === "manual_review");
check("crypto is a manual-review method", isManualReviewMethod("crypto"));
check("wise is a manual-review method", isManualReviewMethod("wise"));
check("card is not a manual-review method", !isManualReviewMethod("card"));
check("pending can be submitted", canSubmitForManualReview("pending"));
check("pending_manual can be re-submitted", canSubmitForManualReview("pending_manual"));
check("confirmed is blocked", isBlockedManualReviewStatus("confirmed"));
check("refunded is blocked", isBlockedManualReviewStatus("refunded"));
check("manual-payment-submit never writes confirmed", !/status_enum:\s*["']confirmed["']/.test(MANUAL_FN));
check("manual-payment-submit scopes to the JWT user", MANUAL_FN.includes('.eq("user_id", user.id)'));
check("manual-payment-submit requires a JWT", MANUAL_FN.includes('startsWith("Bearer ")'));
check("manual-payment-submit is rate limited", MANUAL_FN.includes("createRateLimiter("));
check("manual-payment-submit bounds the body", MANUAL_FN.includes("readJsonBody"));

// ---------------------------------------------------------------------------
section("[7] Crypto handler wiring (safe errors, safe response)");
check("crypto handler requires a JWT", CRYPTO_FN.includes('startsWith("Bearer ")'));
check("crypto handler is rate limited", CRYPTO_FN.includes("createRateLimiter("));
check("crypto handler bounds the body", CRYPTO_FN.includes("readJsonBody"));
check("crypto handler resolves CORS per request", CRYPTO_FN.includes("corsHeadersFor(req)"));
check("crypto handler enforces the payments flag", CRYPTO_FN.includes("isPaymentsEnabled()"));
check("crypto handler passes planId to the store", /planId:\s*validated\.planId/.test(CRYPTO_FN));
check("crypto handler never writes a confirmed status", !/status_enum:\s*["']confirmed["']/.test(CRYPTO_FN));
check("crypto handler returns a stable destination code", CRYPTO_FN.includes('"crypto_destination_unconfigured"'));
check("crypto handler logs no raw error message", !/console\.error\([^)]*err\.message/.test(CRYPTO_FN));
check("crypto handler returns a public summary", CRYPTO_FN.includes("toPublicPaymentSummary"));
const cryptoRow = {
  id: "p1",
  user_id: "u1",
  plan_id: "starter",
  plan_name: "Starter",
  status: "pending",
  status_enum: "pending",
  amount_cents: 20000,
  currency: "USD",
  network: "TRC20",
  idempotency_key: "secret-key",
  confirmed_at: null,
  tx_hash: null,
  account_id: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
} as PendingPaymentRow;
const summary = toPublicPaymentSummary(cryptoRow, false);
const summaryJson = JSON.stringify(summary);
check("summary has no user_id", !summaryJson.includes("u1"));
check("summary has no idempotency key", !summaryJson.includes("secret-key"));
check("summary keeps plan_id", summary.plan_id === "starter");

// ---------------------------------------------------------------------------
section("[8] Missing Wise configuration");
check("no secret -> null", resolveWiseDestination(emptyEnv) === null);
const wiseMissing = wiseDestinationCheck(emptyEnv);
check("wise status is missing", wiseMissing.status === "missing");
check("wise reason", wiseMissing.reason === "wise_not_configured");

// ---------------------------------------------------------------------------
section("[9] Configured Wise destination");
const wiseEnv = envFrom({
  WISE_PAYMENT_LINK: "https://wise.com/pay/me/braxelmarkets",
  WISE_RECIPIENT_NAME: "Braxel Markets Ltd",
  WISE_REFERENCE_INSTRUCTIONS: "Use your Braxel account e-mail as the reference",
  WISE_CURRENCY: "USD",
});
const wise = resolveWiseDestination(wiseEnv);
check("payment link resolves", wise?.payment_link === "https://wise.com/pay/me/braxelmarkets");
check("recipient resolves", wise?.recipient_name === "Braxel Markets Ltd");
check("reference instructions resolve", wise?.reference_instructions === "Use your Braxel account e-mail as the reference");
check("approved currency resolves", wise?.currency === "USD");
check("bank details may be absent with a link", wise?.bank === null);
check("wise status is ready", wiseDestinationCheck(wiseEnv).status === "ready");
const bankOnlyEnv = envFrom({
  WISE_HOLDER_NAME: "Braxel Markets Ltd",
  WISE_BANK_NAME: "Wise",
  WISE_ACCOUNT_NUMBER: "12345678",
  WISE_SWIFT: "TRWIGB2T",
});
const bankOnly = resolveWiseDestination(bankOnlyEnv);
check("bank-only configuration resolves", bankOnly?.bank?.account_number === "12345678");
check("bank-only recipient falls back to holder", bankOnly?.recipient_name === "Braxel Markets Ltd");
const badLinkEnv = envFrom({ WISE_PAYMENT_LINK: "http://insecure.example.com/pay" });
check("non-https link is invalid", wiseDestinationCheck(badLinkEnv).status === "invalid");
check("invalid link reason", wiseDestinationCheck(badLinkEnv).reason === "wise_payment_link_invalid");
const badCurrencyEnv = envFrom({
  WISE_PAYMENT_LINK: "https://wise.com/pay/me/braxelmarkets",
  WISE_CURRENCY: "EUR",
});
check("unapproved currency is unsupported", wiseDestinationCheck(badCurrencyEnv).status === "unsupported");
check("unapproved currency reason", wiseDestinationCheck(badCurrencyEnv).reason === "wise_currency_unsupported");
check("wise handler returns a stable destination code", WISE_FN.includes('"wise_destination_unconfigured"'));
check("wise handler passes planId to the store", /planId:\s*validated\.planId/.test(WISE_FN));
check("wise handler moves new rows to pending_manual", WISE_FN.includes('newStatus: "pending_manual"'));
check("wise handler never writes a confirmed status", !/status_enum:\s*["']confirmed["']/.test(WISE_FN));
check("wise handler logs no raw error message", !/console\.error\([^)]*err\.message/.test(WISE_FN));

// ---------------------------------------------------------------------------
section("[10] Duplicate Wise submission and manual-review status");
check("wise duplicate submission is idempotent", JSON.stringify(
  mergeManualReviewMetadata(metadataA, { reference: "r", note: null, method: "wise", submittedAt: "t" }),
) === JSON.stringify(
  mergeManualReviewMetadata(metadataA, { reference: "r", note: null, method: "wise", submittedAt: "t" }),
));
check("transfer target is pending_manual", MANUAL_REVIEW_TARGET_STATUS === "pending_manual");
check("a transfer can never auto-confirm", !canTransition("pending_manual", "processing"));

// ---------------------------------------------------------------------------
section("[11] Operator authorization and transitions");
check("operator flag true", isOperatorMeta({ operator: true }));
check("operator flag string 'true' is rejected", !isOperatorMeta({ operator: "true" }));
check("operator flag false", !isOperatorMeta({ operator: false }));
check("operator flag missing", !isOperatorMeta({}));
check("operator function reads app_metadata server-side", read("supabase/functions/_shared/activation/operator.ts").includes("admin.auth.admin"));
check("operator-payments requires the operator predicate", OPERATOR_FN.includes("requireOperator(req)"));
check("operator-payments is rate limited", OPERATOR_FN.includes("createRateLimiter("));
check("approve transitions pending_manual -> confirmed", canTransition("pending_manual", "confirmed"));
check("reject transitions pending_manual -> rejected", canTransition("pending_manual", "rejected"));
check("pending_manual cannot jump to refunded", !canTransition("pending_manual", "refunded"));
check("approve surfaces an activation result", OPERATOR_FN.includes("activation_error"));
check("operator approve writes an audit event", OPERATOR_FN.includes("operator:approve_payment:"));
check("operator reject writes an audit event", OPERATOR_FN.includes("operator:reject_payment:"));
check("operator approve re-checks the plan server-side", read("supabase/functions/_shared/activation/activationService.ts").includes("isKnownPlanKey(payment.plan_id)"));

// ---------------------------------------------------------------------------
section("[12] Cross-user access is denied");
check("manual submit scopes the read", /\.from\("pending_payments"\)[\s\S]*?\.eq\("id", paymentId\)[\s\S]*?\.eq\("user_id", user\.id\)/.test(MANUAL_FN));
check("operator detail is a service-role read scoped by id only after auth", OPERATOR_FN.includes("requireOperator(req)"));
check("crypto/wise derive the user from the JWT", CRYPTO_FN.includes("userData?.user") && WISE_FN.includes("userData?.user"));

// ---------------------------------------------------------------------------
section("[13] Safe, localized errors");
check("missing destination maps to manual review", checkoutErrorKey("crypto_destination_unconfigured") === "checkoutPage.errors.manualReview");
check("wise destination maps to manual review", checkoutErrorKey("wise_destination_unconfigured") === "checkoutPage.errors.manualReview");
check("db_error maps to providerUnavailable", checkoutErrorKey("db_error") === "checkoutPage.errors.providerUnavailable");
check("server_misconfigured maps to providerUnavailable", checkoutErrorKey("server_misconfigured") === "checkoutPage.errors.providerUnavailable");
check("unknown code maps to generic", checkoutErrorKey("nonsense") === "checkoutPage.errors.generic");
check("manual-review code detector", isManualReviewCode("crypto_destination_unconfigured"));
check("non-manual code detector", !isManualReviewCode("rate_limited"));
check("crypto destination key", destinationMissingKey("crypto") === "checkoutPage.manualReviewAction.noDestination");
check("bank destination key", destinationMissingKey("bank") === "checkoutPage.bank.destinationMissing");
check("checkout page uses the manual-review mapping", CHECKOUT_PAGE.includes("isManualReviewCode(code)"));
check("raw error codes are never shown", CHECKOUT_PAGE.includes("checkoutErrorKey(code)"));
for (const loc of LOCALES) {
  const start = I18N.indexOf(`const ${loc}Translation = `);
  const next = LOCALES.indexOf(loc) + 1;
  const end = next < LOCALES.length
    ? I18N.indexOf(`const ${LOCALES[next]}Translation = `)
    : I18N.length;
  const block = I18N.slice(start, end);
  check(`${loc}: retry key`, block.includes('"retry":'));
  check(`${loc}: errors.manualReview`, block.includes('"manualReview":'));
  check(`${loc}: crypto.destinationLabel`, block.includes('"destinationLabel":'));
  check(`${loc}: crypto.confirmationsLabel`, block.includes('"confirmationsLabel":'));
  check(`${loc}: bank.destinationMissing`, block.includes('"destinationMissing":'));
  check(`${loc}: bank.paymentLinkLabel`, block.includes('"paymentLinkLabel":'));
  check(`${loc}: bank.recipientLabel`, block.includes('"recipientLabel":'));
  check(`${loc}: bank.referenceInstructionsLabel`, block.includes('"referenceInstructionsLabel":'));
  check(`${loc}: contactSupport`, block.includes('"contactSupport":'));
  check(`${loc}: crypto.amountToSendLabel`, block.includes('"amountToSendLabel":'));
  check(`${loc}: crypto.requiredConfirmationsLabel`, block.includes('"requiredConfirmationsLabel":'));
  check(`${loc}: crypto.memoLabel`, block.includes('"memoLabel":'));
  check(`${loc}: crypto.verificationLabel`, block.includes('"verificationLabel":'));
  check(`${loc}: crypto.verificationDefault`, block.includes('"verificationDefault":'));
}

// ---------------------------------------------------------------------------
section("[14] No destination secret in the browser bundle or logs");
for (const token of ["CRYPTO_DESTINATION_", "WISE_PAYMENT_LINK", "WISE_ACCOUNT_NUMBER", "WISE_IBAN", "SUPABASE_SERVICE_ROLE_KEY"]) {
  check(`src/ does not reference ${token}`, !new RegExp(token).test(
    CHECKOUT_PAGE + CRYPTO_PANEL + BANK_PANEL + CLIENT_CHECKOUT,
  ));
}
check("crypto handler logs only a value-free status", /console\.error\("\[crypto-checkout\] destination unavailable",\s*\{[\s\S]*?network:[\s\S]*?status:[\s\S]*?reason:/.test(CRYPTO_FN));
check("wise handler logs only a value-free status", /console\.error\("\[wise-checkout\] destination unavailable",\s*\{[\s\S]*?status:[\s\S]*?reason:/.test(WISE_FN));
check("configuration report exposes no address", !JSON.stringify(readyReport).includes("TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"));
check("crypto panel shows the manual-review message", CRYPTO_PANEL.includes("checkoutPage.manualReviewAction.noDestination"));
check("bank panel shows the manual-review message", BANK_PANEL.includes("checkoutPage.bank.destinationMissing"));
check("panels offer a retry", CRYPTO_PANEL.includes("checkoutPage.retry") && BANK_PANEL.includes("checkoutPage.retry"));
check("crypto panel keeps the wrong-network warning", CRYPTO_PANEL.includes("checkoutPage.crypto.wrongNetworkWarning"));
check("crypto panel only renders the server address", CRYPTO_PANEL.includes("response?.deposit_address"));
check("bank panel only renders the server details", BANK_PANEL.includes("response?.bank_details"));
check("bank panel renders the Wise link only when returned", BANK_PANEL.includes("wise?.payment_link"));
check("checkout-config reports no destination value", !/deposit_address|bank_details|account_number/.test(
  read("supabase/functions/checkout-config/index.ts"),
));
check("config module exposes the configuration report", CONFIG_SHARED.includes("describePaymentConfiguration"));

// ---------------------------------------------------------------------------
section("[13b] Canonical labels, per-network validation and honest policies");

const btcLabel = cryptoNetworkLabel({
  id: "BTC",
  symbol: "BTC",
  asset: "BTC",
  network: "Bitcoin",
  networkLabel: "Bitcoin",
  configured: true,
});
check("BTC displays as BTC · Bitcoin", btcLabel === "BTC · Bitcoin");
const usdtLabel = cryptoNetworkLabel({
  id: "TRC20",
  symbol: "USDT",
  asset: "USDT",
  network: "TRC20",
  networkLabel: "TRC20",
  configured: true,
});
check("USDT TRC20 displays as USDT · TRC20", usdtLabel === "USDT · TRC20");
const ethLabel = cryptoNetworkLabel({
  id: "ETH",
  symbol: "ETH",
  asset: "ETH",
  network: "Ethereum",
  networkLabel: "Ethereum",
  configured: true,
});
check("ETH displays as ETH · Ethereum", ethLabel === "ETH · Ethereum");
const usdtEthLabel = cryptoNetworkLabel({
  id: "USDT_ETH",
  symbol: "USDT",
  asset: "USDT",
  network: "Ethereum",
  networkLabel: "Ethereum",
  configured: true,
});
check("USDT Ethereum displays as USDT · Ethereum", usdtEthLabel === "USDT · Ethereum");
const usdcPolygonLabel = cryptoNetworkLabel({
  id: "POLYGON",
  symbol: "USDC",
  asset: "USDC",
  network: "Polygon",
  networkLabel: "Polygon",
  configured: true,
});
check("USDC Polygon displays as USDC · Polygon", usdcPolygonLabel === "USDC · Polygon");
const polPolygonLabel = cryptoNetworkLabel({
  id: "POL_POLYGON",
  symbol: "POL",
  asset: "POL",
  network: "Polygon",
  networkLabel: "Polygon",
  configured: true,
});
check("POL Polygon displays as POL · Polygon", polPolygonLabel === "POL · Polygon");
const lineaLabel = cryptoNetworkLabel({
  id: "LINEA",
  symbol: "ETH",
  asset: "ETH",
  network: "Linea",
  networkLabel: "Linea",
  configured: true,
});
check("ETH Linea displays as ETH · Linea", lineaLabel === "ETH · Linea");
const baseLabel = cryptoNetworkLabel({
  id: "BASE",
  symbol: "ETH",
  asset: "ETH",
  network: "Base",
  networkLabel: "Base",
  configured: true,
});
check("ETH Base displays as ETH · Base", baseLabel === "ETH · Base");
const arbitrumLabel = cryptoNetworkLabel({
  id: "ARBITRUM",
  symbol: "ETH",
  asset: "ETH",
  network: "Arbitrum",
  networkLabel: "Arbitrum",
  configured: true,
});
check("ETH Arbitrum displays as ETH · Arbitrum", arbitrumLabel === "ETH · Arbitrum");
const monadLabel = cryptoNetworkLabel({
  id: "MONAD",
  symbol: "MON",
  asset: "MON",
  network: "Monad",
  networkLabel: "Monad",
  configured: true,
});
check("MON Monad displays as MON · Monad", monadLabel === "MON · Monad");
check(
  "no canonical pair repeats the network id as the label",
  !CRYPTO_NETWORKS.some((n) => n.asset === n.network),
);

const BTC_ADDR = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
const TRON_ADDR = "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE";
const EVM_ADDR = "0x52908400098527886E0F7030069857D2E4169EE7";
const SOL_ADDR = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

const placeholderEnv = envFrom({ CRYPTO_DESTINATION_BTC_BITCOIN: TEST_PLACEHOLDER_WALLET });
check("placeholder address is invalid", cryptoDestinationCheck("BTC", placeholderEnv).status === "invalid");
check(
  "placeholder reason is stable",
  cryptoDestinationCheck("BTC", placeholderEnv).reason === "crypto_address_placeholder",
);
check("placeholder never resolves", resolveCryptoDestination("BTC", placeholderEnv) === null);

const testnetEnv = envFrom({
  CRYPTO_DESTINATION_BTC_BITCOIN: "tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
});
check("testnet address is rejected", cryptoDestinationCheck("BTC", testnetEnv).status === "invalid");

const mismatchEnv = envFrom({ CRYPTO_DESTINATION_USDT_TRC20: EVM_ADDR });
check("EVM address on Tron is rejected", cryptoDestinationCheck("TRC20", mismatchEnv).status === "invalid");
const tronOnEvmEnv = envFrom({ CRYPTO_DESTINATION_ETH_ETHEREUM: TRON_ADDR });
check("Tron address on Ethereum is rejected", cryptoDestinationCheck("ETH", tronOnEvmEnv).status === "invalid");

const btcEnv = envFrom({ CRYPTO_DESTINATION_BTC_BITCOIN: BTC_ADDR });
const btcDest = resolveCryptoDestination("BTC", btcEnv);
check("BTC Bitcoin address resolves", btcDest?.address === BTC_ADDR);
check("BTC network label is Bitcoin", btcDest?.network_label === "Bitcoin");
const tronEnv = envFrom({ CRYPTO_DESTINATION_USDT_TRC20: TRON_ADDR });
check("USDT TRC20 address resolves", resolveCryptoDestination("TRC20", tronEnv)?.asset === "USDT");
const ethEnv = envFrom({ CRYPTO_DESTINATION_ETH_ETHEREUM: EVM_ADDR });
const eth = resolveCryptoDestination("ETH", ethEnv);
check("ETH Ethereum address resolves", eth?.address === EVM_ADDR);
check("ETH network label is Ethereum", eth?.network_label === "Ethereum");
const usdtEthEnv = envFrom({ CRYPTO_DESTINATION_USDT_ETHEREUM: EVM_ADDR });
check(
  "USDT Ethereum address resolves",
  resolveCryptoDestination("USDT_ETH", usdtEthEnv)?.asset === "USDT",
);
const polygonEnv = envFrom({ CRYPTO_DESTINATION_USDC_POLYGON: EVM_ADDR });
check("USDC Polygon address resolves", resolveCryptoDestination("POLYGON", polygonEnv)?.asset === "USDC");
const solEnv = envFrom({ CRYPTO_DESTINATION_SOL_SOLANA: SOL_ADDR });
check("Solana address resolves", resolveCryptoDestination("SOL", solEnv)?.asset === "SOL");
const polEnv = envFrom({ CRYPTO_DESTINATION_POL_POLYGON: EVM_ADDR });
const pol = resolveCryptoDestination("POL_POLYGON", polEnv);
check("POL Polygon address resolves", pol?.asset === "POL");
check("POL network label is Polygon", pol?.network_label === "Polygon");
const lineaEnv = envFrom({ CRYPTO_DESTINATION_ETH_LINEA: EVM_ADDR });
check("ETH Linea address resolves", resolveCryptoDestination("LINEA", lineaEnv)?.asset === "ETH");
const baseEnv = envFrom({ CRYPTO_DESTINATION_ETH_BASE: EVM_ADDR });
check("ETH Base address resolves", resolveCryptoDestination("BASE", baseEnv)?.asset === "ETH");
const arbitrumEnv = envFrom({ CRYPTO_DESTINATION_ETH_ARBITRUM: EVM_ADDR });
check(
  "ETH Arbitrum address resolves",
  resolveCryptoDestination("ARBITRUM", arbitrumEnv)?.asset === "ETH",
);
const monadEnv = envFrom({ CRYPTO_DESTINATION_MON_MONAD: EVM_ADDR });
check("MON Monad address resolves", resolveCryptoDestination("MONAD", monadEnv)?.asset === "MON");

check(
  "POL env candidate is canonical",
  cryptoAddressEnvCandidates("POL_POLYGON")[0] === "CRYPTO_DESTINATION_POL_POLYGON",
);
check(
  "Linea env candidate is canonical",
  cryptoAddressEnvCandidates("LINEA")[0] === "CRYPTO_DESTINATION_ETH_LINEA",
);
check(
  "Base env candidate is canonical",
  cryptoAddressEnvCandidates("BASE")[0] === "CRYPTO_DESTINATION_ETH_BASE",
);
check(
  "Arbitrum env candidate is canonical",
  cryptoAddressEnvCandidates("ARBITRUM")[0] === "CRYPTO_DESTINATION_ETH_ARBITRUM",
);
check(
  "Monad env candidate is canonical",
  cryptoAddressEnvCandidates("MONAD")[0] === "CRYPTO_DESTINATION_MON_MONAD",
);

const aliasAllowEnv = envFrom({
  CRYPTO_DESTINATION_ETH_ETHEREUM: EVM_ADDR,
  CRYPTO_DESTINATION_BNB_BSC: EVM_ADDR,
  CRYPTO_DESTINATION_USDC_POLYGON: EVM_ADDR,
  CRYPTO_DESTINATION_POL_POLYGON: EVM_ADDR,
  CRYPTO_ALLOWED_NETWORKS: "ETHEREUM,BSC,MATIC,POL",
  CRYPTO_ALLOWED_ASSETS: "ETHEREUM,BNB,USDC,POL",
});
check("ETHEREUM alias allows ETH", cryptoDestinationCheck("ETH", aliasAllowEnv).status === "ready");
check("BSC alias allows BNB", cryptoDestinationCheck("BNB", aliasAllowEnv).status === "ready");
check(
  "MATIC alias allows USDC Polygon",
  cryptoDestinationCheck("POLYGON", aliasAllowEnv).status === "ready",
);
check(
  "POL alias allows POL Polygon",
  cryptoDestinationCheck("POL_POLYGON", aliasAllowEnv).status === "ready",
);
check(
  "MATIC is not an asset alias for POL",
  cryptoDestinationCheck("POL_POLYGON", envFrom({
    CRYPTO_DESTINATION_POL_POLYGON: EVM_ADDR,
    CRYPTO_ALLOWED_ASSETS: "MATIC",
  })).status === "unsupported",
);

const policyEnv = envFrom({
  CRYPTO_DESTINATION_USDT_TRC20: TRON_ADDR,
  CRYPTO_DESTINATION_USDT_TRC20_MEMO: "INV-123",
  CRYPTO_REQUIRED_CONFIRMATIONS_USDT_TRC20: "3",
  CRYPTO_DESTINATION_USDT_TRC20_VERIFICATION: "Operator verifies the TRC20 hash",
});
const policy = resolveCryptoDestination("TRC20", policyEnv);
check("memo/tag resolves", policy?.memo === "INV-123");
check("required confirmations resolve from policy", policy?.min_confirmations === 3);
check(
  "verification instructions resolve",
  policy?.verification_instructions === "Operator verifies the TRC20 hash",
);
check("order currency is canonical USD", policy?.currency === "USD");
const noPolicy = resolveCryptoDestination("TRC20", tronEnv);
check("confirmations are null without an approved policy", noPolicy?.min_confirmations === null);
const badConfirmEnv = envFrom({
  CRYPTO_DESTINATION_USDT_TRC20: TRON_ADDR,
  CRYPTO_REQUIRED_CONFIRMATIONS_USDT_TRC20: "zero",
});
check(
  "invalid confirmations policy fails closed",
  cryptoDestinationCheck("TRC20", badConfirmEnv).status === "invalid",
);
const badMemoEnv = envFrom({
  CRYPTO_DESTINATION_USDT_TRC20: TRON_ADDR,
  CRYPTO_DESTINATION_USDT_TRC20_MEMO: "x".repeat(129),
});
check("invalid memo fails closed", cryptoDestinationCheck("TRC20", badMemoEnv).status === "invalid");

check("validateCryptoAddress accepts BTC", validateCryptoAddress("BTC", BTC_ADDR).ok);
check(
  "validateCryptoAddress rejects a placeholder",
  !validateCryptoAddress("BTC", TEST_PLACEHOLDER_WALLET).ok,
);
check(
  "validateCryptoAddress rejects an asset/network mismatch",
  !validateCryptoAddress("TRC20", EVM_ADDR).ok,
);

const bankPlaceholderEnv = envFrom({
  WISE_HOLDER_NAME: "TEST HOLDER",
  WISE_BANK_NAME: "TEST BANK",
  WISE_ACCOUNT_NUMBER: "TEST-ACCOUNT-0000",
});
check("placeholder bank details are invalid", wiseDestinationCheck(bankPlaceholderEnv).status === "invalid");
const incompleteBankEnv = envFrom({ WISE_HOLDER_NAME: "Braxel Markets Ltd" });
check("partial bank details are invalid", wiseDestinationCheck(incompleteBankEnv).status === "invalid");
check("partial bank reason", wiseDestinationCheck(incompleteBankEnv).reason === "wise_bank_incomplete");
const placeholderLinkEnv = envFrom({ WISE_PAYMENT_LINK: "https://example.com/pay" });
check("placeholder Wise link is invalid", wiseDestinationCheck(placeholderLinkEnv).status === "invalid");
check("invalid Wise config never resolves", resolveWiseDestination(placeholderLinkEnv) === null);
const placeholderRecipientEnv = envFrom({
  WISE_PAYMENT_LINK: "https://wise.com/pay/me/braxelmarkets",
  WISE_RECIPIENT_NAME: "TEST HOLDER",
});
check(
  "placeholder Wise recipient is invalid",
  wiseDestinationCheck(placeholderRecipientEnv).status === "invalid",
);
const badWisePolicyEnv = envFrom({
  WISE_PAYMENT_LINK: "https://wise.com/pay/me/braxelmarkets",
  WISE_RECIPIENT_NAME: "Braxel Markets Ltd",
  WISE_REFERENCE_INSTRUCTIONS: "bad\u0000reference",
});
check(
  "malformed Wise reference copy fails closed",
  wiseDestinationCheck(badWisePolicyEnv).status === "invalid",
);

check("crypto handler never imports the test placeholder destination", !CRYPTO_FN.includes("testCryptoDestination"));
check("wise handler never imports the test placeholder destination", !WISE_FN.includes("testWiseDestination"));
check(
  "crypto handler always resolves the real destination",
  CRYPTO_FN.includes("resolveCryptoDestination(networkId)"),
);
check("wise handler always resolves the real destination", WISE_FN.includes("resolveWiseDestination()"));
check("crypto panel uses the canonical label helper", CRYPTO_PANEL.includes("cryptoNetworkLabel"));
check("crypto panel never repeats the network id as the label", !CRYPTO_PANEL.includes("${n.asset} · ${n.id}"));
check("crypto panel shows the network_label from the server", CRYPTO_PANEL.includes("destination.network_label"));
check(
  "crypto panel shows required confirmations only under policy",
  CRYPTO_PANEL.includes("typeof destination.min_confirmations"),
);
check("crypto panel shows the memo only when returned", CRYPTO_PANEL.includes("destination?.memo"));
check("crypto panel shows payment verification", CRYPTO_PANEL.includes("verification_instructions"));
check("crypto panel offers human support", CRYPTO_PANEL.includes("checkoutPage.contactSupport"));
check("bank panel shows payment verification", BANK_PANEL.includes("verification_instructions"));
check("bank panel offers human support", BANK_PANEL.includes("checkoutPage.contactSupport"));
check("bank panel hides empty fields", BANK_PANEL.includes("if (!value) return null"));

// ---------------------------------------------------------------------------
section("[Z] Payment approval and account activation stay separate");
// ---------------------------------------------------------------------------
// A verified manual (crypto/Wise) payment must only create an
// `activation_pending` record. Account activation is the separate activation
// review. This is the regression guard for the lifecycle correction.
const operatorSrc = read("supabase/functions/operator-payments/index.ts");
const approveBlock = operatorSrc.slice(
  operatorSrc.indexOf('if (action === "approve_payment")'),
  operatorSrc.indexOf('if (action === "reject_payment")'),
);
check("approve_payment opts out of account activation", /activate:\s*false/.test(approveBlock));
check("approve_payment never sends the account-activated email", !approveBlock.includes("sendActivationEmailOnce"));
check("approve_payment sends only the payment-received email", approveBlock.includes('template: "payment_received"'));
check("approve_payment reports activation_pending", approveBlock.includes("activation_pending"));

const reviewSrc = read("supabase/functions/activation-review/index.ts");
check("activation review sends the account-activated email", reviewSrc.includes("sendActivationEmailOnce"));
check("activation review never opts out of activation", !/activate:\s*false/.test(reviewSrc));

const activationServiceSrc = read("supabase/functions/_shared/activation/activationService.ts");
check("activation service defaults to activating", activationServiceSrc.includes("args.activate !== false"));
check(
  "activation service gates the entitlement on activate",
  /if \(activate\) \{\s*await upsertEntitlement/.test(activationServiceSrc),
);
check(
  "activation service inserts activation_pending when not activating",
  activationServiceSrc.includes('status: activate ? "active" : "activation_pending"'),
);

// Behavioral proof against an in-memory service-role client. The real function
// under test runs unmodified; only its database is faked.
function fakeAdmin() {
  // deno-lint-ignore no-explicit-any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tables: Record<string, any[]> = {
    plan_activations: [],
    services: [],
    payment_audit_log: [],
  };
  function from(table: string) {
    const rows = tables[table] ?? (tables[table] = []);
    let mode: "select" | "insert" | "update" = "select";
    let insertRow: Record<string, unknown> | null = null;
    let patch: Record<string, unknown> | null = null;
    const filters: Array<[string, unknown]> = [];
    const matches = (row: Record<string, unknown>) =>
      filters.every(([col, val]) => row[col] === val);
    const execute = () => {
      if (mode === "insert" && insertRow) {
        const row = { id: `row-${rows.length + 1}`, ...insertRow };
        rows.push(row);
        insertRow = null;
        mode = "select";
        return { data: row, error: null };
      }
      if (mode === "update" && patch) {
        const updated = rows.filter(matches);
        for (const row of updated) Object.assign(row, patch);
        patch = null;
        mode = "select";
        return { data: updated[0] ?? null, error: null };
      }
      return { data: rows.find(matches) ?? null, error: null };
    };
    // deno-lint-ignore no-explicit-any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const builder: any = {
      select() {
        return builder;
      },
      insert(row: Record<string, unknown>) {
        mode = "insert";
        insertRow = row;
        return builder;
      },
      update(p: Record<string, unknown>) {
        mode = "update";
        patch = p;
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push([col, val]);
        return builder;
      },
      is() {
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      async maybeSingle() {
        return execute();
      },
      async single() {
        return execute();
      },
      // Awaiting the builder directly (e.g. an insert without .maybeSingle())
      // must still execute the write.
      // deno-lint-ignore no-explicit-any
      then(resolve: (value: unknown) => void) {
        resolve(execute());
      },
    };
    return builder;
  }
  return { client: { from }, tables };
}

const confirmedCryptoPayment = {
  id: "pay-manual-1",
  user_id: "user-1",
  plan_id: "starter",
  plan_name: "Starter",
  amount_cents: 20_000,
  currency: "USD",
  method: "crypto",
  status_enum: "confirmed",
  status: "confirmed",
};

const approvalDb = fakeAdmin();
const approvalResult = await activatePlanFromVerifiedPayment({
  admin: approvalDb.client,
  payment: confirmedCryptoPayment,
  source: "crypto",
  actor: "operator",
  actorId: "operator-1",
  reason: "manual payment approved",
  activate: false,
});
check("approval succeeds without activating", approvalResult.ok === true);
check("approval creates an activation_pending row", approvalResult.activation?.status === "activation_pending");
check("approval never sets activated_at", approvalResult.activation?.activated_at === null);
check("approval flags the activation as pending", approvalResult.activationPending === true);
check("approval grants no services entitlement", approvalDb.tables.services.length === 0);
check(
  "approval writes an activation_pending audit row",
  approvalDb.tables.payment_audit_log.some((row) => row.new_status === "activation_pending"),
);
check(
  "approval writes no activated audit row",
  !approvalDb.tables.payment_audit_log.some((row) => row.new_status === "active"),
);

// The same payment, then approved through the activation review (activate:true).
const activationDb = fakeAdmin();
await activatePlanFromVerifiedPayment({
  admin: activationDb.client,
  payment: confirmedCryptoPayment,
  source: "crypto",
  actor: "operator",
  reason: "manual payment approved",
  activate: false,
});
const reviewResult = await activatePlanFromVerifiedPayment({
  admin: activationDb.client,
  payment: confirmedCryptoPayment,
  source: "admin",
  actor: "operator",
  actorId: "operator-1",
  reason: "activation review approved",
  activate: true,
});
check("activation review activates the pending row", reviewResult.activation?.status === "active");
check("activation review sets activated_at", typeof reviewResult.activation?.activated_at === "string");
check("activation review grants the services entitlement", activationDb.tables.services.length === 1);
check(
  "activation review writes an activated audit row",
  activationDb.tables.payment_audit_log.some((row) => row.new_status === "active"),
);

// The dashboard must expose the two facts separately.
const cardSrc = read("src/components/dashboard/PaymentLifecycleCard.tsx");
check("dashboard renders the payment state separately", cardSrc.includes("paymentCard.currentStatus"));
check("dashboard renders the activation state separately", cardSrc.includes("paymentCard.activationStatus"));
check("dashboard shows an activation-pending notice", cardSrc.includes("paymentCard.activationPendingNotice"));

console.log(`\nResult: ${passed} passed, ${failed} failed.`);
if (failed > 0) Deno.exit(1);
