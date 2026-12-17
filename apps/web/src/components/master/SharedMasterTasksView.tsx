// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 侧「我的任务」宿主（2026-12-09 立）。
 *
 * 为什么有这一层：任务列表的**画**已经上收到 `@ihui/rn-app` 的 `MasterTasksScreen`（RN 源码，
 * 经 react-native-web 在 web 承载），三端同一份。Web 不再自己画一套列表，只做宿主该做的事：
 * 取数、5 秒轮询、本地隐藏集、父子层级与步骤拉取、详情弹窗、清除确认、精确控制入口。
 *
 * 这样 Web 的能力没丢（控制面板/派单实况/详情/清除原样保留），多端维护面只剩一份列表 UI。
 * 2026-12-10 O76 第十四刀：文案/取数小件/取数 hook/详情弹层/清除弹层五件分出去，本文件只做装配。
 */
'use client'

import { useEffect, useRef } from 'react'

import { Activity, ChevronDown, Network } from 'lucide-react'
import { MasterButton } from './master-button'
import { MasterTasksScreen, type MasterTaskStatusGroup } from '@ihui/rn-app'

import { MasterDispatchInspector } from './MasterDispatchInspector'
import { MasterRunControlPanel } from './MasterRunControlPanel'
import { masterApi as api } from './master-api'
import { ClearConfirmDialog } from './shared-master-tasks-clear-dialog'
import { RunDetailDialog } from './shared-master-tasks-run-detail'
import { useMasterTasksFeed } from './shared-master-tasks-feed'
import { loadRunSteps } from './shared-master-tasks-store'
import { t } from './shared-master-tasks-texts'

/** 右栏数字卡点进来时顶部那行提示用的人话。 */
const STATUS_GROUP_TEXT: Record<MasterTaskStatusGroup, string> = {
  running: '在跑',
  blocked: '卡住',
  failed: '失败',
  succeeded: '已完成',
  endedOther: '其他结局',
}

export interface SharedMasterTasksViewProps {
  masterName?: string
  className?: string
  /** 只看某一组（右栏「失败/在跑」卡进来时传）；不传 = 全部。 */
  statusGroup?: MasterTaskStatusGroup | null
  /** 直接打开某一条 run（右栏「最近运行」点进来时传）；打开后用户可自行关掉详情。 */
  initialRunId?: string | null
  /** 顶部「看全部」的出口；不传则不画那行提示。 */
  onClearStatusGroup?: () => void
}

export function SharedMasterTasksView({
  masterName = '总管',
  className = '',
  statusGroup = null,
  initialRunId = null,
  onClearStatusGroup,
}: SharedMasterTasksViewProps) {
  const {
    clearBusy,
    clearOpen,
    colorScheme,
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
            <span>只看「{STATUS_GROUP_TEXT[statusGroup]}」的任务</span>
            {onClearStatusGroup ? (
              <button
                type="button"
                onClick={onClearStatusGroup}
                className="underline underline-offset-2 transition hover:text-master-ink"
              >
                看全部
              </button>
            ) : null}
          </div>
        ) : null}
        <MasterButton
          onClick={() => setDispatchOpen(true)}
          data-testid="master-open-dispatch-inspector"
          className="ml-auto"
        >
          <Network className="h-3.5 w-3.5" />
          <span>派单实况</span>
        </MasterButton>
      </div>

      {notice && (
        <div className="shrink-0 px-5 pt-2">
          <div className="flex items-center justify-between gap-3 rounded-md border border-stroke-success-soft bg-master-green-soft px-4 py-2 text-size-label text-master-green">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-size-caption underline underline-offset-2"
            >
              知道了
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1">
        <MasterTasksScreen
          t={t}
          colorScheme={colorScheme}
          runs={runs}
          loading={loading}
          error={error}
          title={undefined}
          onRefresh={() => void load(false)}
          searchable
          grouped
          showStats
          statusGroup={statusGroup}
          emptyAskAiLabel="问总管怎么办"
          emptyAskAiPrompt="我的总管任务列表是空的。请结合运行账本告诉我现在该怎么开始：如果确实一件都没派过，给我一句最小、可直接派发的活；如果派过但列表被清掉了，告诉我怎么查回来。"
          filteredHint={
            statusGroup
              ? `没有「${STATUS_GROUP_TEXT[statusGroup]}」的任务，点上面的「看全部」看全部任务。`
              : undefined
          }
          hierarchy={hierarchy}
          onClearHierarchy={hierarchyFinished ? () => setClearOpen(true) : undefined}
          clearBusy={clearBusy}
          onInspect={(run) => setDetailRun(run)}
          onSelectRun={(run) => openControl(run.id)}
          onLoadSteps={async (runId) => (await loadRunSteps(runId)).steps}
          onControlRun={async (runId, action) => {
            // 与「精确控制」同一控制面；成功后静默刷新列表，按钮不用等用户手动点刷新。
            await api(`/api/master/runs/${encodeURIComponent(runId)}/${action}`, { method: 'POST' })
            await load(true)
          }}
          testID="shared-master-tasks"
        />
      </div>

      {!onlyHierarchy && (
        <details
          ref={controlRef}
          className="group mx-5 mb-5 shrink-0 rounded-xl border border-stroke-subtle bg-master-canvas"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-size-caption text-master-ink-muted [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-master-gold" />
              卡住的任务？按编号精确控制
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-master-ink-faint transition group-open:rotate-180" />
          </summary>
          <div className="mt-2 px-4 pb-4 pt-3">
            <MasterRunControlPanel
              key={controlRunId || 'manual-control'}
              compact
              masterName={masterName}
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
