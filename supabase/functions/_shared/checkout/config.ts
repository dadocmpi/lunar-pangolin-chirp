// ============================================================================
// Checkout configuration — what the configured providers can actually accept.
//
// The browser must never claim a payment method or asset that the backend
// cannot service. This module inspects the Edge Function secrets (presence
// only, never values) and reports which methods are usable, which crypto
// networks have a configured destination address, and a value-free
// configuration status (missing / invalid / ready).
//
// Pure: the env reader is injected, so the Deno tests can exercise every
// configuration combination without Deno.env.
// ============================================================================

import { CRYPTO_NETWORKS, SUPPORTED_CURRENCIES } from "../option_a/plans.ts";
import {
  cryptoDestinationCheck,
  describePaymentConfiguration,
  resolveCryptoDestination,
  resolveWiseDestination,
  wiseDestinationCheck,
} from "../payment-destinations.ts";
import type {
  CheckoutConfig,
  CheckoutCryptoNetwork,
  CheckoutMethodAvailability,
} from "./logic.ts";

export type EnvReader = (name: string) => string | null;

export const STRIPE_PRICE_ENV_VARS = [
  "STRIPE_PRICE_STARTER_USD",
  "STRIPE_PRICE_PROFESSIONAL_USD",
  "STRIPE_PRICE_BUSINESS_USD",
  "STRIPE_PRICE_ENTERPRISE_USD",
] as const;

/** Real Deno env reader (values are only tested for presence). */
export function denoEnvReader(name: string): string | null {
  const value = Deno.env.get(name);
  return value && value.trim().length > 0 ? value.trim() : null;
}

function has(env: EnvReader, name: string): boolean {
  return Boolean(env(name));
}

/**
 * Card payments are available only when Stripe can actually create a session:
 * a secret key, both redirect URLs and every canonical USD Price ID.
 */
export function cardAvailability(env: EnvReader): CheckoutMethodAvailability {
  const ready = has(env, "STRIPE_SECRET_KEY") &&
    has(env, "STRIPE_SUCCESS_URL") &&
    has(env, "STRIPE_CANCEL_URL") &&
    STRIPE_PRICE_ENV_VARS.every((name) => has(env, name));
  return { available: ready, reason: ready ? null : "card_not_configured" };
}

/**
 * Only networks with a real, well-formed destination are offered. Test mode
 * does not change this: a placeholder or testnet address is never a payment
 * instruction, even in test mode. The rest are reported as unconfigured and
 * never shown.
 */
export function cryptoNetworks(env: EnvReader, _testMode: boolean): CheckoutCryptoNetwork[] {
  return CRYPTO_NETWORKS.map((network) => {
    const check = cryptoDestinationCheck(network.id, env);
    const configured = check.status === "ready";
    return {
      id: network.id,
      symbol: network.asset,
      asset: network.asset,
      network: network.network,
      networkLabel: network.network,
      memoSupported: network.memoSupported,
      configured,
      status: check.status,
      label: configured
        ? resolveCryptoDestination(network.id, env)?.label ?? null
        : null,
    };
  });
}

export function cryptoAvailability(
  env: EnvReader,
  testMode: boolean,
): CheckoutMethodAvailability & { networks: CheckoutCryptoNetwork[] } {
  const networks = cryptoNetworks(env, testMode);
  const available = networks.some((n) => n.configured);
  return { available, reason: available ? null : "crypto_not_configured", networks };
}

export function bankAvailability(env: EnvReader, testMode: boolean): CheckoutMethodAvailability {
  const available = testMode
    ? wiseDestinationCheck(env).status === "ready"
    : resolveWiseDestination(env) !== null;
  return { available, reason: available ? null : "bank_not_configured" };
}

/**
 * The single checkout configuration the browser reads. Contains no secret and
 * no user data — only which methods/currencies are usable right now plus a
 * value-free configuration status.
 */
export function checkoutConfigFromEnv(env: EnvReader, testMode: boolean): CheckoutConfig {
  return {
    testMode,
    currency: SUPPORTED_CURRENCIES[0],
    currencies: [...SUPPORTED_CURRENCIES],
    methods: {
      card: cardAvailability(env),
      crypto: cryptoAvailability(env, testMode),
      bank: bankAvailability(env, testMode),
    },
    configuration: describePaymentConfiguration(env, testMode),
  };
}
