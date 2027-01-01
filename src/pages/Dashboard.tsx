"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import LogoBraxel from '@/components/LogoBraxel';
import TradingTerminal from '@/components/terminal/TradingTerminal';
import PerformancePanel from '@/components/terminal/PerformancePanel';
import TradovateConnectCard from '@/components/TradovateConnectCard';
import TradovateWelcome from '@/components/TradovateWelcome';
import ActivateAccountView from '@/components/ActivateAccountView';
import ProfileEditor from '@/components/profile/ProfileEditor';
import PaymentLifecycleCard from '@/components/dashboard/PaymentLifecycleCard';
import ProfileHeader from '@/components/dashboard/ProfileHeader';
import MyAccountsSection from '@/components/dashboard/MyAccountsSection';
import PaymentActivitySection from '@/components/dashboard/PaymentActivitySection';
import IntegrationsSection from '@/components/dashboard/IntegrationsSection';
import SupportSection from '@/components/dashboard/SupportSection';
import ProviderPanel from '@/components/dashboard/ProviderPanel';
import OverviewSection from '@/components/dashboard/OverviewSection';
import Phase1ToolsSection from '@/components/dashboard/Phase1ToolsSection';
import AccountDetailsPage from '@/components/dashboard/AccountDetailsPage';
import SupportChatbot from '@/components/SupportChatbot';
import { AUTH_SESSION_WAIT_MS, getSessionBounded } from '@/lib/authSession';
import SupportChatbotBoundary from '@/components/SupportChatbotBoundary';
import {
  User,
  Loader2,
  ArrowUpRight,
  AlertCircle,
  Save,
  Smartphone,
  FileText,
  Activity,
  Shield,
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  BarChart3,
  Settings,
  Mail,
  Lock,
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  ChevronDown,
  ChevronLeft,
  Globe,
  CreditCard,
  Plug,
  BadgeCheck,
  Layers,
  LifeBuoy,
  ShieldAlert,
  Link2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { notifyOwner } from '@/lib/notifyOwner';
import { showError, showSuccess } from '@/utils/toast';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '@/hooks/useCurrency';
import { useTradovateConnection } from '@/hooks/useTradovateConnection';
import { useLatestPaymentStatus } from '@/hooks/usePaymentStatus';
import { useCustomerAccounts } from '@/hooks/useCustomerAccounts';
import { useExecutionCapability } from '@/hooks/useExecutionCapability';
import { useActivationConfig } from '@/lib/activationConfig';
import { isPaidAccessEnabled, usePhase1Config } from '@/lib/phase1';
import { useProviderOnboarding } from '@/lib/providers';
import { useLanguageLocale } from '@/hooks/useLanguageLocale';
import { computePerformance } from '@/lib/tradovate/performance';
import type { CustomerAccount } from '@/lib/accounts';
import {
  resolvePerformanceSummary,
  resolveTransactions,
  resolveAuditLog,
  type TradeLike,
  type WithdrawalLike,
} from '@/lib/dashboardData';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

/** "2026-06" -> a short localized month label, e.g. "Jun 2026". */
function formatMonthLabel(key: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m) return key;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** ISO timestamp -> short localized date + time, or an em dash when absent. */
function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  // Explicit 4-digit year: "short" can render a 2-digit year, which is
  // ambiguous for an international audience.
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const DashboardInner = () => {
  const { t, i18n } = useTranslation();
  const { convertPrice, currency } = useCurrency();
  const locale = useLanguageLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const routeSegment = useMemo(() => {
    const path = location.pathname.replace(/\/+$/, '');
    const match = /^\/dashboard(?:\/(.*))?$/.exec(path);
    return match?.[1] ?? '';
  }, [location.pathname]);
  const detailKey = useMemo(() => {
    const match = /^accounts\/(.+)$/.exec(routeSegment);
    return match ? decodeURIComponent(match[1]) : null;
  }, [routeSegment]);
  const activeView = useMemo(() => {
    if (detailKey) return 'accountDetails';
    switch (routeSegment) {
      case '':
      case 'accounts':
        return 'accounts';
      case 'overview':
        return 'overview';
      case 'activity':
        return 'payments';
      case 'integrations':
        return 'integrations';
      case 'provider':
        return 'provider';
      case 'support':
        return 'support';
      case 'profile':
        return 'myprofile';
      case 'settings':
        return 'settings';
      case 'withdrawals':
        return 'withdraw';
      case 'performance':
        return 'performance';
      case 'terminal':
        return 'tradovate';
      case 'activation':
        return 'activate';
      case 'audit-log':
        return 'auditlog';
      default:
        return 'notFound';
    }
  }, [routeSegment, detailKey]);
  const setActiveView = (view: string) => {
    const paths: Record<string, string> = {
      accounts: '/dashboard/accounts',
      overview: '/dashboard/overview',
      payments: '/dashboard/activity',
      activity: '/dashboard/activity',
      integrations: '/dashboard/integrations',
      provider: '/dashboard/provider',
      support: '/dashboard/support',
      myprofile: '/dashboard/profile',
      settings: '/dashboard/settings',
      withdraw: '/dashboard/withdrawals',
      performance: '/dashboard/performance',
      tradovate: '/dashboard/terminal',
      activate: '/dashboard/activation',
      auditlog: '/dashboard/audit-log',
    };
    navigate(paths[view] ?? '/dashboard/accounts');
  };
  // First-run soft gate: drives the welcome screen in the Integrations route only.
  const tradovate = useTradovateConnection(true);
  // Account-activation flow config (firms, plan, ACTIVATION_FLOW_ENABLED).
  const activation = useActivationConfig();
  const phase1 = usePhase1Config();
  const activationAvailable = activation.config.enabled && isPaidAccessEnabled(phase1.config);
  // Server-authoritative payment lifecycle for the dashboard payment card.
  const paymentStatus = useLatestPaymentStatus(15000);
  const providerOnboarding = useProviderOnboarding(true);
  // The customer's own account/payment rows, merged for the "My Accounts" view.
  const accounts = useCustomerAccounts({
    enabled: tradovate.enabled,
    loading: tradovate.loading,
    error: Boolean(tradovate.error),
    integrations: tradovate.integrations,
  });
  // Execution capability is server-reported and fail-closed.
  const execution = useExecutionCapability(activation.config.enabled);
  const [settingsTab, setSettingsTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  interface ServiceRecord {
    id: string;
    name?: string | null;
    description?: string | null;
    price?: number | null;
    plan_name?: string | null;
    account_id?: string | null;
    balance?: string | number | null;
    status?: string | null;
  }

  interface ProfileRecord {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    full_name?: string | null;
    profile_completed?: boolean | null;
    email?: string | null;
    kyc_status?: "pending" | "submitted" | "approved" | "rejected" | null;
    kyc_country?: string | null;
    kyc_method?: string | null;
    kyc_document_type?: string | null;
    kyc_document_url?: string | null;
  }

  const [services, setServices] = useState<ServiceRecord[]>([]);
  // Real data for the performance view: closed trades (net PnL) and the user's
  // withdrawal requests. No mock/demo rows — empty stays empty.
  const [trades, setTrades] = useState<TradeLike[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalLike[]>([]);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [user, setUser] = useState<{ id: string; email?: string | null; email_confirmed_at?: string | null; user_metadata?: Record<string, unknown> | null } | null>(null);

  // KYC state - NEW IMPROVED FLOW
  const [kycStatus, setKycStatus] = useState<'pending' | 'submitted' | 'approved' | 'rejected'>('pending');
  const [kycReviewReason, setKycReviewReason] = useState<string | null>(null);
  // Profile edit state
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [emailChangeRequested, setEmailChangeRequested] = useState(false);
  const [emailConfirmCode, setEmailConfirmCode] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    // Dashboard needs auth to show anything. Without Supabase configured there
    // is no session to read, so fail closed to the unauthenticated state instead
    // of throwing from the client proxy.
    fetchData();

    const setupRealtime = async () => {
      const { data: { session } } = await getSessionBounded();
      const user = session?.user ?? null;
      if (!user) return;

      // Subscribe to services changes (for portfolio updates)
      const servicesChannel = supabase
        .channel('services-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'services',
            filter: `user_id=eq.${user.id}`
          },
          () => { fetchData(); }
        )
        .subscribe();

      // Subscribe to profile changes (for real-time KYC status updates)
      const profileChannel = supabase
        .channel('profile-kyc-changes')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'profiles',
            filter: `id=eq.${user.id}`
          },
          (payload) => {
            const newKycStatus = (payload.new as { kyc_status?: "pending" | "submitted" | "approved" | "rejected" | null } | null)?.kyc_status;
            if (newKycStatus) {
              setKycStatus(newKycStatus);
              if (newKycStatus === 'approved') {
                showSuccess(t('dashboard.identityVerified'));
              } else if (newKycStatus === 'rejected') {
                showError(t('dashboard.verificationRejected'));
              }
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(servicesChannel);
        supabase.removeChannel(profileChannel);
      };
    };

    setupRealtime();
  }, []);

  const fetchData = async () => {
    try {
      const { data: { session } } = await getSessionBounded();
      const user = session?.user ?? null;
      if (!user) {
        setUnauthenticated(true);
        setLoading(false);
        return;
      }
      setUser(user);

      const { data: servicesData } = await supabase
        .from('services')
        .select('*')
        .eq('user_id', user.id)
        .is('archived_at', null)
        .order('created_at', { ascending: false });

      setServices(servicesData || []);

      // Real performance inputs. Both are owner-readable under RLS; a failure
      // must not blank the dashboard, so each is guarded and falls back to [].
      try {
        const { data: tradeData } = await supabase
          .from('trades')
          .select('root_symbol, symbol, side, quantity, entry_price, exit_price, opened_at, closed_at, net_pnl, status')
          .order('opened_at', { ascending: false });
        setTrades((tradeData as TradeLike[] | null) ?? []);
      } catch {
        setTrades([]);
      }

      try {
        const { data: withdrawalData } = await supabase
          .from('withdrawal_requests')
          .select('id, amount_cents, currency, method, status, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        setWithdrawals((withdrawalData as WithdrawalLike[] | null) ?? []);
      } catch {
        setWithdrawals([]);
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      const p = profileData || { first_name: user.user_metadata?.full_name || '', last_name: '' };
      setProfile(p);
      setEditFirstName(p.first_name || '');
      setEditLastName(p.last_name || '');
      setEditEmail(user.email || '');

      // KYC status: the latest submission wins over the profile fallback, so a
      // resubmission or a reviewer decision is reflected immediately.
      const { data: submission } = await supabase
        .from('kyc_submissions')
        .select('status, review_reason, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const fromProfile = (profileData as { kyc_status?: string | null } | null)?.kyc_status;
      const effective = (submission?.status as string | undefined) ??
        (fromProfile === 'approved' || fromProfile === 'submitted' || fromProfile === 'rejected'
          ? fromProfile
          : 'pending');
      setKycStatus(effective as 'pending' | 'submitted' | 'approved' | 'rejected');
      setKycReviewReason((submission?.review_reason as string | null) ?? null);
    } catch (error: unknown) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem('rememberedEmail');
    localStorage.removeItem('sessionExpiry');
    await supabase.auth.signOut();
    navigate('/login');
  };

  const profileName = (
    profile?.full_name ||
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    (user?.user_metadata?.full_name as string | undefined) ||
    ""
  ).trim();

  const refreshAll = () => {
    void accounts.refresh();
    tradovate.refresh();
    paymentStatus.reload();
  };

  // The details route always reads the latest server-derived record for the
  // same stable key; a refresh cannot leave a stale status on screen.
  const selectedAccount = useMemo(() => {
    if (!detailKey) return null;
    return accounts.accounts.find(
      (account) => account.accountId === detailKey || account.key === detailKey,
    ) ?? null;
  }, [detailKey, accounts.accounts]);

  const openAccount = (account: CustomerAccount) => {
    navigate(`/dashboard/accounts/${encodeURIComponent(account.accountId ?? account.key)}`);
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({ id: user.id, first_name: editFirstName, last_name: editLastName });

      if (error) throw error;

      setProfile({ ...profile, first_name: editFirstName, last_name: editLastName });
      await notifyOwner({
        type: 'conta',
        subject: 'Dados da conta alterados (perfil)',
        replyTo: user?.email,
        data: {
          email: user?.email,
          evento: 'profile_updated',
          nome: `${editFirstName} ${editLastName}`.trim(),
          origem: 'dashboard',
        },
      });
      showSuccess(t('dashboard.profileUpdated'));
    } catch (err: unknown) {
      showError(t('dashboard.failedUpdateProfile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEmailChange = async () => {
    if (editEmail === user?.email) {
      showError(t('dashboard.differentEmail'));
      return;
    }
    try {
      const { error } = await supabase.auth.updateUser({ email: editEmail });
      if (error) throw error;
      setEmailChangeRequested(true);
      await notifyOwner({
        type: 'conta',
        subject: 'Alteração de e-mail solicitada',
        replyTo: editEmail,
        data: {
          email_atual: user?.email,
          novo_email: editEmail,
          evento: 'email_change_requested',
          origem: 'dashboard',
        },
      });
      showSuccess(t('dashboard.confirmationLinkSent'));
    } catch (err: unknown) {
      showError(t('dashboard.failedEmail'));
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmNewPassword) {
      showError(t('dashboard.passwordsDoNotMatch'));
      return;
    }
    if (newPassword.length < 8) {
      showError(t('dashboard.passwordTooShort'));
      return;
    }
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      await notifyOwner({
        type: 'conta',
        subject: 'Senha da conta alterada',
        replyTo: user?.email,
        data: {
          email: user?.email,
          evento: 'password_changed',
          origem: 'dashboard',
        },
      });
      showSuccess(t('dashboard.passwordChanged'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: unknown) {
      showError(t('dashboard.failedPassword'));
    } finally {
      setChangingPassword(false);
    }
  };


  // Derived, real view models. Every figure below comes from the user's own
  // rows; there is no hardcoded performance number and no demo fallback.
  const performance = useMemo(
    () => resolvePerformanceSummary({ services, trades }),
    [services, trades],
  );
  const transactions = useMemo(() => resolveTransactions(withdrawals), [withdrawals]);
  const auditLog = useMemo(() => resolveAuditLog(trades), [trades]);
  // Rich performance stats from the same real closed trades.
  const tradeStats = useMemo(() => computePerformance(trades), [trades]);

  // KYC no longer blocks the terminal. It is enforced only at withdrawal time
  // (server-side), and remains optional/voluntary in Settings.

  if (unauthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070A]">
        <Loader2 className="animate-spin text-[#C5A059]" size={40} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#05070A] text-white selection:bg-[#C5A059] selection:text-black">
      {/* Restrained institutional backdrop: a faint gold/steel wash, no consumer gradients. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(1100px_520px_at_12%_-8%,rgba(197,160,89,0.10),transparent_60%),radial-gradient(900px_480px_at_100%_0%,rgba(38,64,110,0.16),transparent_55%)]"
      />

      <div className="relative z-10">
        <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05070A]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-3 px-4 md:px-8">
            <Link
              to="/"
              className="group flex items-center gap-3 outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
            >
              <LogoBraxel size="md" className="opacity-95 transition-opacity group-hover:opacity-100" />
              <span className="flex flex-col leading-none">
                <span className="t-small font-black tracking-[0.34em] text-white">BRAXEL</span>
                <span className="t-label mt-1 font-semibold tracking-[0.52em] text-[#C5A059]">MARKETS</span>
              </span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              <ProfileHeader
                name={profileName}
                email={user?.email ?? ''}
                profileComplete={profile?.profile_completed === true}
                language={i18n.language || 'en'}
                onProfile={() => setActiveView('myprofile')}
                onSecurity={() => { setActiveView('settings'); setSettingsTab('security'); }}
                onSupport={() => setActiveView('support')}
                onLogout={handleLogout}
              />
            </div>
          </div>
        </header>

        <div className="sticky top-16 z-30 border-b border-white/[0.06] bg-[#070A10]/70 backdrop-blur-xl">
          <div className="mx-auto max-w-[1480px] px-4 md:px-8">
            <nav
              aria-label={t('accountsPage.nav.overview')}
              className="flex items-center gap-1 overflow-x-auto"
            >
              {[
                { id: 'overview', path: '/dashboard/overview', label: t('accountsPage.nav.overview'), icon: <Activity size={15} /> },
                { id: 'accounts', path: '/dashboard/accounts', label: t('accountsPage.nav.accounts'), icon: <Layers size={15} /> },
                { id: 'payments', path: '/dashboard/activity', label: t('accountsPage.nav.activity'), icon: <CreditCard size={15} /> },
                { id: 'integrations', path: '/dashboard/integrations', label: t('accountsPage.nav.integrations'), icon: <Plug size={15} /> },
                { id: 'provider', path: '/dashboard/provider', label: t('providerOnboarding.navLabel'), icon: <Link2 size={15} /> },
                { id: 'support', path: '/dashboard/support', label: t('accountsPage.nav.support'), icon: <LifeBuoy size={15} /> },
              ].map((item) => (
                <Link
                  key={item.id}
                  to={item.path}
                  aria-current={activeView === item.id ? 'page' : undefined}
                  className={cn(
                    "t-label relative flex h-12 shrink-0 items-center gap-2 px-4 font-black uppercase tracking-[0.18em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]",
                    activeView === item.id
                      ? "text-white"
                      : "text-slate-400 hover:text-slate-200",
                  )}
                >
                  {item.icon}
                  {item.label}
                  {activeView === item.id && (
                    <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-px bg-[#C5A059]" />
                  )}
                </Link>
              ))}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "t-label relative flex h-12 shrink-0 items-center gap-2 px-4 font-black uppercase tracking-[0.18em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]",
                      ['performance', 'tradovate', 'activate'].includes(activeView)
                        ? "text-white"
                        : "text-slate-400 hover:text-slate-200",
                    )}
                  >
                    <Settings size={15} />
                    {t('accountsPage.nav.more')}
                    <ChevronDown size={12} aria-hidden="true" />
                    {['performance', 'tradovate', 'activate'].includes(activeView) && (
                      <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-px bg-[#C5A059]" />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={10}
                  className="min-w-[220px] rounded-none border-white/10 bg-[#080B12] p-0 text-white"
                >
                  {[
                    ...(activationAvailable
                      ? [{ id: 'activate', label: t('activation.navLabel'), icon: <BadgeCheck size={15} /> }]
                      : []),
                    { id: 'performance', label: t('dashboard.navPerformance'), icon: <BarChart3 size={15} /> },
                    ...(tradovate.enabled
                      ? [{ id: 'tradovate', label: t('nav.tradovate'), icon: <Plug size={15} /> }]
                      : []),
                  ].map((item) => (
                    <DropdownMenuItem
                      key={item.id}
                      onClick={() => setActiveView(item.id)}
                      className="t-label cursor-pointer rounded-none p-3 font-bold uppercase tracking-widest hover:bg-[#C5A059] hover:text-black focus:bg-[#C5A059] focus:text-black"
                    >
                      <span className="me-3" aria-hidden="true">{item.icon}</span>
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </nav>
          </div>
        </div>

        <main id="main-content" className="mx-auto max-w-[1480px] px-4 pb-24 pt-8 md:px-8">

            {/* The bare /dashboard URL lands on the accounts domain. */}
            {routeSegment === '' && <Navigate to="/dashboard/accounts" replace />}
            {activeView === 'notFound' && <Navigate to="/dashboard/accounts" replace />}

            {/* Overview — account counts and domain links only. */}
            {activeView === 'overview' && (
              <div className="space-y-10">
                <OverviewSection
                  accounts={accounts.accounts}
                  loading={accounts.loading}
                  onAccounts={() => setActiveView('accounts')}
                />
                <Phase1ToolsSection />
              </div>
            )}

            {/* My Accounts — the only content on the accounts home. */}
            {activeView === 'accounts' && routeSegment !== '' && (
              <MyAccountsSection
                accounts={accounts.accounts}
                loading={accounts.loading}
                refreshing={accounts.refreshing}
                error={accounts.error}
                onRefresh={refreshAll}
                onDetails={openAccount}
                onSupport={() => setActiveView('support')}
              />
            )}

            {/* Account details — a dedicated view with the compact lifecycle. */}
            {activeView === 'accountDetails' && (
              <AccountDetailsPage
                account={selectedAccount}
                loading={accounts.loading}
                refreshing={accounts.refreshing}
                onRefresh={refreshAll}
                onActivity={() => setActiveView('payments')}
                onIntegrations={() => setActiveView('integrations')}
                onSupport={() => setActiveView('support')}
              />
            )}

            {/* Activity — a dedicated history domain, never an account list. */}
            {activeView === 'payments' && (
              <div className="space-y-8">
                <div>
                  <span className="t-label block font-black uppercase tracking-[0.4em] text-[#C5A059]">
                    {t('accountsPage.activity.eyebrow')}
                  </span>
                  <h1 className="t-hero mt-2 font-black uppercase tracking-tight text-white">
                    {t('accountsPage.activity.title')}
                  </h1>
                  <p className="t-body mt-2 max-w-2xl leading-relaxed text-slate-400">
                    {t('accountsPage.activity.subtitle')}
                  </p>
                </div>
                {/* One empty state only: the lifecycle card appears when there
                    is a payment (or a read failure); otherwise the history
                    panel below already explains that nothing exists yet. */}
                {(Boolean(paymentStatus.response?.payment) ||
                  Boolean(paymentStatus.response?.lifecycle) ||
                  Boolean(paymentStatus.error)) && (
                  <PaymentLifecycleCard response={paymentStatus.response} error={paymentStatus.error} />
                )}
                <PaymentActivitySection
                  hideHeader
                  payments={accounts.payments}
                  loading={accounts.loading}
                  refreshing={accounts.refreshing}
                  error={accounts.error}
                  onRefresh={refreshAll}
                />
              </div>
            )}

            {/* Integrations — read-only provider connections + execution status */}
            {activeView === 'integrations' && (
              tradovate.enabled && tradovate.welcomeShow ? (
                <TradovateWelcome
                  onConnected={tradovate.refresh}
                  onSkip={tradovate.skipWelcome}
                />
              ) : (
                <div className="space-y-8">
                  {/* Prominent connect entry point; hidden when the feature is off. */}
                  {tradovate.enabled && <TradovateConnectCard />}
                  <IntegrationsSection tradovate={tradovate} execution={execution} />
                </div>
              )
            )}

            {/* Provider — supported-provider onboarding state, permissions and revocation */}
            {activeView === 'provider' && (
              <ProviderPanel
                onboarding={providerOnboarding.onboarding}
                provider={providerOnboarding.provider}
                loading={providerOnboarding.loading}
                error={providerOnboarding.error}
                unavailable={providerOnboarding.unavailable}
                paymentStatus={paymentStatus.response}
                onDisconnect={providerOnboarding.disconnect}
              />
            )}

            {/* Support — assistant, contact and onboarding guide */}
            {activeView === 'support' && <SupportSection />}

            {/* Tradovate trading terminal — real data from the user's linked
                account (balance, positions, orders, journal, performance).
                Hidden entirely when the feature is off at runtime. */}
            {activeView === 'tradovate' && tradovate.enabled && (
              <TradingTerminal />
            )}

            {/* Activate account — request activation of the signals plan after
                buying a prop-firm account, or the "Plan active" onboarding. */}
            {activeView === 'activate' && activationAvailable && (
              <ActivateAccountView />
            )}
            {activeView === 'activate' && !activationAvailable && (
              <div className="border border-yellow-900/30 bg-yellow-950/10 p-8">
                <ShieldAlert className="text-yellow-600" size={26} aria-hidden="true" />
                <h1 className="t-hero mt-4 font-black uppercase tracking-tighter">{t('phase1.unavailable')}</h1>
                <p className="t-body mt-3 max-w-2xl leading-relaxed text-slate-400">{t('phase1.depositsUnavailable')}</p>
                <p className="t-body mt-2 max-w-2xl leading-relaxed text-slate-400">{t('phase1.phase1Statement')}</p>
              </div>
            )}

            {/* My profile — view and edit the saved contact + billing data */}
            {activeView === 'myprofile' && <ProfileEditor />}

            {/* Performance View — real stats computed from the user's trades */}
            {activeView === 'performance' && (
              <div className="space-y-8">
                <div>
                  <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-2 block">{t('dashboard.analytics')}</span>
                  <h1 className="t-hero font-black uppercase tracking-tighter">{t('dashboard.performanceTitle')}</h1>
                </div>

                <PerformancePanel stats={tradeStats} locale={locale} />

                <div className="bg-[#0A0E15] border border-white/10 p-8">
                  <h3 className="t-card font-bold uppercase tracking-[0.3em] text-slate-400 mb-6">{t('dashboard.monthlyReturns')}</h3>
                  {performance.monthlyReturns.length === 0 ? (
                    <div className="p-10 border border-dashed border-white/10 text-center">
                      <p className="t-label text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.noPerformanceData')}</p>
                      <p className="t-body text-slate-400 mt-2">{t('dashboard.noPerformanceDataHint')}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
                      {performance.monthlyReturns.map((r) => (
                        <div key={r.month} className="text-center p-4 bg-white/[0.02] border border-white/5">
                          <p className="t-label text-slate-400 font-bold uppercase tracking-widest mb-2">{formatMonthLabel(r.month)}</p>
                          <p className={cn("t-body font-bold", r.value >= 0 ? "text-emerald-500" : "text-red-500")}>
                            {r.value >= 0 ? '+' : ''}{convertPrice(r.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Phase 1: withdrawals are disabled. No form, no fake balance. */}
            {activeView === 'withdraw' && (
              <div className="border border-yellow-900/30 bg-yellow-950/10 p-8">
                <ShieldAlert className="text-yellow-600" size={26} aria-hidden="true" />
                <h1 className="t-hero mt-4 font-black uppercase tracking-tighter">{t('phase1.unavailable')}</h1>
                <p className="t-body mt-3 max-w-2xl leading-relaxed text-slate-400">{t('phase1.withdrawalsUnavailable')}</p>
                <p className="t-body mt-2 max-w-2xl leading-relaxed text-slate-400">{t('phase1.phase1Statement')}</p>
              </div>
            )}

            {/* Audit Log View */}
            {activeView === 'auditlog' && (
              <div className="space-y-8">
                <div>
                  <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-2 block">{t('dashboard.operations')}</span>
                  <h1 className="t-hero font-black uppercase tracking-tighter">{t('dashboard.auditLogTitle')}</h1>
                  <p className="t-body text-slate-400 mt-2">{t('dashboard.auditLogDesc')}</p>
                </div>

                {auditLog.length === 0 ? (
                  <div className="p-12 border border-dashed border-white/10 bg-[#0A0E15] text-center">
                    <Activity size={32} className="mx-auto text-slate-700 mb-4" />
                    <p className="t-label text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.noAuditLog')}</p>
                  </div>
                ) : (
                <div className="bg-[#0A0E15] border border-white/10 overflow-x-auto">
                  <table className="w-full min-w-[600px]">
                    <thead>
                      <tr className="border-b border-white/5">
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.asset')}</th>
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.type')}</th>
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.entry')}</th>
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.exit')}</th>
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.profit')}</th>
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.time')}</th>
                        <th className="t-label text-start p-4 font-bold uppercase tracking-widest text-slate-400">{t('dashboard.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLog.map((op) => (
                        <tr key={op.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                          <td className="t-small p-4 font-bold text-white">{op.asset}</td>
                          <td className="p-4">
                            <span className={cn("t-label font-bold uppercase tracking-widest px-2 py-1", op.side === 'long' ? 'text-emerald-500 bg-emerald-500/10' : 'text-red-400 bg-red-500/10')}>
                              {t(`tradovate.side.${op.side}`)}
                            </span>
                          </td>
                          <td className="t-small p-4 text-slate-300 font-mono">${op.entry}</td>
                          <td className="t-small p-4 text-slate-300 font-mono">{op.exit === null ? '—' : `$${op.exit}`}</td>
                          <td className={cn("t-small p-4 font-bold", op.netPnl >= 0 ? "text-emerald-500" : "text-red-400")}>
                            {op.netPnl >= 0 ? '+' : ''}{convertPrice(op.netPnl)}
                          </td>
                          <td className="t-small p-4 text-slate-400">{formatDateTime(op.time)}</td>
                          <td className="p-4">
                            <span className={cn("t-label font-bold uppercase tracking-widest", op.status === 'open' ? 'text-[#C5A059]' : 'text-slate-400')}>
                              {t(`dashboard.${op.status}`)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
            )}

            {/* Settings View (Profile + KYC + Security) */}
            {activeView === 'settings' && (
              <div className="space-y-8">
                <div>
                  <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-2 block">{t('dashboard.settings')}</span>
                  <h1 className="t-hero font-black uppercase tracking-tighter">{t('dashboard.accountSettingsTitle')}</h1>
                </div>

                {/* Settings Tabs */}
                <div className="flex border-b border-white/10">
                  {[
                    { id: 'profile', label: t('dashboard.tabProfile'), icon: <User size={14} /> },
                    { id: 'kyc', label: t('dashboard.tabKycVerification'), icon: <FileText size={14} /> },
                    { id: 'security', label: t('dashboard.tabSecurity'), icon: <Shield size={14} /> },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setSettingsTab(tab.id)}
                      className={cn(
                        "t-label flex items-center gap-2 px-6 py-4 font-bold uppercase tracking-widest transition-all border-b-2 -mb-px",
                        settingsTab === tab.id ? "border-[#C5A059] text-white" : "border-transparent text-slate-400 hover:text-white"
                      )}
                    >
                      {tab.icon} {tab.label}
                    </button>
                  ))}
                </div>

                {/* Profile Tab */}
                {settingsTab === 'profile' && (
                  <div className="max-w-3xl space-y-8">
                    {/* Name Fields */}
                    <div className="bg-[#0A0E15] border border-white/10 p-8 space-y-6">
                      <h3 className="t-card font-bold uppercase tracking-[0.2em] text-white flex items-center gap-3">
                        <User size={16} className="text-[#C5A059]" /> {t('dashboard.personalInformation')}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.firstName')}</label>
                          <Input
                            value={editFirstName}
                            onChange={(e) => setEditFirstName(e.target.value)}
                            className="t-body bg-white/5 border-white/10 rounded-none h-14 font-medium text-white"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.lastName')}</label>
                          <Input
                            value={editLastName}
                            onChange={(e) => setEditLastName(e.target.value)}
                            className="t-body bg-white/5 border-white/10 rounded-none h-14 font-medium text-white"
                          />
                        </div>
                      </div>
                      <Button
                        onClick={handleSaveProfile}
                        disabled={savingProfile}
                        className="t-label bg-[#C5A059] hover:bg-[#C5A059]/85 text-black rounded-none h-12 font-black uppercase tracking-widest"
                      >
                        {savingProfile ? <Loader2 size={16} className="me-2 animate-spin" /> : <Save size={16} className="me-2" />}
                        {t('dashboard.saveChanges')}
                      </Button>
                    </div>

                    {/* Email Change */}
                    <div className="bg-[#0A0E15] border border-white/10 p-8 space-y-6">
                      <h3 className="t-card font-bold uppercase tracking-[0.2em] text-white flex items-center gap-3">
                        <Mail size={16} className="text-[#C5A059]" /> {t('dashboard.emailAddress')}
                      </h3>
                      <p className="t-body text-slate-400 leading-relaxed">
                        {t('dashboard.emailChangeNotice')}
                      </p>

                      <div className="space-y-2">
                        <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.currentEmail')}</label>
                        <div className="flex items-center gap-2 p-4 bg-white/[0.02] border border-white/5">
                          <CheckCircle2 size={14} className="text-emerald-500" />
                          <span className="t-small text-white">{user?.email}</span>
                        </div>
                      </div>

                      {!emailChangeRequested ? (
                        <>
                          <div className="space-y-2">
                            <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.newEmailLabel')}</label>
                            <Input
                              type="email"
                              value={editEmail}
                              onChange={(e) => setEditEmail(e.target.value)}
                              placeholder={t('dashboard.newEmailPlaceholder')}
                              className="t-body bg-white/5 border-white/10 rounded-none h-14 font-medium text-white"
                            />
                          </div>
                          <Button
                            onClick={handleEmailChange}
                            className="t-label bg-white/10 hover:bg-white/20 text-white rounded-none h-12 font-black uppercase tracking-widest"
                          >
                            <Mail size={16} className="me-2" /> {t('dashboard.sendConfirmationLink')}
                          </Button>
                        </>
                      ) : (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 p-6">
                          <div className="flex items-center gap-3 mb-2">
                            <CheckCircle2 size={16} className="text-emerald-500" />
                            <p className="t-label font-bold uppercase tracking-widest text-emerald-500">{t('dashboard.confirmationSent')}</p>
                          </div>
                          <p className="t-body text-slate-400">
                            {t('dashboard.emailChangeSentTo', { email: editEmail })}
                          </p>
                          <button
                            onClick={() => setEmailChangeRequested(false)}
                            className="t-label text-[#C5A059] font-bold uppercase tracking-widest mt-4 hover:underline"
                          >
                            {t('dashboard.tryDifferentEmail')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* KYC Tab - NEW IMPROVED FLOW */}
                {settingsTab === 'kyc' && (
                  <div className="space-y-8">
                    {/* KYC status banner. Verification is only required to
                        request a withdrawal; the terminal never blocks on it. */}
                    <div className={cn(
                      "p-6 flex items-center gap-4 border",
                      kycStatus === 'approved' ? "bg-emerald-500/10 border-emerald-500/20" :
                      kycStatus === 'submitted' ? "bg-yellow-500/10 border-yellow-500/20" :
                      kycStatus === 'rejected' ? "bg-red-500/10 border-red-500/20" :
                      "bg-[#C5A059]/10 border-[#C5A059]/20"
                    )}>
                      {kycStatus === 'approved' && <CheckCircle2 size={24} className="text-emerald-500 shrink-0" />}
                      {kycStatus === 'submitted' && <Clock size={24} className="text-yellow-500 shrink-0" />}
                      {kycStatus === 'rejected' && <XCircle size={24} className="text-red-500 shrink-0" />}
                      {kycStatus === 'pending' && <AlertTriangle size={24} className="text-[#C5A059] shrink-0" />}
                      <div>
                        <p className={cn("t-label font-bold uppercase tracking-widest",
                          kycStatus === 'approved' ? 'text-emerald-500' :
                          kycStatus === 'submitted' ? 'text-yellow-500' :
                          kycStatus === 'rejected' ? 'text-red-500' : 'text-[#C5A059]'
                        )}>
                          {kycStatus === 'approved' ? t('dashboard.kyc.approved') :
                           kycStatus === 'submitted' ? t('dashboard.kyc.underReview') :
                           kycStatus === 'rejected' ? t('dashboard.kyc.rejected') :
                           t('dashboard.kyc.optionalTitle')}
                        </p>
                        <p className="t-body text-slate-400 mt-1">
                          {kycStatus === 'approved' ? t('dashboard.kyc.descApproved') :
                           kycStatus === 'submitted' ? t('dashboard.kyc.descSubmitted') :
                           kycStatus === 'rejected' ? t('dashboard.kyc.descRejected') :
                           t('dashboard.kycBannerHint')}
                        </p>
                      </div>
                    </div>

                    {/* One verification flow: the withdrawal gate. This tab
                        explains it and links there instead of duplicating it. */}
                    <div className="bg-[#0A0E15] border border-white/10 p-8 space-y-6">
                      <h3 className="t-card font-bold uppercase tracking-[0.2em] text-white">
                        {t('dashboard.kyc.tabInfoTitle')}
                      </h3>
                      <p className="t-body text-slate-400 leading-relaxed">
                        {t('dashboard.kyc.tabInfoBody')}
                      </p>

                      <div className="bg-white/[0.02] border border-white/5 p-6">
                        <h4 className="t-card font-bold uppercase tracking-widest text-white mb-4">
                          {t('dashboard.kyc.progressTitle')}
                        </h4>
                        <div className="space-y-4">
                          {[
                            { step: t('dashboard.kyc.stepEmailVerification'), status: user?.email_confirmed_at ? 'approved' : 'pending' },
                            { step: t('dashboard.kyc.stepIdentityDocument'), status: kycStatus === 'approved' ? 'approved' : kycStatus === 'submitted' ? 'submitted' : 'pending' },
                            { step: t('dashboard.kyc.stepComplianceReview'), status: kycStatus === 'approved' ? 'approved' : kycStatus === 'submitted' ? 'submitted' : 'pending' },
                            { step: t('dashboard.kyc.stepAccountActivation'), status: kycStatus === 'approved' ? 'approved' : 'pending' },
                          ].map((item, i) => (
                            <div key={i} className="flex items-center gap-4 p-4 bg-white/[0.02] border border-white/5">
                              {item.status === 'approved' && <CheckCircle2 size={16} className="text-emerald-500" />}
                              {item.status === 'submitted' && <Clock size={16} className="text-yellow-500" />}
                              {item.status === 'pending' && <Clock size={16} className="text-slate-400" />}
                              <span className="t-label font-bold uppercase tracking-widest">{item.step}</span>
                              <span className={cn("t-label ms-auto font-bold uppercase tracking-widest",
                                item.status === 'approved' ? 'text-emerald-500' :
                                item.status === 'submitted' ? 'text-yellow-500' :
                                'text-slate-400'
                              )}>
                                {item.status === 'submitted' ? t('dashboard.kyc.statusInProgress') : item.status === 'approved' ? t('dashboard.kyc.statusComplete') : t('dashboard.kyc.statusPending')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {kycStatus !== 'approved' && (
                        <Button
                          onClick={() => setActiveView('withdraw')}
                          className="t-label w-full bg-[#C5A059] hover:bg-[#C5A059]/85 text-black rounded-none h-14 font-black uppercase tracking-[0.2em]"
                        >
                          <FileText size={16} className="me-2" />
                          {t('dashboard.kyc.goToWithdrawal')}
                        </Button>
                      )}
                    </div>
                  </div>
                )}


                {/* Security Tab */}
                {settingsTab === 'security' && (
                  <div className="space-y-8">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* 2FA Module */}
                      <div className="bg-[#0A0E15] border border-white/10 p-8 space-y-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-[#C5A059]/10 flex items-center justify-center">
                            <Smartphone size={24} className="text-[#C5A059]" />
                          </div>
                          <div>
                            <h4 className="t-card font-bold uppercase tracking-widest">{t('dashboard.twoFactor')}</h4>
                            <p className="t-label text-yellow-500 uppercase tracking-widest">{t('dashboard.notEnabled')}</p>
                          </div>
                        </div>

                        <p className="t-body text-slate-400 leading-relaxed">
                          {t('dashboard.twoFactorDesc')}
                        </p>

                        <div className="bg-white/[0.02] border border-white/5 p-6 text-center">
                          <div className="w-32 h-32 mx-auto bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                            <p className="t-label text-slate-400 uppercase">{t('dashboard.qrCode')}</p>
                          </div>
                          <p className="t-body text-slate-400">{t('dashboard.kyc.scanAuthenticator')}</p>
                        </div>

                        <Input placeholder={t('dashboard.verificationCodePlaceholder')} className="t-card bg-white/5 border-white/10 rounded-none h-14 text-center font-mono tracking-[0.5em] text-white" />

                        <Button className="t-label w-full bg-[#C5A059] hover:bg-[#C5A059]/85 text-black rounded-none h-12 font-black uppercase tracking-widest">
                          {t('dashboard.enable2FA')}
                        </Button>
                      </div>

                      {/* Password Change */}
                      <div className="bg-[#0A0E15] border border-white/10 p-8 space-y-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-white/5 flex items-center justify-center">
                            <KeyRound size={24} className="text-slate-400" />
                          </div>
                          <div>
                            <h4 className="t-card font-bold uppercase tracking-widest">{t('dashboard.kyc.changePassword')}</h4>
                            <p className="t-label text-slate-400 uppercase tracking-widest">{t('dashboard.kyc.updateCredentials')}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.kyc.newPassword')}</label>
                          <div className="relative">
                            <Input
                              type={showNewPassword ? 'text' : 'password'}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder={t('dashboard.minPasswordPlaceholder')}
                              className="t-body bg-white/5 border-white/10 rounded-none h-14 font-medium text-white pe-12"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword(!showNewPassword)}
                              className="absolute end-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            >
                              {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="t-label font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.kyc.confirmNewPassword')}</label>
                          <Input
                            type="password"
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder={t('dashboard.confirmPasswordPlaceholder')}
                            className="t-body bg-white/5 border-white/10 rounded-none h-14 font-medium text-white"
                          />
                        </div>

                        <Button
                          onClick={handleChangePassword}
                          disabled={changingPassword || !newPassword || !confirmNewPassword}
                          className="t-label w-full bg-white/10 hover:bg-white/20 text-white rounded-none h-12 font-black uppercase tracking-widest"
                        >
                          {changingPassword ? <Loader2 size={16} className="me-2 animate-spin" /> : <Lock size={16} className="me-2" />}
                          {t('dashboard.updatePassword')}
                        </Button>
                      </div>
                    </div>

                    {/* Email Verification Status */}
                    <div className="bg-[#0A0E15] border border-white/10 p-8 space-y-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-emerald-500/10 flex items-center justify-center">
                          <CheckCircle2 size={24} className="text-emerald-500" />
                        </div>
                        <div>
                          <h4 className="t-card font-bold uppercase tracking-widest">{t('dashboard.kyc.emailVerification')}</h4>
                          <p className="t-label text-emerald-500 uppercase tracking-widest">{t('dashboard.kyc.verified')}</p>
                        </div>
                      </div>

                      <div className="p-4 bg-white/[0.02] border border-white/5">
                        <p className="t-label text-slate-400 font-bold uppercase tracking-widest mb-1">{t('dashboard.kyc.verifiedEmail')}</p>
                        <p className="t-body text-white">{user?.email}</p>
                      </div>
                    </div>

                    {/* Security Log */}
                    <div className="bg-[#0A0E15] border border-white/10 p-8">
                      <h3 className="t-card font-bold uppercase tracking-[0.2em] text-white mb-6">{t('dashboard.kyc.securityActivityLog')}</h3>
                      {/* No security-event feed exists yet. Rather than invent
                          "login from new device" rows, show an honest empty state. */}
                      <div className="p-8 border border-dashed border-white/10 text-center">
                        <p className="t-label text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.noSecurityEvents')}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Phase 1 risk disclosure, visible on every dashboard view. */}
            <section className="mt-12 border-t border-white/[0.06] pt-6" aria-label={t('phase1.riskTitle')}>
              <p className="t-label font-black uppercase tracking-widest text-yellow-600">{t('phase1.riskTitle')}</p>
              <p className="t-body mt-2 max-w-4xl leading-relaxed text-slate-400">{t('phase1.riskText')}</p>
              <p className="t-body mt-1 max-w-4xl leading-relaxed text-slate-400">{t('phase1.phase1Statement')}</p>
              <p className="t-body mt-1 max-w-4xl leading-relaxed text-slate-400">{t('phase1.responsibility')}</p>
            </section>
        </main>
      </div>

      <footer className="relative z-10 border-t border-white/[0.06] bg-[#05070A]">
        <div className="t-label mx-auto flex max-w-[1480px] flex-col items-center justify-between gap-2 px-4 py-6 uppercase tracking-[0.22em] text-slate-400 sm:flex-row md:px-8">
          <span className="font-black tracking-[0.34em] text-slate-400">{t('chatbot.brandName')}</span>
          <span>{new Date().getFullYear()} · {t('footer.rights')}</span>
        </div>
      </footer>

      <SupportChatbotBoundary>
        <SupportChatbot />
      </SupportChatbotBoundary>
    </div>
  );
};

const DashboardUnavailable = () => {
  const { t } = useTranslation();
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#05070A] px-6 text-center"
    >
      <ShieldAlert className="text-[#C5A059]" size={40} aria-hidden="true" />
      <h1 className="t-hero font-black uppercase tracking-tight text-white">
        {t('dashboard.authUnavailableTitle')}
      </h1>
      <p className="t-body max-w-md leading-relaxed text-slate-400">
        {t('dashboard.authUnavailableBody')}
      </p>
      <Link
        to="/contact?topic=access"
        className="t-label bg-[#C5A059] px-6 py-3 font-black uppercase tracking-[0.2em] text-[#05070A]"
      >
        {t('nav.contact')}
      </Link>
    </main>
  );
};

const DashboardAuthGate = () => {
  const { t } = useTranslation();
  const [authState, setAuthState] = useState<'loading' | 'authed' | 'anonymous'>('loading');

  useEffect(() => {
    let cancelled = false;
    const settle = (next: 'authed' | 'anonymous') => {
      if (!cancelled) setAuthState((current) => (current === 'loading' ? next : current));
    };

    // An auth event is authoritative and arrives without waiting for a network
    // refresh, so a dead session lands on the sign-in screen instead of a spinner.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) setAuthState(session ? 'authed' : 'anonymous');
    });

    const timeout = window.setTimeout(() => settle('anonymous'), AUTH_SESSION_WAIT_MS);
    getSessionBounded()
      .then(({ data: { session } }) => settle(session ? 'authed' : 'anonymous'))
      .catch(() => settle('anonymous'))
      .finally(() => window.clearTimeout(timeout));

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  if (authState === 'loading') {
    return (
      <main id="main-content" className="flex min-h-screen items-center justify-center bg-[#05070A]">
        <Loader2 className="animate-spin text-[#C5A059]" size={44} aria-hidden="true" />
        <span className="sr-only">{t('dashboard.loading')}</span>
      </main>
    );
  }

  if (authState === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: '/dashboard' }} />;
  }

  return <DashboardInner />;
};

const Dashboard = () => {
  useDocumentMeta('dashboard', { noIndex: true });
  if (!isSupabaseConfigured()) return <DashboardUnavailable />;
  return <DashboardAuthGate />;
};

export default Dashboard;
