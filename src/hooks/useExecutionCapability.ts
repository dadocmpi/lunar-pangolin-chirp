// ============================================================================
// useExecutionCapability — the server's execution kill switch, fail-closed.
//
// Reads the `execution` block from the account-link Edge Function. Any error,
// timeout or missing field resolves to EXECUTION_DISABLED, so the UI can never
// advertise order placement, copy trading, payouts or live trading that the
// server has not explicitly enabled and implemented.
// ============================================================================

import { useEffect, useState } from "react";
import { functionsUrl, isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { EXECUTION_DISABLED, type ExecutionCapability } from "@/lib/accounts";

export interface ExecutionCapabilityState {
  capability: ExecutionCapability;
  loading: boolean;
  /** True when the server answered; false when the status could not be read. */
  available: boolean;
}

export function useExecutionCapability(enabled = true): ExecutionCapabilityState {
  const [state, setState] = useState<ExecutionCapabilityState>({
    capability: EXECUTION_DISABLED,
    loading: enabled,
    available: false,
  });

  useEffect(() => {
    let cancelled = false;
    if (!enabled || !isSupabaseConfigured()) {
      setState({ capability: EXECUTION_DISABLED, loading: false, available: false });
      return undefined;
    }

    const load = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          if (!cancelled) {
            setState({ capability: EXECUTION_DISABLED, loading: false, available: false });
          }
          return;
        }
        const res = await fetch(functionsUrl("account-link"), {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setState({ capability: EXECUTION_DISABLED, loading: false, available: false });
          }
          return;
        }
        const json = await res.json().catch(() => null);
        const execution = json && typeof json === "object"
          ? (json as { execution?: { enabled?: unknown; implemented?: unknown } }).execution
          : null;
        if (!cancelled) {
          setState({
            capability: {
              enabled: execution?.enabled === true,
              implemented: execution?.implemented === true,
            },
            loading: false,
            available: true,
          });
        }
      } catch {
        if (!cancelled) {
          setState({ capability: EXECUTION_DISABLED, loading: false, available: false });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return state;
}

export default useExecutionCapability;
