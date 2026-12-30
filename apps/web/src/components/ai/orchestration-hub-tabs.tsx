// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  CheckCircle2,
  ChevronRight,
  DollarSign,
  RefreshCw,
  Shield,
  XCircle,
  Zap,
} from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { formatNumber } from '@/lib/date-utils'
import { Loading, Button } from '@ihui/ui-react'
import {
  PILLAR_ORDER,
  pillarStyle,
  eventTypeStyle,
  SEVERITY_STYLE,
  HEALTH_STYLE,
  TELEMETRY_STATUS_KEY,
  relativeTime,
  num,
  asArray,
  useOrchFetch,
  Spinner,
  Unavailable,
  ProgressBar,
} from './orchestration-hub-shared'
import type {
  Severity,
  HealthStatus,
  HubEvent,
  DecisionAction,
  Decision,
  Playbook,
  BudgetSummary,
  BudgetTrendPoint,
  CostBreakdown,
  PillarHealth,
  Trace,
} from './orchestration-hub-shared'

// ────────────────────────────────────────────────────────────────────────────
// Tab 1: 事件流
// ────────────────────────────────────────────────────────────────────────────

export function EventFeedTab() {
  const t = useTranslations('orchestration')
  const [pillarFilter, setPillarFilter] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({})

  const url = React.useMemo(() => {
    const base = '/orchestration/events?limit=100'
    if (pillarFilter) return `${base}&pillar=${encodeURIComponent(pillarFilter)}`
    return base
  }, [pillarFilter])

  const { data, loading, error, refresh } = useOrchFetch<
    HubEvent[] | { events?: HubEvent[] } | null
  >(url, 5000)

  const events = React.useMemo<HubEvent[]>(() => {
    if (!data) return []
    if (Array.isArray(data)) return data
    return asArray<HubEvent>(data.events)
  }, [data])

  // 顶部统计:24h 事件总数 + 按类型分布
  const stats = React.useMemo(() => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000
    const recent = events.filter((e) => {
      const d = new Date(e.ts ?? 0)
      return d.getTime() >= cutoff
    })
    const byType: Record<string, number> = {}
    for (const e of recent) {
      const key = (e.event_type ?? e.type ?? 'unknown').split('.')[0] ?? 'unknown'
      byType[key] = (byType[key] ?? 0) + 1
    }
    return { total: recent.length, byType }
  }, [events])

  if (loading && events.length === 0) return <Spinner label={t('loading')} />
  if (error && events.length === 0) return <Unavailable message={t('unavailable')} />

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部统计条 */}
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-1.5 text-label">
          <Zap className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-muted-foreground">{t('events.events24h')}</span>
          <span className="font-semibold tabular-nums">{formatNumber(stats.total)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.entries(stats.byType).map(([k, v]) => (
            <span
              key={k}
              className={cn(
                'rounded border border-line-container px-1.5 py-0.5 text-size-badge tabular-nums',
                pillarStyle(k),
              )}
            >
              {k} · {v}
            </span>
          ))}
        </div>
        <div className="ml-auto">
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={refresh}
            className=" inline-flex items-center gap-1 rounded-md px-2 text-label transition-colors hover:bg-accent"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{t('events.refresh')}</span>
          </Button>
        </div>
      </div>

      {/* 支柱过滤 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="bare"
          type="button"
          onClick={() => setPillarFilter(null)}
          className={cn(
            'h-auto',
            'rounded-md border border-line-container px-2 py-1 text-label transition-colors',
            pillarFilter === null
              ? 'border-line-selected bg-cta text-cta-foreground'
              : 'border-line-container bg-muted/40 text-muted-foreground hover:bg-muted',
          )}
        >
          {t('events.filterAll')}
        </Button>
        {PILLAR_ORDER.map((p) => (
          <Button
            variant="bare"
            key={p}
            type="button"
            onClick={() => setPillarFilter(p)}
            className={cn(
              'h-auto',
              'rounded-md border border-line-container px-2 py-1 text-label transition-colors',
              pillarFilter === p
                ? 'border-line-selected bg-cta text-cta-foreground'
                : cn('hover:opacity-80', pillarStyle(p)),
            )}
          >
            {p}
          </Button>
        ))}
      </div>

      {/* 事件列表 */}
      {events.length === 0 ? (
        <Unavailable message={t('events.noEvents')} />
      ) : (
        <div className="flex flex-col gap-1.5">
          {events.map((e, i) => {
            const id = e.id ?? `${e.ts ?? i}-${i}`
            const sev: Severity = e.severity ?? 'info'
            const sevStyle = SEVERITY_STYLE[sev]
            const isOpen = expanded[id] ?? false
            const eventType = e.event_type ?? e.type ?? '-'
            return (
              <div key={id} className="rounded-md bg-card px-2.5 py-2">
                <div className="flex items-center gap-2">
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', sevStyle.dot)} />
                  <span
                    className={cn(
                      'rounded border border-line-container px-1.5 py-0.5 text-size-badge font-medium',
                      eventTypeStyle(eventType),
                    )}
                  >
                    {eventType}
                  </span>
                  <span
                    className={cn(
                      'rounded border border-line-container px-1.5 py-0.5 text-size-badge',
                      pillarStyle(e.pillar),
                    )}
                  >
                    {e.pillar ?? '-'}
                  </span>
                  {e.source && (
                    <span className="truncate text-size-badge text-muted-foreground">
                      {e.source}
                    </span>
                  )}
                  <span className="ml-auto shrink-0 text-size-badge tabular-nums text-muted-foreground">
                    {relativeTime(e.ts, t)}
                  </span>
                  {e.payload !== null && e.payload !== undefined && (
                    <Button
                      variant="bare"
                      size="icon-xs"
                      type="button"
                      onClick={() => setExpanded((p) => ({ ...p, [id]: !p[id] }))}
                      className="shrink-0 text-muted-foreground transition-colors hover:bg-accent"
                      aria-label={t('events.payload')}
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                </div>
                {isOpen && e.payload !== null && e.payload !== undefined && (
                  <pre className="mt-1.5 overflow-x-auto rounded-md bg-muted/50 p-2 text-size-badge leading-relaxed text-muted-foreground">
                    {JSON.stringify(e.payload, null, 2)}
                  </pre>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// Tab 2: 联合决策
// ────────────────────────────────────────────────────────────────────────────

export function DecisionsTab() {
  const t = useTranslations('orchestration')
  const decisionsState = useOrchFetch<Decision[] | { decisions?: Decision[] } | null>(
    '/orchestration/decisions?limit=50',
  )
  const playbooksState = useOrchFetch<Playbook[] | { playbooks?: Playbook[] } | null>(
    '/orchestration/playbooks',
  )
  const [toggling, setToggling] = React.useState<Record<string, boolean>>({})

  const decisions = React.useMemo<Decision[]>(() => {
    const d = decisionsState.data
    if (!d) return []
    if (Array.isArray(d)) return d
    return asArray<Decision>(d.decisions)
  }, [decisionsState.data])

  const playbooks = React.useMemo<Playbook[]>(() => {
    const d = playbooksState.data
    if (!d) return []
    if (Array.isArray(d)) return d
    return asArray<Playbook>(d.playbooks)
  }, [playbooksState.data])

  const handleToggle = React.useCallback(
    async (id: string) => {
      setToggling((p) => ({ ...p, [id]: true }))
      const r = await fetchApi<{ enabled?: boolean } | null>(
        `/orchestration/playbooks/${encodeURIComponent(id)}/toggle`,
        { method: 'POST' },
      )
      setToggling((p) => ({ ...p, [id]: false }))
      if (r.success) {
        playbooksState.refresh()
      }
    },
    [playbooksState],
  )

  const loading = decisionsState.loading && decisions.length === 0
  if (loading) return <Spinner label={t('loading')} />
  const unavailable = decisionsState.error && decisions.length === 0 && playbooks.length === 0
  if (unavailable) return <Unavailable message={t('unavailable')} />

  return (
    <div className="flex flex-col gap-3">
      {/* 决策历史 */}
      <div className="flex flex-col gap-1.5">
        <div className="text-label font-medium text-muted-foreground">
          {t('tabs.decisions')} · {decisions.length}
        </div>
        {decisions.length === 0 ? (
          <Unavailable message={t('decisions.noDecisions')} />
        ) : (
          decisions.map((d, i) => {
            const id = d.id ?? `${d.ts ?? i}-${i}`
            const actions = asArray<DecisionAction>(d.actions)
            const totalDur = d.duration_ms ?? actions.reduce((s, a) => s + num(a.duration_ms), 0)
            return (
              <div key={id} className="rounded-md bg-card px-2.5 py-2">
                <div className="flex flex-wrap items-center gap-2 text-label">
                  <span className="text-muted-foreground">{relativeTime(d.ts, t)}</span>
                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                  <span className="truncate text-foreground">
                    {d.trigger_event ?? d.trigger ?? '-'}
                  </span>
                  {d.playbook && (
                    <>
                      <ChevronRight className="h-3 w-3 text-muted-foreground" />
                      <span className="rounded-md bg-violet-500/10 px-1.5 py-0.5 text-size-badge text-violet-400">
                        {d.playbook}
                      </span>
                    </>
                  )}
                  {totalDur > 0 && (
                    <span className="ml-auto shrink-0 text-size-badge tabular-nums text-muted-foreground">
                      {t('decisions.duration')} {formatNumber(totalDur)}ms
                    </span>
                  )}
                </div>
                {actions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {actions.map((a, ai) => {
                      const ok = a.status === 'success'
                      return (
                        <span
                          key={ai}
                          className={cn(
                            'inline-flex items-center gap-1 rounded border border-line-container px-1.5 py-0.5 text-size-badge',
                            ok
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-red-500/10 text-red-400',
                          )}
                        >
                          {ok ? (
                            <CheckCircle2 className="h-2.5 w-2.5" />
                          ) : (
                            <XCircle className="h-2.5 w-2.5" />
                          )}
                          {a.name ?? `action-${ai}`}
                          {a.duration_ms !== null && a.duration_ms !== undefined && (
                            <span className="tabular-nums opacity-70">{a.duration_ms}ms</span>
                          )}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Playbook 列表 */}
      <div className="flex flex-col gap-1.5">
        <div className="text-label font-medium text-muted-foreground">
          {t('decisions.playbooks')} · {playbooks.length}
        </div>
        {playbooks.length === 0 ? (
          <Unavailable message={t('decisions.noDecisions')} />
        ) : (
          playbooks.map((pb) => {
            const enabled = pb.enabled ?? false
            const isToggling = toggling[pb.id] ?? false
            return (
              <div key={pb.id} className="flex items-center gap-2 rounded-lg bg-card px-2.5 py-2">
                <Shield
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    enabled ? 'text-emerald-400' : 'text-muted-foreground',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-label font-medium">{pb.name ?? pb.id}</div>
                  {(pb.trigger || pb.description) && (
                    <div className="truncate text-size-badge text-muted-foreground">
                      {t('decisions.trigger')}: {pb.trigger ?? pb.description}
                    </div>
                  )}
                </div>
                <Button size="auto"
                  variant="bare"
                  type="button"
                  onClick={() => void handleToggle(pb.id)}
                  disabled={isToggling}
                  className={cn(
                    'h-auto',
                    'inline-flex h-5 shrink-0 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge transition-colors disabled:opacity-50',
                    enabled
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'border-line-container bg-muted/40 text-muted-foreground hover:bg-muted',
                  )}
                >
                  {isToggling ? (
                    <Loading iconOnly size="md" className="h-2.5 w-2.5" />
                  ) : (
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        enabled ? 'bg-emerald-400' : 'bg-zinc-500',
                      )}
                    />
                  )}
                  <span>{enabled ? 'ON' : 'OFF'}</span>
                </Button>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// Tab 3: 预算治理
// ────────────────────────────────────────────────────────────────────────────

export function BudgetTab() {
  const t = useTranslations('orchestration')
  const summaryState = useOrchFetch<BudgetSummary | null>(
    '/orchestration/budget/summary?period=today',
  )
  const trendState = useOrchFetch<BudgetTrendPoint[] | { trend?: BudgetTrendPoint[] } | null>(
    '/orchestration/budget/trend?days=7',
  )
  const breakdownState = useOrchFetch<CostBreakdown | null>(
    '/orchestration/budget/cost-breakdown?period=today',
  )

  const summary = summaryState.data ?? null
  const trend = React.useMemo<BudgetTrendPoint[]>(() => {
    const d = trendState.data
    if (!d) return []
    if (Array.isArray(d)) return d
    return asArray<BudgetTrendPoint>(d.trend)
  }, [trendState.data])
  const breakdown = breakdownState.data ?? null

  if (summaryState.loading && !summary) return <Spinner label={t('loading')} />
  if (summaryState.error && !summary) return <Unavailable message={t('unavailable')} />

  const tokensUsed = num(summary?.tokens_used ?? summary?.token_used)
  const tokenLimit = num(summary?.token_limit ?? summary?.tokens_limit)
  const cost = num(summary?.cost)
  const costLimit = num(summary?.cost_limit)
  const usagePct = summary?.usage_pct ?? (tokenLimit > 0 ? (tokensUsed / tokenLimit) * 100 : 0)
  const pillars = summary?.pillars ?? {}

  const maxTrendTokens = Math.max(1, ...trend.map((p) => num(p.tokens ?? p.token)))

  const breakdownEntries = (obj: Record<string, number> | undefined) =>
    obj ? Object.entries(obj).sort((a, b) => num(b[1]) - num(a[1])) : []

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部用量汇总 */}
      <div className="rounded-lg bg-card p-3">
        <div className="mb-2 flex items-center gap-1.5 text-label font-medium">
          <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
          <span>{t('budget.todayUsage')}</span>
        </div>
        <div className="mb-2 flex items-end gap-4">
          <div className="flex flex-col">
            <span className="section-title tabular-nums">{formatNumber(tokensUsed)}</span>
            <span className="text-size-badge text-muted-foreground">{t('budget.tokens')}</span>
          </div>
          <div className="flex flex-col">
            <span className="section-title tabular-nums text-emerald-400">${cost.toFixed(4)}</span>
            <span className="text-size-badge text-muted-foreground">{t('budget.cost')}</span>
          </div>
          <div className="ml-auto flex flex-col items-end">
            <span
              className={cn(
                'section-title tabular-nums',
                usagePct >= 90
                  ? 'text-red-400'
                  : usagePct >= 70
                    ? 'text-amber-400'
                    : 'text-emerald-400',
              )}
            >
              {usagePct.toFixed(1)}%
            </span>
            <span className="text-size-badge text-muted-foreground">
              {tokenLimit > 0 ? `/ ${formatNumber(tokenLimit)}` : ''}
            </span>
          </div>
        </div>
        <ProgressBar
          value={usagePct}
          max={100}
          className={cn(
            usagePct >= 90 ? 'bg-red-500' : usagePct >= 70 ? 'bg-amber-400' : 'bg-emerald-500',
          )}
        />
        {costLimit > 0 && (
          <div className="mt-1.5 text-size-badge text-muted-foreground">
            {t('budget.cost')} ${cost.toFixed(2)} / ${costLimit.toFixed(2)}
          </div>
        )}
      </div>

      {/* 7 天趋势 */}
      <div className="rounded-lg bg-card p-3">
        <div className="mb-2 text-label font-medium text-muted-foreground">{t('budget.trend')}</div>
        {trend.length === 0 ? (
          <Unavailable message={t('unavailable')} />
        ) : (
          <div className="flex h-24 items-end gap-1.5">
            {trend.map((p, i) => {
              const tokens = num(p.tokens ?? p.token)
              const h = Math.max(2, (tokens / maxTrendTokens) * 100)
              return (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex w-full flex-1 items-end">
                    <Tooltip content={`${formatNumber(tokens)} · $${num(p.cost).toFixed(4)}`}>
                      <div
                        className="w-full rounded-t bg-gradient-to-t from-cyan-500/40 to-cyan-400"
                        style={{ height: `${h}%` }}
                      />
                    </Tooltip>
                  </div>
                  <span className="text-size-badge text-muted-foreground">
                    {p.date ? String(p.date).slice(5) : ''}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 支柱预算 */}
      <div className="rounded-lg bg-card p-3">
        <div className="mb-2 text-label font-medium text-muted-foreground">
          {t('budget.pillarBudget')}
        </div>
        {Object.keys(pillars).length === 0 ? (
          <Unavailable message={t('unavailable')} />
        ) : (
          <div className="flex flex-col gap-2">
            {PILLAR_ORDER.filter((p) => pillars[p]).map((p) => {
              const item = pillars[p]
              if (!item) return null
              const used = num(item.used ?? item.tokens_used)
              const limit = num(item.limit ?? item.token_limit)
              const pct = limit > 0 ? (used / limit) * 100 : 0
              return (
                <div key={p} className="flex items-center gap-2">
                  <span
                    className={cn('w-16 shrink-0 text-size-badge', pillarStyle(p).split(' ')[0])}
                  >
                    {p}
                  </span>
                  <div className="min-w-0 flex-1">
                    <ProgressBar
                      value={pct}
                      max={100}
                      className={cn(
                        pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-500',
                      )}
                    />
                  </div>
                  <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                    {formatNumber(used)}
                    {limit > 0 ? ` / ${formatNumber(limit)}` : ''}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 成本分解 */}
      <div className="rounded-lg bg-card p-3">
        <div className="mb-2 text-label font-medium text-muted-foreground">
          {t('budget.costBreakdown')}
        </div>
        {!breakdown ? (
          <Unavailable message={t('unavailable')} />
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
            <BreakdownColumn
              title={t('budget.byPillar')}
              entries={breakdownEntries(breakdown.by_pillar)}
            />
            <BreakdownColumn
              title={t('budget.byModel')}
              entries={breakdownEntries(breakdown.by_model)}
            />
            <BreakdownColumn
              title={t('budget.byAction')}
              entries={breakdownEntries(breakdown.by_action)}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function BreakdownColumn({ title, entries }: { title: string; entries: Array<[string, number]> }) {
  const max = Math.max(1, ...entries.map((e) => num(e[1])))
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-size-badge font-medium text-muted-foreground">{title}</div>
      {entries.length === 0 ? (
        <span className="text-size-badge text-muted-foreground">-</span>
      ) : (
        entries.map(([k, v]) => {
          const val = num(v)
          const pct = (val / max) * 100
          return (
            <div key={k} className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-size-badge">
                <span className="truncate text-muted-foreground">{k}</span>
                <span className="shrink-0 tabular-nums text-foreground">${val.toFixed(4)}</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-xs bg-muted">
                <div className="h-full rounded bg-cyan-500/60" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// Tab 4: 遥测
// ────────────────────────────────────────────────────────────────────────────

export function TelemetryTab() {
  const t = useTranslations('orchestration')
  const healthState = useOrchFetch<
    PillarHealth[] | { pillars?: PillarHealth[] } | Record<string, PillarHealth> | null
  >('/orchestration/telemetry/health', 10000)
  const tracesState = useOrchFetch<Trace[] | { traces?: Trace[] } | null>(
    '/orchestration/telemetry/traces?limit=20',
    10000,
  )

  const pillars = React.useMemo<PillarHealth[]>(() => {
    const d = healthState.data
    if (!d) return []
    if (Array.isArray(d)) return d
    if (d.pillars) return asArray<PillarHealth>(d.pillars)
    // Record<string, PillarHealth> 形态
    return Object.entries(d).map(([k, v]) => ({ pillar: k, ...(v as PillarHealth) }))
  }, [healthState.data])

  const traces = React.useMemo<Trace[]>(() => {
    const d = tracesState.data
    if (!d) return []
    if (Array.isArray(d)) return d
    return asArray<Trace>(d.traces)
  }, [tracesState.data])

  if (healthState.loading && pillars.length === 0) return <Spinner label={t('loading')} />
  if (healthState.error && pillars.length === 0) return <Unavailable message={t('unavailable')} />

  return (
    <div className="flex flex-col gap-3">
      {/* 支柱健康卡片 */}
      <div className="flex flex-col gap-1.5">
        <div className="text-label font-medium text-muted-foreground">
          {t('telemetry.pillarHealth')}
        </div>
        {pillars.length === 0 ? (
          <Unavailable message={t('unavailable')} />
        ) : (
          <div className="grid grid-cols-2 gap-1.5 min-[640px]:grid-cols-3">
            {pillars.map((p, i) => {
              const status: HealthStatus = p.status ?? 'unknown'
              const hs = HEALTH_STYLE[status]
              const key = p.pillar ?? `pillar-${i}`
              return (
                <div key={key} className="rounded-md bg-card p-2">
                  <div className="flex items-center gap-1.5">
                    <span className={cn('h-1.5 w-1.5 rounded-full', hs.dot)} />
                    <span
                      className={cn(
                        'truncate text-label font-medium',
                        pillarStyle(p.pillar).split(' ')[0],
                      )}
                    >
                      {p.pillar ?? '-'}
                    </span>
                  </div>
                  <div className={cn('mt-1 text-size-badge', hs.text)}>
                    {t(TELEMETRY_STATUS_KEY[status] ?? 'telemetry.unknown')}
                  </div>
                  {p.metrics && (
                    <div className="mt-1 flex flex-col gap-0.5">
                      {Object.entries(p.metrics)
                        .slice(0, 3)
                        .map(([mk, mv]) => (
                          <div
                            key={mk}
                            className="flex justify-between text-size-badge text-muted-foreground"
                          >
                            <span className="truncate">{mk}</span>
                            <span className="shrink-0 tabular-nums">{String(mv)}</span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 最近 Trace */}
      <div className="flex flex-col gap-1.5">
        <div className="text-label font-medium text-muted-foreground">
          {t('telemetry.recentTraces')}
        </div>
        {traces.length === 0 ? (
          <Unavailable message={t('unavailable')} />
        ) : (
          traces.map((tr, i) => {
            const id = tr.trace_id ?? `trace-${i}`
            const ok = tr.status !== 'error'
            return (
              <div key={id} className="flex items-center gap-2 rounded-md bg-card px-2.5 py-1.5">
                {ok ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                ) : (
                  <XCircle className="h-3 w-3 shrink-0 text-red-400" />
                )}
                <Tooltip content={id}>
                  <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                    #{id.slice(0, 10)}
                  </span>
                </Tooltip>
                <span
                  className={cn(
                    'rounded border border-line-container px-1.5 py-0.5 text-size-badge',
                    pillarStyle(tr.pillar),
                  )}
                >
                  {tr.pillar ?? '-'}
                </span>
                <span className="ml-auto shrink-0 text-size-badge tabular-nums text-muted-foreground">
                  {tr.duration_ms !== null && tr.duration_ms !== undefined
                    ? `${formatNumber(tr.duration_ms)}ms`
                    : ''}
                </span>
                <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                  {relativeTime(tr.ts, t)}
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
