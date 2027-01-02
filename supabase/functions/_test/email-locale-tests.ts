// ============================================================================
// email-locale-tests — the activation + KYC customer emails in all 11 locales.
//
// Run: deno run -A supabase/functions/_test/email-locale-tests.ts
//
// Every activation status and KYC decision has subject/heading/body in all 11
// locales; the account-activated template is rendered per locale with a
// dashboard CTA and the security notice. Static wiring checks pin the locale
// plumbing in activation-review, kyc-action, emailTemplates and userEmail.
// No network, no DB, no secrets.
// ============================================================================

import {
  ACCOUNT_ACTIVATED_EMAILS,
  ACTIVATION_STATUS_EMAILS,
  EMAIL_LOCALES,
  EMAIL_UI,
  KYC_DECISION_EMAILS,
  resolveEmailLocale,
} from "../_shared/emailLocale.ts";
import {
  buildAccountActivatedEmail,
  type EmailContext,
} from "../_shared/emailTemplates.ts";
import { ACTIVATION_STATUSES } from "../_shared/activation/status.ts";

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
    console.error(`  FAIL  ${name} ${detail}`);
  }
}
const section = (n: string) => console.log(`\n[${n}]`);

const ctx: EmailContext = {
  firstName: "Maria",
  planName: "Professional",
  amountFormatted: "USD 350.00",
  method: "stripe",
  reference: "pp_1",
  accountId: "BRX-12345678",
  activationDate: "2026-11-22T12:00:00Z",
  status: "Active",
  dashboardUrl: "https://braxelmarkets.vercel.app/dashboard",
  supportEmail: "support@example.com",
};

const SECRET_RE = /sk_live|sk_test|whsec_|api[_-]?key|private[_-]?key|bearer |seed phrase|mnemonic/i;

section("1) locale resolution");
check("pt-BR resolves to pt", resolveEmailLocale("pt-BR") === "pt");
check("en_us resolves to en", resolveEmailLocale("en_US") === "en");
check("unknown resolves to en", resolveEmailLocale("xx") === "en");
check("null resolves to en", resolveEmailLocale(null) === "en");
check("uppercase pt resolves to pt", resolveEmailLocale("PT") === "pt");

section("2) copy tables cover all 11 locales");
for (const locale of EMAIL_LOCALES) {
  check(`${locale}: activation statuses complete`, ACTIVATION_STATUS_EMAILS[locale]
    ? ACTIVATION_STATUSES.every((s) =>
        !!ACTIVATION_STATUS_EMAILS[locale as (typeof EMAIL_LOCALES)[number]][s as never]
      )
    : false);
  check(`${locale}: KYC decisions complete`, !!KYC_DECISION_EMAILS[locale]?.approved && !!KYC_DECISION_EMAILS[locale]?.declined);
  check(`${locale}: account-activated copy complete`, !!ACCOUNT_ACTIVATED_EMAILS[locale]?.subject);
  check(`${locale}: UI labels complete`, !!EMAIL_UI[locale]?.openDashboard);
}

section("3) account-activated email renders in every locale with the dashboard link");
for (const locale of EMAIL_LOCALES) {
  const email = buildAccountActivatedEmail({ ...ctx, locale });
  const text = [
    email.subject,
    email.heading,
    email.body,
    ...email.details.flat(),
    ...(email.bullets ?? []),
    email.cta?.url ?? "",
    email.footnote ?? "",
  ].join("\n");
  check(`${locale}: empty subject?, heading, body`, !!email.subject && !!email.heading && !!email.body);
  check(`${locale}: dashboard CTA`, email.cta?.label === EMAIL_UI[locale].openDashboard && (email.cta.url ?? "").includes("/dashboard"));
  check(`${locale}: plan + account id present`, text.includes("Professional") && text.includes("BRX-12345678"));
  check(`${locale}: bullets >= 3`, (email.bullets ?? []).length >= 3);
  check(`${locale}: security notice`, !!email.footnote);
  check(`${locale}: no secret-like text`, !SECRET_RE.test(text));
  check(`${locale}: no card number`, !/(?:\d[ -]?){13,19}/.test(text));
}

section("4) activation status copy is sane and localized");
for (const locale of EMAIL_LOCALES) {
  for (const status of ACTIVATION_STATUSES) {
    const c = ACTIVATION_STATUS_EMAILS[locale as (typeof EMAIL_LOCALES)[number]][status as never];
    check(`${locale}/${status}: subject+heading+body`, !!c?.subject && !!c?.heading && !!c?.body);
    check(`${locale}/${status}: mentions Braxel or context`, (c?.subject ?? "").includes("Braxel"));
    check(`${locale}/${status}: no secret-like text`, !SECRET_RE.test((c?.subject ?? "") + (c?.body ?? "")));
  }
}

section("5) KYC decision copy is sane and localized");
for (const locale of EMAIL_LOCALES) {
  for (const kind of ["approved", "declined"] as const) {
    const c = KYC_DECISION_EMAILS[locale][kind];
    check(`${locale}/${kind}: subject+heading+body`, !!c.subject && !!c.heading && !!c.body);
    check(`${locale}/${kind}: no secret-like text`, !SECRET_RE.test(c.subject + c.body));
  }
}

section("6) wiring in the functions");
const activationReview = read("supabase/functions/activation-review/index.ts");
check("activation-review resolves the customer locale", activationReview.includes("resolveEmailLocale(locale)"));
check("activation-review uses localized status copy", activationReview.includes("ACTIVATION_STATUS_EMAILS[locale][to]"));
check("activation-review CTA is localized", activationReview.includes("const ui = EMAIL_UI[locale]") && activationReview.includes("ui.openDashboard"));
check("activation-review passes locale to userEmail", /locale,\s*\n\s*\};/.test(activationReview) || activationReview.includes("    locale,\n"));

const kycAction = read("supabase/functions/kyc-action/index.ts");
check("kyc-action resolves the customer locale", kycAction.includes("resolveEmailLocale("));
check("kyc-action uses localized decision copy", kycAction.includes("KYC_DECISION_EMAILS[locale]"));
check("kyc-action CTA is localized", kycAction.includes("EMAIL_UI[locale].openDashboard"));

const templates = read("supabase/functions/_shared/emailTemplates.ts");
check("emailTemplates uses account-activated copy", templates.includes("ACCOUNT_ACTIVATED_EMAILS[locale]"));
check("emailTemplates uses EMAIL_UI", templates.includes("EMAIL_UI[locale]"));

const userEmail = read("supabase/functions/_shared/userEmail.ts");
check("userEmail sets html lang/dir from locale", userEmail.includes('dir="${dir}"') && userEmail.includes('lang="'));
check("userEmail handles RTL locales", userEmail.includes('locale === "he"'));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) Deno.exit(1);