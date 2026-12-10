// ============================================================================
// Canonical crypto asset/network registry.
//
// This is the SINGLE server-side description of every crypto asset/network
// pair Braxel can accept. It carries:
//   * the asset ticker (BTC, USDT, ETH, ...);
//   * the canonical network id stored on a payment row (BTC, TRC20, ...);
//   * a human-readable network label used in the UI (Bitcoin, TRC20, ...);
//   * the exact Edge Function secret that supplies the destination address;
//   * the address family used to validate a configured destination;
//   * the default confirmation count used by the automated verifier.
//
// The UI must never build a label from `asset + network id` (that produced the
// meaningless "BTC · BTC"). It uses `asset · networkLabel` instead.
//
// Nothing here is a destination value. Addresses come only from Edge Function
// secrets and are validated per network before they are ever exposed.
// ============================================================================

export type CryptoAddressKind = "bitcoin" | "tron" | "evm" | "solana";

export interface CryptoNetworkDefinition {
  /** Canonical network id stored on a payment row (e.g. BTC, TRC20, USDT_ETH). */
  id: string;
  /** Asset ticker (e.g. BTC, USDT, ETH, USDC). */
  asset: string;
  /** Legacy alias for the asset ticker. Kept for callers that read `symbol`. */
  symbol: string;
  /** Human-readable network name shown to the customer (e.g. Bitcoin). */
  network: string;
  /** Alias for `network`, used by the checkout view models. */
  networkLabel: string;
  /** Canonical secret name: CRYPTO_DESTINATION_<ASSET>_<NETWORK>. */
  addressEnv: string;
  /** Older secret name accepted as a fallback, or null. */
  legacyAddressEnv: string | null;
  /** Extra ids accepted on input and normalised to `id`. */
  aliases: readonly string[];
  /** Default confirmations for the automated verifier. Not a UI policy. */
  minConfirmations: number;
  /** True only when the network uses a memo/tag for deposits. */
  memoSupported: boolean;
  /** Address family used for per-network validation. */
  addressKind: CryptoAddressKind;
}

export const CRYPTO_NETWORKS = [
  {
    id: "BTC",
    asset: "BTC",
    symbol: "BTC",
    network: "Bitcoin",
    networkLabel: "Bitcoin",
    addressEnv: "CRYPTO_DESTINATION_BTC_BITCOIN",
    legacyAddressEnv: "CRYPTO_DESTINATION_BTC",
    aliases: [],
    minConfirmations: 1,
    memoSupported: false,
    addressKind: "bitcoin",
  },
  {
    id: "TRC20",
    asset: "USDT",
    symbol: "USDT",
    network: "TRC20",
    networkLabel: "TRC20",
    addressEnv: "CRYPTO_DESTINATION_USDT_TRC20",
    legacyAddressEnv: "CRYPTO_DESTINATION_TRC20",
    aliases: [],
    minConfirmations: 1,
    memoSupported: false,
    addressKind: "tron",
  },
  {
    id: "USDT_ETH",
    asset: "USDT",
    symbol: "USDT",
    network: "Ethereum",
    networkLabel: "Ethereum",
    addressEnv: "CRYPTO_DESTINATION_USDT_ETHEREUM",
    legacyAddressEnv: null,
    aliases: ["USDT_ETHEREUM"],
    minConfirmations: 12,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "ETH",
    asset: "ETH",
    symbol: "ETH",
    network: "Ethereum",
    networkLabel: "Ethereum",
    addressEnv: "CRYPTO_DESTINATION_ETH_ETHEREUM",
    legacyAddressEnv: "CRYPTO_DESTINATION_ETH",
    aliases: ["ETHEREUM"],
    minConfirmations: 12,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "POLYGON",
    asset: "USDC",
    symbol: "USDC",
    network: "Polygon",
    networkLabel: "Polygon",
    addressEnv: "CRYPTO_DESTINATION_USDC_POLYGON",
    legacyAddressEnv: "CRYPTO_DESTINATION_POLYGON",
    aliases: ["MATIC"],
    minConfirmations: 64,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "POL_POLYGON",
    asset: "POL",
    symbol: "POL",
    network: "Polygon",
    networkLabel: "Polygon",
    addressEnv: "CRYPTO_DESTINATION_POL_POLYGON",
    legacyAddressEnv: null,
    aliases: ["POL"],
    minConfirmations: 64,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "BNB",
    asset: "BNB",
    symbol: "BNB",
    network: "BNB Smart Chain",
    networkLabel: "BNB Smart Chain",
    addressEnv: "CRYPTO_DESTINATION_BNB_BSC",
    legacyAddressEnv: "CRYPTO_DESTINATION_BNB",
    aliases: ["BSC"],
    minConfirmations: 15,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "LINEA",
    asset: "ETH",
    symbol: "ETH",
    network: "Linea",
    networkLabel: "Linea",
    addressEnv: "CRYPTO_DESTINATION_ETH_LINEA",
    legacyAddressEnv: null,
    aliases: [],
    minConfirmations: 12,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "BASE",
    asset: "ETH",
    symbol: "ETH",
    network: "Base",
    networkLabel: "Base",
    addressEnv: "CRYPTO_DESTINATION_ETH_BASE",
    legacyAddressEnv: null,
    aliases: [],
    minConfirmations: 12,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "ARBITRUM",
    asset: "ETH",
    symbol: "ETH",
    network: "Arbitrum",
    networkLabel: "Arbitrum",
    addressEnv: "CRYPTO_DESTINATION_ETH_ARBITRUM",
    legacyAddressEnv: null,
    aliases: [],
    minConfirmations: 12,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "MONAD",
    asset: "MON",
    symbol: "MON",
    network: "Monad",
    networkLabel: "Monad",
    addressEnv: "CRYPTO_DESTINATION_MON_MONAD",
    legacyAddressEnv: null,
    aliases: [],
    minConfirmations: 12,
    memoSupported: false,
    addressKind: "evm",
  },
  {
    id: "SOL",
    asset: "SOL",
    symbol: "SOL",
    network: "Solana",
    networkLabel: "Solana",
    addressEnv: "CRYPTO_DESTINATION_SOL_SOLANA",
    legacyAddressEnv: "CRYPTO_DESTINATION_SOL",
    aliases: [],
    minConfirmations: 32,
    memoSupported: false,
    addressKind: "solana",
  },
] as const satisfies readonly CryptoNetworkDefinition[];

export type CryptoNetworkId = (typeof CRYPTO_NETWORKS)[number]["id"];

/** Test-only placeholders. Never a real destination, never returned by a function. */
export const TEST_PLACEHOLDER_WALLET =
  "tb1qtesttesttesttesttesttesttesttesttesttest";
export const TEST_PLACEHOLDER_BANK = "TEST-BANK-ROUTING-NOT-CONFIGURED";

export function findCryptoNetwork(id: unknown): CryptoNetworkDefinition | null {
  if (typeof id !== "string") return null;
  const key = id.trim().toUpperCase();
  if (!key) return null;
  return (
    CRYPTO_NETWORKS.find(
      (network) => network.id === key || (network.aliases as readonly string[]).includes(key),
    ) ?? null
  );
}

export function getCryptoNetwork(id: unknown): CryptoNetworkDefinition {
  const found = findCryptoNetwork(id);
  if (!found) throw new Error("invalid_network");
  return found;
}

/** Secret names to try for a network, canonical first. */
export function cryptoAddressEnvCandidates(networkId: string): string[] {
  const network = findCryptoNetwork(networkId);
  if (!network) return [];
  const names = [network.addressEnv];
  if (network.legacyAddressEnv && network.legacyAddressEnv !== network.addressEnv) {
    names.push(network.legacyAddressEnv);
  }
  return names;
}

function envToken(network: CryptoNetworkDefinition): string {
  return network.network.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
}

/** `CRYPTO_REQUIRED_CONFIRMATIONS_<PAIR>` then the legacy network form. */
export function requiredConfirmationsEnvCandidates(networkId: string): string[] {
  const network = findCryptoNetwork(networkId);
  if (!network) return [];
  const pair = `${network.asset}_${envToken(network)}`;
  const legacy = envToken(network);
  return [`CRYPTO_REQUIRED_CONFIRMATIONS_${pair}`, `CRYPTO_REQUIRED_CONFIRMATIONS_${legacy}`];
}

export function destinationMemoEnv(networkId: string): string | null {
  const network = findCryptoNetwork(networkId);
  if (!network) return null;
  return `${network.addressEnv}_MEMO`;
}

export function destinationLabelEnv(networkId: string): string | null {
  const network = findCryptoNetwork(networkId);
  if (!network) return null;
  return `${network.addressEnv}_LABEL`;
}

export function destinationVerificationEnvCandidates(networkId: string): string[] {
  const network = findCryptoNetwork(networkId);
  if (!network) return [];
  return [
    `${network.addressEnv}_VERIFICATION`,
    `CRYPTO_VERIFICATION_INSTRUCTIONS_${network.asset}_${envToken(network)}`,
    "CRYPTO_VERIFICATION_INSTRUCTIONS",
  ];
}

// ---------------------------------------------------------------------------
// Address validation
// ---------------------------------------------------------------------------

const EVM_RE = /^0x[0-9a-fA-F]{40}$/;
const TRON_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
const BITCOIN_BECH32_RE = /^bc1[02-9ac-hj-np-z]{11,87}$/;
const BITCOIN_BASE58_RE = /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/;
const SOLANA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/**
 * Rejects obvious placeholders, testnet addresses and documentation strings.
 * A value that matches a marker is never shown to a customer.
 */
export function isPlaceholderCryptoAddress(address: string): boolean {
  const value = address.trim();
  if (!value) return true;
  if (value === TEST_PLACEHOLDER_WALLET) return true;
  if (/^(tb1|bcrt1)/i.test(value)) return true;
  if (/^0x0{40}$/i.test(value)) return true;
  return /(example|placeholder|sample|dummy|fake|changeme|change-me|yourwallet|wallethere|notconfigured|not-configured|testtest)/i
    .test(value);
}

export function validateAddressForKind(kind: CryptoAddressKind, address: string): boolean {
  const value = address.trim();
  if (!value) return false;
  switch (kind) {
    case "bitcoin":
      return BITCOIN_BECH32_RE.test(value) || BITCOIN_BASE58_RE.test(value);
    case "tron":
      return TRON_RE.test(value);
    case "evm":
      return EVM_RE.test(value);
    case "solana":
      return SOLANA_RE.test(value);
    default:
      return false;
  }
}

export type CryptoAddressValidation =
  | { ok: true; reason: null }
  | {
    ok: false;
    reason: "unsupported_network" | "crypto_address_placeholder" | "crypto_address_invalid";
  };

/**
 * Validate a destination against its network. This is the only validation the
 * server trusts; the browser never decides whether an address is usable.
 */
export function validateCryptoAddress(
  networkId: unknown,
  address: unknown,
): CryptoAddressValidation {
  const network = findCryptoNetwork(networkId);
  if (!network) return { ok: false, reason: "unsupported_network" };
  if (typeof address !== "string") return { ok: false, reason: "crypto_address_invalid" };
  if (isPlaceholderCryptoAddress(address)) {
    return { ok: false, reason: "crypto_address_placeholder" };
  }
  if (!validateAddressForKind(network.addressKind, address)) {
    return { ok: false, reason: "crypto_address_invalid" };
  }
  return { ok: true, reason: null };
}
