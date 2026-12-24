"use client";

import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Globe, ChevronDown, User, LayoutDashboard, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';
import { supportedLanguages } from '../i18n';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsLoggedIn(false);
      setUserEmail('');
      return;
    }


    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
      if (session?.user?.email) {
        setUserEmail(session.user.email);
      }
    };

    checkAuth();

    const sub = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
      if (session?.user?.email) {
        setUserEmail(session.user.email);
      }
    });
    const subscription = sub.data.subscription;

    return () => subscription?.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setUserEmail('');
    navigate('/');
  };

  const languageCode = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const providerLabel: Record<string, string> = { en: 'Platforms', pt: 'Plataformas', it: 'Piattaforme', es: 'Plataformas', fr: 'Plateformes', de: 'Plattformen', ru: 'Платформы', zh: '平台', ja: 'プラットフォーム', ar: 'المنصات', he: 'פלטפורמות' };
  const navLinks = [
    { name: t('nav.pricing'), path: '/#plans' },
    { name: t('nav.howItWorks'), path: '/#how-it-works' },
    { name: providerLabel[languageCode] || providerLabel.en, path: '/providers' },
    { name: t('nav.faq'), path: '/#faq' },
    { name: t('nav.contact'), path: '/contact' },
  ];
  const accessLabel: Record<string, string> = {
    en: 'Request access', pt: 'Solicitar acesso', it: 'Richiedi accesso', es: 'Solicitar acceso',
    fr: 'Demander un accès', de: 'Zugang anfragen', ru: 'Запросить доступ', zh: '申请访问', ja: 'アクセスを申請',
    ar: 'اطلب الوصول', he: 'בקשת גישה',
  };
  const accessText = accessLabel[(i18n.resolvedLanguage || i18n.language || 'en').split('-')[0]] || accessLabel.en;

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng).then(() => {
      // The detector prioritises `?lng=`, so keep the URL in sync with the
      // chosen language — otherwise a reload would fall back to the old value.
      const params = new URLSearchParams(location.search);
      params.set('lng', lng);
      navigate(
        { pathname: location.pathname, search: params.toString() },
        { replace: true },
      );
      setIsOpen(false);
    });
  };

  const handleLogoClick = () => {
    if (location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setIsOpen(false);
  };

  return (
    <header className="sticky top-0 left-0 w-full h-20 bg-black/95 backdrop-blur-md border-b border-white/10 z-[1000] px-4 sm:px-6 lg:px-10 flex items-center justify-between">
      <Link
        to="/" 
        onClick={handleLogoClick}
        className="flex items-center gap-3.5 group"
      >
        <img 
          src="/logo-white.svg" 
          alt="Braxel Markets" 
          className="h-10 md:h-12 w-auto object-contain transition-transform duration-500 group-hover:scale-105"
        />
        <div className="flex flex-col leading-none">
          <span className="text-[18px] md:text-[20px] font-black text-white tracking-tighter font-sans">
            BRAXEL
          </span>
          <span className="text-[#D4AF37] text-[8px] md:text-[9px] font-bold tracking-[0.3em]">MARKETS</span>
        </div>
      </Link>

      <nav className="hidden lg:flex items-center gap-4 xl:gap-10">
        {navLinks.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className="relative text-[9px] xl:text-[10px] font-bold text-slate-400 tracking-[0.18em] xl:tracking-[0.25em] uppercase font-tech group hover:text-white transition-colors"
          >
            {link.name}
            <span className="absolute bottom-[-6px] left-0 w-0 h-[1px] bg-[#D4AF37] transition-all duration-300 group-hover:w-full" />
          </Link>
        ))}
      </nav>

      <div className="hidden lg:flex items-center gap-3 xl:gap-6">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 text-[10px] font-bold text-slate-300 tracking-[0.15em] uppercase font-tech hover:text-[#D4AF37] transition-colors outline-none group">
            <Globe size={12} className="group-hover:rotate-12 transition-transform" />
            {i18n.language.toUpperCase()}
            <ChevronDown size={10} className="opacity-50" />
          </DropdownMenuTrigger>
          <DropdownMenuContent 
            sideOffset={8} 
            align="end" 
            className="bg-[#080B12] border-white/10 text-white rounded-none min-w-[180px] p-0 z-[1100]"
          >
            <ScrollArea className="h-[300px]">
              <div className="p-1">
                {supportedLanguages.map((lang) => (
                  <DropdownMenuItem 
                    key={lang.code}
                    onClick={() => changeLanguage(lang.code)} 
                    className={cn(
                      "hover:bg-[#D4AF37] hover:text-black cursor-pointer text-[9px] font-bold tracking-widest p-3 rounded-none transition-colors",
                      i18n.language === lang.code && "bg-white/5 text-[#D4AF37]"
                    )}
                  >
                    {lang.name.toUpperCase()}
                  </DropdownMenuItem>
                ))}
              </div>
            </ScrollArea>
          </DropdownMenuContent>
        </DropdownMenu>

        {isLoggedIn ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center justify-center w-10 h-10 bg-[#1a1f2e] border border-white/10 rounded-full hover:border-[#D4AF37] transition-all outline-none">
              <User size={18} className="text-[#D4AF37]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent 
              sideOffset={8} 
              align="end" 
              className="bg-[#080B12] border-white/10 text-white rounded-none min-w-[200px] z-[1100]"
            >
              <div className="px-4 py-3 border-b border-white/10">
                <p className="text-[9px] font-bold text-slate-500 tracking-widest uppercase mb-1">{t('nav.sessionActive')}</p>
                <p className="text-[11px] text-slate-300 truncate">{userEmail}</p>
              </div>
              <DropdownMenuItem 
                onClick={() => navigate('/dashboard')}
                className="hover:bg-[#D4AF37] hover:text-black cursor-pointer text-[11px] font-bold tracking-wide p-4 rounded-none transition-colors focus:bg-[#D4AF37] focus:text-black"
              >
                <LayoutDashboard size={14} className="mr-3" />
                {t('nav.accessDashboard')}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/5" />
              <DropdownMenuItem 
                onClick={handleLogout}
                className="hover:bg-red-600 hover:text-white cursor-pointer text-[11px] font-bold tracking-wide p-4 rounded-none transition-colors text-red-400 focus:bg-red-600 focus:text-white"
              >
                <LogOut size={14} className="mr-3" />
                {t('nav.logout')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <>
            <Link 
              to="/login" 
              className="text-[10px] font-bold text-white tracking-[0.2em] uppercase font-tech hover:text-[#D4AF37] transition-colors duration-300"
            >
              {t('nav.login')}
            </Link>
            
            <Link to="/contact?topic=early-access">
              <span className="inline-flex items-center bg-[#C5A059] px-4 py-3 text-xs font-bold text-[#06283D] transition-colors hover:bg-white sm:px-5">
                {accessText}
              </span>
            </Link>
          </>
        )}
      </div>

      <button className="lg:hidden text-white p-2" onClick={() => setIsOpen(!isOpen)} aria-label={isOpen ? t('nav.closeMenu') : t('nav.openMenu')} aria-expanded={isOpen} aria-controls="mobile-nav">
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {isOpen && (
        <div id="mobile-nav" className="absolute top-20 left-0 w-full h-[calc(100dvh-80px)] bg-black border-b border-white/10 p-10 flex flex-col gap-8 lg:hidden animate-in fade-in slide-in-from-top-4 duration-300 overflow-y-auto">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className="text-[11px] font-bold text-white tracking-[0.3em] uppercase font-tech"
              onClick={() => setIsOpen(false)}
            >
              {link.name}
            </Link>
          ))}
          <div className="h-px bg-white/5 w-full" />
          
          <div className="space-y-4">
            <p className="text-[9px] font-bold text-slate-500 tracking-widest uppercase">{t('nav.selectLanguage')}</p>
            <div className="grid grid-cols-2 gap-4">
              {supportedLanguages.map((lang) => (
                <button 
                  key={lang.code}
                  onClick={() => changeLanguage(lang.code)} 
                  className={cn(
                    "text-[10px] font-bold tracking-widest text-left py-2", 
                    i18n.language === lang.code ? "text-[#D4AF37]" : "text-slate-400"
                  )}
                >
                  {lang.name.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-auto space-y-6">
            {isLoggedIn ? (
              <>
                <button 
                  onClick={() => { navigate('/dashboard'); setIsOpen(false); }}
                  className="block w-full text-left text-[11px] font-bold text-white tracking-[0.3em] uppercase font-tech"
                >
                  {t('nav.accessDashboard')}
                </button>
                <button 
                  onClick={() => { handleLogout(); setIsOpen(false); }}
                  className="block w-full text-left text-[11px] font-bold text-red-400 tracking-[0.3em] uppercase font-tech"
                >
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setIsOpen(false)} className="block text-[11px] font-bold text-white tracking-[0.3em] uppercase font-tech">
                  {t('nav.login')}
                </Link>
                <Link to="/contact?topic=early-access" onClick={() => setIsOpen(false)}>
                  <span className="block w-full bg-[#C5A059] px-6 py-4 text-center text-sm font-bold text-[#06283D]">
                    {accessText}
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;