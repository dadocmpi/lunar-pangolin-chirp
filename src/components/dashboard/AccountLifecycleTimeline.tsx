"use client";

import React from "react";
import { CheckCircle2, Circle, Clock3, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import {
  lifecycleStepLabelKey,
  type LifecycleStep,
  type LifecycleStepState,
} from "@/lib/accounts";

const STATE_CLASSES: Record<LifecycleStepState, string> = {
  complete: "text-emerald-400",
  current: "text-[#E4C980]",
  upcoming: "text-slate-600",
  blocked: "text-red-400",
};

const STATE_BORDER: Record<LifecycleStepState, string> = {
  complete: "border-emerald-500/25 bg-emerald-500/[0.05]",
  current: "border-[#C5A059]/45 bg-[#C5A059]/[0.08]",
  upcoming: "border-white/[0.06] bg-[#0A0E15]",
  blocked: "border-red-500/25 bg-red-500/[0.05]",
};

function StepIcon({ state }: { state: LifecycleStepState }) {
  if (state === "complete") return <CheckCircle2 size={15} aria-hidden="true" />;
  if (state === "blocked") return <XCircle size={15} aria-hidden="true" />;
  if (state === "current") return <Clock3 size={15} aria-hidden="true" />;
  return <Circle size={15} aria-hidden="true" />;
}

interface Props {
  steps: LifecycleStep[];
  className?: string;
}

const AccountLifecycleTimeline = ({ steps, className }: Props) => {
  const { t } = useTranslation();

  return (
    <div className={cn("space-y-3", className)}>
      <h4 className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">
        {t("accountsPage.timeline.title")}
      </h4>
      <ol
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        aria-label={t("accountsPage.timeline.title")}
      >
        {steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={step.state === "current" ? "step" : undefined}
            className={cn(
              "relative flex min-h-[60px] flex-col justify-between gap-2 border p-3",
              STATE_BORDER[step.state],
            )}
          >
            <div className="flex items-center justify-between">
              <span className={cn("shrink-0", STATE_CLASSES[step.state])}>
                <StepIcon state={step.state} />
              </span>
              <span className="text-[8px] font-black uppercase tracking-widest text-slate-600">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <span
              className={cn(
                "block text-[10px] font-bold uppercase leading-tight tracking-wide",
                step.state === "upcoming" ? "text-slate-500" : "text-slate-200",
              )}
            >
              {t(lifecycleStepLabelKey(step.id))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default AccountLifecycleTimeline;
