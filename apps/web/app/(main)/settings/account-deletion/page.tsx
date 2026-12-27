// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { AlertTriangle, Send, CheckCircle2 } from 'lucide-react'

import { Loading, Card, CardHeader, CardTitle, CardContent, Button, Switch } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { Input } from '@/components/form'
import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useDeadlineCountdown } from '@/hooks/use-deadline-countdown'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'

interface DeletionStatus {
  isScheduled: boolean
  scheduledDate: string | null
  canCancel: boolean
}

export default function AccountDeletionPage() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const locale = useLocale()
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的挂载请求
  const { ready, allow } = useAuthGate()
  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthDay'), [locale])
  const user = useAuthStore((s) => s.user)
  const [status, setStatus] = React.useState<DeletionStatus | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [statusError, setStatusError] = React.useState('')
  const [phone, setPhone] = React.useState(user?.phone ?? '')
  const [code, setCode] = React.useState('')
  const [confirmed, setConfirmed] = React.useState(false)
  const [codeDeadline, setCodeDeadline] = React.useState<number | null>(null)
  const countdown = useDeadlineCountdown(codeDeadline)
  const [sending, setSending] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)

  const queryStatus = React.useCallback(() => {
    setLoading(true)
    setStatusError('')
    fetchApi<DeletionStatus>('/settings/delete-account/status')
      .then((res) => {
        if (res.success) {
          setStatus(res.data)
        } else {
          setStatusError(res.error || t('activityLoadFailed'))
        }
      })
      .catch(() => {
        setStatusError(t('activityLoadFailed'))
      })
      .finally(() => setLoading(false))
  }, [t])

  React.useEffect(() => {
    if (!allow) return
    queryStatus()
  }, [queryStatus, allow])

  const handleSendCode = async () => {
    if (!phone || countdown > 0) return
    setSending(true)
    try {
      const res = await fetchApi('/auth/send-code', {
        method: 'POST',
        body: JSON.stringify({ phone, scene: 'reset' }),
      })
      if (res.success) {
        toast.success(t('accountDeletionCodeSent'))
        // 重构收敛:倒计时按墙钟截止戳派生,由 useDeadlineCountdown 统一计时
        setCodeDeadline(Date.now() + 60_000)
      } else {
        toast.error(t('accountDeletionCodeSendFailed'))
      }
    } catch {
      toast.error(t('accountDeletionCodeSendFailed'))
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = async () => {
    if (!confirmed || !code) return
    setSubmitting(true)
    try {
      // 后端二次校验要求 code 或 password 二选一(缺少即 400):页面已收集短信验证码,
      // 原实现不传 body ⇒ 注销永远失败且只提示一句"注销失败"。
      const res = await fetchApi('/settings/delete-account', {
        method: 'POST',
        body: JSON.stringify({ code }),
      })
      if (res.success) {
        toast.success(t('accountDeletionSuccess'))
        setTimeout(() => {
          window.location.href = '/login'
        }, 2000)
      } else {
        toast.error(t('accountDeletionFailed'))
      }
    } catch {
      toast.error(t('accountDeletionFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = async () => {
    setSubmitting(true)
    try {
      const res = await fetchApi('/settings/delete-account/cancel', { method: 'POST' })
      if (res.success) {
        toast.success(t('accountDeletionCancelSuccess'))
        queryStatus()
      } else {
        toast.error(t('accountDeletionFailed'))
      }
    } catch {
      toast.error(t('accountDeletionFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageShell className="space-y-4">
      <Alert variant="warning" title={t('accountDeletionWarning')} />

      {!ready ? (
        <p className="flex items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('activityLoading')}
        </p>
      ) : !allow ? (
        <AuthGatePrompt message={t('accountDeletionLoginRequired')} />
      ) : loading ? (
        <p className="flex items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('activityLoading')}
        </p>
      ) : statusError ? (
        <ErrorState
          message={t('activityLoadFailed')}
          hint={statusError}
          onRetry={queryStatus}
          retryLabel={tc('retry')}
        />
      ) : status?.isScheduled ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4" />
              {t('accountDeletionStatusScheduled')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {status.scheduledDate && (
              <p className="text-body text-muted-foreground">
                {formatWithDateFormatterOrRaw(status.scheduledDate, dateFmt)}
              </p>
            )}
            {status.canCancel && (
              <Button variant="outline" size="sm" onClick={handleCancel} disabled={submitting}>
                {submitting ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
                {t('accountDeletionCancel')}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4" />
              {t('accountDeletionConfirm')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label={t('accountDeletionPhoneLabel')}
              placeholder={t('accountDeletionPhonePlaceholder')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <div className="space-y-2">
              <Input
                label={t('accountDeletionCodeLabel')}
                placeholder={t('accountDeletionCodePlaceholder')}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleSendCode}
                disabled={sending || countdown > 0 || !phone}
              >
                {sending ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {countdown > 0
                  ? t('accountDeletionResend', { seconds: countdown })
                  : t('accountDeletionSendCode')}
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 flex-1 text-body text-muted-foreground">
                {t('accountDeletionConfirm')}
              </span>
              <Switch checked={confirmed} onCheckedChange={setConfirmed} className="shrink-0" />
            </div>

            <Button
              variant="destructive"
              className="w-full"
              onClick={handleSubmit}
              disabled={!confirmed || !code || submitting}
            >
              {submitting ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
              {submitting ? t('accountDeletionSubmitting') : t('accountDeletionSubmit')}
            </Button>
          </CardContent>
        </Card>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
