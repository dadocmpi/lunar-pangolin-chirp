"use client";

import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  Loader2,
  ShieldOff,
  Unplug,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PHASE1 } from "@/content/phase1";
import { PLAN_PRICING } from "@/lib/plans";
import type { PaymentStatusResponse } from "@/hooks/usePaymentStatus";
import {
  connectionStatusKey,
  modeKey,
  permissionKey,
  type ProviderOnboarding,
  type ProviderRecord,
} from "@/lib/providers";

type DisconnectResult = Promise<string | null>;

interface Props {
  onboarding: ProviderOnboarding | null;
  provider: ProviderRecord | null;
  loading: boolean;
  error: boolean;
  unavailable: boolean;
  paymentStatus: PaymentStatusResponse | null;
  onDisconnect: () => DisconnectResult;
  className?: string;
}

const AVAILABLE_BY_MODE: Record<string, string[]> = {
  disabled: [],
  signals_only: ["signals"],
  demo: ["read_account", "read_fills", "read_performance"],
  read_only: ["read_account", "read_fills", "read_performance", "read_positions"],
};

const DISABLED_FEATURES = [
  "providerOnboarding.disabledFeatures.liveExecution",
  "providerOnboarding.disabledFeatures.orderPlacement",
  "providerOnboarding.disabledFeatures.authorizedAutomation",
  "providerOnboarding.disabledFeatures.withdrawals",
];

const formatDate = (value: string | null): string | null => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
};

const ProviderPanel = ({
  onboarding,
  provider,
  loading,
  error,
  unavailable,
  paymentStatus,
  onDisconnect,
  className,
}: Props) => {
  const { t } = useTranslation();
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);

  const status = onboarding?.status ?? "not_connected";
  const mode = onboarding?.mode ?? "disabled";
  const permissions = onboarding?.grantedPermissions ?? [];
  const available = AVAILABLE_BY_MODE[mode] ?? [];
  const planName = onboarding?.planId ? PLAN_PRICING[onboarding.planId]?.name ?? onboarding.planId : null;
  const lifecycle = paymentStatus?.lifecycle ?? null;
  const lastSync = formatDate(onboarding?.lastSyncAt ?? null);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setDisconnectError(null);
    const result = await onDisconnect();
    setDisconnecting(false);
    if (result) setDisconnectError(result);
  };

  return (
    <section className={cn("space-y-6", className)} aria-labelledby="provider-panel-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            {t("providerOnboarding.eyebrow")}
          </span>
          <h2 id="provider-panel-title" className="mt-2 text-xl font-black uppercase tracking-tight text-white">
            {t("providerOnboarding.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
            {t("providerOnboarding.subtitle")}
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="h-10 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
        >
          <Link to="/onboarding">
            <Link2 size={14} aria-hidden="true" />
            {t("providerOnboarding.manage")}
          </Link>
        </Button>
      </div>

      <div className="flex items-start gap-4 border border-[#C5A059]/25 bg-[#C5A059]/5 p-5">
        <AlertTriangle className="shrink-0 text-[#C5A059]" size={18} aria-hidden="true" />
        <p className="text-[11px] leading-relaxed text-slate-300">{PHASE1.externalProviderNotice}</p>
      </div>

      {loading && (
        <div className="flex items-center gap-3 border border-white/[0.06] bg-[#0A0E15] p-6 text-[11px] text-slate-400">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          {t("providerOnboarding.loading")}
        </div>
      )}

      {!loading && (error || unavailable) && (
        <div className="flex items-start gap-3 border border-yellow-900/30 bg-yellow-950/10 p-6" role="status">
          <ShieldOff className="shrink-0 text-yellow-600" size={18} aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-slate-300">
            {unavailable ? t("providerOnboarding.unavailable") : t("providerOnboarding.loadError")}
          </p>
        </div>
      )}

      {!loading && !error && !unavailable && !onboarding && (
        <div className="border border-white/[0.06] bg-[#0A0E15] p-8 text-center">
          <p className="text-[12px] text-slate-300">{t("providerOnboarding.noProvider")}</p>
          <Button asChild className="mt-4 h-10 rounded-none bg-[#C5A059] px-5 text-[9px] font-black uppercase tracking-widest text-black hover:bg-[#D6B874]">
            <Link to="/onboarding">{t("providerOnboarding.chooseProvider")}</Link>
          </Button>
        </div>
      )}

      {!loading && !unavailable && onboarding && (
        <div className="grid grid-cols-1 gap-px border border-white/[0.06] bg-white/[0.06] lg:grid-cols-3">
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.provider")}</p>
            <p className="mt-2 text-[15px] font-bold text-white">{provider?.name ?? onboarding.providerName}</p>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{t("providerOnboarding.braxelNotProvider")}</p>
          </div>
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.status")}</p>
            <p className="mt-2 text-[13px] font-bold text-white">{t(connectionStatusKey(onboarding.status))}</p>
          </div>
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.modeLabel")}</p>
            <p className="mt-2 text-[13px] font-bold text-white">{t(modeKey(onboarding.mode))}</p>
            <p className="mt-1 text-[10px] text-red-400">{t("providerOnboarding.liveDisabled")}</p>
          </div>

          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.permissions")}</p>
            {permissions.length === 0 ? (
              <p className="mt-2 text-[11px] text-slate-400">{t("providerOnboarding.noneGranted")}</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {permissions.map((permission) => (
                  <li key={permission} className="flex items-center gap-2 text-[11px] text-slate-300">
                    <CheckCircle2 size={12} className="text-emerald-400" aria-hidden="true" />
                    {t(permissionKey(permission))}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.lastSync")}</p>
            <p className="mt-2 text-[12px] font-bold text-white">
              {lastSync ?? t("providerOnboarding.neverSynced")}
            </p>
          </div>
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.subscription")}</p>
            <p className="mt-2 text-[12px] font-bold text-white">
              {planName ?? t("providerOnboarding.noSubscription")}
            </p>
            {lifecycle && <p className="mt-1 text-[10px] uppercase tracking-widest text-[#C5A059]">{lifecycle.replace(/_/g, " ")}</p>}
          </div>

          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.availableFeatures")}</p>
            {available.length === 0 ? (
              <p className="mt-2 text-[11px] text-slate-400">{t("providerOnboarding.noAvailableFeatures")}</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {available.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-[11px] text-slate-300">
                    <CheckCircle2 size={12} className="text-emerald-400" aria-hidden="true" />
                    {t(permissionKey(feature))}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.disabledFeaturesTitle")}</p>
            <ul className="mt-2 space-y-1">
              {DISABLED_FEATURES.map((key) => (
                <li key={key} className="flex items-center gap-2 text-[11px] text-slate-400">
                  <XCircle size={12} className="text-red-400" aria-hidden="true" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-[#0A0E15] p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">{t("providerOnboarding.revokeTitle")}</p>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">{t("providerOnboarding.revokeHint")}</p>
            <Button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="mt-3 h-9 rounded-none border border-red-900/40 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-red-300 hover:bg-red-950/30"
            >
              {disconnecting
                ? <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                : <Unplug size={13} aria-hidden="true" />}
              {t("providerOnboarding.disconnect")}
            </Button>
            {disconnectError && <p className="mt-2 text-[10px] text-red-400">{t("providerOnboarding.disconnectFailed")}</p>}
          </div>
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-slate-500">{t("providerOnboarding.noFakeData")}</p>
    </section>
  );
};

export default ProviderPanel;
