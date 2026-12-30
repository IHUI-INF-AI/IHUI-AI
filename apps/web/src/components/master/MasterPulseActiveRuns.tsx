// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏 · 「正在跑」列表（2026-12-18 从 MasterPulseRail.tsx 拆出）。
 *
 * 每条主区点了去任务页看详情；旁边四枚小图标是就地动作（补一句话 / 暂停 / 停止 / 查原因）。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronRight, CircleHelp, MessageSquare, Pause, Play, Square } from 'lucide-react'

import type { useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { Loading, Button, Input, TapTarget } from '@ihui/ui-react'
import { elapsedText, runAgentLabel } from './master-pulse-helpers'
import { masterStatusLabelKey } from './master-run-label-keys'
import type { MasterPulseRailProps } from './use-master-pulse-rail'

export function MasterPulseActiveRuns({
  activeRuns,
  controllingRunId,
  controlRun,
  talkRunId,
  talkText,
  onTalkTextChange,
  toggleTalk,
  submitTalk,
  askWhyRun,
  onOpen,
}: {
  activeRuns: ReturnType<typeof useMasterRunPulse>['items']
  controllingRunId: string
  controlRun: (runId: string, action: 'pause' | 'resume' | 'stop') => void
  talkRunId: string
  talkText: string
  onTalkTextChange: (value: string) => void
  toggleTalk: (runId: string) => void
  submitTalk: (event: React.FormEvent<HTMLFormElement>, runId: string) => void
  askWhyRun: (runId: string, agentName: string) => void
  onOpen: MasterPulseRailProps['onOpen']
}) {
  const t = useTranslations('masterPulse')
  const statusT = useTranslations('masterRunLabels')
  const talkTriggerRefs = React.useRef(new Map<string, HTMLButtonElement>())
  const talkInputRef = React.useRef<HTMLInputElement>(null)
  const prevTalkRunIdRef = React.useRef(talkRunId)
  React.useEffect(() => {
    if (talkRunId) talkInputRef.current?.focus()
  }, [talkRunId])
  // 补一句话输入框收起（Esc / 发出成功）后焦点回该条的「补一句话」按钮，避免掉到 body。
  React.useEffect(() => {
    const previous = prevTalkRunIdRef.current
    prevTalkRunIdRef.current = talkRunId
    if (previous && !talkRunId) talkTriggerRefs.current.get(previous)?.focus()
  }, [talkRunId])
  if (activeRuns.length === 0) return null
  const runningCount = activeRuns.filter((run) => run.status === 'running').length
  const pausedCount = activeRuns.filter((run) => run.status === 'paused').length
  const waitingCount = activeRuns.length - runningCount - pausedCount
  const waitingLabel = statusT(
    masterStatusLabelKey(
      activeRuns.find((r) => r.status !== 'running' && r.status !== 'paused')?.status ?? 'queued',
    ),
  )
  // 段标题跟着真实状态走：只剩暂停任务时不能再顶着一个绿色「正在跑」。
  const headerLabel =
    runningCount > 0 ? t('runningTitle') : pausedCount > 0 ? statusT('statusPaused') : waitingLabel
  const headerCountTuples: Array<[number, string, string, string]> = [
    [runningCount, 'bg-master-green', 'text-master-green', t('runningTitle')],
    [pausedCount, 'bg-master-gold', 'text-master-gold', statusT('statusPaused')],
    [waitingCount, 'bg-master-ink-faint', 'text-master-ink-subtle', waitingLabel],
  ]
  const headerCounts = headerCountTuples.filter(([count]) => count > 0)
  return (
    <div className="mt-3 shrink-0 px-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label font-medium text-master-ink-muted">{headerLabel}</span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-size-badge tabular-nums">
          {headerCounts.map(([count, dot, tone, label]) => (
            <span
              key={label}
              aria-label={`${label} ${count}`}
              className={`inline-flex items-center gap-1 ${tone}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
              {count}
            </span>
          ))}
        </span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {activeRuns.slice(0, 4).map((run) => {
          const elapsed = elapsedText(run.startedAt ?? run.createdAt, t)
          const agentName = runAgentLabel(run, t)
          const busyThis = controllingRunId === run.id
          const canResume = run.status === 'paused'
          const waiting = run.status !== 'running' && !canResume
          const statusLabel =
            run.status === 'running' ? '' : statusT(masterStatusLabelKey(run.status))
          const rowTone = canResume
            ? 'bg-master-gold-soft'
            : waiting
              ? 'bg-master-soft'
              : 'bg-master-green-soft'
          const dotTone = canResume
            ? 'bg-master-gold'
            : waiting
              ? 'bg-master-ink-faint'
              : 'bg-master-green'
          const timeTone = canResume
            ? 'text-master-gold'
            : waiting
              ? 'text-master-ink-subtle'
              : 'text-master-green'
          const talkAria = t('talkAria', { name: agentName })
          const pauseOrResumeAria = canResume
            ? t('resumeAria', { name: agentName })
            : t('pauseAria', { name: agentName })
          const stopAria = t('stopAria', { name: agentName })
          const whyAria = t('whyAria', { name: agentName })
          return (
            <li key={run.id} className={`rounded-md ${rowTone} transition hover:opacity-95`}>
              <div className="flex items-center gap-0.5 pr-1">
                {/* 主区仍是一整块可点：点了去任务页看这条的详情；
                    旁边四枚小图标是就地动作（补一句话 / 暂停或继续 / 停止 / 查原因），兄弟节点不嵌套。 */}
                <TapTarget
                  type="button"
                  onClick={() => onOpen?.('tasks', { runId: run.id })}
                  aria-label={
                    run.status === 'running'
                      ? [t('viewRunningAria', { name: agentName }), elapsed]
                          .filter(Boolean)
                          .join('：')
                      : [t('viewTaskPrefix'), statusLabel, agentName, elapsed]
                          .filter(Boolean)
                          .join('：')
                  }
                  className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left transition hover:opacity-85"
                >
                  <span className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotTone}`} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                      {agentName}
                    </span>
                    {statusLabel ? (
                      <span
                        className={`shrink-0 text-size-badge ${
                          canResume ? 'text-master-gold' : 'text-master-ink-subtle'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    ) : null}
                    <span className={`shrink-0 text-size-badge tabular-nums ${timeTone}`}>
                      {elapsed}
                    </span>
                  </span>
                </TapTarget>
                <Button
                  variant="bare"
                  size="icon-xs"
                  ref={(node) => {
                    if (node) talkTriggerRefs.current.set(run.id, node)
                    else talkTriggerRefs.current.delete(run.id)
                  }}
                  type="button"
                  disabled={busyThis}
                  onClick={() => toggleTalk(run.id)}
                  aria-label={talkAria}
                  aria-expanded={talkRunId === run.id}
                  className="flex shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-surface hover:text-master-ink disabled:opacity-40"
                >
                  <MessageSquare className="h-3 w-3" aria-hidden />
                </Button>
                <Button
                  variant="bare"
                  size="icon-xs"
                  type="button"
                  disabled={busyThis}
                  onClick={() => controlRun(run.id, canResume ? 'resume' : 'pause')}
                  aria-label={pauseOrResumeAria}
                  className={`flex shrink-0 items-center justify-center rounded-md transition hover:bg-master-surface disabled:opacity-40 ${
                    canResume ? 'text-master-green' : 'text-master-ink-subtle hover:text-master-ink'
                  }`}
                >
                  {busyThis ? (
                    <Loading iconOnly size="md" className="h-3 w-3" />
                  ) : canResume ? (
                    <Play className="h-3 w-3" aria-hidden />
                  ) : (
                    <Pause className="h-3 w-3" aria-hidden />
                  )}
                </Button>
                <Button
                  variant="bare"
                  size="icon-xs"
                  type="button"
                  disabled={busyThis}
                  onClick={() => controlRun(run.id, 'stop')}
                  aria-label={stopAria}
                  className="flex shrink-0 items-center justify-center rounded-md text-master-red transition hover:bg-master-surface disabled:opacity-40"
                >
                  <Square className="h-3 w-3" aria-hidden />
                </Button>
                <Button
                  variant="bare"
                  size="icon-xs"
                  type="button"
                  onClick={() => askWhyRun(run.id, agentName)}
                  aria-label={whyAria}
                  className="flex shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-surface hover:text-master-ink"
                >
                  <CircleHelp className="h-3 w-3" aria-hidden />
                </Button>
              </div>
              {talkRunId === run.id ? (
                <form
                  onSubmit={(event) => submitTalk(event, run.id)}
                  className="flex items-center gap-1 px-2 pb-2"
                >
                  <Input
                    ref={talkInputRef}
                    value={talkText}
                    onChange={(event) => onTalkTextChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.stopPropagation()
                        toggleTalk(run.id)
                      }
                    }}
                    disabled={busyThis}
                    aria-label={t('talkInputAria', { name: agentName })}
                    placeholder={t('talkPlaceholder')}
                    className="h-7 min-w-0 flex-1 rounded-md bg-master-surface px-2 text-size-caption text-master-ink"
                  />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="xs"
                    disabled={busyThis || !talkText.trim()}
                    className="shrink-0"
                  >
                    {t('send')}
                  </Button>
                </form>
              ) : null}
            </li>
          )
        })}
      </ul>
      {activeRuns.length > 4 ? (
        <TapTarget
          type="button"
          onClick={() => onOpen?.('tasks', { statusGroup: 'active' })}
          className="mt-1 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-size-caption text-master-ink-subtle transition hover:text-master-ink"
        >
          {t('moreActive', { count: activeRuns.length - 4 })}
          <ChevronRight className="h-3 w-3" aria-hidden />
        </TapTarget>
      ) : null}
    </div>
  )
}
