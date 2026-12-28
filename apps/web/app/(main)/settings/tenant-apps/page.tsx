// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Building2, RefreshCw } from 'lucide-react'
import { Alert, confirmDialog } from '@/components/feedback'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@ihui/ui-react'
import { fetchApi, type ApiFailure } from '@/lib/api'
import TenantAppCard from './TenantAppCard'
import { PLATFORM_META, type TenantApp } from './types'
import { PageShell } from '@/components/common'

const RESERVED_SUBDOMAINS = ['www', 'api', 'admin', 'file', 'bsm', 'ai']

/** 把后端失败结果转成带状态码的 Error,供错误文案按 401/403/404 分型。 */
function failureFromResult(
  res: { success: false; error?: string; status?: number },
  fallback: string,
): ApiFailure {
  const err = new Error(res.error || fallback) as ApiFailure
  err.status = res.status
  return err
}

/** 按 HTTP 状态码给出明确的无权限/失败文案;其余透传后端 message。 */
type TenantTranslate = (key: string, values?: Record<string, string | number>) => string

function describeFailure(err: unknown, fallback: string, t: TenantTranslate): string {
  const status = (err as ApiFailure | undefined)?.status
  if (status === 401) return t('noAuth')
  if (status === 403) return t('needAdmin')
  if (status === 404) return t('notFound')
  return toUserFriendlyMessage(err) || fallback
}

function readSubdomain(): string {
  if (typeof window === 'undefined') return ''
  const host = window.location.hostname.split(':')[0] ?? ''
  const parts = host.split('.')
  if (parts.length < 3) return ''
  const first = parts[0]
  if (!first || RESERVED_SUBDOMAINS.includes(first)) return ''
  return first
}

export default function TenantAppsPage() {
  const t = useTranslations('tenantApps')
  const [tenantKey, setTenantKey] = React.useState('')
  const [apps, setApps] = React.useState<TenantApp[]>([])
  const [secrets, setSecrets] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  )

  const headers = React.useMemo(
    () => (tenantKey.trim() ? { 'X-Tenant-Id': tenantKey.trim() } : undefined),
    [tenantKey],
  )

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchApi<{ tenantId: string; apps: TenantApp[] }>(
        '/api/tenant-platform-apps/',
        { headers },
      )
      if (!res.success) throw failureFromResult(res, t('readFailed'))
      if (!res.data) throw new Error(t('readFailed'))
      setApps(res.data.apps)
      setMessage(null)
    } catch (err) {
      setMessage({ type: 'error', text: describeFailure(err, t('readTenantFailed'), t) })
    } finally {
      setLoading(false)
    }
  }, [headers, t])

  React.useEffect(() => {
    const saved = localStorage.getItem('ihui_tenant_apps_tenant')
    setTenantKey(saved || readSubdomain())
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  const saveTenantKey = (value: string): void => {
    setTenantKey(value)
    localStorage.setItem('ihui_tenant_apps_tenant', value)
  }

  const patchApp = (platform: string, patch: Partial<TenantApp>): void => {
    setApps((prev) => prev.map((app) => (app.platform === platform ? { ...app, ...patch } : app)))
  }

  const save = async (app: TenantApp): Promise<void> => {
    setBusy(app.platform)
    setMessage(null)
    try {
      const body: Record<string, unknown> = {
        appId: app.appId,
        enabled: app.enabled,
        extra: app.extra,
      }
      const secretInput = (secrets[app.platform] ?? '').trim()
      if (secretInput) body.appSecret = secretInput
      const res = await fetchApi<TenantApp>(`/api/tenant-platform-apps/${app.platform}`, {
        method: 'PUT',
        body: JSON.stringify(body),
        headers,
      })
      if (!res.success) throw failureFromResult(res, t('saveFailed'))
      setSecrets((prev) => ({ ...prev, [app.platform]: '' }))
      setMessage({
        type: 'success',
        text: t('saved', {
          name: PLATFORM_META[app.platform]
            ? t(PLATFORM_META[app.platform]!.labelKey)
            : app.platform,
        }),
      })
      await load()
    } catch (err) {
      setMessage({ type: 'error', text: describeFailure(err, t('saveFailed'), t) })
    } finally {
      setBusy('')
    }
  }

  const remove = async (app: TenantApp): Promise<void> => {
    const label = PLATFORM_META[app.platform]
      ? t(PLATFORM_META[app.platform]!.labelKey)
      : app.platform
    if (!(await confirmDialog({ title: t('deleteTitle', { label }) }))) return
    setBusy(app.platform)
    try {
      const res = await fetchApi(`/api/tenant-platform-apps/${app.platform}`, {
        method: 'DELETE',
        headers,
      })
      if (!res.success) throw failureFromResult(res, t('deleteFailed'))
      await load()
    } catch (err) {
      setMessage({ type: 'error', text: describeFailure(err, t('deleteFailed'), t) })
    } finally {
      setBusy('')
    }
  }

  const importEnv = async (): Promise<void> => {
    setBusy('import')
    try {
      const res = await fetchApi<{ imported: string[]; skipped: string[] }>(
        '/api/tenant-platform-apps/import-env',
        { method: 'POST', body: JSON.stringify({}), headers },
      )
      if (!res.success) throw failureFromResult(res, t('importFailed'))
      setMessage({
        type: 'success',
        text: t('imported', { imported: res.data?.imported.length ?? 0, skipped: res.data?.skipped.length ?? 0 }),
      })
      await load()
    } catch (err) {
      setMessage({ type: 'error', text: describeFailure(err, t('importFailed'), t) })
    } finally {
      setBusy('')
    }
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Building2 className="h-6 w-6 text-primary" aria-hidden="true" />
          <span>{t('title')}</span>
        </h1>
        <p className="page-subtitle">
          {t('subtitle')}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body">{t('currentTenant')}</CardTitle>
          <CardDescription>
            {t('tenantDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 min-[640px]:flex-row">
          <Input
            value={tenantKey}
            onChange={(e) => saveTenantKey(e.target.value)}
            placeholder={t('tenantPlaceholder')}
            aria-label={t('tenantAria')}
          />
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            {loading ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{t('refresh')}</span>
          </Button>
          <Button variant="outline" onClick={() => void importEnv()} disabled={busy === 'import'}>
            <span>{t('importEnv')}</span>
          </Button>
        </CardContent>
      </Card>

      {message && (
        <Alert
          variant={message.type === 'error' ? 'danger' : 'success'}
          description={message.text}
        />
      )}

      {loading ? (
        <Card>
          <CardContent className="flex items-center gap-2 py-10 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loadingData')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-2">
          {apps.map((app) => {
            const meta = PLATFORM_META[app.platform]
            if (!meta) return null
            return (
              <TenantAppCard
                key={app.platform}
                app={app}
                meta={meta}
                busy={busy === app.platform}
                secret={secrets[app.platform] ?? ''}
                onPatch={(patch) => patchApp(app.platform, patch)}
                onSecretChange={(value) =>
                  setSecrets((prev) => ({ ...prev, [app.platform]: value }))
                }
                onSave={() => void save(app)}
                onRemove={() => void remove(app)}
              />
            )
          })}
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
