// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 单个智能体的最近运行（2026-12-07 新增）。
 *
 * 此前卡片上只有「近 7 天跑了多少次 / 成功率」的汇总战绩，点不开明细；
 * 后端 `GET /api/agent-registry/definitions/:id/runs` 一直有端点，前端没有入口。
 * 这里做成轻量抽屉：列最近 5 次，看得到目标、状态、时间和耗时，不离开「我的智能体」。
 * 全部任务仍在「我的任务」里，这里不做控制动作，只负责回答「它最近干过什么、成没成」。
 */
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Bot, Loader2, ScrollText, X } from 'lucide-react'

import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { masterStatusLabel, masterStatusStyle, stripInternalIds } from './master-utils'
import type { MasterRunView } from './master-types'
import { TapTarget } from '@ihui/ui-react'

const OVERLAY_ID = 'master-agent-runs-drawer'
const RECENT_RUN_LIMIT = 5

export interface AgentRunsTarget {
  id: string
  name?: string
  displayName?: string
}

function timeText(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function durationText(run: MasterRunView): string {
  if (!run.startedAt || !run.endedAt) return ''
  const ms = Date.parse(run.endedAt) - Date.parse(run.startedAt)
  if (!Number.isFinite(ms) || ms < 0) return ''
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`
}

/** 目标太长时只留首行，完整内容走 title 悬浮不撑破卡片。 */
function goalSummary(goal: string): string {
  const firstLine = goal.trim().split(/\r?\n/)[0] ?? ''
  return firstLine.length > 64 ? `${firstLine.slice(0, 64)}…` : firstLine || '没有写目标'
}

export function MasterAgentRunsDrawer({
  agent,
  onClose,
}: {
  agent: AgentRunsTarget
  onClose: () => void
}) {
  const displayName = agent.displayName?.trim() || agent.name?.trim() || '这个智能体'
  const [runs, setRuns] = useState<MasterRunView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    void (async () => {
      try {
        const response = await fetch(
          `/api/agent-registry/definitions/${encodeURIComponent(agent.id)}/runs?limit=${RECENT_RUN_LIMIT}`,
          {
            credentials: 'include',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
          },
        )
        const body = (await response.json().catch(() => ({}))) as {
          code?: number
          message?: string
          data?: { items?: MasterRunView[] }
        }
        if (!alive) return
        if (!response.ok || body.code !== 0) {
          throw new Error(body.message || `HTTP ${response.status}`)
        }
        setRuns(body.data?.items ?? [])
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : '运行记录读取失败')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [agent.id])

  useEffect(() => {
    pushOverlay(OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!isTopOverlay(OVERLAY_ID)) return
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(OVERLAY_ID)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-modal flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName}的最近运行`}
      data-testid="master-agent-runs-drawer"
    >
      <button
        type="button"
        aria-label="关闭运行记录"
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
      />
      <section className="relative flex h-full w-full max-w-[440px] flex-col border-l border-master-line-3 bg-master-surface shadow-elevation-xl">
        <header className="flex shrink-0 items-center gap-3 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
            <Bot className="h-4 w-4 text-master-gold" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-size-body font-semibold text-master-ink">{displayName}</p>
            <p className="truncate text-size-caption text-master-ink-subtle">
              最近 {RECENT_RUN_LIMIT} 次运行
            </p>
          </div>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <X className="h-4 w-4" />
          </TapTarget>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {loading ? (
            <p className="flex items-center justify-center gap-1.5 py-16 text-size-label text-master-ink-faint">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在读取运行记录…
            </p>
          ) : error ? (
            <p className="rounded-md border border-master-red-soft bg-master-red-soft px-3 py-2 text-size-label text-master-red">
              {error}
            </p>
          ) : runs.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
                <ScrollText className="h-5 w-5 text-master-gold" />
              </span>
              <p className="mt-3 text-size-label font-medium text-master-ink">还没有派过单</p>
              <p className="mt-1 text-size-caption leading-5 text-master-ink-subtle">
                跟总管说一句要它做的事，跑起来后这里会留下记录。
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {runs.map((run) => (
                <li
                  key={run.id}
                  className="rounded-lg border border-master-soft-4 bg-master-canvas px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
                    >
                      {masterStatusLabel(run.status)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                      {goalSummary(run.goal)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
                    <span>{timeText(run.createdAt)}</span>
                    {durationText(run) && <span>· 用了 {durationText(run)}</span>}
                    {run.artifactCount > 0 && <span>· {run.artifactCount} 个产物</span>}
                  </div>
                  {run.errorMessage && (
                    <p className="mt-1 line-clamp-2 text-size-caption leading-5 text-master-red">
                      {stripInternalIds(run.errorMessage)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="shrink-0 border-t border-master-soft-4 px-4 py-2.5">
          <Link
            href="/master/tasks"
            className="inline-flex items-center gap-1 text-size-caption text-master-ink-muted transition hover:text-master-ink"
          >
            在「我的任务」里看全部
            <ArrowRight className="h-3 w-3" />
          </Link>
        </footer>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
