"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Mail, Clock, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { useTranslation } from 'react-i18next';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { showSuccess, showError } from '@/utils/toast';
import { sendSupportMessage, SUPPORT_EMAIL } from '@/lib/support';
import { Link, useSearchParams } from 'react-router-dom';

const Contact = () => {
  const { t, i18n } = useTranslation();
  useDocumentMeta('contact');
  const [searchParams] = useSearchParams();
  const selectedPlan = searchParams.get('plan');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [captcha, setCaptcha] = useState({ q: '', a: 0 });
  const [userAnswer, setUserAnswer] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
    website: ''
  });

  useEffect(() => {
    generateCaptcha();
  }, []);

  useEffect(() => {
    if (!selectedPlan) return;
    setFormData((prev) => ({
      ...prev,
      subject: prev.subject || t('contact.accessSubject', { plan: selectedPlan }),
      message: prev.message || t('contact.accessMessage', { plan: selectedPlan }),
    }));
  }, [selectedPlan, t]);

  const generateCaptcha = () => {
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    setCaptcha({ q: `${num1} + ${num2}`, a: num1 + num2 });
    setUserAnswer('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submittingRef.current) return;

    if (formData.website) {
      return;
    }

    if (!privacyAccepted) {
      showError(t('contact.privacyRequired'));
      return;
    }

    if (parseInt(userAnswer) !== captcha.a) {
      showError(t('contact.incorrectAnswer'));
      generateCaptcha();
      return;
    }

    if (cooldown) {
      showError(t('contact.waitMessage'));
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    const result = await sendSupportMessage({
      name: formData.name,
      email: formData.email,
      topic: formData.subject,
      message: formData.message,
      locale: i18n.resolvedLanguage ?? i18n.language ?? 'en',
      website: formData.website,
    });

    if (result.ok === false) {
      showError(
        result.error === 'rate_limited'
          ? t('contact.waitMessage')
          : t('contact.messageFailed'),
      );
      generateCaptcha();
      setLoading(false);
      submittingRef.current = false;
      return;
    }

    showSuccess(t('contact.messageSent'));
    setFormData({ name: '', email: '', subject: '', message: '', website: '' });
    setPrivacyAccepted(false);
    generateCaptcha();

    setCooldown(true);
    setTimeout(() => setCooldown(false), 60000);
    setLoading(false);
    submittingRef.current = false;
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#D4AF37] selection:text-black">
      <Navbar />

      <section className="relative pt-[120px] pb-20 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-8">
          <div className="max-w-3xl animate-fadeInUp">
            <span className="text-[#D4AF37] text-[10px] font-bold uppercase tracking-[0.5em] mb-4 block">{t('contact.badge')}</span>
            <h1 className="font-serif text-[28px] md:text-[48px] font-bold leading-[1.1] mb-6 tracking-[-0.03em] uppercase">
              {t('contact.title')} <br />
              <span className="text-white">{t('contact.subtitle')}</span>
            </h1>
            <p className="font-sans text-[14px] md:text-[17px] text-slate-400 max-w-xl leading-relaxed">
              {t('contact.desc')}
            </p>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-8 py-24">
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-white/5 border border-white/5 overflow-hidden">
          <div className="p-12 md:p-16 bg-[#080B12] flex flex-col justify-center">
            <h2 className="text-[20px] md:text-[28px] font-serif font-bold tracking-tighter mb-12 uppercase">{t('contact.infoTitle')}</h2>
            <div className="space-y-10">
              <div className="flex items-start gap-6 group">
                <div className="text-[#D4AF37] mt-1 group-hover:scale-110 transition-transform"><Mail size={28} aria-hidden="true" /></div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[3px] text-white mb-2">{t('contact.emailLabel')}</p>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-slate-400 text-[14px] hover:text-[#D4AF37] transition-colors">{SUPPORT_EMAIL}</a>
                </div>
              </div>

              <div className="flex items-start gap-6 group">
                <div className="text-[#D4AF37] mt-1 group-hover:scale-110 transition-transform"><Clock size={28} aria-hidden="true" /></div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[3px] text-white mb-2">{t('contact.supportHours')}</p>
                  <p className="text-slate-400 text-[14px]">{t('contact.institutionalSupport')}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="p-12 md:p-16 bg-[#080B12]">
            <h2 className="text-[20px] font-serif font-bold uppercase tracking-tighter mb-10">{t('contact.formTitle')}</h2>

            {selectedPlan && (
              <div className="mb-8 border border-[#D4AF37]/30 bg-[#D4AF37]/5 p-4">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  {t('contact.selectedPlan')}: <span className="text-white">{selectedPlan}</span>
                </p>
              </div>
            )}

            <form className="space-y-6" onSubmit={handleSubmit} noValidate>
              <div className="hidden" aria-hidden="true">
                <Input
                  type="text"
                  name="website"
                  value={formData.website}
                  onChange={(e) => setFormData({...formData, website: e.target.value})}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  required
                  aria-label={t('contact.placeholders.name')}
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder={t('contact.placeholders.name')}
                  className="bg-white/[0.03] border-white/10 rounded-none h-14 text-[11px] font-bold uppercase tracking-[2px] placeholder:text-slate-700 focus:border-[#D4AF37] transition-colors"
                />
                <Input
                  required
                  type="email"
                  aria-label={t('contact.placeholders.email')}
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  placeholder={t('contact.placeholders.email')}
                  className="bg-white/[0.03] border-white/10 rounded-none h-14 text-[11px] font-bold uppercase tracking-[2px] placeholder:text-slate-700 focus:border-[#D4AF37] transition-colors"
                />
              </div>
              <Input
                required
                aria-label={t('contact.placeholders.subject')}
                value={formData.subject}
                onChange={(e) => setFormData({...formData, subject: e.target.value})}
                placeholder={t('contact.placeholders.subject')}
                className="bg-white/[0.03] border-white/10 rounded-none h-14 text-[11px] font-bold uppercase tracking-[2px] placeholder:text-slate-700 focus:border-[#D4AF37] transition-colors"
              />
              <Textarea
                required
                aria-label={t('contact.placeholders.message')}
                value={formData.message}
                onChange={(e) => setFormData({...formData, message: e.target.value})}
                placeholder={t('contact.placeholders.message')}
                className="bg-white/[0.03] border-white/10 rounded-none min-h-[160px] text-[11px] font-bold uppercase tracking-[2px] placeholder:text-slate-700 focus:border-[#D4AF37] transition-colors"
              />

              <div className="flex items-center gap-4 p-4 bg-white/[0.02] border border-white/10">
                <ShieldCheck className="text-[#D4AF37]" size={20} aria-hidden="true" />
                <div className="flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{t('contact.securityChallenge')}: {captcha.q} = ?</p>
                  <Input
                    required
                    type="number"
                    aria-label={t('contact.securityAnswer')}
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    placeholder={t('contact.securityAnswer')}
                    className="bg-black border-white/10 rounded-none h-10 text-[11px] font-bold uppercase tracking-[2px] focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 text-[10px] text-slate-500 leading-relaxed cursor-pointer">
                <Checkbox
                  checked={privacyAccepted}
                  onCheckedChange={(checked) => setPrivacyAccepted(checked === true)}
                  className="mt-0.5 border-white/20 data-[state=checked]:bg-[#D4AF37] data-[state=checked]:text-black"
                  aria-label={t('contact.privacyRequired')}
                />
                <span>
                  {t('contact.consentPre')}{' '}
                  <Link to="/privacy" className="underline hover:text-[#D4AF37]">
                    {t('footer.privacy')}
                  </Link>
                  {'. '}{t('contact.consentPost')}
                </span>
              </label>

              <Button
                disabled={loading || cooldown}
                className="w-full bg-[#D4AF37] hover:bg-[#B08D48] text-black rounded-none h-16 text-[12px] font-black uppercase tracking-[2px] transition-all border-none"
              >
                {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : cooldown ? t('contact.cooldown') + "..." : t('contact.sendBtn')}
              </Button>
            </form>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Contact;
