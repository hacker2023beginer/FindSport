import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertCircle, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { CurrentUserResponse } from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, PasswordInput } from '@/components/ui/input';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshUser } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const rawRedirect = searchParams.get('redirect');
  const safeRedirect = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const user = await api.post<CurrentUserResponse>('/api/v1/auth/login', {
        email: email.trim(),
        password,
        mfaCode: needsMfa ? mfaCode.trim() : null,
      });
      await refreshUser();
      if (safeRedirect) {
        navigate(safeRedirect, { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'MODERATOR') {
        navigate('/moderation/events', { replace: true });
      } else if (user.role === 'PROVIDER') {
        navigate('/provider/events', { replace: true });
      } else {
        navigate('/account/profile', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.problem.reason === 'MFA_REQUIRED') {
          setNeedsMfa(true);
          setErrorMessage(null);
        } else if (err.problem.reason === 'EMAIL_NOT_VERIFIED') {
          setUnverifiedEmail(email.trim());
          setErrorMessage(err.message);
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage(t('common.errorGeneric'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!unverifiedEmail) return;
    setResending(true);
    try {
      await api.post('/api/v1/auth/email-verification/resend', { email: unverifiedEmail });
      toast.success(t('auth.resendSent'));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <Card>
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-600/20">
            {needsMfa ? <KeyRound className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
          </div>
          <CardTitle className="text-2xl">{t('auth.loginTitle')}</CardTitle>
          <CardDescription>{t('auth.loginSubtitle')}</CardDescription>
        </CardHeader>

        <CardContent>
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
              {unverifiedEmail && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={resending}
                  onClick={handleResend}
                  className="bg-white"
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  {t('auth.resendVerification')}
                </Button>
              )}
            </div>
          )}

          {needsMfa && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              {t('auth.mfaPrompt')}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="login-email" required>
                {t('auth.email')}
              </Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.by"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password" required>
                  {t('auth.password')}
                </Label>
                <Link
                  to="/forgot-password"
                  className="mb-1.5 text-xs font-medium text-emerald-700 hover:underline"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {needsMfa && (
              <div>
                <Label htmlFor="login-mfa" required>
                  {t('auth.mfaCode')}
                </Label>
                <Input
                  id="login-mfa"
                  autoFocus
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  className="font-mono tracking-widest"
                />
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              {t('auth.signIn')}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="font-semibold text-emerald-700 hover:underline">
              {t('auth.createAccount')}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
