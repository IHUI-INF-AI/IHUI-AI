// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation } from '@tanstack/react-query'
import { Settings, Save, AlertTriangle } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, Button, Input, Label, Switch } from '@ihui/ui-react'

import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { AiAlert } from '@/components/ai/ai-assist'

import {
  DEFAULT_DEV_PREFERENCES as DEFAULT_PREFS,
  type DevInfo,
  type DevPreferences,
  type DevSettings,
} from '@ihui/shared/constants/developer-settings'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export default function SettingsPage() {
  const t = useTranslations('developer.settings')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [info, setInfo] = React.useState<DevInfo>({ name: '', email: '', company: '', website: '' })
  const [prefs, setPrefs] = React.useState<DevPreferences>(DEFAULT_PREFS)
  const [loaded, setLoaded] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (!allow) return
    setLoadError(null)
    setLoaded(false)
    apiOrThrow<DevSettings>('/api/developer/settings')
      .then((d) => {
        if (d.info) setInfo(d.info)
        if (d.preferences) setPrefs({ ...DEFAULT_PREFS, ...d.preferences })
      })
      .catch((e: Error) => setLoadError(toFriendlyOr(e, tc('loadFailed'))))
      .finally(() => setLoaded(true))
  }, [allow, reloadKey, tc])

  const saveInfoMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/developer/settings', {
        method: 'PUT',
        body: JSON.stringify({ info }),
      }),
    onSuccess: () => toast.success(t('infoSaved')),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const savePrefsMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/developer/settings', {
        method: 'PUT',
        body: JSON.stringify({ preferences: prefs }),
      }),
    onSuccess: () => toast.success(t('prefsSaved')),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: () => apiOrThrow('/api/developer/settings', { method: 'DELETE' }),
    onSuccess: () => toast.success(t('accountDeleted')),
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

  if (!loaded) {
    return (
      <div className="px-4 empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="px-4 py-4">
        <ErrorState
          message={tc('loadFailed')}
          hint={loadError}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={tc('retry')}
        />
      </div>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Settings className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <p className="pb-2 section-title-sm">{t('infoTitle')}</p>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-body">{t('infoName')}</Label>
              <Input
                value={info.name}
                onChange={(e) => setInfo({ ...info, name: e.target.value })}
                placeholder={t('infoNamePlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-body">{t('infoEmail')}</Label>
              <Input
                value={info.email}
                onChange={(e) => setInfo({ ...info, email: e.target.value })}
                placeholder="dev@example.com"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-body">{t('infoCompany')}</Label>
              <Input
                value={info.company ?? ''}
                onChange={(e) => setInfo({ ...info, company: e.target.value })}
                placeholder={t('infoCompanyPlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-body">{t('infoWebsite')}</Label>
              <Input
                value={info.website ?? ''}
                onChange={(e) => setInfo({ ...info, website: e.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>
          <Button size="sm" onClick={() => saveInfoMut.mutate()} disabled={saveInfoMut.isPending}>
            {saveInfoMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t('saveInfo')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <p className="pb-2 section-title-sm">{t('prefsTitle')}</p>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <Label className="block truncate text-body">{t('prefsDefaultVersion')}</Label>
                <p className="text-label text-muted-foreground">{t('prefsDefaultVersionDesc')}</p>
              </div>
              <Input
                value={prefs.defaultVersion}
                onChange={(e) => setPrefs({ ...prefs, defaultVersion: e.target.value })}
                className="w-24 shrink-0"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <Label className="block truncate text-body">{t('prefsSandboxAutoRun')}</Label>
                <p className="text-label text-muted-foreground">{t('prefsSandboxAutoRunDesc')}</p>
              </div>
              <Switch
                checked={prefs.sandboxAutoRun}
                onCheckedChange={(v) => setPrefs({ ...prefs, sandboxAutoRun: v })}
                className="shrink-0"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <Label className="block truncate text-body">{t('prefsErrorReport')}</Label>
                <p className="text-label text-muted-foreground">{t('prefsErrorReportDesc')}</p>
              </div>
              <Switch
                checked={prefs.errorReport}
                onCheckedChange={(v) => setPrefs({ ...prefs, errorReport: v })}
                className="shrink-0"
              />
            </div>
          </div>
          <Button size="sm" onClick={() => savePrefsMut.mutate()} disabled={savePrefsMut.isPending}>
            {savePrefsMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t('savePrefs')}
          </Button>
        </CardContent>
      </Card>

      <Card className="">
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <p className="flex items-center gap-2 pb-2 section-title-sm text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4" />
            {t('dangerTitle')}
          </p>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <Label className="block truncate text-body">{t('dangerDeleteLabel')}</Label>
              <p className="text-label text-muted-foreground">{t('dangerDeleteDesc')}</p>
            </div>
            <RowDeleteButton
              size="sm"
              variant="outline"
              tone="default"
              className="shrink-0 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              onClick={() => {
                void confirm({ title: t('dangerDeleteConfirm'), variant: 'destructive' }).then(
                  (ok) => {
                    if (ok) deleteMut.mutate()
                  },
                )
              }}
              disabled={deleteMut.isPending}
              loading={deleteMut.isPending}
              iconClassName="h-4 w-4"
            >
              {t('dangerDeleteBtn')}
            </RowDeleteButton>
          </div>
        </CardContent>
      </Card>

      {(saveInfoMut.isError || savePrefsMut.isError || deleteMut.isError) && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.developer.settings.error' }}
          variant="danger"
          description={
            ((saveInfoMut.error || savePrefsMut.error || deleteMut.error) as Error).message
          }
        />
      )}

      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
