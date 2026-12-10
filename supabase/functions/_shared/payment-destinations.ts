// ============================================================================
// Payment destinations (Wise bank details + crypto deposit addresses).
//
// There are no fake destinations in the customer path. Every value returned
// here comes from an Edge Function secret, is validated for its network and is
// rejected when it is a placeholder, testnet address or malformed value. When
// nothing usable is configured the resolver returns null and the calling
// function fails closed with the manual-review state.
//
// Secrets are server-only. They are never returned to the browser except as the
// single destination the payer must send funds to. A configuration *status*
// (missing / invalid / unsupported / ready) is safe to expose; a value never is.
//
// Crypto env precedence for a network (e.g. USDT on TRC20):
//   1. CRYPTO_DESTINATION_<ASSET>_<NETWORK>   e.g. CRYPTO_DESTINATION_USDT_TRC20
//   2. CRYPTO_DESTINATION_<NETWORK>           e.g. CRYPTO_DESTINATION_TRC20
//   Optional label:         CRYPTO_DESTINATION_<ASSET>_<NETWORK>_LABEL
//   Optional memo/tag:      CRYPTO_DESTINATION_<ASSET>_<NETWORK>_MEMO
//   Optional verification:  CRYPTO_DESTINATION_<ASSET>_<NETWORK>_VERIFICATION
//   Optional confirmations: CRYPTO_REQUIRED_CONFIRMATIONS_<ASSET>_<NETWORK>
//   Optional allowlists:    CRYPTO_ALLOWED_NETWORKS / CRYPTO_ALLOWED_ASSETS (CSV)
//
// Wise env (at least one destination form required):
//   WISE_PAYMENT_LINK            real Wise payment/request link (https)
//   WISE_RECIPIENT_NAME          approved recipient name
//   WISE_REFERENCE_INSTRUCTIONS  approved reference instructions
//   WISE_CURRENCY                approved transfer currency (USD only today)
//   WISE_VERIFICATION_INSTRUCTIONS  approved verification note (optional)
//   plus the bank fields below for a direct bank transfer.
// ============================================================================

import {
  CRYPTO_NETWORKS,
  cryptoAddressEnvCandidates,
  destinationLabelEnv,
  destinationMemoEnv,
  destinationVerificationEnvCandidates,
  findCryptoNetwork,
  isPlaceholderCryptoAddress,
  requiredConfirmationsEnvCandidates,
  validateCryptoAddress,
  TEST_PLACEHOLDER_BANK,
  TEST_PLACEHOLDER_WALLET,
  type CryptoNetworkDefinition,
} from "./crypto/networks.ts";

export { cryptoAddressEnvCandidates };

export interface BankDetails {
  holder_name: string;
  bank_name: string;
  account_number: string;
  routing_number: string;
  swift: string;
  reference: string;
}

/** Rich Wise/bank destination. Only configured fields are populated. */
export interface WiseDestination {
  payment_link: string | null;
  recipient_name: string | null;
  reference_instructions: string | null;
  currency: string;
  bank: BankDetails | null;
  verification_instructions: string | null;
}

/** A crypto destination resolved from real configuration. */
export interface CryptoDestination {
  asset: string;
  /** Canonical network id stored on the payment row. */
  network: string;
  /** Human-readable network label shown to the customer (e.g. Bitcoin). */
  network_label: string;
  address: string;
  memo: string | null;
  label: string | null;
  /** Required confirmations from an approved policy, or null when unset. */
  min_confirmations: number | null;
  currency: string;
  verification_instructions: string | null;
  /** Env variable NAME that supplied the address. Never the value. */
  env_var: string;
}

export type DestinationStatus = "missing" | "invalid" | "unsupported" | "ready";

export interface DestinationCheck {
  status: DestinationStatus;
  /** Stable reason code for logs/UI. Never contains a secret value. */
  reason: string | null;
}

export interface CryptoDestinationCheck extends DestinationCheck {
  network: string;
  network_label: string;
  asset: string;
  /** Env variable NAME checked for this network. Never the value. */
  env_var: string;
  required_confirmations: number | null;
}

export interface CryptoNetworkConfiguration {
  id: string;
  asset: string;
  network_label: string;
  status: DestinationStatus;
}

/** The only transfer currencies we are configured to accept today. */
export const APPROVED_TRANSFER_CURRENCIES = ["USD"] as const;

export type DestinationEnvReader = (name: string) => string | null;

function denoEnv(name: string): string | null {
  const value = Deno.env.get(name);
  return value && value.trim().length > 0 ? value.trim() : null;
}

function readFirst(
  names: readonly string[],
  read: DestinationEnvReader,
): string | null {
  for (const name of names) {
    const value = read(name);
    if (value) return value;
  }
  return null;
}

function parseCsv(value: string | null): string[] | null {
  if (!value) return null;
  const parts = value.split(",").map((v) => v.trim().toUpperCase()).filter(Boolean);
  return parts.length ? parts : null;
}

/** Asset symbols that operators commonly use as aliases. */
const ASSET_ALIASES: Record<string, string> = { ETHEREUM: "ETH" };

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Obvious documentation/placeholder markers. Never a real destination. */
function hasPlaceholderMarker(value: string): boolean {
  return /(example|placeholder|sample|dummy|fake|changeme|change-me|yourwallet|wallethere|notconfigured|not-configured)/i
    .test(value);
}

/** Bank/holder names additionally reject an explicit TEST marker. */
function hasBankPlaceholderMarker(value: string): boolean {
  if (hasPlaceholderMarker(value)) return true;
  return /(^|[\s_-])test([\s_-]|$)/i.test(value);
}

function isValidPolicyText(value: string, maxLength: number): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return false;
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    const allowedWhitespace = code === 0x09 || code === 0x0a || code === 0x0d;
    if ((code < 0x20 && !allowedWhitespace) || code === 0x7f) return false;
  }
  return true;
}

/**
 * Plausible destination address shape. Deliberately permissive but rejects
 * whitespace, placeholders and obviously truncated/garbage values. Network
 * specific validation is in `validateCryptoAddress`.
 */
export function isPlausibleCryptoAddress(address: string): boolean {
  const value = address.trim();
  if (value.length < 20 || value.length > 128) return false;
  if (/\s/.test(value)) return false;
  if (isPlaceholderCryptoAddress(value)) return false;
  return /^[A-Za-z0-9:+._-]+$/.test(value);
}

function readRequiredConfirmations(
  network: CryptoNetworkDefinition,
  read: DestinationEnvReader,
): { value: number | null; error: boolean } {
  for (const name of requiredConfirmationsEnvCandidates(network.id)) {
    const raw = read(name);
    if (raw === null) continue;
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return { value: null, error: true };
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 1_000_000) {
      return { value: null, error: true };
    }
    return { value: parsed, error: false };
  }
  return { value: null, error: false };
}

// ---------------------------------------------------------------------------
// Wise / bank
// ---------------------------------------------------------------------------

interface BankInspection {
  bank: BankDetails | null;
  anyField: boolean;
  placeholder: boolean;
}

const WISE_BANK_FIELDS = [
  "WISE_HOLDER_NAME",
  "WISE_BANK_NAME",
  "WISE_ACCOUNT_NUMBER",
  "WISE_IBAN",
  "WISE_ROUTING_NUMBER",
  "WISE_SWIFT",
] as const;

function inspectBankDetails(read: DestinationEnvReader): BankInspection {
  const holder = read("WISE_HOLDER_NAME");
  const bankName = read("WISE_BANK_NAME");
  const account = read("WISE_ACCOUNT_NUMBER");
  const iban = read("WISE_IBAN");
  const routing = read("WISE_ROUTING_NUMBER");
  const swift = read("WISE_SWIFT");
  const anyField = WISE_BANK_FIELDS.some((name) => Boolean(read(name)));
  const values = [holder, bankName, account, iban, routing, swift].filter(
    (value): value is string => Boolean(value),
  );
  const placeholder = values.some(hasBankPlaceholderMarker);
  if (!holder || !bankName || (!account && !iban) || placeholder) {
    return { bank: null, anyField, placeholder };
  }
  return {
    bank: {
      holder_name: holder,
      bank_name: bankName,
      account_number: account ?? iban ?? "",
      routing_number: routing ?? "",
      swift: swift ?? "",
      reference: read("WISE_REFERENCE_INSTRUCTIONS") ?? "",
    },
    anyField,
    placeholder,
  };
}

/**
 * Real Wise/bank details from secrets, or null when under-configured.
 * Requires at least a holder, a bank name, and an account number or IBAN, and
 * rejects placeholder values.
 */
export function resolveBankDetails(
  read: DestinationEnvReader = denoEnv,
): BankDetails | null {
  return inspectBankDetails(read).bank;
}

/**
 * Full Wise destination: a payment link and/or bank details, plus the approved
 * recipient name, reference instructions and currency. Returns null when
 * nothing usable is configured or the configuration is invalid.
 */
export function resolveWiseDestination(
  read: DestinationEnvReader = denoEnv,
): WiseDestination | null {
  if (wiseDestinationCheck(read).status !== "ready") return null;
  const link = read("WISE_PAYMENT_LINK");
  const bank = resolveBankDetails(read);
  const recipient = read("WISE_RECIPIENT_NAME") ?? read("WISE_HOLDER_NAME") ?? null;
  const currency = (read("WISE_CURRENCY") ?? "USD").toUpperCase();
  return {
    payment_link: link,
    recipient_name: recipient,
    reference_instructions: read("WISE_REFERENCE_INSTRUCTIONS"),
    currency,
    bank,
    verification_instructions: read("WISE_VERIFICATION_INSTRUCTIONS"),
  };
}

/** Configuration status for Wise/bank transfer. Statuses only, never values. */
export function wiseDestinationCheck(
  read: DestinationEnvReader = denoEnv,
): DestinationCheck {
  const link = read("WISE_PAYMENT_LINK");
  const currency = (read("WISE_CURRENCY") ?? "USD").toUpperCase();
  if (!(APPROVED_TRANSFER_CURRENCIES as readonly string[]).includes(currency)) {
    return { status: "unsupported", reason: "wise_currency_unsupported" };
  }
  if (link && !isHttpsUrl(link)) {
    return { status: "invalid", reason: "wise_payment_link_invalid" };
  }
  if (link && hasPlaceholderMarker(link)) {
    return { status: "invalid", reason: "wise_payment_link_placeholder" };
  }
  const recipient = read("WISE_RECIPIENT_NAME") ?? read("WISE_HOLDER_NAME");
  if (recipient && (hasBankPlaceholderMarker(recipient) || !isValidPolicyText(recipient, 120))) {
    return { status: "invalid", reason: "wise_recipient_invalid" };
  }
  for (const name of ["WISE_REFERENCE_INSTRUCTIONS", "WISE_VERIFICATION_INSTRUCTIONS"]) {
    const value = read(name);
    if (value && !isValidPolicyText(value, 500)) {
      return { status: "invalid", reason: "wise_policy_text_invalid" };
    }
  }
  const bank = inspectBankDetails(read);
  if (!link) {
    if (bank.placeholder) return { status: "invalid", reason: "wise_bank_placeholder" };
    if (bank.anyField && !bank.bank) {
      return { status: "invalid", reason: "wise_bank_incomplete" };
    }
    if (!bank.bank) return { status: "missing", reason: "wise_not_configured" };
  }
  return { status: "ready", reason: null };
}

// ---------------------------------------------------------------------------
// Crypto
// ---------------------------------------------------------------------------

/** The real deposit address for a network, or null when unset/invalid. */
export function resolveCryptoAddress(
  networkId: string,
  read: DestinationEnvReader = denoEnv,
): string | null {
  return resolveCryptoDestination(networkId, read)?.address ?? null;
}

/** The full configured crypto destination for a network, or null. */
export function resolveCryptoDestination(
  networkId: string,
  read: DestinationEnvReader = denoEnv,
): CryptoDestination | null {
  const check = cryptoDestinationCheck(networkId, read);
  if (check.status !== "ready") return null;
  const network = findCryptoNetwork(check.network);
  if (!network) return null;
  const address = read(check.env_var);
  if (!address) return null;
  const memo = read(destinationMemoEnv(network.id) ?? "");
  const label = read(destinationLabelEnv(network.id) ?? "");
  const verification = readFirst(destinationVerificationEnvCandidates(network.id), read);
  return {
    asset: network.asset,
    network: network.id,
    network_label: network.network,
    address,
    memo: memo ? memo.trim() : null,
    label: label ? label.trim() : null,
    min_confirmations: check.required_confirmations,
    currency: APPROVED_TRANSFER_CURRENCIES[0],
    verification_instructions: verification,
    env_var: check.env_var,
  };
}

/** Configuration status for one crypto network. Statuses only, never values. */
export function cryptoDestinationCheck(
  networkId: string,
  read: DestinationEnvReader = denoEnv,
): CryptoDestinationCheck {
  const network = findCryptoNetwork(networkId);
  const envVar = cryptoAddressEnvCandidates(networkId)[0] ?? "";
  if (!network) {
    return {
      status: "unsupported",
      reason: "unknown_network",
      network: networkId,
      network_label: "",
      asset: "",
      env_var: envVar,
      required_confirmations: null,
    };
  }
  const base = {
    network: network.id,
    network_label: network.network,
    asset: network.asset,
    env_var: envVar,
    required_confirmations: null,
  };
  const allowedNetworks = parseCsv(read("CRYPTO_ALLOWED_NETWORKS"));
  if (allowedNetworks) {
    const normalized = new Set(
      allowedNetworks.map((value) => findCryptoNetwork(value)?.id ?? value),
    );
    if (!normalized.has(network.id)) {
      return { ...base, status: "unsupported", reason: "network_not_allowed" };
    }
  }
  const allowedAssets = parseCsv(read("CRYPTO_ALLOWED_ASSETS"));
  if (allowedAssets) {
    const normalized = new Set(
      allowedAssets.map((value) => ASSET_ALIASES[value] ?? value),
    );
    if (!normalized.has(network.asset)) {
      return { ...base, status: "unsupported", reason: "asset_not_allowed" };
    }
  }

  // The most specific variable wins. A value that is set but invalid is a
  // misconfiguration: it never falls back to the legacy variable.
  let chosen: string | null = null;
  for (const candidate of cryptoAddressEnvCandidates(network.id)) {
    if (read(candidate)) {
      chosen = candidate;
      break;
    }
  }
  if (!chosen) {
    return { ...base, status: "missing", reason: "crypto_destination_missing" };
  }
  const address = read(chosen);
  if (!address) {
    return { ...base, status: "missing", reason: "crypto_destination_missing", env_var: chosen };
  }
  const validation = validateCryptoAddress(network.id, address);
  if (!validation.ok) {
    return { ...base, status: "invalid", reason: validation.reason, env_var: chosen };
  }

  const confirmations = readRequiredConfirmations(network, read);
  if (confirmations.error) {
    return {
      ...base,
      status: "invalid",
      reason: "confirmations_invalid",
      env_var: chosen,
    };
  }
  const label = read(destinationLabelEnv(network.id) ?? "");
  if (label && !isValidPolicyText(label, 80)) {
    return { ...base, status: "invalid", reason: "label_invalid", env_var: chosen };
  }
  const memo = read(destinationMemoEnv(network.id) ?? "");
  if (memo && !isValidPolicyText(memo, 128)) {
    return { ...base, status: "invalid", reason: "memo_invalid", env_var: chosen };
  }
  const verification = readFirst(destinationVerificationEnvCandidates(network.id), read);
  if (verification && !isValidPolicyText(verification, 500)) {
    return {
      ...base,
      status: "invalid",
      reason: "verification_instructions_invalid",
      env_var: chosen,
    };
  }

  return {
    ...base,
    status: "ready",
    reason: null,
    env_var: chosen,
    required_confirmations: confirmations.value,
  };
}

/** Safe, value-free configuration summary for a startup/operator check. */
export interface PaymentConfigurationReport {
  crypto: {
    status: DestinationStatus;
    networks: CryptoNetworkConfiguration[];
  };
  wise: DestinationCheck;
}

export function describePaymentConfiguration(
  read: DestinationEnvReader = denoEnv,
  _testMode = false,
): PaymentConfigurationReport {
  const networks: CryptoNetworkConfiguration[] = CRYPTO_NETWORKS.map((network) => {
    const check = cryptoDestinationCheck(network.id, read);
    return {
      id: network.id,
      asset: network.asset,
      network_label: network.network,
      status: check.status,
    };
  });
  const anyReady = networks.some((n) => n.status === "ready");
  const anyInvalid = networks.some((n) => n.status === "invalid");
  const anyUnsupported = networks.some((n) => n.status === "unsupported");
  const cryptoStatus: DestinationStatus = anyReady
    ? "ready"
    : anyInvalid
    ? "invalid"
    : anyUnsupported
    ? "unsupported"
    : "missing";
  return { crypto: { status: cryptoStatus, networks }, wise: wiseDestinationCheck(read) };
}

// ---------------------------------------------------------------------------
// Test placeholders (never real money, never returned by an Edge Function)
// ---------------------------------------------------------------------------

export function testBankDetails(): BankDetails {
  return {
    holder_name: "TEST HOLDER — DO NOT TRANSFER REAL FUNDS",
    bank_name: TEST_PLACEHOLDER_BANK,
    account_number: "TEST-ACCOUNT-0000",
    routing_number: "TEST-ROUTING-0000",
    swift: "TESTSWIFTXX",
    reference: "",
  };
}

export function testCryptoAddress(): string {
  return TEST_PLACEHOLDER_WALLET;
}
