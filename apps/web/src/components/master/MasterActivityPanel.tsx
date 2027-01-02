// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管状态条 · 可展开活动流（Y1-Q2-03）。
 *
 * 状态条三格数字（在跑 / 待确认 / 24h 失败）点开后给出明细：
 * - 在跑：复用运行账本快照，列出名称、状态、已跑时长与原目标；
 * - 待确认：直接复用统一待拍板队列 MasterPendingQueue（含行内确认 / 驳回）；
 * - 24h 失败：列出失败名称、时间与失败原因。
 * 不另发请求、不另存一份数据；全部来自状态条已经在读的同一份共享快照。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Activity, AlertTriangle, RefreshCw, ShieldAlert, X } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import type { MasterPendingQueue as MasterPendingQueueData } from '@ihui/shared/utils/master-pending'

import { PortalPanel } from '@/components/feedback/portal-panel'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { MasterPendingQueue } from './MasterPendingQueue'
import { MasterRunRecoveryActions } from './master-run-recovery-actions'
import { describeRunControlError } from './master-run-control'
import type { RunFollowupKind } from '@/stores/master-followup'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { masterStatusLabelKey } from './master-run-label-keys'
import {
  elapsedText,
  isActiveRunStatus,
  isRecentFailedRun,
  runAgentLabel,
  timeText,
} from './master-pulse-helpers'

export type MasterActivityGroup = 'active' | 'pending' | 'failed'

export interface MasterActivityRun {
  id: string
  definitionName: string
  definitionDisplayName: string | null
  status: string
  createdAt: string
  startedAt: string | null
  errorMessage?: string | null
  goal?: string | null
}

export interface MasterActivityPulse {
  active: number | null
  failed: number | null
  items: MasterActivityRun[]
}

interface MasterActivityPanelProps {
  group: MasterActivityGroup | null
  onGroupChange: (group: MasterActivityGroup) => void
  onClose: () => void
  anchorRef: React.RefObject<Element | null>
  pulse: MasterActivityPulse
  pendingQueue: MasterPendingQueueData | null
  pendingTotal?: number | null
  loading?: boolean
  unavailable?: boolean
  onRefresh?: () => void
  onOpen?: (
    view: 'tasks' | 'approvals',
    opts?: { statusGroup?: 'active' | 'running' | 'failed'; runId?: string },
  ) => void
  /** 失败行三选一恢复入口（Y1-Q2-04）。 */
  onFollowupRun?: (run: MasterActivityRun, kind: RunFollowupKind, revisedGoal?: string) => void
}

const ICON_BTN = `h-6 w-6 shrink-0 rounded-md text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink [&_svg]:size-3.5 ${MASTER_FOCUS_RING}`
const ROW_BUTTON_CLASS = `flex w-full items-start gap-2 rounded-lg bg-master-soft text-left text-master-ink whitespace-normal font-normal transition [&_svg]:size-3.5 ${MASTER_FOCUS_RING}`
const ROW_CLASS = `${ROW_BUTTON_CLASS} px-2.5 py-2`

function GroupEmpty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg bg-master-soft px-3 py-4 text-center text-size-caption text-master-ink-muted">
      {children}
    </p>
  )
}

export function MasterActivityPanel({
  group,
  onGroupChange,
  onClose,
  anchorRef,
  pulse,
  pendingQueue,
  pendingTotal,
  loading = false,
  unavailable = false,
  onRefresh,
  onOpen,
  onFollowupRun,
}: MasterActivityPanelProps) {
  const t = useTranslations('masterStatusBar')
  const tPulse = useTranslations('masterPulse')
  const tRun = useTranslations('masterRunLabels')
  const tFollow = useTranslations('masterSessionTasks')
  const tControl = useTranslations('masterRunControl')

  const activeRuns = React.useMemo(
    () => pulse.items.filter((run) => isActiveRunStatus(run.status)).slice(0, 6),
    [pulse.items],
  )
  const failedRuns = React.useMemo(
    () => pulse.items.filter((run) => isRecentFailedRun(run)).slice(0, 6),
    [pulse.items],
  )
  const pendingItems = pendingQueue?.items ?? []

  const tabs: Array<{
    key: MasterActivityGroup
    label: string
    count: number | null
    icon: typeof Activity
    tone: string
  }> = [
    {
      key: 'active',
      label: tPulse('active'),
      count: pulse.active,
      icon: Activity,
      tone: 'text-master-green',
    },
    {
      key: 'pending',
      label: tPulse('pending'),
      count: pendingTotal ?? pendingQueue?.total ?? null,
      icon: ShieldAlert,
      tone: 'text-master-gold',
    },
    {
      key: 'failed',
      label: t('activityFailedTab'),
      count: pulse.failed,
      icon: AlertTriangle,
      tone: 'text-master-red',
    },
  ]

  const openTask = (runId: string, statusGroup: 'active' | 'failed') => {
    onOpen?.('tasks', { statusGroup, runId })
  }

  const runRow = (run: MasterActivityRun, variant: 'active' | 'failed') => {
    const name = runAgentLabel(run, tPulse)
    const status = tRun(masterStatusLabelKey(run.status))
    const time =
      variant === 'active'
        ? elapsedText(run.startedAt ?? run.createdAt, tPulse)
        : timeText(run.createdAt)
    const detail =
      variant === 'failed'
        ? run.errorMessage?.trim() || t('activityFailedNoReason')
        : run.goal?.trim() || ''
    const body = (
      <>
        <span
          className={cn(
            'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
            variant === 'failed' ? 'bg-master-red' : 'bg-master-green',
          )}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-size-label font-medium text-master-ink">
              {name}
            </span>
            <span className="shrink-0 text-size-badge text-master-ink-subtle">{status}</span>
            {time ? (
              <span className="shrink-0 text-size-badge tabular-nums text-master-ink-muted">
                {time}
              </span>
            ) : null}
          </span>
          {detail ? (
            <span className="mt-0.5 line-clamp-2 block text-size-caption text-master-ink-muted">
              {detail}
            </span>
          ) : null}
        </span>
        {onOpen ? (
          <ArrowUpRight
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-master-ink-subtle"
            aria-hidden
          />
        ) : null}
      </>
    )
    const summary = onOpen ? (
      <Button
        key={run.id}
        variant="ghost"
        size="auto"
        padX="2.5"
        padY="2"
        type="button"
        onClick={() => openTask(run.id, variant)}
        className={cn(ROW_BUTTON_CLASS, 'hover:bg-master-soft-4 hover:text-master-ink')}
        data-testid={`master-activity-run-${run.id}`}
      >
        {body}
      </Button>
    ) : (
      <div key={run.id} className={ROW_CLASS} data-testid={`master-activity-run-${run.id}`}>
        {body}
      </div>
    )
    if (variant !== 'failed' || !onFollowupRun) return summary
    return (
      <div key={run.id} className="rounded-xl bg-master-soft">
        {onOpen ? (
          <Button
            variant="ghost"
            size="auto"
            padX="2.5"
            padY="2"
            type="button"
            onClick={() => openTask(run.id, variant)}
            className={cn(ROW_BUTTON_CLASS, 'bg-transparent hover:bg-master-soft-4 hover:text-master-ink')}
            data-testid={`master-activity-run-${run.id}`}
          >
            {body}
          </Button>
        ) : (
          <div
            className={cn(ROW_CLASS, 'bg-transparent')}
            data-testid={`master-activity-run-${run.id}`}
          >
            {body}
          </div>
        )}
        <div
          className="flex flex-wrap items-center gap-1 px-2.5 pb-2"
          data-testid={`master-activity-recovery-${run.id}`}
        >
          <MasterRunRecoveryActions
            initialGoal={
              run.goal?.trim() || run.definitionDisplayName?.trim() || run.definitionName
            }
            labels={{
              retry: tFollow('retry'),
              reassign: tFollow('reassign'),
              modify: tFollow('modify'),
              modifyPlaceholder: tFollow('modifyPlaceholder'),
              modifySubmit: tFollow('modifySubmit'),
              modifyCancel: tFollow('modifyCancel'),
              retrying: tFollow('retrying'),
              retrySuccess: tFollow('retrySuccess'),
              retryFailed: tFollow('retryFailed'),
              reassignPlaceholder: tFollow('reassignPlaceholder'),
              reassignSubmit: tFollow('reassignSubmit'),
              reassignCancel: tFollow('reassignCancel'),
            }}
            runId={run.id}
            onRetried={() => onRefresh?.()}
            describeRetryError={(error) => describeRunControlError(error, tControl).text}
            onFollowup={(kind, revisedGoal) => onFollowupRun(run, kind, revisedGoal)}
          />
        </div>
      </div>
    )
  }

  return (
    <PortalPanel
      open={group !== null}
      anchorRef={anchorRef}
      side="bottom"
      align="end"
      gap={8}
      role="dialog"
      testId="master-activity-panel"
      onClose={onClose}
      className="w-[min(380px,calc(100vw-24px))] rounded-xl border border-line-divider bg-master-surface text-master-ink shadow-elevation-md"
    >
      <div className="overflow-hidden rounded-xl p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="min-w-0 flex-1 truncate text-size-label font-medium text-master-ink">
            {t('activityTitle')}
          </h2>
          {onRefresh ? (
            <Button
              variant="icon-muted"
              size="auto"
              type="button"
              onClick={onRefresh}
              aria-label={t('activityRefresh')}
              className={ICON_BTN}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            </Button>
          ) : null}
          <Button
            variant="icon-muted"
            size="auto"
            type="button"
            onClick={onClose}
            aria-label={t('activityClose')}
            className={ICON_BTN}
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>

        <div
          role="tablist"
          aria-label={t('activityTitle')}
          className="mt-2 flex gap-1 rounded-lg bg-master-soft p-1"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon
            const selected = group === tab.key
            return (
              <Button
                key={tab.key}
                variant="ghost"
                size="auto"
                padX="1.5"
                padY="1.5"
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`master-activity-tab-${tab.key}`}
                onClick={() => onGroupChange(tab.key)}
                className={cn(
                  'min-h-7 min-w-0 flex-1 justify-center gap-1 rounded-md text-size-caption font-normal transition hover:bg-transparent [&_svg]:size-3.5',
                  selected
                    ? 'bg-master-surface font-medium text-master-ink shadow-elevation-sm hover:bg-master-surface hover:text-master-ink'
                    : 'text-master-ink-muted hover:text-master-ink',
                )}
              >
                <Icon className={cn('h-3.5 w-3.5 shrink-0', tab.tone)} aria-hidden />
                <span className="truncate">{tab.label}</span>
                <span className="shrink-0 tabular-nums">
                  {tab.count === null ? '—' : tab.count}
                </span>
              </Button>
            )
          })}
        </div>

        <div className="mt-2 max-h-[300px] overflow-y-auto overscroll-contain">
          {unavailable && group !== 'pending' ? (
            <GroupEmpty>{loading ? tPulse('loading') : t('activityUnknown')}</GroupEmpty>
          ) : group === 'pending' ? (
            pendingItems.length > 0 ? (
              <MasterPendingQueue
                items={pendingItems}
                limit={5}
                compact
                testIdPrefix="master-activity-pending"
              />
            ) : (
              <GroupEmpty>{t('activityEmptyPending')}</GroupEmpty>
            )
          ) : group === 'failed' ? (
            failedRuns.length > 0 ? (
              <div className="space-y-1.5">{failedRuns.map((run) => runRow(run, 'failed'))}</div>
            ) : (
              <GroupEmpty>{t('activityEmptyFailed')}</GroupEmpty>
            )
          ) : activeRuns.length > 0 ? (
            <div className="space-y-1.5">{activeRuns.map((run) => runRow(run, 'active'))}</div>
          ) : (
            <GroupEmpty>{t('activityEmptyActive')}</GroupEmpty>
          )}
        </div>

        {onOpen && group !== 'pending' ? (
          <Button
            variant="ghost"
            size="auto"
            padX="1"
            padY="1"
            type="button"
            onClick={() =>
              onOpen('tasks', { statusGroup: group === 'failed' ? 'failed' : 'active' })
            }
            className={`mt-2 gap-1 rounded-md text-size-caption font-normal text-master-ink-muted transition hover:bg-transparent hover:text-master-ink [&_svg]:size-3.5 ${MASTER_FOCUS_RING}`}
          >
            {t('activityViewAll')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        ) : null}
        {onOpen && group === 'pending' && pendingItems.length > 0 ? (
          <Button
            variant="ghost"
            size="auto"
            padX="1"
            padY="1"
            type="button"
            onClick={() => onOpen('approvals')}
            className={`mt-2 gap-1 rounded-md text-size-caption font-normal text-master-ink-muted transition hover:bg-transparent hover:text-master-ink [&_svg]:size-3.5 ${MASTER_FOCUS_RING}`}
          >
            {t('activityViewAll')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        ) : null}
      </div>
    </PortalPanel>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
