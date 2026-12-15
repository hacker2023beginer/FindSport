import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Copy, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { MfaConfirmResponse, MfaSetupResponse, MfaStatusResponse } from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label, PasswordInput } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

export function MfaManagerCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [setupData, setSetupData] = useState<MfaSetupResponse | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const { data: status, isLoading } = useQuery<MfaStatusResponse>({
    queryKey: ['account', 'mfa'],
    queryFn: () => api.get<MfaStatusResponse>('/api/v1/account/mfa'),
  });

  const startSetup = useMutation({
    mutationFn: () => api.post<MfaSetupResponse>('/api/v1/account/mfa/setup'),
    onSuccess: (data) => {
      setSetupData(data);
      setConfirmCode('');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const confirmSetup = useMutation({
    mutationFn: () => api.post<MfaConfirmResponse>('/api/v1/account/mfa/confirm', { code: confirmCode.trim() }),
    onSuccess: (res) => {
      setSetupData(null);
      setConfirmCode('');
      setRecoveryCodes(res.recoveryCodes);
      toast.success(t('mfa.enabledToast'));
      void queryClient.invalidateQueries({ queryKey: ['account', 'mfa'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const disableMfa = useMutation({
    mutationFn: () =>
      api.del<MfaStatusResponse>('/api/v1/account/mfa', {
        currentPassword: disablePassword || null,
        code: disableCode || null,
      }),
    onSuccess: () => {
      setDisableOpen(false);
      setDisablePassword('');
      setDisableCode('');
      setRecoveryCodes(null);
      toast.success(t('mfa.disabledToast'));
      void queryClient.invalidateQueries({ queryKey: ['account', 'mfa'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.errorGeneric')),
  });

  const copyText = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(t('common.copied'));
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-600" />
              {t('mfa.title')}
            </CardTitle>
            <CardDescription>{t('mfa.subtitle')}</CardDescription>
          </div>
          {!isLoading && status && (
            <Badge variant={status.enabled ? 'emerald' : 'neutral'}>
              {status.enabled ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" /> {t('mfa.statusEnabled')}
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" /> {t('mfa.statusDisabled')}
                </>
              )}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {status?.enabled && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="text-sm text-emerald-950">
              <p className="font-semibold">{t('mfa.statusEnabled')}</p>
              <p className="text-xs text-emerald-800 mt-0.5">
                {t('mfa.recoveryRemaining', { count: status.recoveryCodesRemaining })}
              </p>
            </div>
            <Button variant="destructiveOutline" size="sm" onClick={() => setDisableOpen(true)}>
              {t('mfa.disableBtn')}
            </Button>
          </div>
        )}

        {!status?.enabled && !setupData && (
          <Button onClick={() => startSetup.mutate()} loading={startSetup.isPending}>
            {t('mfa.startSetup')}
          </Button>
        )}

        {setupData && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
            <p className="text-sm text-slate-700">{t('mfa.scanQr')}</p>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm shrink-0">
                <img src={setupData.qrDataUri} alt="TOTP QR Code" className="h-44 w-44" />
              </div>
              <div className="flex-1 space-y-3 w-full">
                <div>
                  <Label>{t('mfa.manualSecret')}</Label>
                  <div className="flex gap-2">
                    <Input value={setupData.secret} readOnly className="font-mono text-xs" />
                    <Button variant="outline" size="icon" type="button" onClick={() => copyText(setupData.secret)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="mfa-confirm-code" required>
                    {t('mfa.enterCode')}
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="mfa-confirm-code"
                      value={confirmCode}
                      onChange={(e) => setConfirmCode(e.target.value)}
                      placeholder="123456"
                      inputMode="numeric"
                      maxLength={10}
                      className="font-mono tracking-widest max-w-44"
                    />
                    <Button
                      type="button"
                      onClick={() => confirmSetup.mutate()}
                      loading={confirmSetup.isPending}
                      disabled={confirmCode.trim().length < 6}
                    >
                      {t('mfa.confirmEnable')}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {recoveryCodes && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-amber-950">{t('mfa.recoveryTitle')}</h3>
              <Button variant="outline" size="sm" onClick={() => copyText(recoveryCodes.join('\n'))}>
                <Copy className="h-3.5 w-3.5" />
                {t('common.copy')}
              </Button>
            </div>
            <p className="text-xs text-amber-900">{t('mfa.recoveryWarning')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {recoveryCodes.map((code) => (
                <code
                  key={code}
                  className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-center font-mono text-xs font-bold text-slate-900"
                >
                  {code}
                </code>
              ))}
            </div>
          </div>
        )}
      </CardContent>

      <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
        <DialogContent>
          <DialogTitle>{t('mfa.disableDialogTitle')}</DialogTitle>
          <DialogDescription>{t('mfa.disableDialogDesc')}</DialogDescription>
          <div className="mt-4 space-y-4">
            <div>
              <Label htmlFor="mfa-disable-pw">{t('account.currentPassword')}</Label>
              <PasswordInput
                id="mfa-disable-pw"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="mfa-disable-code">{t('auth.mfaCode')}</Label>
              <Input
                id="mfa-disable-code"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder="123456"
                className="font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDisableOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                loading={disableMfa.isPending}
                disabled={!disablePassword && !disableCode}
                onClick={() => disableMfa.mutate()}
              >
                {t('mfa.disableBtn')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
