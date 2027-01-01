"use client";

import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { User, Mail, Lock, ShieldCheck, Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { notifyOwner } from '@/lib/notifyOwner';
import { isDuplicateSignup, isExistingAccountError } from '@/lib/authFlow';
import { showSuccess, showError } from '@/utils/toast';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import ProfileDetailsFields from '@/components/profile/ProfileDetailsFields';
import { saveProfile } from '@/lib/profile';
import { trackEvent } from '@/lib/analytics';
import {
  hasProfileErrors,
  validateProfile,
  type ProfileErrors,
  type ProfileFields,
} from '@/lib/profileValidation';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

const EMPTY_DETAILS: ProfileFields = {
  fullName: '',
  phoneCountryCode: '',
  phone: '',
  country: '',
  street: '',
  number: '',
  complement: '',
  city: '',
  state: '',
  postalCode: '',
};

const Register = () => {
  const { t } = useTranslation();
  useDocumentMeta('register');
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [details, setDetails] = useState<ProfileFields>(EMPTY_DETAILS);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [stepOneError, setStepOneError] = useState<string | null>(null);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from || '/dashboard';
  // The paid funnel returns the customer to the step they left: the form
  // (/apply) or, from the confirmation screen, the payment step (/checkout).
  const returnTo =
    typeof from === 'string' && /^\/(apply|checkout)\?plan=[a-z0-9_-]+$/i.test(from)
      ? from
      : '/dashboard';
  const plan = location.state?.plan;

  const handleDetailsChange = (field: keyof ProfileFields, value: string) => {
    setDetails((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const handleCountryChange = (code: string) => {
    setDetails((prev) => ({ ...prev, country: code }));
    setErrors((prev) => (prev.country ? { ...prev, country: undefined } : prev));
  };

  // ---- Step 1: create the account ----
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepOneError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStepOneError(t('auth.invalidEmail'));
      return;
    }
    if (password.length < 8) {
      setStepOneError(t('auth.passwordTooShort'));
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setStepOneError(t('auth.passwordStrength'));
      return;
    }
    if (password !== confirmPassword) {
      setStepOneError(t('auth.passwordMismatch'));
      return;
    }
    if (!acceptedTerms) {
      setStepOneError(t('auth.termsRequired'));
      return;
    }

    setLoading(true);
    const siteUrl = typeof window !== 'undefined' ? window.location.origin : '';

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // terms_accepted rides along so the profile trigger can stamp the
          // consent with the server clock even if the customer abandons step 2.
          data: { full_name: fullName, terms_accepted: true },
          emailRedirectTo: `${siteUrl}/auth-callback?returnTo=${encodeURIComponent(returnTo)}`,
        },
      });

      if (error) throw error;
      if (!data.session && !data.user) throw new Error('signup_failed');
      trackEvent('create_account', { source: 'register' });

      if (isDuplicateSignup(data.user)) {
        // Supabase answers an existing address with an obfuscated user (empty
        // identities, no session). Show the same neutral screen as a new
        // signup so the response cannot enumerate registered emails.
        setConfirmationPending(true);
        return;
      }

      await notifyOwner({
        type: 'novo_cliente',
        subject: `Novo cadastro de cliente — ${fullName || email}`,
        replyTo: email,
        data: {
          nome: fullName,
          email,
          origem: 'register',
          email_confirmado: data.user?.email_confirmed_at ? 'sim' : 'não',
        },
      });

      // The confirmation email is sent by Supabase Auth itself (signUp with
      // emailRedirectTo). The old confirm-signup relay was retired because it
      // could not authenticate the caller and duplicated that email.

      if (!data.session) {
        // Email confirmation is on: no session yet, so step 2 cannot write.
        // After confirming, the login redirect sends the customer back to
        // /complete-profile.
        setConfirmationPending(true);
        return;
      }

      // Carry the name into step 2 so the customer does not retype it.
      setDetails((prev) => ({ ...prev, fullName: prev.fullName || fullName }));
      setStep(2);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      // Anti-enumeration: both branches return the same neutral message. The
      // classification only ensures we never surface the provider's
      // "already registered" text.
      const existing = isExistingAccountError(message);
      setStepOneError(existing ? t('auth.registerErrorMessage') : t('auth.registerErrorMessage'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    setResending(true);
    try {
      // The response is intentionally ignored: an "unknown email" error would
      // reveal whether the address is registered. The copy stays neutral.
      await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth-callback` },
      });
    } catch {
      // Same neutral outcome for every failure.
    } finally {
      setResending(false);
      showSuccess(t('auth.resendSent'));
    }
  };

  // ---- Step 2: save the contact + billing details ----
  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProfile(details);
    setErrors(validation);
    if (hasProfileErrors(validation)) {
      showError(t('signup.fixErrors'));
      return;
    }

    setLoading(true);
    try {
      // The step-1 checkbox is the consent; the server stamps the first
      // acceptance time so a later profile edit cannot move it.
      const result = await saveProfile(details, {
        acceptedTerms: acceptedTerms,
        acceptedPrivacy: acceptedTerms,
      });
      if (!result.ok) {
        if (result.fields) setErrors(result.fields as ProfileErrors);
        showError(t('signup.saveError'));
        return;
      }
      showSuccess(t('signup.detailsSaved'));
      trackEvent('complete_registration', { source: 'register' });
      navigate(from, { state: { plan }, replace: true });
    } catch {
      showError(t('signup.saveError'));
    } finally {
      setLoading(false);
    }
  };

  const stepIndicator = (
    <div className="flex items-center gap-3 mb-8">
      {[1, 2].map((n) => (
        <React.Fragment key={n}>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                't-small w-7 h-7 flex items-center justify-center font-black border',
                step >= n
                  ? 'bg-[#C5A059] border-[#C5A059] text-black'
                  : 'border-white/20 text-slate-400',
              )}
            >
              {step > n ? <Check size={14} /> : n}
            </span>
            <span
              className={cn(
                't-label font-bold uppercase tracking-widest',
                step >= n ? 'text-white' : 'text-slate-400',
              )}
            >
              {t('signup.stepLabel', { current: n, total: 2 })}
            </span>
          </div>
          {n === 1 && <div className={cn('flex-1 h-px', step > 1 ? 'bg-[#C5A059]' : 'bg-white/10')} />}
        </React.Fragment>
      ))}
    </div>
  );

  const inputClass =
    't-body pl-12 bg-white/5 border-white/10 rounded-none h-14 font-medium text-white placeholder:text-slate-500 focus:border-[#C5A059]';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#05070A]">
      <div className="hidden md:flex md:w-1/2 bg-black p-12 flex-col justify-between relative overflow-hidden border-r border-white/5">
        <div className="absolute inset-0 bg-gradient-to-br from-[#C5A059]/10 to-transparent opacity-50" />

        <Link to="/" className="flex items-center gap-3.5 relative z-10">
          <img
            src="/logo-white.svg"
            alt="Braxel Markets"
            className="h-12 w-auto object-contain"
          />
          <div className="flex flex-col leading-none">
            <span className="t-card font-black tracking-tighter text-white">
              BRAXEL
            </span>
            <span className="t-label text-[#C5A059] font-bold tracking-[0.2em]">MARKETS</span>
          </div>
        </Link>

        <div className="relative z-10">
          <h2 className="t-section font-black text-white mb-8 leading-tight uppercase tracking-tighter">
            {t('auth.futureTitle')} <br /><span className="text-[#C5A059]">{t('auth.futureSubtitle')}</span>
          </h2>
          <ul className="space-y-6">
            {(t('auth.features', { returnObjects: true }) as string[]).map((item, i) => (
              <li key={i} className="t-body flex items-center gap-4 text-slate-400 font-bold uppercase tracking-widest">
                <ShieldCheck className="text-[#C5A059]" size={20} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="t-label relative z-10 text-slate-400 font-bold uppercase tracking-widest">
          © 2026 Braxel Markets. {t('auth.registerSideFooter')}
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 flex items-center gap-3 md:hidden" aria-label="Braxel Markets">
            <img src="/logo-white.svg" alt="" className="h-8 w-auto object-contain" />
            <span className="t-label font-bold uppercase tracking-[0.2em] text-[#C5A059]">Braxel Markets</span>
          </Link>
          {!confirmationPending && stepIndicator}

          {confirmationPending ? (
            <div className="space-y-6 text-center py-6">
              <Mail className="mx-auto text-[#C5A059]" size={44} />
              <h1 className="t-hero font-black text-white uppercase tracking-tighter">
                {t('auth.confirmEmailTitle')}
              </h1>
              <p className="t-body text-slate-400 leading-relaxed">
                {t('auth.confirmEmailSent', { email })}
              </p>
              <Link
                to="/login"
                state={{ from, plan }}
                className="t-label inline-block w-full bg-[#C5A059] hover:bg-[#B08D48] text-[#05070A] h-14 leading-[3.5rem] font-black uppercase tracking-[0.2em] transition-all"
              >
                {t('auth.loginLink')}
              </Link>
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
          ) : (
          <>
          <div className="mb-10">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-2 block">{t('auth.accessBadge')}</span>
            <h1 className="t-hero font-black text-white uppercase tracking-tighter">
              {step === 1 ? t('auth.registerTitle') : t('signup.step2Title')}
            </h1>
            <p className="t-body text-slate-400 mt-2">
              {step === 1 ? t('auth.registerSubtitle') : t('signup.step2Subtitle')}
            </p>
          </div>

          {step === 1 ? (
            <form className="space-y-5" onSubmit={handleRegister}>
              <div className="space-y-2">
                <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('auth.fullName')}</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('auth.fullNamePlaceholder')}
                    className={inputClass}
                  />
                </div>
              </div>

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
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('auth.password')}</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <Input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('auth.confirmPassword')}</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <Input
                    required
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('auth.confirmPasswordPlaceholder')}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-start gap-3 py-2">
                <Checkbox
                  id="terms"
                  checked={acceptedTerms}
                  onCheckedChange={(v) => setAcceptedTerms(v === true)}
                  className="mt-1 border-white/20 data-[state=checked]:bg-[#C5A059] data-[state=checked]:border-[#C5A059]"
                />
                <label htmlFor="terms" className="t-label text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                  {t('auth.termsAgreePrefix')}{' '}
                  <Link to="/terms" className="text-[#C5A059] hover:underline" target="_blank" rel="noopener noreferrer">{t('auth.termsLink')}</Link>
                  {' '}{t('auth.termsAgreeAnd')}{' '}
                  <Link to="/privacy" className="text-[#C5A059] hover:underline" target="_blank" rel="noopener noreferrer">{t('auth.privacyLink')}</Link>.
                </label>
              </div>

              {stepOneError && (
                <p className="t-label text-red-400 font-bold uppercase tracking-widest">{stepOneError}</p>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="t-label w-full bg-[#C5A059] hover:bg-[#B08D48] text-[#05070A] rounded-none h-14 font-black uppercase tracking-[0.2em] transition-all border-none"
              >
                {loading ? <Loader2 className="animate-spin" /> : t('auth.btnCreate')}
              </Button>
            </form>
          ) : (
            <form className="space-y-5" onSubmit={handleSaveDetails}>
              <ProfileDetailsFields
                fields={details}
                errors={errors}
                onChange={handleDetailsChange}
                onCountryChange={handleCountryChange}
              />

              <Button
                type="submit"
                disabled={loading}
                className="t-label w-full bg-[#C5A059] hover:bg-[#B08D48] text-[#05070A] rounded-none h-14 font-black uppercase tracking-[0.2em] transition-all border-none"
              >
                {loading ? <Loader2 className="animate-spin" /> : t('signup.finish')}
              </Button>

              <p className="t-body text-slate-400 text-center leading-relaxed">
                {t('signup.requiredHint')}
              </p>
            </form>
          )}
          </>
          )}

          <div className="mt-8 text-center">
            <p className="t-label text-slate-400 font-bold uppercase tracking-widest">
              {t('auth.hasAccount')} <Link to="/login" state={{ from, plan }} className="text-[#C5A059] hover:underline">{t('auth.loginLink')}</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
