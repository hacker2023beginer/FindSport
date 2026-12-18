import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Building2, CheckCircle2, User } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldErrorMessage, Input, Label, PasswordInput } from '@/components/ui/input';

export function RegisterPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'PROVIDER' ? 'PROVIDER' : 'USER';

  const [accountType, setAccountType] = useState<'USER' | 'PROVIDER'>(initialRole);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setFieldErrors({ displayName: t('auth.displayNameRequired') });
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/v1/auth/register', {
        email: email.trim(),
        password,
        displayName: trimmedName,
        accountType,
        termsAccepted,
        privacyPolicyAccepted: privacyAccepted,
      });
      setSubmittedEmail(email.trim());
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.problem.errors && err.problem.errors.length > 0) {
          const map: Record<string, string> = {};
          err.problem.errors.forEach((fe) => {
            map[fe.field] = fe.message;
          });
          setFieldErrors(map);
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

  if (submittedEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <Card>
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-600/20">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">{t('auth.verifyTitle')}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t('auth.registerSuccess', { email: submittedEmail })}
            </p>
            <div className="pt-2">
              <Link to="/login">
                <Button className="w-full">{t('auth.signIn')}</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">
      <Card>
        <CardHeader className="text-center pb-2">
          <CardTitle className="text-2xl">{t('auth.registerTitle')}</CardTitle>
          <CardDescription>{t('auth.registerSubtitle')}</CardDescription>
        </CardHeader>

        <CardContent>
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label required>{t('auth.accountType')}</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAccountType('USER')}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                    accountType === 'USER'
                      ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 hover:border-slate-300 bg-white',
                  )}
                >
                  <User
                    className={cn(
                      'mt-0.5 h-5 w-5 shrink-0',
                      accountType === 'USER' ? 'text-emerald-600' : 'text-slate-400',
                    )}
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t('auth.roleUser')}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{t('auth.roleUserDesc')}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('PROVIDER')}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                    accountType === 'PROVIDER'
                      ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 hover:border-slate-300 bg-white',
                  )}
                >
                  <Building2
                    className={cn(
                      'mt-0.5 h-5 w-5 shrink-0',
                      accountType === 'PROVIDER' ? 'text-emerald-600' : 'text-slate-400',
                    )}
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t('auth.roleProvider')}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{t('auth.roleProviderDesc')}</p>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <Label htmlFor="reg-name" required>{t('auth.displayName')}</Label>
              <Input
                id="reg-name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={100}
                aria-invalid={!!fieldErrors.displayName}
              />
              <FieldErrorMessage message={fieldErrors.displayName} />
            </div>

            <div>
              <Label htmlFor="reg-email" required>
                {t('auth.email')}
              </Label>
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!fieldErrors.email}
              />
              <FieldErrorMessage message={fieldErrors.email} />
            </div>

            <div>
              <Label htmlFor="reg-password" required>
                {t('auth.password')}
              </Label>
              <PasswordInput
                id="reg-password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!fieldErrors.password}
              />
              <p className="mt-1 text-xs text-slate-500">{t('auth.passwordHint')}</p>
              <FieldErrorMessage message={fieldErrors.password} />
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>
                  {t('auth.acceptTermsPrefix')}{' '}
                  <Link to="/terms" target="_blank" className="font-medium text-emerald-700 hover:underline">
                    {t('auth.termsLink')}
                  </Link>
                </span>
              </label>
              <FieldErrorMessage message={fieldErrors.termsAccepted} />

              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>
                  {t('auth.acceptPrivacyPrefix')}{' '}
                  <Link to="/privacy" target="_blank" className="font-medium text-emerald-700 hover:underline">
                    {t('auth.privacyLink')}
                  </Link>
                </span>
              </label>
              <FieldErrorMessage message={fieldErrors.privacyPolicyAccepted} />
            </div>

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              {t('auth.registerButton')}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
              {t('auth.signIn')}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
