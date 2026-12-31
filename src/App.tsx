import { lazy, Suspense, useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import ErrorBoundary from "./components/ErrorBoundary";
import { CurrencyProvider } from "./hooks/useCurrency";
import { useTranslation } from "react-i18next";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

// Every page is its own chunk. The loaders live in one map so the router can
// warm them in the background: a cached chunk resolves synchronously, which is
// what keeps a menu click from flashing the full-screen route fallback.
const routeModules = {
  index: () => import("./pages/Index"),
  pricing: () => import("./pages/Pricing"),
  earlyAccess: () => import("./pages/EarlyAccess"),
  faq: () => import("./pages/Faq"),
  tradovateIntegration: () => import("./pages/TradovateIntegration"),
  providerDisclosure: () => import("./pages/ProviderDisclosure"),
  providerCompatibility: () => import("./pages/ProviderCompatibility"),
  providerOnboarding: () => import("./pages/ProviderOnboarding"),
  howItWorks: () => import("./pages/HowItWorks"),
  about: () => import("./pages/About"),
  contact: () => import("./pages/Contact"),
  login: () => import("./pages/Login"),
  register: () => import("./pages/Register"),
  completeProfile: () => import("./pages/CompleteProfile"),
  registerApplication: () => import("./pages/RegisterApplication"),
  authCallback: () => import("./pages/AuthCallback"),
  resetPassword: () => import("./pages/ResetPassword"),
  accounts: () => import("./pages/Accounts"),
  operatorActivations: () => import("./pages/OperatorActivations"),
  operatorPayments: () => import("./pages/OperatorPayments"),
  operatorArchive: () => import("./pages/OperatorArchive"),
  terms: () => import("./pages/Terms"),
  privacy: () => import("./pages/Privacy"),
  disclaimer: () => import("./pages/Disclaimer"),
  dashboard: () => import("./pages/Dashboard"),
  checkout: () => import("./pages/Checkout"),
  checkoutSuccess: () => import("./pages/CheckoutSuccess"),
  notFound: () => import("./pages/NotFound"),
};

const Index = lazy(routeModules.index);
const Pricing = lazy(routeModules.pricing);
const EarlyAccess = lazy(routeModules.earlyAccess);
const Faq = lazy(routeModules.faq);
const TradovateIntegration = lazy(routeModules.tradovateIntegration);
const ProviderDisclosure = lazy(routeModules.providerDisclosure);
const ProviderCompatibility = lazy(routeModules.providerCompatibility);
const ProviderOnboarding = lazy(routeModules.providerOnboarding);
const HowItWorks = lazy(routeModules.howItWorks);
const About = lazy(routeModules.about);
const Contact = lazy(routeModules.contact);
const Login = lazy(routeModules.login);
const Register = lazy(routeModules.register);
const CompleteProfile = lazy(routeModules.completeProfile);
const RegisterApplication = lazy(routeModules.registerApplication);
const AuthCallback = lazy(routeModules.authCallback);
const ResetPassword = lazy(routeModules.resetPassword);
const Accounts = lazy(routeModules.accounts);
const OperatorActivations = lazy(routeModules.operatorActivations);
const OperatorPayments = lazy(routeModules.operatorPayments);
const OperatorArchive = lazy(routeModules.operatorArchive);
const Terms = lazy(routeModules.terms);
const Privacy = lazy(routeModules.privacy);
const Disclaimer = lazy(routeModules.disclaimer);
const Dashboard = lazy(routeModules.dashboard);
const Checkout = lazy(routeModules.checkout);
const CheckoutSuccess = lazy(routeModules.checkoutSuccess);
const NotFound = lazy(routeModules.notFound);

// Instant page transition wrapper - no loading delay
const PageTransition = ({ children, ownMain = false }: { children: React.ReactNode; ownMain?: boolean }) => {
  const { t } = useTranslation();
  return (
    <div className="page-enter">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-[200] focus:bg-[#C5A059] focus:px-4 focus:py-2 focus:text-[#05070A]"
      >
        {t('a11y.skipToContent')}
      </a>
      {ownMain ? children : (
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      )}
    </div>
  );
};

// Themed fallback shown while a lazy page chunk is fetched. It matches the
// app's black background so a slow network never flashes an unstyled screen.
const RouteFallback = () => (
  <div className="min-h-screen bg-[#05070A] flex items-center justify-center">
    <Loader2 className="animate-spin text-[#C5A059]" size={40} />
  </div>
);

// Each route is wrapped in its own ErrorBoundary so a failing page — or a
// failed dynamic-import chunk — is contained instead of unmounting the whole
// app into a black screen.
const RouteView = ({ children, ownMain = false }: { children: React.ReactNode; ownMain?: boolean }) => (
  <ErrorBoundary>
    <Suspense fallback={<RouteFallback />}>
      <PageTransition ownMain={ownMain}>{children}</PageTransition>
    </Suspense>
  </ErrorBoundary>
);

// Warm every route chunk once the browser is idle. Navigation then finds the
// module already in memory, so switching menu pages never shows the loader.
const RoutePrefetcher = () => {
  useEffect(() => {
    const warm = () => {
      Object.values(routeModules).forEach((load) => {
        load().catch(() => { /* a failed prefetch must never break the app */ });
      });
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    const cancel = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    const id = idle ? idle(warm, { timeout: 2000 }) : window.setTimeout(warm, 1200);
    return () => {
      if (idle && cancel) cancel(id);
      else window.clearTimeout(id);
    };
  }, []);
  return null;
};

// Route swaps run inside a transition, so React keeps the page you are on
// until the next page is ready instead of replacing it with the full-screen
// loader. Combined with RoutePrefetcher, a menu click no longer flashes the
// loading screen; the fallback now only appears on the very first render.
const TransitionRoutes = () => {
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const [, startTransition] = useTransition();
  const swapping = useRef(false);

  useEffect(() => {
    if (shown.pathname === location.pathname && shown.search === location.search && shown.hash === location.hash) return;
    // A guard redirect re-runs its <Navigate> on every render, so a second
    // location can arrive while the swap is still pending. Applying it
    // synchronously unmounts the redirecting page instead of restarting the
    // transition forever (React "maximum update depth exceeded").
    if (swapping.current) {
      setShown(location);
      return;
    }
    swapping.current = true;
    startTransition(() => setShown(location));
  }, [location, shown]);

  useEffect(() => {
    swapping.current = false;
  }, [shown]);

  return (
    <>
      <ScrollToTop pathname={shown.pathname} hash={shown.hash} />
      <Routes location={shown}>
        <Route path="/" element={<RouteView><Index /></RouteView>} />
        <Route path="/pricing" element={<RouteView><Pricing /></RouteView>} />
        <Route path="/early-access" element={<RouteView><EarlyAccess /></RouteView>} />
        <Route path="/faq" element={<RouteView><Faq /></RouteView>} />
        <Route path="/tradovate" element={<RouteView><TradovateIntegration /></RouteView>} />
        <Route path="/provider-disclosure" element={<RouteView><ProviderDisclosure /></RouteView>} />
        <Route path="/providers" element={<RouteView><ProviderCompatibility /></RouteView>} />
        <Route path="/onboarding" element={<RouteView><ProviderOnboarding /></RouteView>} />
        <Route path="/how-it-works" element={<RouteView><HowItWorks /></RouteView>} />
        <Route path="/about" element={<RouteView><About /></RouteView>} />
        <Route path="/contact" element={<RouteView><Contact /></RouteView>} />
        <Route path="/login" element={<RouteView><Login /></RouteView>} />
        <Route path="/register" element={<RouteView><Register /></RouteView>} />
        <Route path="/complete-profile" element={<RouteView><CompleteProfile /></RouteView>} />
        <Route path="/register-application" element={<RouteView><RegisterApplication /></RouteView>} />
        <Route path="/auth-callback" element={<RouteView><AuthCallback /></RouteView>} />
        <Route path="/reset-password" element={<RouteView><ResetPassword /></RouteView>} />
        <Route path="/accounts" element={<RouteView><Accounts /></RouteView>} />
        <Route path="/terms" element={<RouteView><Terms /></RouteView>} />
        <Route path="/privacy" element={<RouteView><Privacy /></RouteView>} />
        <Route path="/disclaimer" element={<RouteView><Disclaimer /></RouteView>} />
        <Route path="/risk-disclosure" element={<RouteView><Disclaimer /></RouteView>} />
        <Route path="/dashboard/*" element={<RouteView ownMain><Dashboard /></RouteView>} />
        <Route path="/operator/activations" element={<RouteView><OperatorActivations /></RouteView>} />
        <Route path="/operator/payments" element={<RouteView><OperatorPayments /></RouteView>} />
        <Route path="/operator/archive" element={<RouteView><OperatorArchive /></RouteView>} />
        <Route path="/checkout" element={<RouteView ownMain><Checkout /></RouteView>} />
        <Route path="/checkout/success" element={<RouteView><CheckoutSuccess /></RouteView>} />
        <Route path="*" element={<RouteView><NotFound /></RouteView>} />
      </Routes>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <CurrencyProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <RoutePrefetcher />
          <TransitionRoutes />
        </BrowserRouter>
      </TooltipProvider>
    </CurrencyProvider>
  </QueryClientProvider>
);

export default App;