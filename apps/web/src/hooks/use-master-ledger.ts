// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 经营账本数据源（2026-12-17 立，一人公司路线第一部）。
 *
 * 回答李总那句「我这些数字员工到底产出了多少、花了多少、谁在挣钱谁在烧钱」。
 * 三个接口各自就是单一真相源，本 hook 只做一次并发取数 + 合并成屏上要的形状：
 * - `/api/agent-registry/runs/summary?days=7`：总账（次数/成功率/token/积分/按活种），
 *   统计口径在 @ihui/shared 的 summarizeRuns，前端零复算；
 * - `/api/agent-registry/unified`：在编花名册 + 每只智能体的近 7 天战绩与积分；
 * - `/api/master/schedule`：排班（定时任务）条数与下一次触发点。
 *
 * 规矩与体检一致：读不到就是 `unavailable=true`（界面写「读不到」），
 * **不得**把读不到画成 0 —— 0 消耗和没读到是两句完全不同的话。
 * 没派过活的员工不写「成功率 0%」，写「近 7 天没派过活」，不拿 0 冒充结论。
 */

import * as React from 'react'

import { fetchApi } from '@ihui/api-client'
import { isPollingLoggedIn } from '@/lib/auth-poll-guard'
import type { UnifiedAgentItem, UnifiedAgentPayload } from '@/components/master/master-types'
import { isMasterAgent, unifiedRowLabel } from '@/components/master/created-agents-unified-label'

const POLL_MS = 60_000

/** 与 packages/shared/src/agent-registry/run-summary.ts 的 RunSummary 对齐。 */
export interface LedgerModeBucket {
  mode: string
  total: number
  succeeded: number
  failed: number
  successRate: number
  avgDurationMs: number | null
}

export interface LedgerSummary {
  windowDays: number
  since: string
  total: number
  succeeded: number
  failed: number
  canceled: number
  inFlight: number
  successRate: number
  avgDurationMs: number | null
  p90DurationMs: number | null
  totalTokens: number
  totalCostPoints: number
  byMode: LedgerModeBucket[]
}

/** 一名在编员工的近 7 天产出与成本（只收注册表里带战绩的定义，不含总管本人）。 */
export interface LedgerEmployee {
  id: string
  title: string
  sourceLabel: string
  status: string
  runs7d: number
  runsTotal: number
  /** 近 7 天成功率（0–1）；runs7d=0 时无意义，界面不显示。 */
  successRate: number
  costPoints7d: number
  lastRunStatus: string | null
  lastRunAt: string | null
}

/** 一名在编人员（三套体系全收、总管本人除外）：编制与扩编套件按它判断「谁已在位」。 */
export interface LedgerStaff {
  id: string
  title: string
  source: UnifiedAgentItem['source']
  sourceLabel: string
  status: string
  role: string
}

export interface LedgerRoster {
  registry: number
  workspace: number
  subagentRole: number
  total: number
}

export interface LedgerSchedule {
  total: number
  enabled: number
  nextRunAt: string | null
}

export interface MasterLedger {
  summary: LedgerSummary | null
  employees: LedgerEmployee[]
  /** 在编花名册（三套体系，除总管）：扩编套件按标题判断岗位在不在位。 */
  staff: LedgerStaff[]
  roster: LedgerRoster | null
  schedule: LedgerSchedule | null
  /** true = 总账最近一次读取失败或还没取到；此时数字一概不可信。 */
  unavailable: boolean
  /** false = 第一次读取还没回来（写「正在翻账本」而不是「读不到」）。 */
  settled: boolean
}

interface ScheduleLite {
  enabled?: boolean
  nextRunAt?: string | null
}

interface ScheduleListBody {
  items?: ScheduleLite[]
}

const EMPTY: MasterLedger = {
  summary: null,
  employees: [],
  staff: [],
  roster: null,
  schedule: null,
  unavailable: true,
  settled: false,
}

function toNumber(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** 把统一清单折成员工账本：只认注册表定义（只有它带战绩），总管本人不入列。 */
export function buildLedgerEmployees(items: readonly UnifiedAgentItem[]): LedgerEmployee[] {
  const rows: LedgerEmployee[] = []
  for (const item of items) {
    if (item.source !== 'registry' || isMasterAgent(item)) continue
    const { title } = unifiedRowLabel(item)
    const stats = item.stats
    rows.push({
      id: item.id,
      title,
      sourceLabel: item.sourceLabel,
      status: item.status,
      runs7d: stats?.runs7d ?? 0,
      runsTotal: stats?.runsTotal ?? 0,
      successRate: stats?.successRate ?? 0,
      costPoints7d: toNumber(stats?.costPoints7d),
      lastRunStatus: stats?.lastRunStatus ?? null,
      lastRunAt: stats?.lastRunAt ?? null,
    })
  }
  rows.sort(
    (a, b) =>
      b.costPoints7d - a.costPoints7d ||
      b.runs7d - a.runs7d ||
      a.title.localeCompare(b.title, 'zh-CN'),
  )
  return rows
}

/** 在编花名册：三套体系全员（除总管），标题与账本同一套拆分口径，供扩编套件判在位。 */
export function buildLedgerStaff(items: readonly UnifiedAgentItem[]): LedgerStaff[] {
  const rows: LedgerStaff[] = []
  for (const item of items) {
    if (isMasterAgent(item)) continue
    const { title } = unifiedRowLabel(item)
    rows.push({
      id: item.id,
      title,
      source: item.source,
      sourceLabel: item.sourceLabel,
      status: item.status,
      role: item.role,
    })
  }
  return rows
}

/** 把排班列表折成一条概览：在排 N 条、启用 M 条、最近一次何时响。 */
export function foldLedgerSchedule(items: readonly ScheduleLite[]): LedgerSchedule {
  const nexts = items
    .map((it) => it.nextRunAt)
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .sort()
  return {
    total: items.length,
    enabled: items.filter((it) => it.enabled !== false).length,
    nextRunAt: nexts[0] ?? null,
  }
}

export function useMasterLedger(): MasterLedger & { refresh: () => void } {
  const [state, setState] = React.useState<MasterLedger>(EMPTY)
  const [tick, setTick] = React.useState(0)
  const inFlightRef = React.useRef(false)

  const load = React.useCallback(async () => {
    if (!isPollingLoggedIn()) {
      setState({ ...EMPTY, settled: true })
      return
    }
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const [summaryRes, unifiedRes, scheduleRes] = await Promise.allSettled([
        fetchApi<LedgerSummary>('/api/agent-registry/runs/summary?days=7', {
          credentials: 'include',
          timeoutMs: 15_000,
        }),
        fetchApi<UnifiedAgentPayload>('/api/agent-registry/unified', {
          credentials: 'include',
          timeoutMs: 15_000,
        }),
        fetchApi<ScheduleListBody>('/api/master/schedule', {
          credentials: 'include',
          timeoutMs: 15_000,
        }),
      ])

      const summaryBody = summaryRes.status === 'fulfilled' ? summaryRes.value : null
      const summary =
        summaryBody && summaryBody.success && summaryBody.data ? summaryBody.data : null

      const unifiedBody = unifiedRes.status === 'fulfilled' ? unifiedRes.value : null
      const items =
        unifiedBody && unifiedBody.success && Array.isArray(unifiedBody.data?.items)
          ? unifiedBody.data.items
          : null
      const counts =
        unifiedBody && unifiedBody.success && unifiedBody.data?.counts
          ? unifiedBody.data.counts
          : null

      const scheduleBody = scheduleRes.status === 'fulfilled' ? scheduleRes.value : null
      const scheduleItems =
        scheduleBody && scheduleBody.success && Array.isArray(scheduleBody.data?.items)
          ? scheduleBody.data.items
          : null

      setState({
        summary,
        employees: items ? buildLedgerEmployees(items) : [],
        staff: items ? buildLedgerStaff(items) : [],
        roster: counts
          ? {
              registry: toNumber(counts.registry),
              workspace: toNumber(counts.workspace),
              subagentRole: toNumber(counts.subagentRole),
              total: toNumber(counts.total),
            }
          : null,
        schedule: scheduleItems ? foldLedgerSchedule(scheduleItems) : null,
        unavailable: summary === null,
        settled: true,
      })
    } finally {
      inFlightRef.current = false
    }
  }, [])

  React.useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [load, tick])

  const refresh = React.useCallback(() => {
    // 踢一下依赖：effect 重挂时立刻重拉一次，与轮询共用同一条取数路径。
    setTick((n) => n + 1)
  }, [])

  return { ...state, refresh }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
