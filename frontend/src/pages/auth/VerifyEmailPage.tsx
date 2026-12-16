import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';

  const [state, setState] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState<string>(token ? '' : t('auth.verifyMissing'));
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    api
      .post('/api/v1/auth/email-verification', { token })
      .then(() => {
        if (!active) return;
        setState('success');
      })
      .catch((err) => {
        if (!active) return;
        setState('error');
        setMessage(err instanceof ApiError ? err.message : t('common.errorGeneric'));
      });
    return () => {
      active = false;
    };
  }, [token, t]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResending(true);
    try {
      await api.post('/api/v1/auth/email-verification/resend', { email: resendEmail.trim() });
      toast.success(t('auth.resendSent'));
      setResendEmail('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{t('auth.verifyTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 text-center">
          {state === 'loading' && (
            <div className="py-6 flex flex-col items-center gap-3 text-slate-600">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              <p className="text-sm">{t('common.loading')}</p>
            </div>
          )}

          {state === 'success' && (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="text-sm text-slate-700">{t('auth.verifySuccess')}</p>
              <Link to="/login">
                <Button className="w-full">{t('auth.signIn')}</Button>
              </Link>
            </>
          )}

          {state === 'error' && (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <AlertCircle className="h-7 w-7" />
              </div>
              <p className="text-sm text-rose-700">{message}</p>
              <form onSubmit={handleResend} className="pt-3 border-t border-slate-100 text-left space-y-3">
                <div>
                  <Label htmlFor="resend-email" required>
                    {t('auth.email')}
                  </Label>
                  <Input
                    id="resend-email"
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="outline" className="w-full" loading={resending}>
                  {t('auth.resendVerification')}
                </Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
