// ============================================================================
// useCustomerAccounts — the customer's own account/payment rows.
//
// Reads go straight to Supabase under RLS, scoped to the signed-in user. The
// browser never supplies a user id, an account id, a plan, a price or a status;
// every value comes from a row the database owns. Merging is presentation only
// (`src/lib/accounts.ts`) and cannot invent or mutate a record.
//
// Refresh keeps the previous rows on screen while the new read is in flight, so
// a temporary failure never blanks the dashboard or changes a status locally.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  buildCustomerAccounts,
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

interface RawRows {
  payments: PaymentRowInput[];
  planActivations: PlanActivationInput[];
  accountLinks: AccountLinkInput[];
  services: ServiceRowInput[];
}

const EMPTY_ROWS: RawRows = {
  payments: [],
  planActivations: [],
  accountLinks: [],
  services: [],
};

// Explicit safe columns: no provider hashes, no operator-only reason fields.
const PAYMENT_COLUMNS = [
  "id",
  "user_id",
  "plan_id",
  "plan_name",
  "amount_cents",
  "currency",
  "method",
  "status",
  "status_enum",
  "account_id",
  "metadata",
  "confirmed_at",
  "created_at",
  "updated_at",
].join(", ");

const PLAN_ACTIVATION_COLUMNS = [
  "id",
  "user_id",
  "payment_id",
  "plan_key",
  "plan_name",
  "amount_cents",
  "currency",
  "method",
  "account_id",
  "status",
  "activated_at",
  "suspended_at",
  "disconnected_at",
  "created_at",
  "updated_at",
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
].join(", ");

// The legacy `services` table predates the tracked migrations, so only the
// columns present in the live shape are selected.
const SERVICE_COLUMNS = "id, plan_name, account_id, status, balance, created_at";

export function useCustomerAccounts(integrations?: IntegrationContext): CustomerAccountsState {
  const [rows, setRows] = useState<RawRows>(EMPTY_ROWS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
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

      const [paymentsRes, plansRes, linksRes, servicesRes] = await Promise.all([
        supabase
          .from("pending_payments")
          .select(PAYMENT_COLUMNS)
          .eq("user_id", user.id)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("plan_activations")
          .select(PLAN_ACTIVATION_COLUMNS)
          .eq("user_id", user.id)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("account_activations")
          .select(ACCOUNT_LINK_COLUMNS)
          .eq("user_id", user.id)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("services")
          .select(SERVICE_COLUMNS)
          .eq("user_id", user.id)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
      ]);

      // A missing table or a temporary read failure must not hide the rows that
      // did load. The UI shows a non-destructive "temporary error" notice.
      const failed = [paymentsRes.error, plansRes.error, linksRes.error, servicesRes.error]
        .some(Boolean);
      if (failed) {
        console.error("customer accounts: one or more reads failed");
      }

      if (!mountedRef.current) return;
      // A failed read keeps its previous rows: a temporary error must never
      // downgrade an activated account to "not started" on screen.
      setRows((previous) => ({
        payments: paymentsRes.error
          ? previous.payments
          : (paymentsRes.data as unknown as PaymentRowInput[] | null) ?? [],
        planActivations: plansRes.error
          ? previous.planActivations
          : (plansRes.data as unknown as PlanActivationInput[] | null) ?? [],
        accountLinks: linksRes.error
          ? previous.accountLinks
          : (linksRes.data as unknown as AccountLinkInput[] | null) ?? [],
        services: servicesRes.error
          ? previous.services
          : (servicesRes.data as unknown as ServiceRowInput[] | null) ?? [],
      }));
      setError(failed ? "partial" : null);
      setLastUpdated(new Date().toISOString());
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

  const built = useMemo(
    () => buildCustomerAccounts({
      payments: rows.payments,
      planActivations: rows.planActivations,
      accountLinks: rows.accountLinks,
      services: rows.services,
      integrations: integrations ?? { enabled: true, integrations: [] },
    }),
    // integrationKey captures every field of the context the resolver reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, integrationKey],
  );

  const summary = useMemo(() => summarizeAccounts(built.accounts), [built.accounts]);

  return {
    loading,
    refreshing,
    error,
    accounts: built.accounts,
    payments: built.payments,
    summary,
    refresh,
    lastUpdated,
  };
}

export default useCustomerAccounts;
