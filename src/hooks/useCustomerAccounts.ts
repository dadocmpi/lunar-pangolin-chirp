// ============================================================================
// useCustomerAccounts — the customer's own account/service rows.
//
// Primary path: the server-authoritative `customer-accounts` Edge Function,
// which derives the user from the JWT and projects one record per account.
//
// Fallback path (function not deployed / transient failure): the same shared
// projection run over the caller's own rows read under RLS. Both paths use
// `_shared/accounts/projection.ts`, so a payment attempt can never become an
// account card and duplicate attempts always collapse.
//
// The browser never supplies a user id, an account id, a plan, a price or a
// status. Refresh keeps the previous rows on screen while the new read is in
// flight, so a temporary failure never blanks the dashboard.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  buildLifecycle,
  projectCustomerAccounts,
  resolveIntegrationStatus,
  resolveNextAction,
  summarizeAccounts,
  type AccountLinkInput,
  type CustomerAccount,
  type IntegrationContext,
  type PaymentHistoryItem,
  type PaymentRowInput,
  type PlanActivationInput,
  type ServiceRowInput,
} from "@/lib/accounts";

export interface CustomerAccountsState {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  accounts: CustomerAccount[];
  payments: PaymentHistoryItem[];
  summary: ReturnType<typeof summarizeAccounts>;
  refresh: () => Promise<void>;
  lastUpdated: string | null;
}

interface Projected {
  accounts: CustomerAccount[];
  payments: PaymentHistoryItem[];
  generatedAt: string | null;
}

// Explicit safe columns: no provider hashes, no operator-only reason fields.
const PAYMENT_COLUMNS = [
  "id",
  "plan_id",
  "plan_name",
  "amount_cents",
  "currency",
  "method",
  "status",
  "status_enum",
  "metadata",
  "confirmed_at",
  "created_at",
  "updated_at",
  "archived_at",
].join(", ");

const PLAN_ACTIVATION_COLUMNS = [
  "id",
  "payment_id",
  "plan_key",
  "plan_name",
  "amount_cents",
  "currency",
  "method",
  "account_id",
  "status",
  "source",
  "activated_at",
  "suspended_at",
  "disconnected_at",
  "created_at",
  "updated_at",
  "archived_at",
].join(", ");

const ACCOUNT_LINK_COLUMNS = [
  "id",
  "payment_id",
  "firm",
  "plan_name",
  "status",
  "submitted_at",
  "reviewed_at",
  "connected_at",
  "suspended_at",
  "disconnected_at",
  "created_at",
  "updated_at",
  "archived_at",
].join(", ");

// The legacy `services` table predates the tracked migrations, so only the
// columns present in the live shape are selected.
const SERVICE_COLUMNS =
  "id, plan_id, plan_name, account_id, status, balance, activated, is_test, source_payment_id, created_at, archived_at";

function applyIntegration(accounts: CustomerAccount[], integrations: IntegrationContext): CustomerAccount[] {
  const integrationStatus = resolveIntegrationStatus(integrations);
  return accounts.map((account) => {
    const withIntegration: CustomerAccount = { ...account, integrationStatus };
    return {
      ...withIntegration,
      nextAction: resolveNextAction(withIntegration),
      lifecycle: buildLifecycle(withIntegration),
    };
  });
}

async function readFromServer(): Promise<Projected | null> {
  const { data, error } = await supabase.functions.invoke("customer-accounts", { method: "GET" });
  if (error) return null;
  const payload = data as {
    ok?: boolean;
    accounts?: CustomerAccount[];
    payments?: PaymentHistoryItem[];
    generatedAt?: string;
  } | null;
  if (!payload?.ok || !Array.isArray(payload.accounts)) return null;
  return {
    accounts: payload.accounts,
    payments: Array.isArray(payload.payments) ? payload.payments : [],
    generatedAt: payload.generatedAt ?? null,
  };
}

async function readFromClient(userId: string): Promise<Projected> {
  const [paymentsRes, plansRes, linksRes, servicesRes] = await Promise.all([
    supabase
      .from("pending_payments")
      .select(PAYMENT_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("plan_activations")
      .select(PLAN_ACTIVATION_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("account_activations")
      .select(ACCOUNT_LINK_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("services")
      .select(SERVICE_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
  ]);

  // A partial read keeps the dimensions that did load. Only a total failure is
  // an error, so a transient issue never renders as "no accounts".
  if (paymentsRes.error && plansRes.error && linksRes.error && servicesRes.error) {
    throw new Error("read_failed");
  }

  const result = projectCustomerAccounts({
    payments: (paymentsRes.data as unknown as PaymentRowInput[] | null) ?? [],
    planActivations: (plansRes.data as unknown as PlanActivationInput[] | null) ?? [],
    accountLinks: (linksRes.data as unknown as AccountLinkInput[] | null) ?? [],
    services: (servicesRes.data as unknown as ServiceRowInput[] | null) ?? [],
    integrations: { enabled: true, integrations: [] },
  });
  return { accounts: result.accounts, payments: result.payments, generatedAt: null };
}

export function useCustomerAccounts(integrations?: IntegrationContext): CustomerAccountsState {
  const [projected, setProjected] = useState<Projected>({ accounts: [], payments: [], generatedAt: null });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (initial: boolean) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError(null);

    if (!isSupabaseConfigured()) {
      if (mountedRef.current) {
        setError("unavailable");
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (mountedRef.current) {
          setError("unauthorized");
          setLoading(false);
          setRefreshing(false);
        }
        return;
      }

      let next: Projected | null = null;
      try {
        next = await readFromServer();
      } catch {
        next = null;
      }
      if (!next) {
        next = await readFromClient(user.id);
      }

      if (!mountedRef.current) return;
      setProjected(next);
      setError(null);
    } catch {
      if (mountedRef.current) setError("unavailable");
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(false);
  }, [load]);

  const integrationKey = [
    integrations?.enabled ? "1" : "0",
    integrations?.loading ? "1" : "0",
    integrations?.error ? "1" : "0",
    (integrations?.integrations ?? []).map((row) => `${row.id}:${row.status ?? ""}`).join("|"),
  ].join(":");

  const accounts = useMemo(
    () => applyIntegration(projected.accounts, integrations ?? { enabled: true, integrations: [] }),
    // integrationKey captures every field of the context the resolver reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projected.accounts, integrationKey],
  );

  const summary = useMemo(() => summarizeAccounts(accounts), [accounts]);

  return {
    loading,
    refreshing,
    error,
    accounts,
    payments: projected.payments,
    summary,
    refresh,
    lastUpdated: projected.generatedAt,
  };
}

export default useCustomerAccounts;
