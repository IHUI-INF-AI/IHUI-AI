// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Bell,
  Save,
  AlertTriangle,
  Webhook,
  Gauge,
  FileText,
  CreditCard,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, Button, Label, Switch } from '@ihui/ui-react'

import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface NotificationPrefs {
  apiError: boolean
  quotaWarning: boolean
  webhookFailure: boolean
  weeklyReport: boolean
  versionUpdate: boolean
  billingReminder: boolean
}

const DEFAULT_PREFS: NotificationPrefs = {
  apiError: true,
  quotaWarning: true,
  webhookFailure: true,
  weeklyReport: false,
  versionUpdate: false,
  billingReminder: true,
}

const PREF_GROUPS: Array<{
  key: keyof NotificationPrefs
  icon: React.ComponentType<{ className?: string }>
}> = [
  { key: 'apiError', icon: AlertTriangle },
  { key: 'quotaWarning', icon: Gauge },
  { key: 'webhookFailure', icon: Webhook },
  { key: 'weeklyReport', icon: FileText },
  { key: 'versionUpdate', icon: AlertTriangle },
  { key: 'billingReminder', icon: CreditCard },
]

const PREF_LABEL_KEY: Record<string, string> = {
  apiError: 'apiErrorLabel',
  quotaWarning: 'quotaWarningLabel',
  webhookFailure: 'webhookFailureLabel',
  weeklyReport: 'weeklyReportLabel',
  versionUpdate: 'versionUpdateLabel',
  billingReminder: 'billingReminderLabel',
}

const PREF_DESC_KEY: Record<string, string> = {
  apiError: 'apiErrorDesc',
  quotaWarning: 'quotaWarningDesc',
  webhookFailure: 'webhookFailureDesc',
  weeklyReport: 'weeklyReportDesc',
  versionUpdate: 'versionUpdateDesc',
  billingReminder: 'billingReminderDesc',
}

export default function NotificationsPage() {
  const t = useTranslations('developer.notifications')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()
  const [prefs, setPrefs] = React.useState<NotificationPrefs>(DEFAULT_PREFS)
  const [loaded, setLoaded] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (!allow) return
    setLoadError(null)
    apiOrThrow<{ preferences?: NotificationPrefs }>('/api/developer/notifications')
      .then((d) => {
        if (d.preferences) setPrefs({ ...DEFAULT_PREFS, ...d.preferences })
      })
      .catch((e: Error) => setLoadError(toFriendlyOr(e, t('loadErrorTitle'))))
      .finally(() => setLoaded(true))
  }, [allow, reloadKey, t])

  const saveMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/developer/notifications', {
        method: 'PUT',
        body: JSON.stringify({ preferences: prefs }),
      }),
    onSuccess: () => toast.success(t('saved')),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  if (!ready) {
    return (
      <div className="px-4 empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message={t('loginRequired')} />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="px-4 py-4">
        <ErrorState
          message={t('loadErrorTitle')}
          hint={loadError}
          onRetry={() => {
            setLoaded(false)
            setReloadKey((k) => k + 1)
          }}
          retryLabel={tc('retry')}
        />
      </div>
    )
  }

  if (!loaded) {
    return (
      <div className="px-4 empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Bell className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <Card>
        <CardContent className="space-y-2 p-0">
          {PREF_GROUPS.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.key} className="flex items-center gap-3 px-4 py-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <Label className="text-body font-medium">
                    {t(PREF_LABEL_KEY[item.key] ?? `${item.key}Label`)}
                  </Label>
                  <p className="text-label text-muted-foreground">
                    {t(PREF_DESC_KEY[item.key] ?? `${item.key}Desc`)}
                  </p>
                </div>
                <Switch
                  checked={prefs[item.key]}
                  onCheckedChange={(v) => setPrefs({ ...prefs, [item.key]: v })}
                />
              </div>
            )
          })}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {t('saveBtn')}
        </Button>
        {saveMut.isSuccess && (
          <span className="text-label text-emerald-600 dark:text-emerald-500">{t('savedTag')}</span>
        )}
      </div>

      {saveMut.isError && (
        <ErrorState
          message={t('saveErrorTitle')}
          hint={toUserFriendlyMessage(saveMut.error)}
          onRetry={() => saveMut.mutate()}
          retryLabel={t('retrySave')}
        />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
