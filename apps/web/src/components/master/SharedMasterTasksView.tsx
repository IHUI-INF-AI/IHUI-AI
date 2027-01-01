// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 侧「我的任务」宿主（2026-12-09 立）。
 *
 * 为什么有这一层：Web 原生渲染红线（2026-12-20）落地后，任务列表由 Web 原生组件绘制；
 * 本文件只做宿主该做的事：
 * 取数、5 秒轮询、本地隐藏集、父子层级与步骤拉取、详情弹窗、清除确认、精确控制入口。
 *
 * 这样 Web 的能力没丢（控制面板/派单实况/详情/清除原样保留），多端维护面只剩一份列表 UI。
 * 2026-12-10 O76 第十四刀：文案/取数小件/取数 hook/详情弹层/清除弹层五件分出去，本文件只做装配。
 */
'use client'

import { useEffect, useMemo, useRef } from 'react'
import { Button } from '@ihui/ui-react'
import { useLocale, useTranslations } from 'next-intl'

import { Activity, Network } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { WebMasterTasksPanel, type WebMasterTaskStatusGroup } from './WebMasterTasksPanel'
import { type RunFollowupKind } from '@ihui/shared'

import { toast } from '@/components/common/Toaster'
import { useAiPanelStore } from '@/stores/ai-panel'
import { buildRunFollowupText, useMasterFollowupStore } from '@/stores/master-followup'
import { MasterDispatchInspector } from './MasterDispatchInspector'
import { MasterRunControlPanel } from './MasterRunControlPanel'
import { masterApi as api } from './master-api'
import { ClearConfirmDialog } from './shared-master-tasks-clear-dialog'
import { RunDetailDialog } from './shared-master-tasks-run-detail'
import { useMasterTasksFeed } from './shared-master-tasks-feed'
import { loadRunSteps } from './shared-master-tasks-store'
import { createMasterTasksT } from './shared-master-tasks-texts'

export type MasterTaskStatusGroup = WebMasterTaskStatusGroup

/** 右栏数字卡点进来时顶部那行提示用的人话；与任务统计条/分组标题同一套口径。 */
const STATUS_GROUP_LABEL_KEYS: Record<Exclude<MasterTaskStatusGroup, 'active'>, string> = {
  running: 'masterTasks.statsRunning',
  blocked: 'masterTasks.statsBlocked',
  failed: 'masterTasks.statsFailed',
  succeeded: 'masterTasks.statsSucceeded',
  endedOther: 'masterTasks.statsEndedOther',
}

interface SharedMasterTasksViewProps {
  masterName?: string
  className?: string
  /** 只看某一组（右栏「失败/在跑」卡进来时传）；不传 = 全部。 */
  statusGroup?: MasterTaskStatusGroup | null
  /** 直接打开某一条 run（右栏「最近运行」点进来时传）；打开后用户可自行关掉详情。 */
  initialRunId?: string | null
  /** 顶部「看全部」的出口；不传则不画那行提示。 */
  onClearStatusGroup?: () => void
  /** 点击统计条切换状态筛选；宿主不传则统计条只展示不可点。 */
  onSelectStatusGroup?: (group: MasterTaskStatusGroup | null) => void
}

export function SharedMasterTasksView({
  masterName,
  className = '',
  statusGroup = null,
  initialRunId = null,
  onClearStatusGroup,
  onSelectStatusGroup,
}: SharedMasterTasksViewProps) {
  const t = useTranslations('sharedMasterTasks')
  const followupTextT = useTranslations()
  // 失败三选一交付给总管后的提示文案（与 RN / 会话任务坞同一套键）。
  const followupT = useTranslations('masterSessionTasks')
  const locale = useLocale()
  const screenT = useMemo(() => createMasterTasksT(locale), [locale])
  const statusGroupLabel = (group: MasterTaskStatusGroup) =>
    group === 'active' ? t('statusRunning') : screenT(STATUS_GROUP_LABEL_KEYS[group])
  const masterLabel = masterName ?? t('defaultMasterName')
  const {
    clearBusy,
    clearOpen,
    confirmClear,
    controlRef,
    controlRunId,
    detailRun,
    dispatchOpen,
    error,
    hierarchy,
    hierarchyFinished,
    load,
    loading,
    notice,
    onlyHierarchy,
    openControl,
    runs,
    setClearOpen,
    setDetailRun,
    setDispatchOpen,
    setNotice,
  } = useMasterTasksFeed()

  // 右栏「最近运行」点进来：等列表里出现这一条再打开详情。
  // 同一条只自动开一次 —— 用户关掉详情后，下一次轮询不得把它弹回来。
  const autoOpenedRef = useRef<string | null>(null)
  useEffect(() => {
    if (!initialRunId || autoOpenedRef.current === initialRunId) return
    if (!runs.some((run) => run.id === initialRunId)) return
    autoOpenedRef.current = initialRunId
    openControl(initialRunId)
  }, [initialRunId, runs, openControl])

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-5 pt-2">
        {statusGroup ? (
          <div className="mr-auto inline-flex items-center gap-2 rounded-md bg-master-soft px-2.5 py-1 text-size-caption text-master-ink-muted">
            <span>{t('filterOnly', { label: statusGroupLabel(statusGroup) })}</span>
            {onClearStatusGroup ? (
              <Button
                type="button"
                variant="link"
                size="auto"
                onClick={onClearStatusGroup}
              >
                {t('viewAll')}
              </Button>
            ) : null}
          </div>
        ) : null}
        <MasterButton
          onClick={() => setDispatchOpen(true)}
          data-testid="master-open-dispatch-inspector"
          className="ml-auto"
        >
          <Network className="h-3.5 w-3.5" />
          <span>{t('dispatchLive')}</span>
        </MasterButton>
      </div>

      {notice && (
        <div className="shrink-0 px-5 pt-2">
          <MasterInlineNotice
            tone="success"
            action={
              <MasterButton size="badge" type="button" onClick={() => setNotice('')}>
                {t('gotIt')}
              </MasterButton>
            }
          >
            {notice}
          </MasterInlineNotice>
        </div>
      )}

      <div className="min-h-0 flex-1">
        <WebMasterTasksPanel
          t={screenT}
          runs={runs}
          loading={loading}
          error={error}
          statusGroup={statusGroup}
          emptyAskAiLabel={t('emptyAskAiLabel')}
          emptyAskAiPrompt={t('emptyAskAiPrompt')}
          filteredHint={
            statusGroup ? t('filteredHint', { label: statusGroupLabel(statusGroup) }) : undefined
          }
          hierarchy={hierarchy}
          onRefresh={() => void load(false)}
          onClearHierarchy={hierarchyFinished ? () => setClearOpen(true) : undefined}
          clearBusy={clearBusy}
          searchable
          showAllLabel={t('viewAll')}
          onClearStatusGroup={onClearStatusGroup}
          onSelectStatusGroup={onSelectStatusGroup}
          grouped
          showStats
          onInspect={(run) => setDetailRun(run)}
          onSelectRun={(run) => openControl(run.id)}
          onLoadSteps={async (runId) => (await loadRunSteps(runId, t('loadStepsFailed'))).steps}
          onControlRun={async (runId, action) => {
            // 与「精确控制」同一控制面；成功后静默刷新列表，按钮不用等用户手动点刷新。
            await api(`/api/master/runs/${encodeURIComponent(runId)}/${action}`, { method: 'POST' })
            await load(true)
          }}
          onTalkRun={async (runId, message) => {
            // 2026-12-19：与 RN 同一条 `/talk` 控制面，行内给在跑任务补一句话，不再绕「按编号控制」。
            await api(`/api/master/runs/${encodeURIComponent(runId)}/talk`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ message }),
            })
            await load(true)
          }}
          onFollowupRun={(run, kind: RunFollowupKind, revisedGoal?: string) => {
            // 2026-12-19：失败任务三条恢复路与 RN / 会话任务坞同口径——
            // 把一句人话放进总管队列，打开面板由总管按工具链真去办。
            const text = buildRunFollowupText(
              kind,
              {
                runId: run.id,
                definitionName: run.definitionName,
                goal: run.goal ?? '',
                revisedGoal,
                errorMessage: run.errorMessage,
                status: run.status,
                artifactCount: run.artifactCount,
                startedAt: run.startedAt,
                endedAt: run.endedAt,
              },
              followupTextT,
            )
            useAiPanelStore.getState().openMaster()
            useMasterFollowupStore.getState().enqueue(text)
            // 复盘没有「按你选的恢复方式接着办」那层意思，只报已交给总管，不配错描述。
            toast.success(
              followupT('handedTitle'),
              kind === 'recap'
                ? undefined
                : {
                    description: followupT(
                      kind === 'modify'
                        ? 'handedModifyDesc'
                        : kind === 'takeover'
                          ? 'handedTakeoverDesc'
                          : 'handedFollowupDesc',
                    ),
                  },
            )
          }}
          testID="shared-master-tasks"
        />
      </div>

      {!onlyHierarchy && (
        <details ref={controlRef} className="group mx-5 mb-5 shrink-0 rounded-xl bg-master-canvas">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-size-caption text-master-ink-muted [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-master-gold" />
              {t('controlSummary')}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-master-ink-faint transition group-open:rotate-180" />
          </summary>
          <div className="mt-2 px-4 pb-4 pt-3">
            <MasterRunControlPanel
              key={controlRunId || 'manual-control'}
              compact
              masterName={masterLabel}
              initialRunId={controlRunId}
            />
          </div>
        </details>
      )}

      {detailRun && (
        <RunDetailDialog
          run={detailRun}
          onClose={() => setDetailRun(null)}
          onControl={(runId) => {
            openControl(runId)
            setDetailRun(null)
          }}
        />
      )}

      {clearOpen && hierarchy && (
        <ClearConfirmDialog
          hierarchy={hierarchy}
          busy={clearBusy}
          onDismiss={() => setClearOpen(false)}
          onConfirm={() => void confirmClear()}
        />
      )}

      {dispatchOpen && <MasterDispatchInspector onClose={() => setDispatchOpen(false)} />}
    </section>
  )
}

export default SharedMasterTasksView
