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
  const runningRuns = activeRuns.filter((run) => run.status !== 'paused' && run.status !== 'blocked')
  const pausedRuns = activeRuns.filter((run) => run.status === 'paused')
  const blockedRuns = activeRuns.filter((run) => run.status === 'blocked')
  const headTitle =
    runningRuns.length > 0
      ? t('runningTitle')
      : pausedRuns.length > 0
        ? t('pausedTitle')
        : t('blockedTitle')
  return (
    <div className="mt-3 shrink-0 px-3">
      <div className="flex items-center justify-between">
        <span className="text-label font-medium text-master-ink-muted">{headTitle}</span>
        <span className="inline-flex items-center gap-2">
          {runningRuns.length > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-size-badge text-master-green"
              aria-label={t('runningCountAria', { count: runningRuns.length })}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-master-green" aria-hidden />
              {runningRuns.length}
            </span>
          ) : null}
          {pausedRuns.length > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-size-badge text-master-gold"
              aria-label={t('pausedCountAria', { count: pausedRuns.length })}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-master-gold" aria-hidden />
              {pausedRuns.length}
            </span>
          ) : null}
          {blockedRuns.length > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-size-badge text-master-ink-muted"
              aria-label={t('blockedCountAria', { count: blockedRuns.length })}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-master-ink-muted" aria-hidden />
              {blockedRuns.length}
            </span>
          ) : null}
        </span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {activeRuns.slice(0, 4).map((run) => {
          const elapsed = elapsedText(run.startedAt ?? run.createdAt, t)
          const agentName = runAgentLabel(run, t)
          const busyThis = controllingRunId === run.id
          const isPaused = run.status === 'paused'
          const isBlocked = run.status === 'blocked'
          const rowBg = isBlocked
            ? 'bg-master-soft'
            : isPaused
              ? 'bg-master-gold-soft'
              : 'bg-master-green-soft'
          const toneText = isBlocked
            ? 'text-master-ink-muted'
            : isPaused
              ? 'text-master-gold'
              : 'text-master-green'
          const dotBg = isBlocked
            ? 'bg-master-ink-muted'
            : isPaused
              ? 'bg-master-gold'
              : 'bg-master-green'
          const statusLabel = isPaused ? t('pausedTitle') : isBlocked ? t('blockedTitle') : ''
          const rowAria = isPaused
            ? [t('viewPausedAria', { name: agentName }), elapsed].filter(Boolean).join('：')
            : isBlocked
              ? [t('viewBlockedAria', { name: agentName }), elapsed].filter(Boolean).join('：')
              : [t('viewRunningAria', { name: agentName }), elapsed].filter(Boolean).join('：')
          return (
            <li
              key={run.id}
              className={`rounded-md ${rowBg} transition hover:opacity-95`}
            >
              <div className="flex items-center gap-0.5 pr-1">
                {/* 主区仍是一整块可点：点了去任务页看这条的详情；
                    旁边四枚小图标是就地动作（补一句话 / 暂停或继续 / 停止 / 查原因），兄弟节点不嵌套。 */}
                <TapTarget
                  type="button"
                  onClick={() => onOpen?.('tasks', { runId: run.id })}
                  aria-label={rowAria}
                  className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left transition hover:opacity-85"
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotBg}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                      {agentName}
                    </span>
                    {statusLabel ? (
                      <span className={`shrink-0 text-size-badge ${toneText}`}>{statusLabel}</span>
                    ) : null}
                    <span className={`shrink-0 text-size-badge tabular-nums ${toneText}`}>
                      {elapsed}
                    </span>
                  </span>
                </TapTarget>
                <Button
                  variant="icon-muted"
                  size="icon-xs"
                  ref={(node) => {
                    if (node) talkTriggerRefs.current.set(run.id, node)
                    else talkTriggerRefs.current.delete(run.id)
                  }}
                  type="button"
                  disabled={busyThis}
                  onClick={() => toggleTalk(run.id)}
                  aria-label={t('talkAria', { name: agentName })}
                  aria-expanded={talkRunId === run.id}
                  className="flex shrink-0"
                >
                  <MessageSquare className="h-3 w-3" aria-hidden />
                </Button>
                {isPaused ? (
                  <Button
                    variant="icon-muted"
                    size="icon-xs"
                    type="button"
                    disabled={busyThis}
                    onClick={() => controlRun(run.id, 'resume')}
                    aria-label={t('resumeAria', { name: agentName })}
                    className="flex shrink-0"
                  >
                    {busyThis ? (
                      <Loading iconOnly size="md" className="h-3 w-3" />
                    ) : (
                      <Play className="h-3 w-3" aria-hidden />
                    )}
                  </Button>
                ) : (
                  <Button
                    variant="icon-muted"
                    size="icon-xs"
                    type="button"
                    disabled={busyThis}
                    onClick={() => controlRun(run.id, 'pause')}
                    aria-label={t('pauseAria', { name: agentName })}
                    className="flex shrink-0"
                  >
                    {busyThis ? (
                      <Loading iconOnly size="md" className="h-3 w-3" />
                    ) : (
                      <Pause className="h-3 w-3" aria-hidden />
                    )}
                  </Button>
                )}
                <Button
                  variant="icon-muted"
                  size="icon-xs"
                  type="button"
                  disabled={busyThis}
                  onClick={() => controlRun(run.id, 'stop')}
                  aria-label={t('stopAria', { name: agentName })}
                  className="flex shrink-0"
                >
                  <Square className="h-3 w-3" aria-hidden />
                </Button>
                <Button
                  variant="icon-muted"
                  size="icon-xs"
                  type="button"
                  onClick={() => askWhyRun(run.id, agentName)}
                  aria-label={t('whyAria', { name: agentName })}
                  className="flex shrink-0"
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
        <Button variant="ghost" size="auto" padX="1" padY="0.5"
          type="button"
          onClick={() => onOpen?.('tasks', { statusGroup: 'running' })}
          className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal mt-1 inline-flex items-center gap-0.5 rounded-md .5 text-size-caption text-master-ink-subtle transition hover:text-master-ink"
        >
          {t('moreActive', { count: activeRuns.length - 4 })}
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      ) : null}
    </div>
  )
}
