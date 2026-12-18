// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 对话内任务坞（2026-12-05 立）。
 *
 * 总管派活之后，进度不再只活在「我的任务」页：输入框上方常驻一条，
 * 展开就能暂停/继续/看日志，不用离开对话去找。
 *
 * 全部复用现成接口，不新开后端、不复制执行逻辑：
 *  - GET  /api/agent-registry/runs?sessionId=…     运行账本（按本次总管会话收口）
 *  - POST /api/master/runs/{id}/pause|resume       与「精确控制」同一控制面
 *  - GET  /api/agent-registry/runs/{id}/logs       执行明细
 *
 * 只展示顶层任务（有 parentRunId 的子 run 归父任务，避免一条任务拆成十几行）。
 */

import { useLocale, useTranslations } from 'next-intl'
import { Activity, FileText, Pause, Play } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { Button } from '@ihui/ui-react'

import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import { MasterInlineNotice } from './master-inline-notice'
import {
  buildRunFollowupText,
  useMasterFollowupStore,
  type RunFollowupKind,
} from '@/stores/master-followup'
import type { MasterRunView } from './master-types'
import { masterStatusStyle } from './master-utils'
import { masterStatusLabelKey } from './master-run-label-keys'

import { ACTIVE_STATUSES, clockOf, titleOf, useSessionTasks } from './session-tasks-feed'

export interface MasterSessionTasksProps {
  /** 当前总管会话；为空（还没建会话）时不占位置。 */
  sessionId?: string
  className?: string
}

export function MasterSessionTasks({ sessionId, className }: MasterSessionTasksProps) {
  const t = useTranslations('masterSessionTasks')
  const statusT = useTranslations('masterRunLabels')
  const locale = useLocale()
  const { busy, control, expanded, logs, notice, openLogsFor, runs, setExpanded, toggleLogs } =
    useSessionTasks(sessionId)

  if (!runs || runs.length === 0) return null

  const active = runs.filter((run) => ACTIVE_STATUSES.has(run.status)).length
  const latest = runs[0]

  /** 失败的活不给用户三个假按钮：把一句人话放进总管队列，由总管按工具链真去办。 */
  const followup = (kind: RunFollowupKind, run: MasterRunView) => {
    const text = buildRunFollowupText(kind, {
      runId: run.id,
      definitionName: run.definitionDisplayName?.trim() || titleOf(run, t),
      goal: run.goal ?? '',
      errorMessage: run.errorMessage,
    })
    useMasterFollowupStore.getState().enqueue(text)
    toast.success(t('handedTitle'), {
      description: kind === 'takeover' ? t('handedTakeoverDesc') : t('handedFollowupDesc'),
    })
  }

  return (
    <div className={cn('px-4 pb-1.5', className)}>
      <div className="flex items-center justify-between gap-2 rounded-lg bg-master-canvas px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex min-w-0 items-center gap-1.5 text-size-caption leading-none text-master-ink-muted transition-colors hover:text-master-ink"
        >
          <Activity className="h-3 w-3 shrink-0 text-master-gold" aria-hidden />
          <span className="truncate">{t('taskCount', { count: runs.length })}</span>
          {active > 0 && (
            <span className="shrink-0 text-master-gold">
              {t('activeCount', { count: active })}
            </span>
          )}
          <ChevronDown
            className={cn('h-3 w-3 shrink-0 transition-transform', expanded && 'rotate-180')}
            aria-hidden
          />
        </button>
        <span className="shrink-0 text-size-badge leading-none text-master-ink-faint">
          {notice || (latest ? statusT(masterStatusLabelKey(latest.status)) : '')}
        </span>
      </div>

      {expanded && (
        <div className="mt-1 max-h-[220px] space-y-0.5 overflow-y-auto rounded-lg bg-master-canvas p-1">
          {runs.slice(0, 8).map((run) => {
            const controllable = run.status === 'running' || run.status === 'queued'
            const resumable = run.status === 'paused'
            const logState = logs[run.id]
            return (
              <div key={run.id} className="rounded-md px-1.5 py-1.5 hover:bg-master-soft-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'shrink-0 rounded px-1 py-0.5 text-size-badge leading-none',
                      masterStatusStyle(run.status),
                    )}
                  >
                    {statusT(masterStatusLabelKey(run.status))}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-size-caption leading-4 text-master-ink">
                    {titleOf(run, t)}
                  </span>
                  <span className="shrink-0 text-size-badge leading-none text-master-ink-faint">
                    {clockOf(run.createdAt, locale)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1">
                  {controllable && (
                    <Button
                      variant="outline"
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void control(run.id, 'pause')}
                      className="inline-flex items-center gap-0.5 rounded border border-line-container px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2 disabled:opacity-40"
                    >
                      <Pause className="h-2.5 w-2.5" aria-hidden />
                      {t('pause')}
                    </Button>
                  )}
                  {resumable && (
                    <Button
                      variant="outline"
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void control(run.id, 'resume')}
                      className="inline-flex items-center gap-0.5 rounded bg-master-green-soft px-1.5 py-0.5 text-size-badge leading-none text-master-green transition-colors disabled:opacity-40"
                    >
                      <Play className="h-2.5 w-2.5" aria-hidden />
                      {t('resume')}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => void toggleLogs(run.id)}
                    aria-expanded={openLogsFor === run.id}
                    className="inline-flex items-center gap-0.5 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2"
                  >
                    <FileText className="h-2.5 w-2.5" aria-hidden />
                    {t('logs')}
                  </Button>
                  {run.artifactCount > 0 && (
                    <span className="text-size-badge leading-none text-master-ink-faint">
                      {t('artifacts', { count: run.artifactCount })}
                    </span>
                  )}
                  {run.status === 'failed' && (
                    <>
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => followup('retry', run)}
                        className="inline-flex items-center gap-0.5 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2"
                      >
                        {t('retry')}
                      </Button>
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => followup('reassign', run)}
                        className="inline-flex items-center gap-0.5 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2"
                      >
                        {t('reassign')}
                      </Button>
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => followup('takeover', run)}
                        className="inline-flex items-center gap-0.5 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2"
                      >
                        {t('takeover')}
                      </Button>
                    </>
                  )}
                  {run.status === 'blocked' && (
                    <span className="text-size-badge leading-none text-master-red">
                      {t('blockedHint')}
                    </span>
                  )}
                </div>
                {openLogsFor === run.id && (
                  <div className="mt-1 rounded bg-master-surface px-2 py-1.5 text-size-badge leading-4 text-master-ink-subtle">
                    {logState?.error ? (
                      <MasterInlineNotice tone="error">{logState.error}</MasterInlineNotice>
                    ) : !logState ? (
                      <p className="text-master-ink-faint">{t('loading')}</p>
                    ) : (
                      (() => {
                        const steps = logState.items
                          .filter((item) => item.type === 'step' && item.payload)
                          .slice(-4)
                        if (steps.length === 0) {
                          return <p className="text-master-ink-faint">{t('noDetails')}</p>
                        }
                        return (
                          <ul className="space-y-0.5">
                            {steps.map((item, index) => (
                              <li key={`${run.id}-step-${index}`} className="truncate">
                                {item.payload?.agent || t('stepFallback')} ·{' '}
                                {statusT(masterStatusLabelKey(item.payload?.status))}
                              </li>
                            ))}
                          </ul>
                        )
                      })()
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
