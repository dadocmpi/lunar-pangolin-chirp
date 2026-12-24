"use client";

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { notifyOwnerInBackground } from '@/lib/notifyOwner';
import { classifyLinkError, readLinkError } from '@/lib/authFlow';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

const LINK_ERROR_KEY = {
  expired: 'authCallback.expiredLink',
  used: 'authCallback.usedLink',
  invalid: 'authCallback.invalidLink',
} as const;

const AuthCallback = () => {
  const { t } = useTranslation();
  useDocumentMeta('authCallback', { noIndex: true });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedReturnTo = searchParams.get('returnTo');
  const returnTo = requestedReturnTo && /^\/checkout\?plan=[a-z0-9_-]+$/i.test(requestedReturnTo)
    ? requestedReturnTo
    : '/dashboard';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const showLinkError = (code?: string | null, message?: string | null) => {
      setStatus('error');
      setErrorMessage(t(LINK_ERROR_KEY[classifyLinkError({ code, message })]));
    };

    const handleCallback = async () => {
      try {
        // A confirmation link that expired or was already used arrives with an
        // error in the query string or the implicit fragment. Never echo the
        // provider's raw English text.
        const linkError = readLinkError(window.location.hash, window.location.search);
        if (linkError) {
          showLinkError(linkError.code, linkError.description);
          return;
        }

        // Get the code from URL params (OAuth flow)
        const code = searchParams.get('code');

        if (code) {
          // Exchange the code for a session
          const { data, error: sessionError } = await supabase.auth.exchangeCodeForSession(code);

          if (sessionError) throw sessionError;

          if (data.user) {
            notifyOwnerInBackground({
              type: 'novo_cliente',
              subject: `E-mail confirmado — ${data.user.email}`,
              replyTo: data.user.email,
              data: {
                user_id: data.user.id,
                email: data.user.email,
                evento: 'email_confirmed',
                origem: 'auth_callback',
              },
            });
            setStatus('success');
            // Redirect to login after successful confirmation
            setTimeout(() => {
              navigate('/login', { replace: true, state: { from: returnTo } });
            }, 2000);
            return;
          }
        }

        // Fallback: Try to get hash fragment (old Supabase flow)
        const hash = window.location.hash;
        if (hash) {
          const params = new URLSearchParams(hash.substring(1)); // Remove #
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');

          if (accessToken && refreshToken) {
            const { data, error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

            if (sessionError) throw sessionError;

            if (data.user) {
              notifyOwnerInBackground({
                type: 'novo_cliente',
                subject: `E-mail confirmado — ${data.user.email}`,
                replyTo: data.user.email,
                data: {
                  user_id: data.user.id,
                  email: data.user.email,
                  evento: 'email_confirmed',
                  origem: 'auth_callback',
                },
              });
              setStatus('success');
              setTimeout(() => {
                navigate('/login', { replace: true, state: { from: returnTo } });
              }, 2000);
              return;
            }
          }
        }

        // No valid session found
        setStatus('error');
        setErrorMessage(t('authCallback.invalidLink'));
      } catch (error: unknown) {
        // Never log the provider error object; it can contain tokens.
        showLinkError(
          (error as { code?: string } | null)?.code,
          error instanceof Error ? error.message : null,
        );
      }
    };

    handleCallback();
  }, [searchParams, navigate, t]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05070A]">
      <div className="text-center">
        {status === 'loading' && (
          <>
            <div className="w-16 h-16 border-4 border-[#C5A059] border-t-transparent rounded-full animate-spin mx-auto mb-6" />
            <h1 className="text-2xl font-bold text-white mb-2">{t('authCallback.confirmingTitle')}</h1>
            <p className="text-slate-400">{t('authCallback.confirmingDesc')}</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">{t('authCallback.confirmedTitle')}</h1>
            <p className="text-slate-400 mb-4">{t('authCallback.confirmedDesc')}</p>
            <p className="text-[#C5A059] text-sm">{t('authCallback.redirecting')}</p>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">{t('authCallback.failedTitle')}</h1>
            <p className="text-slate-400 mb-4">{errorMessage}</p>
            <button
              onClick={() => navigate('/login', { replace: true })}
              className="px-6 py-3 bg-[#C5A059] text-white font-bold text-sm uppercase tracking-wider rounded-none hover:bg-[#B08D48] transition-colors"
            >
              {t('authCallback.goToLogin')}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default AuthCallback;
