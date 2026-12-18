// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Settings, Loader2, Save, AlertTriangle, Trash2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, Button, Input, Label, Switch } from '@ihui/ui-react'

import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'

import {
  DEFAULT_DEV_PREFERENCES as DEFAULT_PREFS,
  type DevInfo,
  type DevPreferences,
  type DevSettings,
} from '@ihui/shared/constants/developer-settings'

export default function SettingsPage() {
  const t = useTranslations('developer.settings')
  // 2026-10-15 登录态门:GET/PUT/DELETE /api/developer/settings 后端 requireAuth,
  // 未就绪/未登录不发注定 401 的挂载请求,整页改为显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [info, setInfo] = React.useState<DevInfo>({ name: '', email: '', company: '', website: '' })
  const [prefs, setPrefs] = React.useState<DevPreferences>(DEFAULT_PREFS)
  const [loaded, setLoaded] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (!allow) return
    setLoadError(null)
    apiOrThrow<DevSettings>('/api/developer/settings')
      .then((d) => {
        if (d.info) setInfo(d.info)
        if (d.preferences) setPrefs({ ...DEFAULT_PREFS, ...d.preferences })
      })
      .catch((e: Error) => setLoadError(e.message || '加载失败'))
      .finally(() => setLoaded(true))
  }, [allow, reloadKey])

  const saveInfoMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/developer/settings', {
        method: 'PUT',
        body: JSON.stringify({ info }),
      }),
    onSuccess: () => toast.success(t('infoSaved')),
    onError: (e: Error) => toast.error(e.message),
  })

  const savePrefsMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/developer/settings', {
        method: 'PUT',
        body: JSON.stringify({ preferences: prefs }),
      }),
    onSuccess: () => toast.success(t('prefsSaved')),
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMut = useMutation({
    mutationFn: () => apiOrThrow('/api/developer/settings', { method: 'DELETE' }),
    onSuccess: () => toast.success(t('accountDeleted')),
    onError: (e: Error) => toast.error(e.message),
  })

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="px-4 py-4">
        <ErrorState
          message="开发者设置加载失败"
          hint={loadError}
          onRetry={() => {
            setLoaded(false)
            setReloadKey((k) => k + 1)
          }}
          retryLabel="重试"
        />
      </div>
    )
  }

  if (!loaded) {
    return (
      <div className="px-4 empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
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
              <Loader2 className="h-4 w-4 animate-spin" />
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
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t('savePrefs')}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-stroke-danger-soft">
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
            <Button
              size="sm"
              variant="outline"
              className="shrink-0 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              onClick={() => {
                void confirm({ title: t('dangerDeleteConfirm'), variant: 'destructive' }).then(
                  (ok) => {
                    if (ok) deleteMut.mutate()
                  },
                )
              }}
              disabled={deleteMut.isPending}
            >
              {deleteMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {t('dangerDeleteBtn')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {(saveInfoMut.isError || savePrefsMut.isError || deleteMut.isError) && (
        <ErrorState
          message="设置保存失败"
          hint={
            ((saveInfoMut.error || savePrefsMut.error || deleteMut.error) as Error).message
          }
        />
      )}

      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
