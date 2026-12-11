"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  Globe,
  LifeBuoy,
  LogOut,
  Mail,
  Shield,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
 * Compact customer header. Profile, security, language and support live in the
 * avatar menu so the dashboard itself stays focused on My Accounts.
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

  return (
    <header
      data-profile-header
      className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#C5A059]/10 text-[12px] font-black text-[#E4C980]"
        >
          {badge || <UserRound size={18} />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-black tracking-tight text-white">
            {displayName}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-500">
            <Mail size={12} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{email}</span>
          </p>
          <p className={cn(
            "mt-1 text-[8px] font-black uppercase tracking-widest",
            profileComplete ? "text-emerald-300" : "text-yellow-300",
          )}>
            {profileComplete
              ? t("accountsPage.profile.complete")
              : t("accountsPage.profile.incomplete")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onSupport}
          aria-label={t("accountsPage.nav.support")}
          className="h-11 w-11 rounded-none border border-white/10 bg-transparent p-0 text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <LifeBuoy size={17} aria-hidden="true" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t("accountsPage.nav.profile")}
              className="flex h-11 items-center gap-2 border border-white/10 bg-[#141414] px-3 text-[10px] font-black uppercase tracking-widest text-slate-200 outline-none transition-colors hover:border-[#C5A059]/40 focus-visible:ring-2 focus-visible:ring-[#C5A059]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C5A059]/15 text-[9px] text-[#E4C980]">
                {badge || <UserRound size={13} />}
              </span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="min-w-[230px] rounded-none border-white/10 bg-[#080B12] p-0 text-white"
          >
            <div className="border-b border-white/10 px-4 py-3">
              <p className="truncate text-[11px] font-bold text-white">{displayName}</p>
              <p className="mt-0.5 truncate text-[10px] text-slate-500">{email}</p>
              <p className={cn(
                "mt-2 text-[8px] font-black uppercase tracking-widest",
                profileComplete ? "text-emerald-300" : "text-yellow-300",
              )}>
                {profileComplete
                  ? t("accountsPage.profile.complete")
                  : t("accountsPage.profile.incomplete")}
              </p>
            </div>

            <DropdownMenuItem
              onClick={onProfile}
              className="cursor-pointer rounded-none p-3 text-[10px] font-bold uppercase tracking-widest hover:bg-[#C5A059] hover:text-black focus:bg-[#C5A059] focus:text-black"
            >
              <UserRound size={14} className="me-3" aria-hidden="true" />
              {t("accountsPage.profile.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onSecurity}
              className="cursor-pointer rounded-none p-3 text-[10px] font-bold uppercase tracking-widest hover:bg-[#C5A059] hover:text-black focus:bg-[#C5A059] focus:text-black"
            >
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

            <DropdownMenuItem
              onClick={onSupport}
              className="cursor-pointer rounded-none p-3 text-[10px] font-bold uppercase tracking-widest hover:bg-[#C5A059] hover:text-black focus:bg-[#C5A059] focus:text-black"
            >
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
    </header>
  );
};

export default ProfileHeader;
