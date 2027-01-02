// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { Dispatch, SetStateAction } from 'react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Activity, GitBranchPlus, MessageSquarePlus, Pause, Play, Square } from 'lucide-react'

import { Button, Card, Input } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import {
  cleanRunErrorText,
  isMasterRunActive,
  stripInternalIds,
  type MasterRunStep,
  type MasterRunView,
  type RunFollowupKind,
} from '@ihui/shared'
import { MasterRunRecoveryActions } from './master-run-recovery-actions'
import { MasterRunStepTimeline } from './master-run-step-timeline'
import { WebMasterTaskStatusBadge } from './web-master-task-status-badge'
import { runAgentName, shortTime, type TasksTranslator } from './web-master-tasks-model'

export interface WebMasterTaskCardProps {
  run: MasterRunView
  t: TasksTranslator
  expanded: boolean
  steps: MasterRunStep[]
  stepsLoading: boolean
  controlBusy: string
  controlError: { runId: string; message: string } | null
  talkBusy: string
  talkError: { runId: string; message: string } | null
  talkingId: string
  canControl: boolean
  canTalk: boolean
  talkText: string
  setTalkText: Dispatch<SetStateAction<string>>
  setTalkingId: Dispatch<SetStateAction<string>>
  onControl: (runId: string, action: 'pause' | 'resume' | 'stop') => void
  onTalk: (runId: string, message: string) => Promise<boolean>
  onToggle: (run: MasterRunView) => void
  onFollowupRun?: (run: MasterRunView, kind: RunFollowupKind, revisedGoal?: string) => void
  onRetried?: () => void | Promise<void>
  describeRetryError?: (error: unknown) => string
  onInspect?: (run: MasterRunView) => void
  onSelectRun?: (run: MasterRunView) => void
}

export function WebMasterTaskCard({
  run,
  t,
  expanded,
  steps,
  stepsLoading,
  controlBusy,
  controlError,
  talkBusy,
  talkError,
  talkingId,
  canControl,
  canTalk,
  talkText,
  setTalkText,
  setTalkingId,
  onControl,
  onTalk,
  onToggle,
  onFollowupRun,
  onRetried,
  describeRetryError,
  onInspect,
  onSelectRun,
}: WebMasterTaskCardProps) {
  const active = isMasterRunActive(run.status)
  const goal = stripInternalIds(run.goal || run.definitionName || '')
  return (
    <Card className="p-4">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <WebMasterTaskStatusBadge status={run.status} />
          {active ? <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> : null}
          <span className="ml-auto text-label text-muted-foreground">
            {shortTime(run.createdAt, t)}
          </span>
        </div>
        <p className="whitespace-pre-wrap text-body font-medium">{goal}</p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
          <span>{runAgentName(run, t('masterTasks.agentFallback'))}</span>
          {run.artifactCount > 0 ? (
            <span>{t('masterTasks.artifacts', { count: run.artifactCount })}</span>
          ) : null}
          {run.metadata?.conversationTaskIndex !== null &&
          run.metadata?.conversationTaskIndex !== undefined ? (
            <span>#{run.metadata.conversationTaskIndex}</span>
          ) : null}
        </div>

        {run.errorMessage ? (
          <p className="text-label text-destructive">{cleanRunErrorText(run.errorMessage)}</p>
        ) : null}
        {controlError?.runId === run.id ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(controlError)}</p>
        ) : null}
        {talkError?.runId === run.id ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(talkError)}</p>
        ) : null}

        {active && canTalk && talkingId === run.id ? (
          <div className="flex items-center gap-2">
            <Input
              value={talkText}
              onChange={(e) => setTalkText(e.target.value)}
              placeholder={t('masterTasks.talkPlaceholder')}
              aria-label={t('masterTasks.talkPlaceholder')}
              disabled={talkBusy !== ''}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={talkBusy !== '' || talkText.trim() === ''}
              onClick={() => {
                const message = talkText.trim()
                if (!message) return
                void onTalk(run.id, message).then((ok) => {
                  if (ok) {
                    setTalkText('')
                    setTalkingId('')
                  }
                })
              }}
            >
              {talkBusy === run.id ? '…' : t('masterTasks.talkSend')}
            </Button>
          </div>
        ) : null}

        {expanded ? (
          <div className="space-y-1.5 rounded-lg bg-muted-soft p-3">
            <div className="flex items-center gap-1.5 text-label text-muted-foreground">
              <GitBranchPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('masterTasks.steps')}</span>
            </div>
            {stepsLoading ? (
              <p className="text-label text-muted-foreground">{t('masterTasks.loadingSteps')}</p>
            ) : steps.length === 0 ? (
              <p className="text-label text-muted-foreground">{t('masterTasks.noSteps')}</p>
            ) : (
              <MasterRunStepTimeline
                steps={steps.slice(0, 24)}
                fallbackAgent={t('masterTasks.agentFallback')}
                className="mt-0.5"
              />
            )}
          </div>
        ) : null}

        {run.status === 'failed' && onFollowupRun ? (
          <div className="flex flex-wrap gap-2" data-testid="master-task-recovery">
            <MasterRunRecoveryActions
              initialGoal={goal}
              labels={{
                retry: t('masterTasks.retry'),
                reassign: t('masterTasks.reassign'),
                modify: t('masterTasks.modify'),
                modifyPlaceholder: t('masterTasks.modifyPlaceholder'),
                modifySubmit: t('masterTasks.modifySubmit'),
                modifyCancel: t('masterTasks.modifyCancel'),
                retrying: t('masterTasks.retrying'),
                retrySuccess: t('masterTasks.retrySuccess'),
                retryFailed: t('masterTasks.retryFailed'),
                reassignPlaceholder: t('masterTasks.reassignPlaceholder'),
                reassignSubmit: t('masterTasks.reassignSubmit'),
                reassignCancel: t('masterTasks.reassignCancel'),
              }}
              runId={run.id}
              onRetried={onRetried}
              describeRetryError={describeRetryError}
              onFollowup={(kind, revisedGoal) => onFollowupRun(run, kind, revisedGoal)}
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canControl && active ? (
            <>
              {run.status === 'paused' ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={controlBusy !== ''}
                  onClick={() => onControl(run.id, 'resume')}
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('masterTasks.resume')}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={controlBusy !== ''}
                  onClick={() => onControl(run.id, 'pause')}
                >
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('masterTasks.pause')}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={controlBusy !== ''}
                onClick={() => onControl(run.id, 'stop')}
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                {t('masterTasks.stop')}
              </Button>
            </>
          ) : null}
          {canControl && active && canTalk ? (
            <Button
              variant="outline"
              size="sm"
              disabled={controlBusy !== ''}
              onClick={() => setTalkingId((prev) => (prev === run.id ? '' : run.id))}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('masterTasks.talk')}
            </Button>
          ) : null}
          {!active && run.status !== 'blocked' && onFollowupRun ? (
            <Button variant="outline" size="sm" onClick={() => onFollowupRun(run, 'recap')}>
              {t('masterTasks.recap')}
            </Button>
          ) : null}
          {onInspect ? (
            <Button variant="outline" size="sm" onClick={() => onInspect(run)}>
              {t('masterTasks.inspect')}
            </Button>
          ) : null}
          {onSelectRun ? (
            <span className="ml-auto text-label text-muted-foreground">
              {t('masterTasks.open')}
            </span>
          ) : (
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => onToggle(run)}>
              <ChevronDown
                className={expanded ? 'h-3.5 w-3.5 rotate-180' : 'h-3.5 w-3.5'}
                aria-hidden="true"
              />
              {expanded ? t('masterTasks.collapse') : t('masterTasks.expand')}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
