import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import RequireSession from "./components/RequireSession";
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

// Lazy load page components with no suspense delay
const Index = lazy(() => import("./pages/Index"));
const Pricing = lazy(() => import("./pages/Pricing"));
const EarlyAccess = lazy(() => import("./pages/EarlyAccess"));
const Faq = lazy(() => import("./pages/Faq"));
const TradovateIntegration = lazy(() => import("./pages/TradovateIntegration"));
const ProviderDisclosure = lazy(() => import("./pages/ProviderDisclosure"));
const ProviderCompatibility = lazy(() => import("./pages/ProviderCompatibility"));
const ProviderOnboarding = lazy(() => import("./pages/ProviderOnboarding"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const CompleteProfile = lazy(() => import("./pages/CompleteProfile"));
const Apply = lazy(() => import("./pages/Apply"));
const ApplicationReceived = lazy(() => import("./pages/ApplicationReceived"));
const RegisterApplication = lazy(() => import("./pages/RegisterApplication"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Accounts = lazy(() => import("./pages/Accounts"));
const OperatorActivations = lazy(() => import("./pages/OperatorActivations"));
const OperatorPayments = lazy(() => import("./pages/OperatorPayments"));
const OperatorArchive = lazy(() => import("./pages/OperatorArchive"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Disclaimer = lazy(() => import("./pages/Disclaimer"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Checkout = lazy(() => import("./pages/Checkout"));
const CheckoutSuccess = lazy(() => import("./pages/CheckoutSuccess"));
const NotFound = lazy(() => import("./pages/NotFound"));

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

const App = () => (
  <QueryClientProvider client={queryClient}>
    <CurrencyProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<RouteView ownMain><Index /></RouteView>} />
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
            <Route path="/disclaimer" element={<Navigate to="/risk-disclosure" replace />} />
            <Route path="/risk-disclosure" element={<RouteView><Disclaimer /></RouteView>} />
            <Route path="/dashboard/*" element={<RouteView ownMain><Dashboard /></RouteView>} />
            <Route path="/operator/activations" element={<RouteView><OperatorActivations /></RouteView>} />
            <Route path="/operator/payments" element={<RouteView><OperatorPayments /></RouteView>} />
            <Route path="/operator/archive" element={<RouteView><OperatorArchive /></RouteView>} />
            <Route path="/apply" element={<RouteView ownMain><RequireSession><Apply /></RequireSession></RouteView>} />
            <Route path="/application-received" element={<RouteView ownMain><ApplicationReceived /></RouteView>} />
            <Route path="/checkout" element={<RouteView ownMain><RequireSession><Checkout /></RequireSession></RouteView>} />
            <Route path="/checkout/success" element={<RouteView><CheckoutSuccess /></RouteView>} />
            <Route path="*" element={<RouteView><NotFound /></RouteView>} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </CurrencyProvider>
  </QueryClientProvider>
);

export default App;