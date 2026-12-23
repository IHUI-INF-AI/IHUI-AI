// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { AlertCircle, AlertTriangle, Loader2 } from 'lucide-react'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { cn } from '@/lib/utils'
import { fetchApi } from '@/lib/api'
import { getRelativeTimeParts } from '@/lib/format'

// ────────────────────────────────────────────────────────────────────────────
// 类型定义(API 返回结构,字段防御性可选)
// ────────────────────────────────────────────────────────────────────────────

export type Severity = 'info' | 'warning' | 'critical'
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown'
type TraceStatus = 'ok' | 'error' | string

export interface HubEvent {
  id?: string
  ts?: string | number
  event_type?: string
  type?: string
  pillar?: string
  source?: string
  severity?: Severity
  payload?: unknown
}

export interface DecisionAction {
  name?: string
  status?: 'success' | 'failed' | string
  duration_ms?: number
}

export interface Decision {
  id?: string
  ts?: string | number
  trigger_event?: string
  trigger?: string
  playbook?: string
  actions?: DecisionAction[]
  duration_ms?: number
  status?: string
}

export interface Playbook {
  id: string
  name?: string
  trigger?: string
  enabled?: boolean
  description?: string
}

export interface BudgetSummary {
  tokens_used?: number
  token_used?: number
  token_limit?: number
  tokens_limit?: number
  cost?: number
  cost_limit?: number
  usage_pct?: number
  pillars?: Record<
    string,
    { used?: number; limit?: number; tokens_used?: number; token_limit?: number; cost?: number }
  >
}

export interface BudgetTrendPoint {
  date?: string
  tokens?: number
  token?: number
  cost?: number
}

export interface CostBreakdown {
  by_pillar?: Record<string, number>
  by_model?: Record<string, number>
  by_action?: Record<string, number>
}

export interface PillarHealth {
  pillar?: string
  status?: HealthStatus
  metrics?: Record<string, number | string>
}

export interface Trace {
  trace_id?: string
  pillar?: string
  duration_ms?: number
  status?: TraceStatus
  ts?: string | number
}

// ────────────────────────────────────────────────────────────────────────────
// 颜色 / 样式映射
// ────────────────────────────────────────────────────────────────────────────

// 2026-11-28:字色补亮色 -600 档(面板容器 bg-background/80 随主题变亮,原深色主题 -400 字色
// 在浅色模式下 critical 警告等近不可读),dark: 保留 -400
const PILLAR_STYLE: Record<string, string> = {
  rules: 'text-blue-600 dark:text-blue-400 bg-blue-500/10',
  hook: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
  spec: 'text-violet-600 dark:text-violet-400 bg-violet-500/10',
  context: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10',
  subagent: 'text-orange-600 dark:text-orange-400 bg-orange-500/10',
  terminal: 'text-pink-600 dark:text-pink-400 bg-pink-500/10',
  budget: 'text-red-600 dark:text-red-400 bg-red-500/10',
}

export const PILLAR_ORDER = ['rules', 'hook', 'spec', 'context', 'subagent', 'terminal', 'budget']

const PILLAR_FALLBACK = 'text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-line-divider'

export function pillarStyle(pillar?: string): string {
  if (!pillar) return PILLAR_FALLBACK
  const key = pillar.toLowerCase()
  return PILLAR_STYLE[key] ?? PILLAR_FALLBACK
}

// 事件类型颜色由前缀(第一个 . 之前)决定
export function eventTypeStyle(eventType?: string): string {
  if (!eventType) return PILLAR_FALLBACK
  const prefix = (eventType.split('.')[0] ?? '').toLowerCase()
  return PILLAR_STYLE[prefix] ?? PILLAR_FALLBACK
}

export const SEVERITY_STYLE: Record<
  Severity,
  { dot: string; text: string; icon: React.ReactNode }
> = {
  info: { dot: 'bg-zinc-400', text: 'text-zinc-600 dark:text-zinc-400', icon: null },
  warning: {
    dot: 'bg-amber-400',
    text: 'text-amber-600 dark:text-amber-400',
    icon: <AlertTriangle className="h-3 w-3" />,
  },
  critical: {
    dot: 'bg-red-500',
    text: 'text-red-600 dark:text-red-400',
    icon: <AlertCircle className="h-3 w-3" />,
  },
}

export const HEALTH_STYLE: Record<HealthStatus, { dot: string; text: string }> = {
  healthy: { dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
  degraded: { dot: 'bg-amber-400', text: 'text-amber-600 dark:text-amber-400' },
  unhealthy: { dot: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
  unknown: { dot: 'bg-zinc-500', text: 'text-zinc-600 dark:text-zinc-400' },
}

/** i18n 静态映射表 — 用于消除 `t(\`telemetry.${var}\`)` 动态拼接 */
export const TELEMETRY_STATUS_KEY: Record<HealthStatus, string> = {
  healthy: 'telemetry.healthy',
  degraded: 'telemetry.degraded',
  unhealthy: 'telemetry.unhealthy',
  unknown: 'telemetry.unknown',
}

// ────────────────────────────────────────────────────────────────────────────
// 工具函数
// ────────────────────────────────────────────────────────────────────────────

export function relativeTime(
  ts: string | number | undefined,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (!ts) return '-'
  const parts = getRelativeTimeParts(ts, { justNowMs: 0 })
  if (!parts) return '-'
  if (parts.justNow) return t('relativeTime.justNow')
  const keyByUnit = {
    second: 'relativeTime.secondsAgo',
    minute: 'relativeTime.minutesAgo',
    hour: 'relativeTime.hoursAgo',
    day: 'relativeTime.daysAgo',
  } as const
  return t(keyByUnit[parts.unit], { n: parts.value })
}

export function num(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return 0
}

export function asArray<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[]
  return []
}

// ────────────────────────────────────────────────────────────────────────────
// 通用 fetch hook(支持轮询)
// ────────────────────────────────────────────────────────────────────────────

interface FetchState<T> {
  data: T | null
  loading: boolean
  error: string | null
  refresh: () => void
}

export function useOrchFetch<T>(url: string | null, intervalMs?: number): FetchState<T> {
  const tCommon = useTranslations('common')
  const loadFailedText = tCommon('loadFailed')
  const [data, setData] = React.useState<T | null>(null)
  const [loading, setLoading] = React.useState<boolean>(url !== null)
  const [error, setError] = React.useState<string | null>(null)
  const [tick, setTick] = React.useState(0)

  const refresh = React.useCallback(() => setTick((t) => t + 1), [])

  React.useEffect(() => {
    if (!url) {
      setLoading(false)
      return
    }
    let cancelled = false
    const run = async () => {
      try {
        const r = await fetchApi<T>(url)
        if (cancelled) return
        if (r.success) {
          setData(r.data)
          setError(null)
        } else {
          setError(r.error)
        }
      } catch (e) {
        // Y-89: async 回调 reject 无处 go ⇒ unhandled rejection + loading 永 true。
        if (cancelled) return
        setError(toFriendlyOr(e, loadFailedText))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    if (intervalMs && intervalMs > 0) {
      const id = setInterval(run, intervalMs)
      return () => {
        cancelled = true
        clearInterval(id)
      }
    }
    return () => {
      cancelled = true
    }
  }, [url, intervalMs, tick, loadFailedText])

  return { data, loading, error, refresh }
}

// ────────────────────────────────────────────────────────────────────────────
// 通用 UI 子组件
// ────────────────────────────────────────────────────────────────────────────

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex h-32 items-center justify-center gap-2 text-body text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label && <span>{label}</span>}
    </div>
  )
}

export function Unavailable({ message }: { message: string }) {
  return (
    <div className="flex h-32 flex-col items-center justify-center gap-2 text-body text-muted-foreground">
      <AlertCircle className="h-5 w-5 text-amber-400" />
      <span>{message}</span>
    </div>
  )
}

export function ProgressBar({
  value,
  max,
  className,
}: {
  value: number
  max: number
  className?: string
}) {
  const pct = max > 0 ? clampPercent((value / max) * 100) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
      <div
        className={cn('h-full rounded transition-all', className ?? 'bg-primary')}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}