// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'

export interface ErrorCell {
  time: string
  tool: string
  count: number
  lastError?: string
}

interface ErrorHeatmapProps {
  agentId: string
  timeRange: string
  refreshKey: number
}

function cellColor(count: number): string {
  if (count === 0) return 'bg-transparent'
  if (count <= 2) return 'bg-red-500/25'
  if (count <= 5) return 'bg-red-500/50'
  return 'bg-red-600/80'
}

export function ErrorHeatmap({ agentId, timeRange, refreshKey }: ErrorHeatmapProps) {
  const t = useTranslations('agentRuntime')
  // 登录态门:未就绪/未登录不发注定 401 的运行时查询(登录态门 campaign)
  const { allow } = useAuthGate()
  const [cells, setCells] = React.useState<ErrorCell[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(false)
  const [hover, setHover] = React.useState<{ time: string; tool: string } | null>(null)

  React.useEffect(() => {
    if (!allow) return
    if (!agentId) return
    let cancelled = false
    setLoading(true)
    fetchApi<ErrorCell[]>(`/api/agents/${agentId}/errors?range=${timeRange}`)
      .then((r) => {
        if (cancelled) return
        if (r.success && r.data) setCells(r.data)
        else {
          setCells([])
          setError(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCells([])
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

  const times = React.useMemo(() => Array.from(new Set(cells.map((c) => c.time))).sort(), [cells])
  const tools = React.useMemo(() => Array.from(new Set(cells.map((c) => c.tool))).sort(), [cells])

  const lookup = React.useMemo(() => {
    const m = new Map<string, ErrorCell>()
    cells.forEach((c) => m.set(`${c.time}|${c.tool}`, c))
    return m
  }, [cells])

  const hoverCell = hover ? lookup.get(`${hover.time}|${hover.tool}`) : null
  const totalErrors = cells.reduce((s, c) => s + c.count, 0)

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          {t('tabError')}
          <span className="text-label font-normal text-muted-foreground">
            {t('totalErrors', { count: totalErrors })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : cells.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
            <p>{error ? t('apiUnavailable') : t('noErrors')}</p>
            <AiAssistButton
              ctx={{
                channel: 'list',
                errorCode: 'agent_runtime.errors_empty',
                errorText: error ? t('apiUnavailable') : undefined,
              }}
            />
          </div>
        ) : (
          <div className="space-y-2">
            <div className="overflow-auto">
              <div
                className="grid grid-cols-1 gap-0.5"
                style={{
                  gridTemplateColumns: `120px repeat(${times.length}, minmax(28px, 1fr))`,
                }}
              >
                <div />
                {times.map((t) => (
                  <Tooltip content={t} key={t}>
                    <div className="truncate text-center text-size-badge text-muted-foreground">
                      {t}
                    </div>
                  </Tooltip>
                ))}
                {tools.map((tool) => (
                  <React.Fragment key={tool}>
                    <Tooltip content={tool}>
                      <div className="flex items-center truncate pr-2 text-size-badge text-muted-foreground">
                        {tool}
                      </div>
                    </Tooltip>
                    {times.map((t) => {
                      const c = lookup.get(`${t}|${tool}`)
                      const count = c?.count ?? 0
                      return (
                        <div
                          key={`${t}|${tool}`}
                          className={`relative h-6 rounded-md border border-stroke-subtle ${cellColor(count)} cursor-default transition-colors hover:ring-1 hover:ring-stroke-focus`}
                          onMouseEnter={() => setHover({ time: t, tool })}
                          onMouseLeave={() => setHover(null)}
                        >
                          {count > 0 && (
                            <span className="flex h-full items-center justify-center text-size-badge font-medium">
                              {count}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 text-size-badge text-muted-foreground">
              <span>{t('errorDensity')}</span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-3 rounded-md bg-red-500/25" />
                1-2
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-3 rounded-md bg-red-500/50" />
                3-5
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-3 rounded-md bg-red-600/80" />
                6+
              </span>
            </div>

            {hoverCell && (
              <div className="rounded-md border border-stroke-default bg-muted/40 p-2 text-label">
                <div className="font-medium">
                  {hoverCell.tool} @ {hoverCell.time}
                </div>
                <div className="text-muted-foreground">
                  {t('errorCount', { count: hoverCell.count })}
                </div>
                {hoverCell.lastError && (
                  <div className="mt-1 text-red-600">
                    {t('lastError', { text: hoverCell.lastError.slice(0, 100) })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
