// ============================================================================
// Payment destinations (Wise bank details + crypto deposit addresses).
//
// TEST mode  : returns the literal placeholders from plans.ts. No real money
//              can be sent to them.
// LIVE mode  : resolves the real destination from Edge Function secrets. When a
//              destination is not configured (or is malformed) the resolver
//              returns null and the calling function fails closed — it never
//              falls back to the test placeholder while live, because that
//              would collect real funds into an account nobody controls.
//
// Secrets are server-only. They are never returned to the browser except as the
// single destination the payer must send funds to. A configuration *status*
// (missing / invalid / ready) is safe to expose; a value never is.
//
// Crypto env precedence for a network (e.g. USDT on TRC20):
//   1. CRYPTO_DESTINATION_<ASSET>_<NETWORK>   e.g. CRYPTO_DESTINATION_USDT_TRC20
//   2. CRYPTO_DESTINATION_<NETWORK>           e.g. CRYPTO_DESTINATION_TRC20
//   Optional label: <chosen variable>_LABEL   e.g. CRYPTO_DESTINATION_USDT_TRC20_LABEL
//   Optional allowlists: CRYPTO_ALLOWED_NETWORKS / CRYPTO_ALLOWED_ASSETS (CSV)
//
// Wise env (all optional, at least one destination form required):
//   WISE_PAYMENT_LINK            real Wise payment/request link (https)
//   WISE_RECIPIENT_NAME          approved recipient name
//   WISE_REFERENCE_INSTRUCTIONS  instructions shown next to the reference
//   WISE_CURRENCY                approved transfer currency (USD only today)
//   plus the bank fields below for a direct bank transfer.
// ============================================================================

import {
  CRYPTO_NETWORKS,
  TEST_PLACEHOLDER_BANK,
  TEST_PLACEHOLDER_WALLET,
} from "./option_a/plans.ts";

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
  reference_instructions: string;
  currency: string;
  bank: BankDetails | null;
}

/** A crypto destination resolved from real configuration. */
export interface CryptoDestination {
  asset: string;
  network: string;
  address: string;
  label: string | null;
  min_confirmations: number;
  /** Env variable NAME that supplied the address. Never the value. */
  env_var: string;
}

export type DestinationStatus = "missing" | "invalid" | "ready";

export interface DestinationCheck {
  status: DestinationStatus;
  /** Stable reason code for logs/UI. Never contains a secret value. */
  reason: string | null;
}

export interface CryptoDestinationCheck extends DestinationCheck {
  network: string;
  asset: string;
  /** Env variable NAME checked for this network. Never the value. */
  env_var: string;
}

export interface CryptoNetworkConfiguration {
  id: string;
  asset: string;
  status: DestinationStatus;
}

/** The only transfer currencies we are configured to accept today. */
export const APPROVED_TRANSFER_CURRENCIES = ["USD"] as const;

const DEFAULT_TRANSFER_REFERENCE =
  "Include your user email in the transfer reference";

export type DestinationEnvReader = (name: string) => string | null;

function denoEnv(name: string): string | null {
  const value = Deno.env.get(name);
  return value && value.trim().length > 0 ? value.trim() : null;
}

function parseCsv(value: string | null): string[] | null {
  if (!value) return null;
  const parts = value.split(",").map((v) => v.trim().toUpperCase()).filter(Boolean);
  return parts.length ? parts : null;
}

/**
 * Plausible destination address shape. Deliberately permissive but rejects
 * whitespace and obviously truncated/garbage values. No chain-specific
 * checksum is invented here.
 */
export function isPlausibleCryptoAddress(address: string): boolean {
  const value = address.trim();
  if (value.length < 20 || value.length > 128) return false;
  if (/\s/.test(value)) return false;
  return /^[A-Za-z0-9:+._-]+$/.test(value);
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Crypto
// ---------------------------------------------------------------------------

/** Env variable names to try for a network, most specific first. */
export function cryptoAddressEnvCandidates(networkId: string): string[] {
  const network = CRYPTO_NETWORKS.find((n) => n.id === networkId);
  if (!network) return [];
  const specific = `CRYPTO_DESTINATION_${network.symbol.toUpperCase()}_${network.id}`;
  const legacy = network.addressEnv;
  return specific === legacy ? [specific] : [specific, legacy];
}

/**
 * Real Wise/bank details from secrets, or null when under-configured.
 * Requires at least a holder, a bank name, and an account number or IBAN.
 * The env reader is injectable so configuration can be tested without
 * touching the process environment.
 */
export function resolveBankDetails(
  read: DestinationEnvReader = denoEnv,
): BankDetails | null {
  const holder = read("WISE_HOLDER_NAME");
  const bankName = read("WISE_BANK_NAME");
  const account = read("WISE_ACCOUNT_NUMBER");
  const iban = read("WISE_IBAN");
  if (!holder || !bankName || (!account && !iban)) return null;
  return {
    holder_name: holder,
    bank_name: bankName,
    account_number: account ?? iban ?? "",
    routing_number: read("WISE_ROUTING_NUMBER") ?? "",
    swift: read("WISE_SWIFT") ?? "",
    reference: read("WISE_REFERENCE_INSTRUCTIONS") ?? DEFAULT_TRANSFER_REFERENCE,
  };
}

/**
 * Full Wise destination: a payment link and/or bank details, plus the approved
 * recipient name, reference instructions and currency. Returns null when
 * nothing usable is configured.
 */
export function resolveWiseDestination(
  read: DestinationEnvReader = denoEnv,
): WiseDestination | null {
  const link = read("WISE_PAYMENT_LINK");
  const bank = resolveBankDetails(read);
  if (!link && !bank) return null;
  const recipient = read("WISE_RECIPIENT_NAME") ?? read("WISE_HOLDER_NAME") ?? null;
  const currency = (read("WISE_CURRENCY") ?? "USD").toUpperCase();
  const referenceInstructions = read("WISE_REFERENCE_INSTRUCTIONS") ??
    DEFAULT_TRANSFER_REFERENCE;
  return {
    payment_link: link,
    recipient_name: recipient,
    reference_instructions: referenceInstructions,
    currency,
    bank,
  };
}

/** Configuration status for Wise/bank transfer. Statuses only, never values. */
export function wiseDestinationCheck(
  read: DestinationEnvReader = denoEnv,
): DestinationCheck {
  const link = read("WISE_PAYMENT_LINK");
  const currency = (read("WISE_CURRENCY") ?? "USD").toUpperCase();
  if (!(APPROVED_TRANSFER_CURRENCIES as readonly string[]).includes(currency)) {
    return { status: "invalid", reason: "wise_currency_unsupported" };
  }
  if (link && !isHttpsUrl(link)) {
    return { status: "invalid", reason: "wise_payment_link_invalid" };
  }
  if (!link && !resolveBankDetails(read)) {
    return { status: "missing", reason: "wise_not_configured" };
  }
  return { status: "ready", reason: null };
}

/** The real deposit address for a network, or null when unset. */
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
  const network = CRYPTO_NETWORKS.find((n) => n.id === networkId);
  if (!network) return null;
  for (const envVar of cryptoAddressEnvCandidates(networkId)) {
    const address = read(envVar);
    if (address && isPlausibleCryptoAddress(address)) {
      return {
        asset: network.symbol.toUpperCase(),
        network: network.id,
        address,
        label: read(`${envVar}_LABEL`),
        min_confirmations: network.minConfirmations,
        env_var: envVar,
      };
    }
  }
  return null;
}

/** Configuration status for one crypto network. Statuses only, never values. */
export function cryptoDestinationCheck(
  networkId: string,
  read: DestinationEnvReader = denoEnv,
): CryptoDestinationCheck {
  const network = CRYPTO_NETWORKS.find((n) => n.id === networkId);
  const envVar = cryptoAddressEnvCandidates(networkId)[0] ?? "";
  if (!network) {
    return {
      status: "invalid",
      reason: "unknown_network",
      network: networkId,
      asset: "",
      env_var: envVar,
    };
  }
  const allowedNetworks = parseCsv(read("CRYPTO_ALLOWED_NETWORKS"));
  if (allowedNetworks && !allowedNetworks.includes(network.id)) {
    return {
      status: "missing",
      reason: "network_not_allowed",
      network: network.id,
      asset: network.symbol.toUpperCase(),
      env_var: envVar,
    };
  }
  const allowedAssets = parseCsv(read("CRYPTO_ALLOWED_ASSETS"));
  if (allowedAssets && !allowedAssets.includes(network.symbol.toUpperCase())) {
    return {
      status: "missing",
      reason: "asset_not_allowed",
      network: network.id,
      asset: network.symbol.toUpperCase(),
      env_var: envVar,
    };
  }

  let sawValue = false;
  for (const candidate of cryptoAddressEnvCandidates(networkId)) {
    const value = read(candidate);
    if (!value) continue;
    sawValue = true;
    if (isPlausibleCryptoAddress(value)) {
      return {
        status: "ready",
        reason: null,
        network: network.id,
        asset: network.symbol.toUpperCase(),
        env_var: candidate,
      };
    }
  }
  return {
    status: sawValue ? "invalid" : "missing",
    reason: sawValue ? "crypto_address_invalid" : "crypto_destination_missing",
    network: network.id,
    asset: network.symbol.toUpperCase(),
    env_var: envVar,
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
  testMode = false,
): PaymentConfigurationReport {
  const networks: CryptoNetworkConfiguration[] = CRYPTO_NETWORKS.map((network) => {
    const check = cryptoDestinationCheck(network.id, read);
    return {
      id: network.id,
      asset: network.symbol.toUpperCase(),
      status: testMode ? "ready" : check.status,
    };
  });
  const anyReady = networks.some((n) => n.status === "ready");
  const anyInvalid = networks.some((n) => n.status === "invalid");
  const cryptoStatus: DestinationStatus = anyReady
    ? "ready"
    : anyInvalid
    ? "invalid"
    : "missing";
  const wise = testMode
    ? { status: "ready" as DestinationStatus, reason: null }
    : wiseDestinationCheck(read);
  return { crypto: { status: cryptoStatus, networks }, wise };
}

// ---------------------------------------------------------------------------
// Test placeholders (never real money)
// ---------------------------------------------------------------------------

export function testBankDetails(): BankDetails {
  return {
    holder_name: "TEST HOLDER — DO NOT TRANSFER REAL FUNDS",
    bank_name: TEST_PLACEHOLDER_BANK,
    account_number: "TEST-ACCOUNT-0000",
    routing_number: "TEST-ROUTING-0000",
    swift: "TESTSWIFTXX",
    reference: DEFAULT_TRANSFER_REFERENCE,
  };
}

export function testCryptoAddress(): string {
  return TEST_PLACEHOLDER_WALLET;
}

export function testWiseDestination(): WiseDestination {
  return {
    payment_link: null,
    recipient_name: "TEST HOLDER — DO NOT TRANSFER REAL FUNDS",
    reference_instructions: DEFAULT_TRANSFER_REFERENCE,
    currency: "USD",
    bank: testBankDetails(),
  };
}

export function testCryptoDestination(networkId: string): CryptoDestination {
  const network = CRYPTO_NETWORKS.find((n) => n.id === networkId);
  return {
    asset: network?.symbol.toUpperCase() ?? "TEST",
    network: networkId,
    address: TEST_PLACEHOLDER_WALLET,
    label: "TEST MODE — NO REAL WALLET CONFIGURED",
    min_confirmations: network?.minConfirmations ?? 1,
    env_var: "TEST_PLACEHOLDER",
  };
}
