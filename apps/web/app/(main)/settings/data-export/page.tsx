// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FileJson, FileText, Download, RefreshCw, Loader2 } from 'lucide-react'

import { Card, CardHeader, CardTitle, CardContent, Button } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { fetchApi } from '@/lib/api'

interface ExportTask {
  taskId: string | null
  status: string | null
  url: string | null
  exportedAt: string | null
}

interface ExportResult {
  url: string
  filename: string
  format?: string
  expiresAt: string
  taskId: string
}

function formatTime(iso: string | null): string {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function DataExportPage() {
  const t = useTranslations('settings')
  // 2026-10-15 登录态门(与 /settings/notifications 同型):未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [lastExport, setLastExport] = React.useState<ExportTask>({
    taskId: null,
    status: null,
    url: null,
    exportedAt: null,
  })
  const [expiresAt, setExpiresAt] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [creatingFormat, setCreatingFormat] = React.useState<'json' | 'csv' | null>(null)
  const [error, setError] = React.useState('')
  const [reloadKey, setReloadKey] = React.useState(0)
  const [toast, setToast] = React.useState<{ type: 'success' | 'error'; msg: string } | null>(null)

  React.useEffect(() => {
    if (!allow) return
    let cancelled = false
    setLoading(true)
    setError('')
    fetchApi<ExportTask>('/settings/export')
      .then((res) => {
        if (cancelled) return
        if (res.success) {
          setLastExport(res.data)
        } else {
          setError(res.error)
        }
      })
      .catch(() => {
        if (!cancelled) setError(t('exportFailed'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t, allow, reloadKey])

  React.useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const handleExport = async (format: 'json' | 'csv') => {
    if (creatingFormat) return
    setCreatingFormat(format)
    try {
      const res = await fetchApi<ExportResult>('/settings/export', {
        method: 'POST',
        body: JSON.stringify({ format }),
      })
      if (res.success) {
        setLastExport({
          taskId: res.data.taskId,
          status: 'completed',
          url: res.data.url,
          exportedAt: new Date().toISOString(),
        })
        setExpiresAt(res.data.expiresAt)
        setToast({ type: 'success', msg: t('exportSuccess') })
      } else {
        setToast({ type: 'error', msg: t('exportFailed') })
      }
    } catch {
      setToast({ type: 'error', msg: t('exportFailed') })
    } finally {
      setCreatingFormat(null)
    }
  }

  const handleDownload = (url: string) => {
    window.open(url, '_blank')
  }

  const hasExport = Boolean(lastExport.url)

  return (
    <PageShell className="space-y-4">
      <Alert variant="info" title={t('exportScope')} description={t('exportScopeDesc')} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileJson className="h-4 w-4" />
            {t('exportJson')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <span className="text-body text-muted-foreground">{t('exportJsonDesc')}</span>
            <Button
              size="sm"
              onClick={() => handleExport('json')}
              disabled={creatingFormat !== null}
            >
              {creatingFormat === 'json' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileJson className="h-4 w-4" />
              )}
              {creatingFormat === 'json' ? t('exportCreating') : t('download')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4" />
            {t('exportCsv')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <span className="text-body text-muted-foreground">{t('exportCsvDesc')}</span>
            <Button
              size="sm"
              onClick={() => handleExport('csv')}
              disabled={creatingFormat !== null}
            >
              {creatingFormat === 'csv' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {creatingFormat === 'csv' ? t('exportCreating') : t('download')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : loading ? (
        <p className="py-4 text-center text-body text-muted-foreground">{t('activityLoading')}</p>
      ) : error ? (
        <ErrorState
          message={t('exportFailed')}
          hint={error}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel="重试"
        />
      ) : hasExport ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Download className="h-4 w-4" />
              {t('exportLastExport')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-2 text-body">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t('exportLastExport')}</span>
                <span>{formatTime(lastExport.exportedAt)}</span>
              </div>
              {expiresAt && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{t('exportExpiresAt')}</span>
                  <span>{formatTime(expiresAt)}</span>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => lastExport.url && handleDownload(lastExport.url)}>
                <Download className="h-4 w-4" />
                {t('download')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('json')}
                disabled={creatingFormat !== null}
              >
                <RefreshCw className="h-4 w-4" />
                {t('exportRecreate')}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Empty icon={FileJson} title={t('exportNoHistory')} variant="dense" />
      )}

      {toast && (
        <div
          className={
            toast.type === 'success'
              ? 'fixed bottom-4 right-4 z-notification rounded-md border border-stroke-success-soft bg-emerald-500/10 p-3 text-body text-emerald-700 shadow-elevation-md dark:text-emerald-400'
              : 'fixed bottom-4 right-4 z-notification rounded-md border border-stroke-danger-soft bg-red-500/10 p-3 text-body text-red-700 shadow-elevation-md dark:text-red-400'
          }
        >
          {toast.msg}
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
