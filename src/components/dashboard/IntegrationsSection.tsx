"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plug,
  RefreshCw,
  ShieldOff,
  Unplug,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import AccountStatusBadge from "./AccountStatusBadge";
import TradovateConnectPanel from "@/components/TradovateConnectPanel";
import {
  integrationStatusLabelKey,
  integrationStatusTone,
  resolveIntegrationStatus,
  type IntegrationRowInput,
} from "@/lib/accounts";
import type { ExecutionCapabilityState } from "@/hooks/useExecutionCapability";

interface TradovateConnectionLike {
  enabled: boolean;
  mode?: 'disabled' | 'demo' | 'read_only';
  loading: boolean;
  connected: boolean;
  error: string | null;
  integrations: Array<{
    id: string;
    environment: "demo" | "live";
    accountId: number;
    accountSpec: string | null;
    label: string | null;
    status: string;
  }>;
  refresh: () => void;
}

interface Props {
  tradovate: TradovateConnectionLike;
  execution: ExecutionCapabilityState;
  className?: string;
}

const IntegrationsSection = ({ tradovate, execution, className }: Props) => {
  const { t } = useTranslation();
  const [connectOpen, setConnectOpen] = useState(false);

  const executionEnabled = execution.capability.enabled && execution.capability.implemented;

  return (
    <section className={cn("space-y-5", className)} aria-labelledby="integrations-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            {t("accountsPage.integrations.eyebrow")}
          </span>
          <h2 id="integrations-title" className="mt-2 text-xl font-black uppercase tracking-tight text-white">
            {t("accountsPage.integrations.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.integrations.subtitle")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={tradovate.refresh}
          disabled={tradovate.loading}
          className="h-10 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
        >
          {tradovate.loading
            ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            : <RefreshCw size={14} aria-hidden="true" />}
          {t("accountsPage.section.refresh")}
        </Button>
      </div>

      <div
        className={cn(
          "flex items-start gap-3 border p-4",
          executionEnabled
            ? "border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-300"
            : "border-white/[0.06] bg-[#0A0E15] text-slate-300",
        )}
      >
        {executionEnabled
          ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          : <ShieldOff size={16} className="mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />}
        <div>
          <p className="text-[9px] font-black uppercase tracking-widest">
            {t("onboarding.executionTitle")}:{" "}
            {executionEnabled
              ? t("paymentCard.statuses.active")
              : t("onboarding.executionDisabled")}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            {t("onboarding.executionBody")}
          </p>
        </div>
      </div>

      {!tradovate.enabled && (
        <div className="flex items-start gap-3 border border-amber-500/25 bg-amber-500/[0.06] p-4 text-amber-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest">
              {t("accountsPage.integrations.disabled")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t("accountsPage.states.integrationUnavailableBody")}
            </p>
          </div>
        </div>
      )}

      {tradovate.enabled && tradovate.error && (
        <div className="flex items-start gap-3 border border-amber-500/25 bg-amber-500/[0.06] p-4 text-amber-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest">
              {t("accountsPage.states.integrationUnavailableTitle")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t("accountsPage.states.integrationUnavailableBody")}
            </p>
          </div>
        </div>
      )}

      {tradovate.enabled && (
        <div className="border border-white/[0.06] bg-[#0A0E15]">
          <div className="flex flex-col gap-3 border-b border-white/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center border border-[#C5A059]/30 bg-[#C5A059]/10">
                <Plug size={17} className="text-[#C5A059]" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-[12px] font-black uppercase tracking-widest text-white">
                  {t("accountsPage.integrations.tradovate")}
                </h3>
                <p className="mt-0.5 text-[9px] uppercase tracking-widest text-slate-500">
                  {t("accountsPage.integrations.status")}:{" "}
                  {t(integrationStatusLabelKey(
                    resolveIntegrationStatus({
                      enabled: tradovate.enabled,
                      loading: tradovate.loading,
                      error: Boolean(tradovate.error),
                      integrations: tradovate.integrations as IntegrationRowInput[],
                    }),
                  ))}
                  {" · "}
                  {t("phase1.tradovateModeTitle")}:{" "}
                  {tradovate.mode === 'disabled'
                    ? t("phase1.tradovateDisabled")
                    : tradovate.mode === 'read_only'
                      ? t("phase1.tradovateReadOnly")
                      : t("phase1.tradovateDemo")}
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={() => setConnectOpen(true)}
              disabled={tradovate.loading}
              className="h-10 rounded-none bg-[#C5A059] px-4 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
            >
              <Plug size={14} aria-hidden="true" />
              {tradovate.connected
                ? t("accountsPage.integrations.manage")
                : t("accountsPage.integrations.connect")}
            </Button>
          </div>

          <div className="border-b border-white/[0.06] bg-yellow-950/10 px-5 py-3">
            <p className="text-[10px] leading-relaxed text-slate-400">
              {t("phase1.tradovateNotice")} {t("phase1.tradovateLiveDisabled")}.
            </p>
          </div>

          {tradovate.loading && tradovate.integrations.length === 0 ? (
            <div className="flex items-center gap-2 p-6 text-slate-400">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-widest">
                {t("accountsPage.integrations.loading")}
              </span>
            </div>
          ) : tradovate.integrations.length === 0 ? (
            <div className="p-6 text-center">
              <Unplug className="mx-auto text-slate-700" size={30} aria-hidden="true" />
              <p className="mt-3 text-[11px] uppercase tracking-widest text-slate-500">
                {t("accountsPage.integrations.notConnected")}
              </p>
            </div>
          ) : (
            <ul>
              {tradovate.integrations.map((integration) => {
                const status = resolveIntegrationStatus({
                  enabled: tradovate.enabled,
                  loading: false,
                  error: false,
                  integrations: [integration as IntegrationRowInput],
                });
                return (
                  <li
                    key={integration.id}
                    className="flex flex-col gap-3 border-b border-white/[0.04] p-5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-black uppercase tracking-tight text-white">
                        {integration.label ?? integration.accountSpec ?? String(integration.accountId)}
                      </p>
                      <p className="mt-1 text-[9px] uppercase tracking-widest text-slate-500">
                        {t("accountsPage.integrations.environment")}: {integration.environment}
                      </p>
                    </div>
                    <AccountStatusBadge
                      label={t(integrationStatusLabelKey(status))}
                      tone={integrationStatusTone(status)}
                    />
                  </li>
                );
              })}
            </ul>
          )}

          <p className="border-t border-white/[0.06] p-5 text-[9px] uppercase leading-relaxed tracking-widest text-slate-500">
            {t("accountsPage.integrations.readOnlyNote")}
          </p>
        </div>
      )}

      <TradovateConnectPanel
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        onChanged={() => {
          setConnectOpen(false);
          tradovate.refresh();
        }}
      />
    </section>
  );
};

export default IntegrationsSection;
