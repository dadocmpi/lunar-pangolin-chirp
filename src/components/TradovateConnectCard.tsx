// ============================================================================
// TradovateConnectCard — prominent connect entry point in Integrations.
//
// Uses the shared connection hook and the existing connect panel (username +
// password -> tradovate-connect -> first sync runs server-side). No gate, no
// extra steps: one card, one click.
// ============================================================================

import React, { useState } from "react";
import { ArrowUpRight, CheckCircle2, Loader2, Plug } from "lucide-react";
import { useTranslation } from "react-i18next";
import TradovateConnectPanel from "@/components/TradovateConnectPanel";
import { useTradovateConnection } from "@/hooks/useTradovateConnection";
import { cn } from "@/lib/utils";

const TradovateConnectCard = ({ defaultOpen = false }: { defaultOpen?: boolean }) => {
  const { t } = useTranslation();
  const { loading, connected, integrations, enabled, mode, refresh } = useTradovateConnection(true);
  const [open, setOpen] = useState(defaultOpen);

  const active = integrations.filter((i) => i.status === "connected");

  // Runtime kill switch: when the server reports the feature off, the card
  // disappears entirely (no redeploy needed).
  if (!enabled) return null;

  return (
    <>
      <div className="bg-gradient-to-br from-[#0A0E15] to-[#0F0F0F] border border-[#C5A059]/30 p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-5">
            <div className="w-12 h-12 bg-[#C5A059]/10 border border-[#C5A059]/30 flex items-center justify-center shrink-0">
              <Plug className="text-[#C5A059]" size={22} />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.3em]">
                  {t('tradovate.eyebrow')}
                </span>
                {/* Phase 1: the only modes are disabled, demo and read-only.
                    A "live" badge is never rendered. */}
                <span
                  data-tradovate-badge
                  className="px-2 py-0.5 border border-[#C5A059]/40 bg-[#C5A059]/10 text-[#C5A059] text-[8px] font-bold uppercase tracking-widest"
                >
                  {mode === 'read_only' ? t('phase1.tradovateReadOnly') : t('phase1.tradovateDemo')}
                </span>
              </div>
              <h3 className="text-lg font-black uppercase tracking-tight text-white">
                {loading
                  ? t('tradovate.emptyTitle')
                  : connected
                  ? t('tradovate.cardConnectedTitle')
                  : t('tradovate.emptyTitle')}
              </h3>
              <p className="text-[11px] text-slate-400 mt-2 leading-relaxed max-w-lg">
                {connected ? t('tradovate.cardConnectedBody') : t('tradovate.emptyBody')}
              </p>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500 max-w-lg">
                {t('phase1.tradovateNotice')} {t('phase1.tradovateLiveDisabled')}.
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500 max-w-lg">
                {t('phase1.brokerNotice')}
              </p>
              {connected && active.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {active.map((i) => (
                    <span
                      key={i.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[9px] font-bold uppercase tracking-widest"
                    >
                      <CheckCircle2 size={11} />
                      {i.label || i.accountSpec || i.accountId} · {i.environment}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => setOpen(true)}
            disabled={loading}
            className={cn(
              "shrink-0 h-12 px-6 font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-colors",
              connected
                ? "bg-transparent border border-[#C5A059] text-[#C5A059] hover:bg-[#C5A059]/10"
                : "bg-[#C5A059] text-black hover:bg-[#C5A059]/85",
              loading && "opacity-40",
            )}
          >
            {loading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                {connected ? t('tradovate.manageConnection') : t('tradovate.connectCta')}
                <ArrowUpRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>

      <TradovateConnectPanel
        open={open}
        onClose={() => setOpen(false)}
        onChanged={refresh}
      />
    </>
  );
};

export default TradovateConnectCard;
