"use client";

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Loader2, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { showError, showSuccess } from '@/utils/toast';
import { sendSupportMessage, SUPPORT_EMAIL } from '@/lib/support';
import { COUNTRIES } from '@/lib/countries';
import { PLAN_IDS, PLAN_PRICING, formatUsd, isKnownPlanKey, normalizePlanKey } from '@/lib/plans';
import {
  submitEarlyAccessRequest,
  validateEarlyAccess,
  type EarlyAccessField,
} from '@/lib/earlyAccess';
import { trackEvent } from '@/lib/analytics';
import { PHASE1 } from '@/content/phase1';

type Status = 'idle' | 'loading' | 'success' | 'duplicate' | 'error';

const EXPERIENCE_OPTIONS = [
  { value: 'beginner', label: 'Beginner — less than 1 year' },
  { value: 'intermediate', label: 'Intermediate — 1 to 3 years' },
  { value: 'advanced', label: 'Advanced — 3 to 5 years' },
  { value: 'professional', label: 'Professional — 5+ years' },
];

const fieldClass =
  'bg-white/[0.03] border-white/10 rounded-none h-14 text-[12px] font-medium placeholder:text-slate-600 focus:border-[#C5A059] transition-colors';

const Contact = () => {
  useDocumentMeta('contact');
  const [searchParams] = useSearchParams();
  const topic = (searchParams.get('topic') ?? '').toLowerCase();
  const planParam = searchParams.get('plan') ?? '';
  const planId = normalizePlanKey(planParam);
  const hasPlan = isKnownPlanKey(planId);
  const isAccess = topic === 'early-access' || topic === 'access' || Boolean(planParam);

  const [status, setStatus] = useState<Status>('idle');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<EarlyAccessField[]>([]);
  const [captcha, setCaptcha] = useState({ q: '', a: 0 });
  const [answer, setAnswer] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const submittingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    planId: hasPlan ? planId : '',
    country: '',
    experienceLevel: '',
    message: '',
    website: '',
  });

  const [support, setSupport] = useState({ name: '', email: '', subject: '', message: '', website: '' });
  const [supportStatus, setSupportStatus] = useState<Status>('idle');

  useEffect(() => {
    generateCaptcha();
  }, []);

  useEffect(() => {
    if (hasPlan) setForm((prev) => ({ ...prev, planId }));
  }, [hasPlan, planId]);

  function generateCaptcha() {
    const a = Math.floor(Math.random() * 9) + 1;
    const b = Math.floor(Math.random() * 9) + 1;
    setCaptcha({ q: `${a} + ${b}`, a: a + b });
    setAnswer('');
  }

  const update = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleAccessSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;
    if (form.website.trim() !== '') return; // honeypot

    if (Number(answer) !== captcha.a) {
      showError('Incorrect security answer. Please try again.');
      generateCaptcha();
      return;
    }

    const validation = validateEarlyAccess({
      fullName: form.fullName,
      email: form.email,
      planId: form.planId,
      country: form.country,
      experienceLevel: form.experienceLevel,
      message: form.message,
      privacyAccepted,
      locale: 'en',
    });
    if (!validation.ok) {
      setFieldErrors(validation.fields);
      showError(
        validation.fields.length === 1 && validation.fields[0] === 'privacyAccepted'
          ? 'Please accept the Privacy Policy to continue.'
          : 'Please complete the highlighted fields.',
      );
      return;
    }

    submittingRef.current = true;
    setStatus('loading');
    setFieldErrors([]);
    trackEvent('request_early_access', { plan: form.planId || 'unsure', source: 'contact' });

    const result = await submitEarlyAccessRequest({
      fullName: form.fullName,
      email: form.email,
      planId: form.planId,
      country: form.country,
      experienceLevel: form.experienceLevel,
      message: form.message,
      privacyAccepted,
      locale: 'en',
      website: form.website,
    });

    if (result.ok) {
      setRequestId(result.id);
      setStatus(result.duplicate ? 'duplicate' : 'success');
      trackEvent('contact_submitted', { topic: 'early-access', plan: form.planId || 'unsure' });
      showSuccess('Request received.');
    } else {
      setStatus('error');
      showError(
        result.error === 'rate_limited'
          ? 'Please wait a few minutes before trying again.'
          : result.error === 'not_configured'
            ? 'Requests are temporarily unavailable. Please email us directly.'
            : 'We could not submit the request. Please retry or email us directly.',
      );
    }
    generateCaptcha();
    submittingRef.current = false;
  };

  const handleSupportSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;
    if (support.website.trim() !== '') return;
    if (support.name.trim().length < 2) {
      showError('Enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(support.email.trim())) {
      showError('Enter a valid email address.');
      return;
    }
    if (support.subject.trim().length < 3) {
      showError('Enter a subject.');
      return;
    }
    if (support.message.trim().length < 10) {
      showError('Enter a message with at least 10 characters.');
      return;
    }
    if (!privacyAccepted) {
      showError('Please accept the Privacy Policy to continue.');
      return;
    }
    if (Number(answer) !== captcha.a) {
      showError('Incorrect security answer. Please try again.');
      generateCaptcha();
      return;
    }
    submittingRef.current = true;
    setSupportStatus('loading');
    const result = await sendSupportMessage({
      name: support.name,
      email: support.email,
      topic: support.subject,
      message: support.message,
      locale: 'en',
      website: support.website,
    });
    if (result.ok === false) {
      setSupportStatus('error');
      showError(
        result.error === 'rate_limited'
          ? 'Please wait a moment before sending another message.'
          : 'Failed to send the message. Please try again or email us directly.',
      );
    } else {
      setSupportStatus('success');
      trackEvent('contact_submitted', { topic: 'support' });
      setSupport({ name: '', email: '', subject: '', message: '', website: '' });
      showSuccess('Message sent. Our team will reply by email.');
    }
    generateCaptcha();
    submittingRef.current = false;
  };

  const resetAccess = () => {
    setStatus('idle');
    setRequestId(null);
    setFieldErrors([]);
    setForm((prev) => ({ ...prev, message: '', website: '' }));
    setPrivacyAccepted(false);
    generateCaptcha();
  };

  const hasError = (field: EarlyAccessField) => fieldErrors.includes(field);

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="relative pt-[130px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <div className="max-w-3xl">
            <span className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.5em] mb-4 block">
              {isAccess ? 'EARLY ACCESS' : 'SUPPORT'}
            </span>
            <h1 className="font-serif text-[28px] md:text-[46px] font-bold leading-[1.1] mb-4 tracking-[-0.03em] uppercase">
              {isAccess ? 'REQUEST EARLY ACCESS' : 'CONTACT'}
            </h1>
            <p className="max-w-xl text-[14px] leading-relaxed text-slate-400">
              {isAccess
                ? 'Tell us who you are, which plan you are considering and where you trade. We review requests and reply by email during business hours. Response times vary.'
                : 'Send us a message about access, plans or support. We reply by email during business hours. Response times vary.'}
            </p>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-6 py-16 md:px-8 md:py-20">
        <section className="grid grid-cols-1 gap-px border border-white/5 bg-white/5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="flex flex-col justify-center bg-[#080B12] p-8 md:p-12">
            <h2 className="text-[18px] md:text-[24px] font-serif font-bold uppercase tracking-tight">CONTACT INFO</h2>
            <div className="mt-8 space-y-8">
              <div className="flex items-start gap-5">
                <Mail className="mt-1 shrink-0 text-[#C5A059]" size={24} aria-hidden="true" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white">Email</p>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-1 block text-[13px] text-slate-400 hover:text-[#C5A059]">
                    {SUPPORT_EMAIL}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-5">
                <Clock className="mt-1 shrink-0 text-[#C5A059]" size={24} aria-hidden="true" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white">Support hours</p>
                  <p className="mt-1 text-[13px] text-slate-400">Email support during business hours. Response times vary. We do not claim 24/7 coverage.</p>
                </div>
              </div>
            </div>

            <div className="mt-10 border border-yellow-900/30 bg-yellow-950/10 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 shrink-0 text-yellow-600" size={16} aria-hidden="true" />
                <p className="text-[11px] leading-relaxed text-slate-400">{PHASE1.riskShort}</p>
              </div>
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
              {PHASE1.phase1Statement} {PHASE1.responsibility}
            </p>
          </div>

          <div className="bg-[#080B12] p-8 md:p-12">
            {isAccess && status !== 'success' && status !== 'duplicate' && (
              <>
                <h2 className="text-[18px] font-serif font-bold uppercase tracking-tight mb-2">EARLY ACCESS REQUEST</h2>
                {hasPlan && (
                  <p className="mb-6 border border-[#C5A059]/30 bg-[#C5A059]/5 p-3 text-[11px] uppercase tracking-[0.18em] text-[#C5A059]">
                    Selected plan: <span className="text-white">{PLAN_PRICING[planId].name}</span>
                    {' — '}
                    <span className="text-white">{formatUsd(PLAN_PRICING[planId].monthlyUsd)}</span> / month
                  </p>
                )}

                {status === 'error' && (
                  <div role="alert" className="mb-6 border border-red-900/40 bg-red-950/20 p-4 text-[12px] leading-relaxed text-red-300">
                    The request was not submitted. You can retry below or email {SUPPORT_EMAIL}. Nothing was charged and no account was created.
                  </div>
                )}

                <form ref={formRef} className="space-y-5" onSubmit={handleAccessSubmit} noValidate>
                  <div className="hidden" aria-hidden="true">
                    <input
                      type="text"
                      name="website"
                      value={form.website}
                      onChange={(e) => update('website', e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <label htmlFor="ea-name" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Full name</label>
                      <Input id="ea-name" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} className={fieldClass} aria-invalid={hasError('fullName')} autoComplete="name" />
                      {hasError('fullName') && <p className="mt-1 text-[10px] text-red-400">Enter your full name (2–120 characters).</p>}
                    </div>
                    <div>
                      <label htmlFor="ea-email" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Email</label>
                      <Input id="ea-email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} className={fieldClass} aria-invalid={hasError('email')} autoComplete="email" />
                      {hasError('email') && <p className="mt-1 text-[10px] text-red-400">Enter a valid email address.</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <label htmlFor="ea-plan" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Selected plan</label>
                      <select
                        id="ea-plan"
                        value={form.planId}
                        onChange={(e) => update('planId', e.target.value)}
                        className="h-14 w-full border border-white/10 bg-white/[0.03] px-3 text-[12px] text-white focus:border-[#C5A059] focus:outline-none"
                        aria-invalid={hasError('planId')}
                      >
                        <option value="">Choose a plan</option>
                        {PLAN_IDS.map((id) => (
                          <option key={id} value={id}>{PLAN_PRICING[id].name} — ${PLAN_PRICING[id].monthlyUsd}/month</option>
                        ))}
                        <option value="unsure">Not sure yet</option>
                      </select>
                      {hasError('planId') && <p className="mt-1 text-[10px] text-red-400">Choose a plan or “Not sure yet”.</p>}
                    </div>
                    <div>
                      <label htmlFor="ea-country" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Country / jurisdiction</label>
                      <select
                        id="ea-country"
                        value={form.country}
                        onChange={(e) => update('country', e.target.value)}
                        className="h-14 w-full border border-white/10 bg-white/[0.03] px-3 text-[12px] text-white focus:border-[#C5A059] focus:outline-none"
                        aria-invalid={hasError('country')}
                      >
                        <option value="">Choose a country</option>
                        {COUNTRIES.map((country) => (
                          <option key={country.code} value={country.code}>{country.name}</option>
                        ))}
                      </select>
                      {hasError('country') && <p className="mt-1 text-[10px] text-red-400">Choose your country.</p>}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ea-experience" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Experience level</label>
                    <select
                      id="ea-experience"
                      value={form.experienceLevel}
                      onChange={(e) => update('experienceLevel', e.target.value)}
                      className="h-14 w-full border border-white/10 bg-white/[0.03] px-3 text-[12px] text-white focus:border-[#C5A059] focus:outline-none"
                      aria-invalid={hasError('experienceLevel')}
                    >
                      <option value="">Choose your experience level</option>
                      {EXPERIENCE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                    {hasError('experienceLevel') && <p className="mt-1 text-[10px] text-red-400">Choose your experience level.</p>}
                  </div>

                  <div>
                    <label htmlFor="ea-message" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Message</label>
                    <Textarea
                      id="ea-message"
                      value={form.message}
                      onChange={(e) => update('message', e.target.value)}
                      placeholder="What do you want to use Braxel for? Which tools or markets interest you?"
                      className="min-h-[130px] rounded-none border-white/10 bg-white/[0.03] text-[12px] placeholder:text-slate-600 focus:border-[#C5A059]"
                      aria-invalid={hasError('message')}
                    />
                    <p className="mt-1 text-[10px] text-slate-600">Do not include passwords, card numbers, bank details or broker credentials.</p>
                  </div>

                  <div className="flex items-center gap-4 border border-white/10 bg-white/[0.02] p-4">
                    <ShieldCheck className="shrink-0 text-[#C5A059]" size={18} aria-hidden="true" />
                    <div className="flex-1">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Security check: {captcha.q} = ?</p>
                      <Input
                        type="number"
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        className="h-10 rounded-none border-white/10 bg-black text-[12px] focus:border-[#C5A059]"
                        aria-label="Security answer"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-3 text-[11px] leading-relaxed text-slate-500">
                    <Checkbox
                      checked={privacyAccepted}
                      onCheckedChange={(checked) => setPrivacyAccepted(checked === true)}
                      className="mt-0.5 border-white/20 data-[state=checked]:bg-[#C5A059] data-[state=checked]:text-black"
                      aria-label="Privacy consent"
                    />
                    <span>
                      I agree to the{' '}
                      <Link to="/privacy" className="underline hover:text-[#C5A059]">Privacy Policy</Link>
                      {' '}and consent to being contacted about early access.
                    </span>
                  </label>
                  {hasError('privacyAccepted') && <p className="text-[10px] text-red-400">Privacy consent is required.</p>}

                  <Button
                    type="submit"
                    disabled={status === 'loading'}
                    className="h-14 w-full rounded-none bg-[#C5A059] text-[11px] font-black uppercase tracking-[0.2em] text-black hover:bg-[#D6B874]"
                  >
                    {status === 'loading' ? <Loader2 className="animate-spin" aria-hidden="true" /> : 'Submit early-access request'}
                  </Button>
                </form>
                <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
                  Prefer an account first?{' '}
                  <Link to="/register" className="text-[#C5A059] hover:text-white">Create an account</Link>
                  {' '}or{' '}
                  <Link to="/login" className="text-[#C5A059] hover:text-white">sign in</Link>.
                </p>
              </>
            )}

            {isAccess && (status === 'success' || status === 'duplicate') && (
              <div role="status" className="border border-emerald-700/30 bg-emerald-950/15 p-6 md:p-8">
                <CheckCircle2 className="text-emerald-400" size={30} aria-hidden="true" />
                <h2 className="mt-4 text-[20px] font-serif font-bold uppercase tracking-tight">
                  {status === 'duplicate' ? 'Request already received' : 'Request received'}
                </h2>
                <p className="mt-3 text-[13px] leading-relaxed text-slate-300">
                  {status === 'duplicate'
                    ? 'We already have a recent request for this email and plan. There is no need to submit it again.'
                    : 'Your early-access request was stored and sent to our team. We will review it and reply by email during business hours.'}
                </p>
                {requestId && (
                  <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                    Reference: <span className="text-slate-300">{requestId}</span>
                  </p>
                )}
                <p className="mt-4 text-[12px] leading-relaxed text-slate-400">
                  No payment was taken. No account was created. No capital was received. Access is confirmed only after a human review.
                </p>
                <div className="mt-6 flex flex-wrap gap-4">
                  <Link to="/register" className="text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">Create an account</Link>
                  <Link to="/login" className="text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">Sign in</Link>
                  <Link to="/faq" className="text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">Read the FAQ</Link>
                  <button type="button" onClick={resetAccess} className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 hover:text-white">
                    Submit another request
                  </button>
                </div>
              </div>
            )}

            {!isAccess && (
              <>
                <h2 className="text-[18px] font-serif font-bold uppercase tracking-tight mb-6">SUPPORT MESSAGE</h2>
                {supportStatus === 'success' && (
                  <div role="status" className="mb-6 border border-emerald-700/30 bg-emerald-950/15 p-4 text-[12px] text-emerald-300">
                    Message sent. Our team will reply by email during business hours.
                  </div>
                )}
                {supportStatus === 'error' && (
                  <div role="alert" className="mb-6 border border-red-900/40 bg-red-950/20 p-4 text-[12px] text-red-300">
                    The message was not sent. Please retry or email {SUPPORT_EMAIL}.
                  </div>
                )}
                <form className="space-y-5" onSubmit={handleSupportSubmit} noValidate>
                  <div className="hidden" aria-hidden="true">
                    <input type="text" name="website" value={support.website} onChange={(e) => setSupport({ ...support, website: e.target.value })} tabIndex={-1} autoComplete="off" />
                  </div>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <Input value={support.name} onChange={(e) => setSupport({ ...support, name: e.target.value })} placeholder="FULL NAME" className={fieldClass} aria-label="Full name" />
                    <Input type="email" value={support.email} onChange={(e) => setSupport({ ...support, email: e.target.value })} placeholder="EMAIL ADDRESS" className={fieldClass} aria-label="Email" />
                  </div>
                  <Input value={support.subject} onChange={(e) => setSupport({ ...support, subject: e.target.value })} placeholder="SUBJECT" className={fieldClass} aria-label="Subject" />
                  <Textarea value={support.message} onChange={(e) => setSupport({ ...support, message: e.target.value })} placeholder="MESSAGE" className="min-h-[150px] rounded-none border-white/10 bg-white/[0.03] text-[12px] placeholder:text-slate-600 focus:border-[#C5A059]" aria-label="Message" />
                  <div className="flex items-center gap-4 border border-white/10 bg-white/[0.02] p-4">
                    <ShieldCheck className="shrink-0 text-[#C5A059]" size={18} aria-hidden="true" />
                    <div className="flex-1">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Security check: {captcha.q} = ?</p>
                      <Input type="number" value={answer} onChange={(e) => setAnswer(e.target.value)} className="h-10 rounded-none border-white/10 bg-black text-[12px] focus:border-[#C5A059]" aria-label="Security answer" />
                    </div>
                  </div>
                  <label className="flex items-start gap-3 text-[11px] leading-relaxed text-slate-500">
                    <Checkbox checked={privacyAccepted} onCheckedChange={(checked) => setPrivacyAccepted(checked === true)} className="mt-0.5 border-white/20 data-[state=checked]:bg-[#C5A059] data-[state=checked]:text-black" aria-label="Privacy consent" />
                    <span>
                      I agree to the{' '}
                      <Link to="/privacy" className="underline hover:text-[#C5A059]">Privacy Policy</Link>.
                    </span>
                  </label>
                  <Button type="submit" disabled={supportStatus === 'loading'} className="h-14 w-full rounded-none bg-[#C5A059] text-[11px] font-black uppercase tracking-[0.2em] text-black hover:bg-[#D6B874]">
                    {supportStatus === 'loading' ? <Loader2 className="animate-spin" aria-hidden="true" /> : 'Send message'}
                  </Button>
                </form>
              </>
            )}
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Contact;
