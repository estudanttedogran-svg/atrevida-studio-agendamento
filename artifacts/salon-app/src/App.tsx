import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { Suspense, lazy } from "react";

// Lazy-loaded page components (only loaded when their route is visited)
const Login = lazy(() => import("@/pages/login"));
const Dashboard = lazy(() => import("@/pages/dashboard"));
const Notifications = lazy(() => import("@/pages/notifications"));
const Agenda = lazy(() => import("@/pages/agenda"));
const Clients = lazy(() => import("@/pages/clients"));
const Professionals = lazy(() => import("@/pages/professionals"));
const Services = lazy(() => import("@/pages/services"));
const Settings = lazy(() => import("@/pages/settings"));
const NotFound = lazy(() => import("@/pages/not-found"));
const BookPage = lazy(() => import("@/pages/book"));

const PageFallback = () => (
  <div className="flex items-center justify-center h-full min-h-[200px]">
    <div className="w-6 h-6 border-2 border-[#2D5A3D] border-t-transparent rounded-full animate-spin" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 2 * 60 * 1000, // 2 minutes default stale time
    },
  },
});

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#2D5A3D] text-[#C9A84C] font-serif text-2xl">
        Carregando...
      </div>
    );
  }

  if (!session) {
    return <Redirect to="/login" />;
  }

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function PublicRoute({ component: Component }: { component: React.ComponentType }) {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#2D5A3D] text-[#C9A84C] font-serif text-2xl">
        Carregando...
      </div>
    );
  }

  if (session) {
    return <Redirect to="/dashboard" />;
  }

  return <Component />;
}

function Router() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Switch>
        <Route path="/book/:slug" component={BookPage} />
        <Route path="/login"><PublicRoute component={Login} /></Route>
        <Route path="/"><Redirect to="/dashboard" /></Route>
        <Route path="/dashboard"><ProtectedRoute component={Dashboard} /></Route>
        <Route path="/notifications"><ProtectedRoute component={Notifications} /></Route>
        <Route path="/agenda"><ProtectedRoute component={Agenda} /></Route>
        <Route path="/clients"><ProtectedRoute component={Clients} /></Route>
        <Route path="/professionals"><ProtectedRoute component={Professionals} /></Route>
        <Route path="/services"><ProtectedRoute component={Services} /></Route>
        <Route path="/settings"><ProtectedRoute component={Settings} /></Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
