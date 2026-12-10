"use client";

import React from "react";
import {
  BadgeCheck,
  CreditCard,
  Languages,
  Layers,
  LogOut,
  Mail,
  Pencil,
  Shield,
  UserRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  name: string;
  email: string;
  profileComplete: boolean;
  language: string;
  kycStatus: "pending" | "submitted" | "approved" | "rejected";
  onAccounts: () => void;
  onPayments: () => void;
  onEdit: () => void;
  onSecurity: () => void;
  onLogout: () => void;
}

function initials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const ProfileHeader = ({
  name,
  email,
  profileComplete,
  language,
  kycStatus,
  onAccounts,
  onPayments,
  onEdit,
  onSecurity,
  onLogout,
}: Props) => {
  const { t } = useTranslation();
  const displayName = name.trim() || t("accountsPage.profile.fallbackName");
  const badge = initials(displayName, email);

  return (
    <section
      data-profile-header
      aria-labelledby="profile-header-title"
      className="mb-8 border border-white/10 bg-gradient-to-r from-[#171717] via-[#141414] to-[#101010]"
    >
      <div className="flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#C5A059] text-lg font-black text-[#05070A]"
          >
            {badge || <UserRound size={22} />}
          </div>
          <div className="min-w-0">
            <h1
              id="profile-header-title"
              className="break-words text-xl font-black uppercase tracking-tight text-white sm:text-2xl"
            >
              {displayName}
            </h1>
            <p className="mt-1 flex items-center gap-2 truncate text-[11px] text-slate-400">
              <Mail size={13} className="shrink-0 text-slate-500" aria-hidden="true" />
              <span className="truncate">{email}</span>
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest",
                  profileComplete
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
                )}
              >
                <BadgeCheck size={12} aria-hidden="true" />
                {profileComplete
                  ? t("accountsPage.profile.complete")
                  : t("accountsPage.profile.incomplete")}
              </span>
              <span className="inline-flex items-center gap-1.5 border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-slate-300">
                <Languages size={12} aria-hidden="true" />
                {t("accountsPage.profile.language")}: {language.toUpperCase()}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest",
                  kycStatus === "approved"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "border-white/10 bg-white/[0.03] text-slate-300",
                )}
              >
                <Shield size={12} aria-hidden="true" />
                {t(`accountsPage.profile.kyc.${kycStatus}`)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onAccounts}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            <Layers size={14} aria-hidden="true" />
            {t("accountsPage.nav.accounts")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onPayments}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            <CreditCard size={14} aria-hidden="true" />
            {t("accountsPage.nav.payments")}
          </Button>
          <Button
            type="button"
            onClick={onEdit}
            className="h-11 rounded-none bg-[#C5A059] px-4 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            <Pencil size={14} aria-hidden="true" />
            {t("accountsPage.profile.edit")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onSecurity}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            <Shield size={14} aria-hidden="true" />
            {t("dashboard.tabSecurity")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onLogout}
            className="h-11 rounded-none px-4 text-[9px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut size={14} aria-hidden="true" />
            {t("nav.logout")}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default ProfileHeader;
