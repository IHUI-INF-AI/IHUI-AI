// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 我的任务：台账板（搜索/分组/发表/精确控制/抽屉），数据来自 my-tasks-data 的 hook。 */
import { Activity, ChevronDown } from 'lucide-react'

import { MasterDispatchInspector } from './MasterDispatchInspector'
import { MasterRunControlPanel } from './MasterRunControlPanel'
import { MasterRunsSummaryCard } from './MasterRunsSummaryCard'
import { hierarchyFinished } from './my-tasks-shared'
import { HierarchySection } from './my-tasks-hierarchy'
import { RunGroup } from './my-tasks-runs'
import { EmptyState } from './my-tasks-runs'
import { ClearTaskGroupDialog } from './my-tasks-clear-dialog'
import { MyTasksBoardHeader } from './my-tasks-board-header'
import { RunDetailDialog } from './my-tasks-run-detail'
import type { MyTasksCtx } from './my-tasks-data'

export function MyTasksBoard({ ctx }: { ctx: MyTasksCtx }) {
  const {
    className,
    masterName,
    hierarchy,
    loading,
    error,
    updatedAt,
    controlRunId,
    detailRun,
    setDetailRun,
    clearPrompt,
    setClearPrompt,
    clearBusy,
    notice,
    setNotice,
    summaryTick,
    dispatchOpen,
    setDispatchOpen,
    controlRef,
    load,
    running,
    blocked,
    succeeded,
    failed,
    endedOther,
    endedOtherCount,
    hasRuns,
    searchQuery,
    searchRuns,
    openControl,
    dismissClearPrompt,
    clearHierarchy,
  } = ctx
  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <MyTasksBoardHeader ctx={ctx} />

      {error && (
        <div className="shrink-0 px-5 pt-3">
          <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2 text-size-label text-master-red">
            {error}
            <button
              type="button"
              onClick={() => void load(false)}
              className="ml-2 underline underline-offset-2"
            >
              重试
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="shrink-0 px-5 pt-3">
          <div className="flex items-center justify-between gap-3 rounded-md border border-master-green-soft bg-master-green-soft px-4 py-2 text-size-label text-master-green">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-size-caption text-master-green underline underline-offset-2"
            >
              知道了
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        {hasRuns && <MasterRunsSummaryCard refreshKey={summaryTick} />}
        {loading && !hasRuns ? (
          <p className="py-16 text-center text-size-label text-master-ink-faint">
            正在读取你的任务…
          </p>
        ) : !hasRuns && !error ? (
          <EmptyState
            title="还没有任务"
            body="在 AI 面板跟总管说一句要做什么，派单后这里会按当前账号全部列出来，不再按某一次对话裁剪。"
          />
        ) : (
          <>
            {searchQuery ? (
              <RunGroup
                title="搜索结果"
                hint={`匹配到 ${searchRuns.length} 条任务`}
                runs={searchRuns}
                emptyText="没有匹配的任务"
                onControl={openControl}
                onInspect={setDetailRun}
              />
            ) : (
              <>
                {hierarchy && (
                  <HierarchySection
                    hierarchy={hierarchy}
                    clearable={hierarchyFinished(hierarchy)}
                    onClear={() => setClearPrompt(hierarchy)}
                  />
                )}

                <RunGroup
                  title="等你确认"
                  hint="总管停在这里，等你拍板"
                  runs={blocked}
                  emptyText="现在没有等确认的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                <RunGroup
                  title="进行中"
                  hint="圆形旋转代表它还在干活"
                  runs={running}
                  emptyText="现在没有在跑的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                <RunGroup
                  title="失败"
                  hint="没跑成；先看原因，再决定要不要重来"
                  runs={failed}
                  emptyText="没有失败的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                <RunGroup
                  title="已成功"
                  hint="真正跑完并且拿到结果"
                  runs={succeeded}
                  emptyText="还没有成功的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                {(endedOther.length > 0 || endedOtherCount > 0) && (
                  <RunGroup
                    title="已取消 / 超时"
                    hint="主动停掉，或者跑太久被收掉"
                    runs={endedOther}
                    emptyText="没有取消或超时的任务"
                    onControl={openControl}
                    onInspect={setDetailRun}
                  />
                )}
              </>
            )}

            <details
              ref={controlRef}
              className="group mt-5 rounded-xl border border-master-soft-4 bg-master-canvas"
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
          </>
        )}
        {updatedAt && hasRuns && (
          <p className="mt-5 text-center text-size-caption text-master-ink-faint">
            每 5 秒自动刷新 · 最近 {updatedAt.toLocaleTimeString('zh-CN')}
          </p>
        )}
      </div>
      {detailRun && (
        <RunDetailDialog
          run={detailRun}
          onClose={() => setDetailRun(null)}
          onControl={openControl}
        />
      )}
      {clearPrompt && (
        <ClearTaskGroupDialog
          hierarchy={clearPrompt}
          busy={clearBusy}
          onDismiss={dismissClearPrompt}
          onConfirm={() => void clearHierarchy()}
        />
      )}
      {dispatchOpen && <MasterDispatchInspector onClose={() => setDispatchOpen(false)} />}
    </section>
  )
}
