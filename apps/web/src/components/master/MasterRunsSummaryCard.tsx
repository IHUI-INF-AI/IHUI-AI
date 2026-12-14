// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「我的任务」顶部的成绩卡（2026-12-10 立）。
 *
 * 数据来自 `/api/agent-registry/runs/summary`（后端由共享层 summarizeRuns 折出，
 * 成功率只算已收尾任务）。这里只做展示，不再在前端二次累加，避免两套口径漂移。
 * 没有任务、请求失败、或返回体形状不对时整卡不渲染——不占地方、不造假数。
 */

import { useEffect, useState } from 'react'
import { masterApi } from './master-api'
import { TapTarget } from '@ihui/ui-react'

interface RunsSummaryMode {
  mode: string
  total: number
  succeeded?: number
  failed?: number
  successRate: number
}

interface RunsSummary {
  windowDays: number
  total: number
  succeeded: number
  failed: number
  canceled?: number
  /** 排队/运行中/暂停等尚未收尾的数量，不计入成功率分母。 */
  inFlight?: number
  successRate: number
  avgDurationMs: number | null
  p90DurationMs: number | null
  totalTokens: number
  byMode: RunsSummaryMode[]
}

/** 可选统计窗口：7 天看近期、30 天看一个月的节奏。接口上限 90 天，这里只给最常用的两档。 */
const WINDOW_CHOICES = [7, 30] as const

const MODE_NAMES: Record<string, string> = {
  single: '单兵',
  parallel: '并行',
  pipeline: '流水线',
  debate: '辩论',
  vote: '投票',
  critique: '互评',
  decomposed: '拆解',
  hierarchical: '分层',
  team: '团队',
  recursive: '递归',
}

function countOf(value: number | undefined): number {
  return Number.isFinite(value) ? Number(value) : 0
}

function percent(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${Math.round(value * 100)}%`
}

function duration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—'
  if (ms < 1000) return '不到 1 秒'
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes < 60) return rest === 0 ? `${minutes} 分钟` : `${minutes} 分 ${rest} 秒`
  const hours = Math.floor(minutes / 60)
  return `${hours} 小时 ${minutes % 60} 分`
}

function tokens(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 10000) {
    const wan = value / 10000
    return `${wan >= 10 ? Math.round(wan) : wan.toFixed(1)} 万`
  }
  return String(Math.round(value))
}

export function MasterRunsSummaryCard({
  defaultDays = 7,
  refreshKey = 0,
}: {
  defaultDays?: number
  /** 父组件刷新时递增，用来让卡片跟着列表一起取新数。 */
  refreshKey?: number
}) {
  const [days, setDays] = useState(defaultDays)
  const [summary, setSummary] = useState<RunsSummary | null>(null)

  useEffect(() => {
    let alive = true
    masterApi<RunsSummary>(`/api/agent-registry/runs/summary?days=${days}`)
      .then((data) => {
        if (alive) setSummary(data)
      })
      .catch(() => {
        if (alive) setSummary(null)
      })
    return () => {
      alive = false
    }
  }, [days, refreshKey])

  if (!summary || !Number.isFinite(summary.total) || summary.total <= 0) return null

  const topModes = [...summary.byMode].sort((a, b) => b.total - a.total).slice(0, 3)

  // 成功率分母只含已收尾任务：全部还在跑时展示「—」，不把 0% 当成成绩。
  const succeeded = countOf(summary.succeeded)
  const failed = countOf(summary.failed)
  const canceled = countOf(summary.canceled)
  const inFlight = countOf(summary.inFlight)
  const settled = succeeded + failed + canceled

  return (
    <div className="mb-3 rounded-lg border border-master-line-2 bg-master-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-size-label font-medium text-master-ink">
          {`近 ${summary.windowDays} 天成绩`}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-master-line bg-master-surface p-0.5">
            {WINDOW_CHOICES.map((choice) => (
              <TapTarget
                key={choice}
                type="button"
                onClick={() => setDays(choice)}
                aria-pressed={days === choice}
                className={`rounded-md px-2 py-0.5 text-size-badge transition ${
                  days === choice
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                {choice} 天
              </TapTarget>
            ))}
          </div>
          <p className="text-size-badge text-master-ink-subtle">
            共 <strong className="font-medium text-master-ink">{summary.total}</strong> 次 · 成功{' '}
            <strong className="font-medium text-master-green">{succeeded}</strong> · 失败{' '}
            <strong className="font-medium text-master-red">{failed}</strong>
            {canceled > 0 && (
              <>
                {' '}
                · 取消 <strong className="font-medium text-master-ink-muted">{canceled}</strong>
              </>
            )}
            {inFlight > 0 && (
              <>
                {' '}
                · 在跑 <strong className="font-medium text-master-ink">{inFlight}</strong>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-size-caption text-master-ink-subtle">
        <span>
          成功率{' '}
          <strong className="text-size-label font-medium text-master-ink">
            {settled > 0 ? percent(summary.successRate) : '—'}
          </strong>
          {settled === 0 && (
            <span className="ml-1 text-master-ink-muted">（都还在跑，等有结果再算）</span>
          )}
        </span>
        <span>
          平均一次{' '}
          <strong className="text-size-label font-medium text-master-ink">
            {duration(summary.avgDurationMs)}
          </strong>
        </span>
        <span>
          九成任务在{' '}
          <strong className="text-size-label font-medium text-master-ink">
            {duration(summary.p90DurationMs)}
          </strong>{' '}
          内跑完
        </span>
        <span>
          消耗 token{' '}
          <strong className="text-size-label font-medium text-master-ink">
            {tokens(summary.totalTokens)}
          </strong>
        </span>
      </div>
      {topModes.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-badge">
          {topModes.map((item) => {
            const modeSettled = countOf(item.succeeded) + countOf(item.failed)
            return (
              <span
                key={item.mode}
                className="rounded-md bg-master-soft-3 px-2 py-0.5 text-master-ink-muted"
              >
                {MODE_NAMES[item.mode] ?? item.mode} {item.total} 次 ·{' '}
                {modeSettled > 0 ? `${percent(item.successRate)} 成功` : '在跑'}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
