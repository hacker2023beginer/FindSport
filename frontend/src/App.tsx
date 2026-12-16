import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { HomePage } from '@/pages/HomePage';
import { CatalogPage } from '@/pages/CatalogPage';
import { EventPage } from '@/pages/EventPage';
import { ProviderCardPage } from '@/pages/ProviderCardPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { InfoPage } from '@/pages/InfoPage';
import { Skeleton } from '@/components/ui/skeleton';

const MapPage = lazy(() => import('@/pages/MapPage').then((m) => ({ default: m.MapPage })));
const AccountPage = lazy(() => import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const ProviderPage = lazy(() => import('@/pages/ProviderPage').then((m) => ({ default: m.ProviderPage })));
const ModerationPage = lazy(() => import('@/pages/ModerationPage').then((m) => ({ default: m.ModerationPage })));
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/events/:id" element={<EventPage />} />
                <Route path="/providers/:id" element={<ProviderCardPage />} />

                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route path="/account" element={<Navigate to="/account/profile" replace />} />
                <Route path="/account/:section" element={<AccountPage />} />

                <Route path="/provider" element={<Navigate to="/provider/profiles" replace />} />
                <Route path="/provider/:section" element={<ProviderPage />} />

                <Route path="/moderation" element={<Navigate to="/moderation/events" replace />} />
                <Route path="/moderation/:section" element={<ModerationPage />} />

                <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="/admin/:section" element={<AdminPage />} />

                <Route path="/about" element={<InfoPage topic="about" />} />
                <Route path="/contacts" element={<InfoPage topic="contacts" />} />
                <Route path="/help" element={<InfoPage topic="help" />} />
                <Route path="/privacy" element={<InfoPage topic="privacy" />} />
                <Route path="/terms" element={<InfoPage topic="terms" />} />
                <Route path="/publishing-rules" element={<InfoPage topic="rules" />} />

                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
          <Toaster position="top-right" richColors closeButton />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
