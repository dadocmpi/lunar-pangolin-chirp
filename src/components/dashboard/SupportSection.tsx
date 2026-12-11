"use client";

import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, LifeBuoy, Mail, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
}

const SupportSection = ({ className }: Props) => {
  const { t } = useTranslation();

  const cardClass =
    "group flex flex-col border border-white/[0.06] bg-[#0A0E15] p-5 transition-colors hover:border-[#C5A059]/35";
  const linkClass =
    "mt-4 inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-[#C5A059] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]";

  return (
    <section className={cn("space-y-5", className)} aria-labelledby="support-title">
      <div>
        <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
          {t("accountsPage.support.eyebrow")}
        </span>
        <h2 id="support-title" className="mt-2 text-xl font-black uppercase tracking-tight text-white">
          {t("accountsPage.support.title")}
        </h2>
        <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
          {t("accountsPage.support.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className={cardClass}>
          <span className="flex h-10 w-10 items-center justify-center border border-[#C5A059]/30 bg-[#C5A059]/10">
            <MessageCircle size={18} className="text-[#C5A059]" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-[11px] font-black uppercase tracking-widest text-white">
            {t("accountsPage.support.chatTitle")}
          </h3>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.support.chatBody")}
          </p>
        </div>

        <div className={cardClass}>
          <span className="flex h-10 w-10 items-center justify-center border border-[#C5A059]/30 bg-[#C5A059]/10">
            <Mail size={18} className="text-[#C5A059]" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-[11px] font-black uppercase tracking-widest text-white">
            {t("accountsPage.support.contactTitle")}
          </h3>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.support.contactBody")}
          </p>
          <Link to="/contact" className={linkClass}>
            {t("accountsPage.support.contact")}
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>

        <div className={cardClass}>
          <span className="flex h-10 w-10 items-center justify-center border border-[#C5A059]/30 bg-[#C5A059]/10">
            <BookOpen size={18} className="text-[#C5A059]" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-[11px] font-black uppercase tracking-widest text-white">
            {t("accountsPage.support.guideTitle")}
          </h3>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.support.guideBody")}
          </p>
          <Link to="/how-it-works" className={linkClass}>
            {t("accountsPage.support.guide")}
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="flex items-start gap-3 border border-dashed border-white/10 bg-[#0A0E15] p-4">
        <LifeBuoy size={16} className="mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />
        <p className="text-[10px] uppercase leading-relaxed tracking-widest text-slate-500">
          {t("accountsPage.support.note")}
        </p>
      </div>
    </section>
  );
};

export default SupportSection;
