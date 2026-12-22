// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Loader2, Save, Send } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent } from '@ihui/ui-react'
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
      toast.success(form.enabled ? 'OTLP 导出已保存并立即生效' : 'OTLP 导出设置已保存（当前关闭）')
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存失败'),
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
      toast.success(`测试事件已发送：traces HTTP ${data.tracesStatus}`)
    },
    onError: (e) => {
      setTestResult(null)
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '测试发送失败')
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
            OTLP 导出（网关调用追踪）
            <span
              className={
                form.enabled
                  ? 'rounded bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
                  : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
              }
            >
              {q.isLoading ? '加载中' : form.enabled ? '已开启' : '未开启'}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching || busy}
          >
            {q.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : '刷新状态'}
          </Button>
        </div>

        <p className="text-label text-muted-foreground">
          每次模型调用完成后，把模型、厂商、token、耗时、状态与费用以 OTLP/HTTP JSON 发到你的
          collector（兼容 Langfuse）；默认只发元数据，正文、指标、会话号需单独开启。
          保存后无需重启，也支持 <code>MAGPIE_OTEL_*</code> 环境变量。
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
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            保存设置
          </Button>
          <Button size="sm" variant="outline" onClick={() => testMut.mutate()} disabled={busy}>
            {testMut.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            发送测试事件
          </Button>
          {testResult ? (
            <span className="text-label text-emerald-600 dark:text-emerald-400">
              已发送 {testResult.traceCount} 条 trace（HTTP {testResult.tracesStatus}）
              {testResult.metricsStatus !== null
                ? ` / ${testResult.metricCount} 条指标（HTTP ${testResult.metricsStatus}）`
                : '（未开启指标）'}
            </span>
          ) : null}
        </div>

        {status ? (
          <div className="grid gap-2 text-label md:grid-cols-2">
            <div className="rounded-xs bg-muted/40 p-2">
              <div className="font-medium">队列与累计</div>
              <div className="text-muted-foreground">
                待发送 {status.queueLength} 条 · 已发送 {status.stats.sent} · 失败{' '}
                {status.stats.failed} · 丢弃 {status.stats.dropped}
              </div>
              <div className="text-muted-foreground">
                最近发送：{status.stats.lastFlushAt || '尚未发送'}
              </div>
            </div>
            <div className="rounded-xs bg-muted/40 p-2">
              <div className="font-medium">最近错误</div>
              <div className="break-all text-muted-foreground">
                {status.stats.lastError || '无'}
              </div>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
