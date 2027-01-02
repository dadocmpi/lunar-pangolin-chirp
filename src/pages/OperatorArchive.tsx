// ============================================================================
// OperatorArchive — preview and archive test accounts safely.
//
// Operator-only. The Edge Function re-checks app_metadata.operator, recomputes
// the target set from server rows, refuses non-test records, and writes an
// audit event for every archived row. Nothing is deleted.
// ============================================================================

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import {
  Archive,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { functionsUrl, isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { showError, showSuccess } from "@/utils/toast";
import { cn } from "@/lib/utils";

const ARCHIVE_CONFIRMATION = "ARCHIVE_TEST_ACCOUNTS";

type ArchiveEntity =
  | "pending_payments"
  | "plan_activations"
  | "account_activations"
  | "services";

interface Candidate {
  entity: ArchiveEntity;
  id: string;
  userId: string | null;
  eligible: boolean;
  evidence: string | null;
  label: string | null;
  status: string | null;
  amountCents: number | null;
  currency: string | null;
  createdAt: string | null;
  archivedAt: string | null;
}

const ENTITY_ORDER: ArchiveEntity[] = [
  "pending_payments",
  "plan_activations",
  "account_activations",
  "services",
];

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  // Explicit 4-digit year: "short" can render a 2-digit year, which is
  // ambiguous for an international audience.
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatAmount(cents: number | null, currency: string | null): string {
  if (typeof cents !== "number") return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(cents / 100);
  } catch {
    return `${currency || "USD"} ${(cents / 100).toFixed(2)}`;
  }
}

const OperatorArchive = () => {
  useDocumentMeta("operatorArchive", { noIndex: true });
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Candidate[]>([]);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [userId, setUserId] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const selectedRows = useMemo(
    () => rows.filter((row) => selected.has(`${row.entity}:${row.id}`)),
    [rows, selected],
  );

  const grouped = useMemo(() => {
    const map = new Map<ArchiveEntity, Candidate[]>();
    for (const entity of ENTITY_ORDER) map.set(entity, []);
    for (const row of rows) map.get(row.entity)?.push(row);
    return map;
  }, [rows]);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      setError(t("operatorArchive.readFailed"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setError(t("operatorArchive.unauthorized"));
        return;
      }
      const res = await fetch(functionsUrl("operator-archive"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "preview",
          userId: userId.trim() || undefined,
          includeArchived,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          res.status === 401 || res.status === 403
            ? t("operatorArchive.unauthorized")
            : t("operatorArchive.readFailed"),
        );
        return;
      }
      setRows((json.candidates as Candidate[] | undefined) ?? []);
      setEligibleCount(typeof json.eligibleCount === "number" ? json.eligibleCount : 0);
      setSelected(new Set());
    } catch {
      setError(t("operatorArchive.readFailed"));
    } finally {
      setLoading(false);
    }
  }, [includeArchived, t, userId]);

  useEffect(() => {
    void load();
    // First load only; the operator refreshes explicitly after changing filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (row: Candidate) => {
    if (!row.eligible || row.archivedAt) return;
    const key = `${row.entity}:${row.id}`;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllEligible = () => {
    setSelected(new Set(
      rows
        .filter((row) => row.eligible && !row.archivedAt)
        .map((row) => `${row.entity}:${row.id}`),
    ));
  };

  const archive = async () => {
    if (selectedRows.length === 0) {
      showError(t("operatorArchive.invalidSelection"));
      return;
    }
    if (confirmation.trim() !== ARCHIVE_CONFIRMATION) {
      showError(t("operatorArchive.confirmationRequired"));
      return;
    }
    if (!reason.trim()) {
      showError(t("operatorArchive.reasonRequired"));
      return;
    }

    const selection: Record<string, string[]> = {};
    for (const row of selectedRows) {
      selection[row.entity] = [...(selection[row.entity] ?? []), row.id];
    }

    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        showError(t("operatorArchive.unauthorized"));
        return;
      }
      const res = await fetch(functionsUrl("operator-archive"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "archive",
          confirmation: confirmation.trim(),
          reason: reason.trim(),
          ...selection,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const key = json?.error === "not_test_record"
          ? "operatorArchive.notTest"
          : json?.error === "too_many_records"
            ? "operatorArchive.tooMany"
            : json?.error === "confirmation_required"
              ? "operatorArchive.confirmationRequired"
              : json?.error === "reason_required"
                ? "operatorArchive.reasonRequired"
                : "operatorArchive.error";
        showError(t(key));
        return;
      }
      showSuccess(t("operatorArchive.success", { count: json.archived_count ?? 0 }));
      setReason("");
      setConfirmation("");
      await load();
    } catch {
      showError(t("operatorArchive.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05070A] text-white">
      <Navbar />
      <div className="container mx-auto px-4 pb-20 pt-[140px] md:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="t-label flex items-center gap-2 font-black uppercase tracking-[0.3em] text-[#C5A059]">
              <ShieldAlert size={14} aria-hidden="true" />
              {t("operatorArchive.eyebrow")}
            </p>
            <h1 className="t-hero mt-2 font-black uppercase tracking-tighter">
              {t("operatorArchive.title")}
            </h1>
            <p className="t-label mt-2 max-w-3xl uppercase leading-relaxed tracking-widest text-slate-400">
              {t("operatorArchive.subtitle")}
            </p>
          </div>
          <Button
            onClick={load}
            className="t-label h-11 rounded-none bg-white/10 px-5 font-black uppercase tracking-widest text-white hover:bg-white/20"
          >
            <RefreshCw size={14} className="me-2" aria-hidden="true" />
            {t("operatorArchive.refresh")}
          </Button>
        </div>

        <div className="mb-6 grid gap-3 border border-yellow-500/25 bg-yellow-500/[0.06] p-4 text-yellow-200 sm:grid-cols-[1fr_auto] sm:items-end">
          <p className="t-label uppercase leading-relaxed tracking-widest">
            {t("operatorArchive.warning")}
          </p>
          <Link
            to="/operator/payments"
            className="t-label inline-flex h-11 items-center justify-center gap-2 border border-white/15 px-4 font-black uppercase tracking-widest text-white hover:bg-white/5"
          >
            {t("operatorArchive.viewPayments")}
            <ExternalLink size={13} aria-hidden="true" />
          </Link>
        </div>

        <div className="mb-6 grid gap-4 border border-white/10 bg-[#0A0E15] p-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-end">
          <label className="space-y-1">
            <span className="t-label block font-black uppercase tracking-widest text-slate-400">
              {t("operatorArchive.userIdLabel")}
            </span>
            <Input
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              placeholder={t("operatorArchive.userIdPlaceholder")}
              className="t-small h-11 rounded-none border-white/10 bg-white/5 font-mono text-white"
            />
          </label>
          <label className="t-label flex h-11 items-center gap-2 font-bold uppercase tracking-widest text-slate-300">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(event) => setIncludeArchived(event.target.checked)}
              className="h-4 w-4 accent-[#C5A059]"
            />
            {t("operatorArchive.includeArchived")}
          </label>
          <Button
            onClick={load}
            className="t-label h-11 rounded-none bg-[#C5A059] px-5 font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            {t("operatorArchive.preview")}
          </Button>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <span className="t-label font-bold uppercase tracking-widest text-slate-400">
            {t("operatorArchive.eligibleCount", { count: eligibleCount })}
          </span>
          <Button
            type="button"
            variant="outline"
            onClick={selectAllEligible}
            className="t-label h-11 rounded-none border-white/15 bg-transparent px-4 font-black uppercase tracking-widest text-slate-200 hover:bg-white/5"
          >
            {t("operatorArchive.selectAll")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setSelected(new Set())}
            className="t-label h-11 rounded-none border-white/15 bg-transparent px-4 font-black uppercase tracking-widest text-slate-200 hover:bg-white/5"
          >
            {t("operatorArchive.clear")}
          </Button>
          <span className="t-label font-bold uppercase tracking-widest text-[#E4C980]">
            {t("operatorArchive.selectedCount", { count: selectedRows.length })}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="animate-spin text-[#C5A059]" size={32} aria-hidden="true" />
          </div>
        ) : error ? (
          <div className="border border-red-500/25 bg-red-500/[0.06] p-8 text-center text-red-300">
            <p className="t-label uppercase tracking-widest">{error}</p>
            <Button
              onClick={load}
              className="t-label mt-5 h-11 rounded-none bg-white/10 px-5 font-black uppercase tracking-widest text-white hover:bg-white/20"
            >
              <RefreshCw size={14} className="me-2" aria-hidden="true" />
              {t("operatorArchive.refresh")}
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="border border-dashed border-white/10 p-10 text-center text-slate-400">
            <Archive className="mx-auto" size={36} aria-hidden="true" />
            <p className="t-label mt-4 uppercase tracking-widest">
              {t("operatorArchive.empty")}
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {ENTITY_ORDER.map((entity) => {
              const items = grouped.get(entity) ?? [];
              if (items.length === 0) return null;
              return (
                <section key={entity} aria-labelledby={`archive-${entity}`}>
                  <h2 id={`archive-${entity}`} className="t-section mb-3 font-black uppercase tracking-[0.25em] text-[#C5A059]">
                    {t(`operatorArchive.entity.${entity}`)}
                  </h2>
                  <ul className="divide-y divide-white/5 border border-white/10">
                    {items.map((row) => {
                      const key = `${row.entity}:${row.id}`;
                      const checked = selected.has(key);
                      const disabled = !row.eligible || Boolean(row.archivedAt);
                      return (
                        <li key={key} className={cn("grid gap-3 p-4 md:grid-cols-[auto_minmax(0,1fr)_auto_auto] md:items-center", row.archivedAt && "opacity-60")}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggle(row)}
                            aria-label={t("operatorArchive.selectRecord", { id: row.id })}
                            className="h-4 w-4 accent-[#C5A059]"
                          />
                          <div className="min-w-0">
                            <p className="t-body truncate font-bold text-white">
                              {row.label ?? t("operatorArchive.unknownLabel")}
                            </p>
                            <p className="t-body mt-1 break-all font-mono text-slate-400">
                              {row.id}
                            </p>
                            <p className="t-body mt-1 break-all font-mono text-slate-400">
                              {t("operatorArchive.user")}: {row.userId ?? "—"}
                            </p>
                          </div>
                          <div className="t-label uppercase tracking-widest text-slate-400">
                            <p>{row.status ?? "—"}</p>
                            <p className="mt-1 text-slate-400">{formatDateTime(row.createdAt)}</p>
                            {row.amountCents !== null && (
                              <p className="mt-1 text-[#E4C980]">{formatAmount(row.amountCents, row.currency)}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className={cn(
                              "t-label inline-flex items-center gap-1 border px-2 py-1 font-black uppercase tracking-widest",
                              row.eligible
                                ? "border-emerald-500/30 text-emerald-300"
                                : "border-yellow-500/30 text-yellow-300",
                            )}>
                              {row.eligible ? <CheckCircle2 size={11} aria-hidden="true" /> : <ShieldAlert size={11} aria-hidden="true" />}
                              {row.eligible
                                ? t(`operatorArchive.evidence.${row.evidence ?? "unknown"}`)
                                : t("operatorArchive.noEvidence")}
                            </span>
                            {row.archivedAt && (
                              <span className="t-label border border-white/15 px-2 py-1 font-black uppercase tracking-widest text-slate-400">
                                {t("operatorArchive.archived")}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        <div className="mt-10 border border-white/10 bg-[#0A0E15] p-5">
          <h2 className="t-section font-black uppercase tracking-[0.25em] text-white">
            {t("operatorArchive.confirmTitle")}
          </h2>
          <p className="t-body mt-2 leading-relaxed text-slate-400">
            {t("operatorArchive.confirmBody", { count: selectedRows.length })}
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="space-y-1">
              <span className="t-label block font-black uppercase tracking-widest text-slate-400">
                {t("operatorArchive.reasonLabel")}
              </span>
              <Input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t("operatorArchive.reasonPlaceholder")}
                maxLength={200}
                className="t-small h-11 rounded-none border-white/10 bg-white/5 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="t-label block font-black uppercase tracking-widest text-slate-400">
                {t("operatorArchive.confirmationLabel", { value: ARCHIVE_CONFIRMATION })}
              </span>
              <Input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={ARCHIVE_CONFIRMATION}
                className="t-small h-11 rounded-none border-white/10 bg-white/5 font-mono text-white"
              />
            </label>
          </div>
          <Button
            onClick={archive}
            disabled={busy || selectedRows.length === 0}
            className="t-label mt-5 h-11 rounded-none bg-red-600 px-5 font-black uppercase tracking-widest text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? <Loader2 size={14} className="me-2 animate-spin" aria-hidden="true" />
              : <Archive size={14} className="me-2" aria-hidden="true" />}
            {t("operatorArchive.archiveSelected", { count: selectedRows.length })}
          </Button>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default OperatorArchive;
