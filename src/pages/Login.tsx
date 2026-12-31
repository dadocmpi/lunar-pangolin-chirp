"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, Mail, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { notifyOwner } from '@/lib/notifyOwner';
import { showSuccess, showError } from '@/utils/toast';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { fetchProfile } from '@/lib/profile';
import { classifyAuthError, isRecoveryRedirect } from '@/lib/authFlow';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { getSessionBounded } from '@/lib/authSession';

const Login = () => {
  const { t } = useTranslation();
  useDocumentMeta('login');
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [confirmationRequired, setConfirmationRequired] = useState(false);
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const rawFrom = location.state?.from as unknown;
  const from = typeof rawFrom === 'string'
    ? rawFrom
    : rawFrom && typeof rawFrom === 'object' && typeof (rawFrom as { pathname?: unknown }).pathname === 'string'
    ? `${(rawFrom as { pathname: string }).pathname}${(rawFrom as { search?: string }).search ?? ''}`
    : '/dashboard';
  const plan = location.state?.plan;

  // Where to send a signed-in user. If they closed the page before finishing
  // step 2, send them back to complete their profile first (fail-open: a read
  // error never blocks the dashboard).
  const resolveDestination = useCallback(async (): Promise<{ path: string; state?: object }> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const profile = await fetchProfile(user.id);
        // Checkout collects any missing profile fields inline, so a customer
        // returning to the selected plan is not bounced to a second form.
        if (profile && profile.profileCompleted === false && !from.startsWith('/checkout')) {
          return { path: '/complete-profile', state: { from, plan } };
        }
      }
    } catch {
      // A profile read failure must never block the dashboard.
    }
    return { path: from, state: { plan } };
  }, [from, plan]);

  useEffect(() => {
    const checkSession = async () => {
      try {
        // A recovery link must never land the customer in the terminal with a
        // half-finished reset: send it to the page that sets the new password.
        if (isRecoveryRedirect(window.location.hash, window.location.search)) {
          navigate('/reset-password', { state: { from, plan }, replace: true });
          return;
        }
        const { data: { session } } = await getSessionBounded();
        if (session) {
          const dest = await resolveDestination();
          navigate(dest.path, { state: dest.state, replace: true });
          return;
        }
        const savedEmail = localStorage.getItem('rememberedEmail');
        if (savedEmail) {
          setEmail(savedEmail);
          setRememberMe(true);
        }
      } catch {
        // Fail open to the signed-out form; no provider text is shown.
      } finally {
        setLoading(false);
      }
    };
    checkSession();
  }, [navigate, from, plan, resolveDestination]);

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      showError(t('auth.enterEmailFirst'));
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      showSuccess(t('auth.resetPasswordSent'));
    } catch {
      showError(t('auth.resetPasswordError'));
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      showError(t('auth.enterEmailFirst'));
      return;
    }
    setResending(true);
    try {
      // Neutral outcome: the resend endpoint never confirms whether the
      // address is registered.
      await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth-callback` },
      });
    } catch {
      // Same neutral copy for every failure.
    } finally {
      setResending(false);
      showSuccess(t('auth.resendSent'));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setConfirmationRequired(false);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        const kind = classifyAuthError(error.message);
        // Track consecutive failures to flag a suspicious login. We only
        // notify the owner once per burst threshold — not on every typo.
        if (kind !== 'other') {
          const key = `loginFailures:${email.toLowerCase()}`;
          const previous = parseInt(localStorage.getItem(key) || '0', 10) || 0;
          const failures = previous + 1;
          localStorage.setItem(key, String(failures));
          if (failures === 3) {
            await notifyOwner({
              type: 'conta',
              subject: `Login suspeito — ${failures} tentativas falhas`,
              replyTo: email,
              data: {
                email,
                evento: 'login_suspeito',
                tentativas_falhas: failures,
                origem: 'login',
              },
            });
          }
          // An unconfirmed email is a registered account: never tell the
          // customer the account is missing or push them into a duplicate
          // registration.
          if (kind === 'email_not_confirmed') {
            setConfirmationRequired(true);
            showError(t('auth.emailNotConfirmed'));
          } else {
            showError(t('auth.loginErrorMessage'));
          }
          return;
        }
        throw error;
      }

      localStorage.removeItem(`loginFailures:${email.toLowerCase()}`);

      if (rememberMe) {
        localStorage.setItem('rememberedEmail', email);
      } else {
        localStorage.removeItem('rememberedEmail');
      }

      const dest = await resolveDestination();
      navigate(dest.path, { state: dest.state });
    } catch {
      showError(t('auth.loginErrorMessage'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#05070A]">
        <Loader2 className="animate-spin text-[#C5A059]" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#05070A]">
      <div className="hidden md:flex md:w-1/2 bg-black p-12 flex-col justify-between relative overflow-hidden border-r border-white/5">
        <div className="absolute inset-0 bg-gradient-to-br from-[#C5A059]/10 to-transparent opacity-50" />

        <Link to="/" className="flex items-center gap-3.5 relative z-10">
          <img src="/logo-white.svg" alt="Braxel Markets" className="h-12 w-auto object-contain" />
          <div className="flex flex-col leading-none">
            <span className="t-card font-black tracking-tighter text-white">BRAXEL</span>
            <span className="t-label text-[#C5A059] font-bold tracking-[0.2em]">MARKETS</span>
          </div>
        </Link>

        <div className="relative z-10">
          <h2 className="t-section font-black text-white mb-8 leading-tight uppercase tracking-tighter">
            {t('auth.welcomeBackTitle')} <br /><span className="text-[#C5A059]">{t('auth.welcomeBackHighlight')}</span>
          </h2>
          <p className="t-small text-slate-400 font-bold uppercase tracking-widest max-w-xs leading-relaxed">
            {t('auth.loginSideDescription')}
          </p>
        </div>

        <div className="t-label relative z-10 text-slate-400 font-bold uppercase tracking-widest">
          © 2026 Braxel Markets. {t('auth.loginSideFooter')}
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 flex items-center gap-3 md:hidden" aria-label="Braxel Markets">
            <img src="/logo-white.svg" alt="" className="h-8 w-auto object-contain" />
            <span className="t-label font-bold uppercase tracking-[0.2em] text-[#C5A059]">Braxel Markets</span>
          </Link>
          <div className="mb-10">
            <h1 className="t-hero font-black text-white uppercase tracking-tighter">{t('auth.loginTitle')}</h1>
            <p className="t-body text-slate-400 mt-2">{t('auth.loginSubtitle')}</p>
          </div>

          <form className="space-y-6" onSubmit={handleLogin}>
            <div className="space-y-2">
              <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('auth.email')}</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <Input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.emailPlaceholder')}
                  className="t-body pl-12 bg-white/5 border-white/10 rounded-none h-14 font-medium text-white placeholder:text-slate-700 focus:border-[#C5A059]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('auth.password')}</label>
                <button type="button" onClick={handleForgotPassword} className="t-label text-[#C5A059] hover:underline font-bold uppercase tracking-widest">{t('auth.forgotPassword')}</button>
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <Input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.password')}
                  className="t-body pl-12 bg-white/5 border-white/10 rounded-none h-14 font-medium text-white placeholder:text-slate-700 focus:border-[#C5A059]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRememberMe(!rememberMe)}
                className={cn(
                  "w-5 h-5 border-2 flex items-center justify-center transition-all",
                  rememberMe
                    ? "bg-[#C5A059] border-[#C5A059]"
                    : "border-white/20 bg-transparent hover:border-white/40"
                )}
              >
                {rememberMe && (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 6L5 9L10 3" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
              <span className="t-label text-slate-400 font-bold uppercase tracking-widest">{t('auth.rememberMe')}</span>
            </div>

            <Button
              disabled={loading}
              className="t-label w-full bg-[#C5A059] hover:bg-[#B08D48] text-[#05070A] rounded-none h-14 font-black uppercase tracking-[0.2em] transition-all border-none"
            >
              {loading ? <Loader2 className="animate-spin" /> : t('auth.btnAccess')}
            </Button>
          </form>

          {confirmationRequired && (
            <div className="mt-6 border border-white/10 bg-white/[0.02] p-4 space-y-3 text-center">
              <p className="t-label text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                {t('auth.emailNotConfirmedHint')}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={resending}
                onClick={handleResendConfirmation}
                className="t-label w-full rounded-none h-12 border-white/15 bg-transparent text-slate-300 hover:bg-white/5 hover:text-white font-bold uppercase tracking-[0.2em]"
              >
                {resending ? <Loader2 className="animate-spin" size={16} /> : t('auth.resendConfirmation')}
              </Button>
            </div>
          )}

          <div className="mt-8 text-center">
            <p className="t-label text-slate-400 font-bold uppercase tracking-widest">
              {t('auth.noAccount')} <Link to="/register" state={{ from, plan }} className="text-[#C5A059] hover:underline">{t('auth.registerLink')}</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
