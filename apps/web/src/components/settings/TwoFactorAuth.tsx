// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ShieldCheck, Copy, Check } from 'lucide-react'
import { toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

import {
  Loading,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Label,
  QrImage,
} from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { fetchApi } from '@/lib/api'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { useClipboard } from '@/hooks/use-clipboard'
import { generateTotp } from './totp'

interface TwoFactorStatus {
  enabled: boolean
}

interface SetupData {
  secret: string
  qrCodeUrl: string
  backupCodes: string[]
}

type Step = 'status' | 'qr' | 'verify' | 'backup'

export function TwoFactorAuth() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const [step, setStep] = React.useState<Step>('status')
  const [enabled, setEnabled] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [setup, setSetup] = React.useState<SetupData | null>(null)
  const [code, setCode] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [statusError, setStatusError] = React.useState(false)
  // 关闭两步验证需要密码二次确认(后端 body required: ['password'])。
  // 原实现不带 body ⇒ 后端当场 400,用户点"关闭"永远关不掉,且提示写的是"验证码无效"。
  const [confirmingDisable, setConfirmingDisable] = React.useState(false)
  const [disablePassword, setDisablePassword] = React.useState('')
  const { copied, copy } = useClipboard()
  const [previewCode, setPreviewCode] = React.useState('')

  const loadStatus = React.useCallback(async () => {
    setLoading(true)
    setStatusError(false)
    try {
      const res = await fetchApi<TwoFactorStatus>('/api/auth/2fa/status')
      if (!res.success || !res.data) {
        setStatusError(true)
        return
      }
      setEnabled(res.data.enabled)
    } catch {
      setStatusError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  React.useEffect(() => {
    if (step !== 'qr' || !setup) return
    let active = true
    const gen = async () => {
      try {
        const c = await generateTotp(setup.secret)
        if (active) setPreviewCode(c)
      } catch {
        /* ignore */
      }
    }
    void gen()
    const timer = setInterval(gen, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [step, setup])

  const startSetup = async () => {
    setSubmitting(true)
    try {
      const res = await fetchApi<SetupData>('/api/auth/2fa/setup', { method: 'POST' })
      if (!res.success) {
        toast.error(res.error || t('twofa.actionFailed'))
        return
      }
      if (res.data) {
        setSetup(res.data)
        setStep('qr')
      }
    } catch {
      toast.error(t('twofa.actionFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerify = async () => {
    setError(null)
    if (code.length !== 6) {
      setError(t('twofa.codeInvalid'))
      return
    }
    setSubmitting(true)
    try {
      const res = await fetchApi<{ backupCodes: string[] }>('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      if (!res.success) {
        setError(res.error || t('twofa.codeInvalid'))
        return
      }
      if (res.data?.backupCodes)
        setSetup((prev) => (prev ? { ...prev, backupCodes: res.data!.backupCodes } : prev))
      setStep('backup')
    } catch {
      setError(t('twofa.codeInvalid'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDisable = async () => {
    if (!disablePassword) {
      setError(t('pwdFieldsRequired'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetchApi('/api/auth/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: disablePassword }),
      })
      if (!res.success) {
        toast.error(res.error || t('twofa.actionFailed'))
        return
      }
      setEnabled(false)
      setStep('status')
      setConfirmingDisable(false)
      setDisablePassword('')
    } catch {
      toast.error(t('twofa.actionFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const copySecret = () => {
    if (setup?.secret) {
      void copy(setup.secret)
    }
  }

  const copyCodes = () => {
    if (setup?.backupCodes.length) {
      void copy(setup.backupCodes.join('\n'))
      toast.success(t('twofa.codesCopied'))
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" />
          {t('twofa.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === 'status' && statusError && (
          <ErrorState
            dense
            message={t('twofa.statusLoadFailed')}
            onRetry={() => void loadStatus()}
          />
        )}
        {step === 'status' && !statusError && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-2.5 w-2.5 rounded-md ${enabled ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-500'}`}
              />
              <span className="font-[weight:inherit] text-body">
                {enabled ? t('twofa.enabled') : t('twofa.disabled')}
              </span>
            </div>
            {enabled ? (
              confirmingDisable ? (
                <div className="flex items-center gap-2">
                  <Label htmlFor="tfa-disable-pwd" className="sr-only">
                    {t('oldPassword')}
                  </Label>
                  <PasswordInput
                    id="tfa-disable-pwd"
                    autoComplete="current-password"
                    placeholder={t('oldPassword')}
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    className="w-40"
                  />
                  <Button size="sm" disabled={submitting} onClick={handleDisable}>
                    {tc('confirm')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setConfirmingDisable(false)
                      setDisablePassword('')
                      setError(null)
                    }}
                  >
                    {tc('cancel')}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => setConfirmingDisable(true)}
                >
                  {t('twofa.disable')}
                </Button>
              )
            ) : (
              <Button size="sm" disabled={submitting} onClick={startSetup}>
                {t('twofa.enable')}
              </Button>
            )}
          </div>
        )}

        {step === 'qr' && setup && (
          <div className="space-y-3">
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              {t('twofa.scanQR')}
            </p>
            <div className="flex justify-center">
              <QrImage src={toMediaImageUrl(setup.qrCodeUrl)} alt="2FA QR" size="lg" />
            </div>
            <div className="font-[weight:inherit] flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-label">
              <span className="font-mono break-all">{setup.secret}</span>
              <Button
                aria-label={t('twofa.copySecretAria')}
                variant="ghost"
                size="icon"
                onClick={copySecret}
                className="shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
            {previewCode && (
              <p className="font-[weight:inherit] text-center text-label text-muted-foreground">
                {t('twofa.previewCode')}:{' '}
                <code className="font-mono font-bold text-primary">{previewCode}</code>
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="tfa-code">{t('twofa.enterCode')}</Label>
              <Input
                id="tfa-code"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            {error && <p className="font-[weight:inherit] text-label text-destructive">{error}</p>}
            <Button
              className="w-full"
              disabled={submitting || code.length !== 6}
              onClick={handleVerify}
            >
              {submitting && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('twofa.verify')}
            </Button>
          </div>
        )}

        {step === 'backup' && setup && (
          <div className="space-y-3">
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              {t('twofa.backupDesc')}
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-lg p-3">
              {setup.backupCodes.map((c) => (
                <code key={c} className="font-[weight:inherit] font-mono text-body">
                  {c}
                </code>
              ))}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copyCodes}>
                <Copy className="mr-1 h-3.5 w-3.5" />
                {t('twofa.copyCodes')}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEnabled(true)
                  setStep('status')
                  setCode('')
                }}
              >
                {t('twofa.done')}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
