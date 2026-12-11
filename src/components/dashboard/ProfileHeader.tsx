"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  Globe,
  LifeBuoy,
  LogOut,
  Shield,
  UserRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supportedLanguages } from "@/i18n";
import { cn } from "@/lib/utils";

interface Props {
  name: string;
  email: string;
  profileComplete: boolean;
  language: string;
  onProfile: () => void;
  onSecurity: () => void;
  onSupport: () => void;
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

/**
 * Compact client identity control. Profile, security, language and support
 * live inside the avatar menu so the dashboard stays focused on My Accounts.
 */
const ProfileHeader = ({
  name,
  email,
  profileComplete,
  language,
  onProfile,
  onSecurity,
  onSupport,
  onLogout,
}: Props) => {
  const { t, i18n } = useTranslation();
  const displayName = name.trim() || t("accountsPage.profile.fallbackName");
  const badge = initials(displayName, email);
  const itemClass =
    "cursor-pointer rounded-none p-3 text-[10px] font-bold uppercase tracking-widest hover:bg-[#C5A059] hover:text-black focus:bg-[#C5A059] focus:text-black";

  return (
    <div data-profile-header className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("accountsPage.nav.profile")}
            className="group flex h-10 items-center gap-2 rounded-full border border-white/10 bg-[#0A0E15] pe-2.5 ps-1 outline-none transition-colors hover:border-[#C5A059]/40 focus-visible:ring-2 focus-visible:ring-[#C5A059]"
          >
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#C5A059]/35 bg-[#0C111A] text-[10px] font-black text-[#E4C980]">
              {badge || <UserRound size={14} aria-hidden="true" />}
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#05070A]",
                  profileComplete ? "bg-emerald-400" : "bg-amber-400",
                )}
              />
            </span>
            <ChevronDown size={13} aria-hidden="true" className="text-slate-500 transition-colors group-hover:text-slate-300" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={10}
          className="w-72 rounded-none border-white/10 bg-[#080B12] p-0 text-white shadow-[0_28px_70px_-24px_rgba(0,0,0,0.95)]"
        >
          <div className="border-b border-white/10 px-4 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C5A059]/35 bg-[#0C111A] text-[11px] font-black text-[#E4C980]">
                {badge || <UserRound size={15} aria-hidden="true" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-bold text-white">{displayName}</p>
                <p className="mt-0.5 truncate text-[10px] text-slate-500">{email}</p>
              </div>
            </div>
            <p
              className={cn(
                "mt-3 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest",
                profileComplete ? "text-emerald-300" : "text-amber-300",
              )}
            >
              <span
                aria-hidden="true"
                className={cn("h-1.5 w-1.5 rounded-full", profileComplete ? "bg-emerald-400" : "bg-amber-400")}
              />
              {profileComplete
                ? t("accountsPage.profile.complete")
                : t("accountsPage.profile.incomplete")}
            </p>
          </div>

          <DropdownMenuItem onClick={onProfile} className={itemClass}>
            <UserRound size={14} className="me-3" aria-hidden="true" />
            {t("accountsPage.profile.edit")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onSecurity} className={itemClass}>
            <Shield size={14} className="me-3" aria-hidden="true" />
            {t("dashboard.tabSecurity")}
          </DropdownMenuItem>

          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="rounded-none p-3 text-[10px] font-bold uppercase tracking-widest focus:bg-white/5">
              <Globe size={14} className="me-3" aria-hidden="true" />
              {t("accountsPage.profile.language")} ({language.toUpperCase()})
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-72 overflow-y-auto rounded-none border-white/10 bg-[#080B12] text-white">
              {supportedLanguages.map((lang) => (
                <DropdownMenuItem
                  key={lang.code}
                  onClick={() => i18n.changeLanguage(lang.code)}
                  className={cn(
                    "cursor-pointer rounded-none p-2.5 text-[10px] font-bold uppercase tracking-widest hover:bg-[#C5A059] hover:text-black focus:bg-[#C5A059] focus:text-black",
                    i18n.language === lang.code && "text-[#E4C980]",
                  )}
                >
                  {lang.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuItem onClick={onSupport} className={itemClass}>
            <LifeBuoy size={14} className="me-3" aria-hidden="true" />
            {t("accountsPage.nav.support")}
          </DropdownMenuItem>

          <DropdownMenuSeparator className="bg-white/10" />
          <DropdownMenuItem
            onClick={onLogout}
            className="cursor-pointer rounded-none p-3 text-[10px] font-bold uppercase tracking-widest text-red-400 hover:bg-red-600 hover:text-white focus:bg-red-600 focus:text-white"
          >
            <LogOut size={14} className="me-3" aria-hidden="true" />
            {t("nav.logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default ProfileHeader;
