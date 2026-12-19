// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { cn } from '@/lib/utils'
import { TOOLTIP_MOTION_CLASS, TOOLTIP_SURFACE_CLASS } from '@ihui/ui-react/tooltip'

export interface TokenUsageItem {
  sessionLabel: string
  prompt: number
  completion: number
}

interface TokenUsageChartProps {
  agentId: string
  timeRange: string
  refreshKey: number
}

function formatToken(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export function TokenUsageChart({ agentId, timeRange, refreshKey }: TokenUsageChartProps) {
  const t = useTranslations('agentRuntime')
  // 登录态门:未就绪/未登录不发注定 401 的消耗查询(登录态门 campaign)
  const { allow } = useAuthGate()
  const [data, setData] = React.useState<TokenUsageItem[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(false)
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (!allow) return
    if (!agentId) return
    let cancelled = false
    setLoading(true)
    fetchApi<TokenUsageItem[]>(`/api/agents/${agentId}/token-usage?range=${timeRange}`)
      .then((r) => {
        if (cancelled) return
        if (r.success && r.data) setData(r.data)
        else {
          setData([])
          setError(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData([])
          setError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [agentId, timeRange, refreshKey, allow])

  const totals = data.reduce(
    (acc, d) => {
      acc.prompt += d.prompt
      acc.completion += d.completion
      acc.peak = Math.max(acc.peak, d.prompt + d.completion)
      return acc
    },
    { prompt: 0, completion: 0, peak: 0 },
  )
  const total = totals.prompt + totals.completion
  const avg = data.length > 0 ? Math.round(total / data.length) : 0
  const maxBar = Math.max(totals.peak, 1)

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t('tabToken')}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
            <p>{error ? t('apiUnavailable') : t('noTokenUsage')}</p>
            <AiAssistButton
              ctx={{
                channel: 'list',
                errorCode: 'agent_runtime.token_usage_empty',
                errorText: error ? t('apiUnavailable') : undefined,
              }}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-2">
              <div className="rounded-md bg-muted/30 p-2">
                <div className="text-size-badge text-muted-foreground">{t('totalConsumption')}</div>
                <div className="text-body font-bold">{formatToken(total)}</div>
              </div>
              <div className="rounded-md bg-muted/30 p-2">
                <div className="text-size-badge text-muted-foreground">{t('avg')}</div>
                <div className="text-body font-bold">{formatToken(avg)}</div>
              </div>
              <div className="rounded-md bg-muted/30 p-2">
                <div className="text-size-badge text-muted-foreground">{t('peak')}</div>
                <div className="text-body font-bold">{formatToken(totals.peak)}</div>
              </div>
            </div>

            <div className="flex h-48 items-end gap-1.5">
              {data.map((d, i) => {
                const sum = d.prompt + d.completion
                const promptH = (d.prompt / maxBar) * 100
                const completionH = (d.completion / maxBar) * 100
                return (
                  <div
                    key={i}
                    className="group relative flex h-full flex-1 flex-col justify-end"
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    <div
                      className="w-full rounded-t-md bg-primary/40"
                      style={{ height: `${completionH}%` }}
                    />
                    <div className="w-full bg-primary" style={{ height: `${promptH}%` }} />
                    {hoverIdx === i && (
                      <div
                        className={cn(
                          'pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap',
                          TOOLTIP_SURFACE_CLASS,
                          TOOLTIP_MOTION_CLASS,
                          'slide-in-from-bottom-1',
                        )}
                      >
                        <div>{d.sessionLabel}</div>
                        <div className="text-primary">Prompt: {formatToken(d.prompt)}</div>
                        <div className="text-primary/60">
                          Completion: {formatToken(d.completion)}
                        </div>
                        <div className="font-bold">
                          {t('totalLabel', { value: formatToken(sum) })}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="flex items-center gap-4 text-size-badge text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-md bg-primary" />
                Prompt
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-md bg-primary/40" />
                Completion
              </span>
              <span className="ml-auto">{t('sessionCount', { count: data.length })}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
