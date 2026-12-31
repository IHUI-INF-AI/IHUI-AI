// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Save, Send } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { ObservabilityFields } from './observability-fields'
import { ObservabilityLangfusePreset } from './observability-langfuse-preset'
import {
  OTEL_DEFAULT_FORM,
  type OtelSettings,
  type OtelStatus,
  type OtelTestResult,
} from './observability-types'

const QUERY_KEY = ['admin', 'relay', 'observability'] as const
const PATH = '/api/admin/relay/observability'

export function ObservabilityPanel() {
  const t = useTranslations('admin.relayObservability')
  const qc = useQueryClient()
  const [form, setForm] = React.useState<OtelSettings>(OTEL_DEFAULT_FORM)
  const [dirty, setDirty] = React.useState(false)
  const [testResult, setTestResult] = React.useState<OtelTestResult | null>(null)

  const q = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const r = await fetchApi<OtelStatus>(PATH)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  React.useEffect(() => {
    if (q.data && !dirty) setForm(q.data.settings)
  }, [q.data, dirty])

  const patch = (next: Partial<OtelSettings>) => {
    setDirty(true)
    setForm((prev) => ({ ...prev, ...next }))
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<OtelStatus>(PATH, {
        method: 'PUT',
        body: JSON.stringify(form),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data) => {
      setDirty(false)
      qc.setQueryData(QUERY_KEY, data)
      toast.success(form.enabled ? t('saveOn') : t('saveOff'))
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
  })

  const testMut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<OtelTestResult>(`${PATH}/test`, {
        method: 'POST',
        body: JSON.stringify(form),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data) => {
      setTestResult(data)
      toast.success(t('testSent', { status: data.tracesStatus }))
    },
    onError: (e) => {
      setTestResult(null)
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('testFailed'))
    },
  })

  const status = q.data
  const busy = saveMut.isPending || testMut.isPending

  return (
    <Card data-testid="observability-panel">
      <CardContent className="space-y-3 p-3 min-[640px]:p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <Activity className="h-4 w-4" aria-hidden />
            {t('title')}
            <span
              className={
                form.enabled
                  ? 'rounded bg-success-tint px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
                  : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
              }
            >
              {q.isLoading ? t('loading') : form.enabled ? t('enabled') : t('disabled')}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching || busy}
          >
            {q.isFetching ? <Loading iconOnly size="md" className="h-3.5 w-3.5" /> : t('refresh')}
          </Button>
        </div>

        <p className="text-label text-muted-foreground">
          {t('desc')}
        </p>

        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : null}

        <ObservabilityLangfusePreset
          disabled={busy}
          onApplied={(data) => {
            setDirty(false)
            setForm(data.settings)
          }}
        />

        <ObservabilityFields form={form} onPatch={patch} />

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => saveMut.mutate()} disabled={busy}>
            {saveMut.isPending ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {t('save')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => testMut.mutate()} disabled={busy}>
            {testMut.isPending ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {t('sendTest')}
          </Button>
          {testResult ? (
            <span className="text-label text-emerald-600 dark:text-emerald-400">
              {t('testOkTraces', { count: testResult.traceCount, status: testResult.tracesStatus })}
              {testResult.metricsStatus !== null
                ? t('testOkMetrics', { count: testResult.metricCount, status: testResult.metricsStatus })
                : t('metricsOff')}
            </span>
          ) : null}
        </div>

        {status ? (
          <div className="grid gap-2 text-label md:grid-cols-2">
            <div className="rounded-xs bg-muted-soft p-2">
              <div className="font-medium">{t('queueTitle')}</div>
              <div className="text-muted-foreground">
                {t('queueSummary', { queue: status.queueLength, sent: status.stats.sent, failed: status.stats.failed, dropped: status.stats.dropped })}
              </div>
              <div className="text-muted-foreground">
                {t('lastFlush', { time: status.stats.lastFlushAt || t('neverSent') })}
              </div>
            </div>
            <div className="rounded-xs bg-muted-soft p-2">
              <div className="font-medium">{t('errorsTitle')}</div>
              <div className="break-all text-muted-foreground">
                {status.stats.lastError || t('none')}
              </div>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}