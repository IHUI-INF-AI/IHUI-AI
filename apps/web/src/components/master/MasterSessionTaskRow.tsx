// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 对话内任务坞的单条任务行（2026-12-19 从 MasterSessionTasks 拆出，守住 250 行上限）。
 *
 * 一条任务一行：状态徽章 + 标题 + 时间；下面一排动作按钮。
 * 「暂停/补一句话」给在跑的任务；团队协作/分段递归没有可暂停的中间点，提前收起暂停键；
 * 失败的任务给「原样重试 / 换人重跑 / 改要求」三选一（交给总管按工具链真去办）。
 */

import { useEffect, useState } from 'react'
import { FileText, Pause, Play } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Button, Input } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterRunRecoveryActions } from './master-run-recovery-actions'
import { MasterRunStepTimeline } from './master-run-step-timeline'
import type { RunFollowupKind } from '@/stores/master-followup'
import type { MasterRunLogItem, MasterRunView } from './master-types'
import { isPausableRunMode, masterStatusStyle } from './master-utils'
import { masterStatusLabelKey } from './master-run-label-keys'
import { clockOf, titleOf } from './session-tasks-feed'

interface MasterSessionTaskRowProps {
  run: MasterRunView
  busy: string | null
  logState?: { items: MasterRunLogItem[]; error?: string }
  logsOpen: boolean
  onControl: (runId: string, action: 'pause' | 'resume' | 'stop') => void
  onToggleLogs: (runId: string) => void
  onTalk: (runId: string, message: string) => Promise<boolean>
  onFollowup: (kind: RunFollowupKind, run: MasterRunView, revisedGoal?: string) => void
  /** 原样重试 / 换人重跑成功后刷新列表。 */
  onRetried?: () => void | Promise<void>
  describeRetryError?: (error: unknown) => string
}

export function MasterSessionTaskRow({
  run,
  busy,
  logState,
  logsOpen,
  onControl,
  onToggleLogs,
  onTalk,
  onFollowup,
  onRetried,
  describeRetryError,
}: MasterSessionTaskRowProps) {
  const t = useTranslations('masterSessionTasks')
  const statusT = useTranslations('masterRunLabels')
  const locale = useLocale()
  const [talkOpen, setTalkOpen] = useState(false)
  const [talkText, setTalkText] = useState('')
  const [stopArmed, setStopArmed] = useState(false)

  useEffect(() => {
    if (!stopArmed) return
    const timer = window.setTimeout(() => setStopArmed(false), 3000)
    return () => window.clearTimeout(timer)
  }, [stopArmed])

  const controllable = run.status === 'running' || run.status === 'queued'
  // 团队协作 / 分段递归没有可暂停的中间点，提前收起暂停按钮并说清能怎么改方向。
  const pausable = isPausableRunMode(run.mode)
  const resumable = run.status === 'paused'
  // 暂停中的任务同样可以停掉，不能只给「继续」把用户卡在暂停态。
  const stoppable = controllable || resumable

  const submitTalk = async () => {
    const message = talkText.trim()
    if (!message || busy !== null) return
    if (await onTalk(run.id, message)) {
      setTalkOpen(false)
      setTalkText('')
    }
  }

  return (
    <div className="rounded-md px-1.5 py-1.5 hover:bg-master-soft-2">
      <div className="flex items-center gap-1.5">
        <span
          className={cn(
            'shrink-0 rounded px-1 py-0.5 text-size-badge leading-none',
            masterStatusStyle(run.status),
          )}
        >
          {statusT(masterStatusLabelKey(run.status))}
        </span>
        <a
          href={`/master?view=tasks&run=${encodeURIComponent(run.id)}`}
          target="_blank"
          rel="noopener noreferrer"
          data-tooltip={t('openTask')}
          aria-label={`${t('openTask')}：${titleOf(run, t)}`}
          className="min-w-0 flex-1 truncate text-size-caption leading-4 text-master-ink underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none"
        >
          {titleOf(run, t)}
        </a>
        <span className="shrink-0 text-size-badge leading-none text-master-ink-faint">
          {clockOf(run.createdAt, locale)}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {controllable && pausable && (
          <Button
            variant="outline"
            size="xs"
            type="button"
            disabled={busy !== null}
            onClick={() => onControl(run.id, 'pause')}
            className="rounded text-size-badge leading-none text-master-ink-subtle hover:bg-master-soft-2 disabled:opacity-40"
          >
            <Pause className="h-2.5 w-2.5" aria-hidden />
            {t('pause')}
          </Button>
        )}
        {resumable && (
          <Button
            variant="outline"
            size="xs"
            type="button"
            disabled={busy !== null}
            onClick={() => onControl(run.id, 'resume')}
            className="rounded bg-master-green-soft text-size-badge leading-none text-master-green disabled:opacity-40"
          >
            <Play className="h-2.5 w-2.5" aria-hidden />
            {t('resume')}
          </Button>
        )}
        {controllable && (
          <Button
            variant="outline"
            size="xs"
            type="button"
            disabled={busy !== null}
            aria-expanded={talkOpen}
            onClick={() => {
              setTalkOpen((open) => !open)
              setTalkText('')
            }}
            className="text-size-badge leading-none text-master-ink-subtle hover:bg-master-soft-2 disabled:opacity-40"
          >
            {t('talk')}
          </Button>
        )}
        {stoppable && (
          <Button
            variant="outline"
            size="xs"
            type="button"
            disabled={busy !== null}
            onClick={() => {
              if (!stopArmed) {
                setStopArmed(true)
                return
              }
              setStopArmed(false)
              onControl(run.id, 'stop')
            }}
            className={cn(
              'border border-line-container text-size-badge leading-none disabled:opacity-40',
              stopArmed
                ? 'bg-master-red-soft text-master-red'
                : 'text-master-ink-subtle hover:bg-master-red-soft hover:text-master-red',
            )}
          >
            {stopArmed ? t('stopConfirm') : t('stop')}
          </Button>
        )}
        <Button
          variant="outline"
          size="xs"
          type="button"
          onClick={() => onToggleLogs(run.id)}
          aria-expanded={logsOpen}
          className="text-size-badge leading-none text-master-ink-subtle hover:bg-master-soft-2"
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
          // 三选一按钮组 2026-12-27 抽成公共件：驾驶舱动态栏「最近运行」失败行共用同一组。
          <MasterRunRecoveryActions
            initialGoal={titleOf(run, t)}
            labels={{
              retry: t('retry'),
              reassign: t('reassign'),
              modify: t('modify'),
              modifyPlaceholder: t('modifyPlaceholder'),
              modifySubmit: t('modifySubmit'),
              modifyCancel: t('modifyCancel'),
              retrying: t('retrying'),
              retrySuccess: t('retrySuccess'),
              retryFailed: t('retryFailed'),
              reassignPlaceholder: t('reassignPlaceholder'),
              reassignSubmit: t('reassignSubmit'),
              reassignCancel: t('reassignCancel'),
            }}
            runId={run.id}
            onRetried={onRetried}
            describeRetryError={describeRetryError}
            onFollowup={(kind, revisedGoal) => onFollowup(kind, run, revisedGoal)}
          />
        )}
        {run.status === 'blocked' && (
          <span className="text-size-badge leading-none text-master-red">{t('blockedHint')}</span>
        )}
        {controllable && !pausable && (
          <span className="text-size-badge leading-none text-master-ink-faint">
            {t('pauseUnsupportedHint')}
          </span>
        )}
      </div>
      {talkOpen && (
        <form
          className="mt-1 flex items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault()
            void submitTalk()
          }}
        >
          <Input
            value={talkText}
            onChange={(event) => setTalkText(event.target.value)}
            placeholder={t('talkPlaceholder')}
            aria-label={t('talkPlaceholder')}
            disabled={busy !== null}
            maxLength={8000}
            className="h-auto min-w-0 flex-1 rounded-md border border-line-container bg-master-surface px-1.5 py-0.5 text-size-badge leading-4 text-master-ink placeholder:text-master-ink-faint focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
          <Button
            variant="outline"
            type="submit"
            disabled={busy !== null || !talkText.trim()}
            className="shrink-0 text-size-badge leading-none text-master-ink-subtle hover:bg-master-soft-2 disabled:opacity-40"
          >
            {t('talkSend')}
          </Button>
        </form>
      )}
      {logsOpen && (
        <div className="mt-1 rounded-md bg-master-surface px-2 py-1.5 text-size-badge leading-4 text-master-ink-subtle">
          {logState?.error ? (
            <MasterInlineNotice tone="error">{logState.error}</MasterInlineNotice>
          ) : !logState ? (
            <p className="text-master-ink-faint">{t('loading')}</p>
          ) : (
            (() => {
              // 2026-12-27：日志里的步骤改画竖向时间线（派活进度时间线，只取最近 4 步），
              // 与任务详情弹层、我的任务展开行共用 MasterRunStepTimeline 一份呈现。
              const steps = logState.items
                .filter((item) => item.type === 'step' && item.payload)
                .slice(-4)
                .map((item) => item.payload ?? {})
              if (steps.length === 0) {
                return <p className="text-master-ink-faint">{t('noDetails')}</p>
              }
              return <MasterRunStepTimeline steps={steps} fallbackAgent={t('stepFallback')} />
            })()
          )}
        </div>
      )}
    </div>
  )
}
