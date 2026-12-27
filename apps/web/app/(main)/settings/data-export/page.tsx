// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FileJson, FileText, Download, RefreshCw } from 'lucide-react'

import { Loading, Card, CardHeader, CardTitle, CardContent, Button } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'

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

export default function DataExportPage() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const locale = useLocale()
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求也不展示导出按钮
  const { ready, allow } = useAuthGate()
  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthDayTime'), [locale])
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

  React.useEffect(() => {
    if (!ready || allow) return
    // 退出登录后清掉上一账号的导出链接与状态，避免隐私残留
    setLastExport({ taskId: null, status: null, url: null, exportedAt: null })
    setExpiresAt(null)
    setError('')
    setLoading(false)
  }, [ready, allow])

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

  const handleExport = async (format: 'json' | 'csv') => {
    if (!allow || creatingFormat) return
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
        toast.success(t('exportSuccess'))
      } else {
        toast.error(t('exportFailed'))
      }
    } catch {
      toast.error(t('exportFailed'))
    } finally {
      setCreatingFormat(null)
    }
  }

  const handleDownload = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const hasExport = Boolean(lastExport.url)

  return (
    <PageShell className="space-y-4">
      <Alert variant="info" title={t('exportScope')} description={t('exportScopeDesc')} />

      {!ready ? (
        <p className="flex items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('activityLoading')}
        </p>
      ) : !allow ? (
        <AuthGatePrompt message={t('dataExportLoginRequired')} />
      ) : (
        <>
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
                    <Loading iconOnly size="md" className="h-4 w-4" />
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
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {creatingFormat === 'csv' ? t('exportCreating') : t('download')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <p className="py-4 text-center text-body text-muted-foreground">
              {t('activityLoading')}
            </p>
          ) : error ? (
            <ErrorState
              message={t('activityLoadFailed')}
              hint={error}
              onRetry={() => setReloadKey((k) => k + 1)}
              retryLabel={tc('retry')}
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
                    <span>
                      {lastExport.exportedAt
                        ? formatWithDateFormatterOrRaw(lastExport.exportedAt, dateFmt, '-')
                        : '-'}
                    </span>
                  </div>
                  {expiresAt && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">{t('exportExpiresAt')}</span>
                      <span>{formatWithDateFormatterOrRaw(expiresAt, dateFmt, '-')}</span>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => lastExport.url && handleDownload(lastExport.url)}
                  >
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
            <p className="py-4 text-center text-body text-muted-foreground">
              {t('exportNoHistory')}
            </p>
          )}
        </>
      )}
    </PageShell>
  )
}
