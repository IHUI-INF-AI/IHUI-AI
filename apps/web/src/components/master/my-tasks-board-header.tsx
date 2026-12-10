// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 我的任务页头：标题、状态计数、搜索、派单实况与刷新入口。 */
import { Network, RefreshCw, Search } from 'lucide-react'

import type { MyTasksCtx } from './my-tasks-data'

export function MyTasksBoardHeader({ ctx }: { ctx: MyTasksCtx }) {
  const {
    runs,
    hasRuns,
    runningCount,
    blockedCount,
    succeededCount,
    failedCount,
    endedOtherCount,
    endedOther,
    taskQuery,
    setTaskQuery,
    setDispatchOpen,
    load,
    loading,
    setSummaryTick,
  } = ctx

  return (
    <header className="shrink-0 bg-master-canvas px-5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-size-subtitle font-semibold leading-7 text-master-ink">我的任务</h2>
          {hasRuns && (
            <div className="flex flex-wrap items-center gap-1.5 text-size-badge text-master-ink-subtle">
              <span className="rounded-md bg-master-soft-3 px-2 py-0.5">
                进行中 <strong className="font-medium text-master-ink-muted">{runningCount}</strong>
              </span>
              <span className="rounded-md bg-master-red-soft px-2 py-0.5">
                等你确认 <strong className="font-medium text-master-red">{blockedCount}</strong>
              </span>
              <span className="rounded-md bg-master-green-soft px-2 py-0.5">
                已成功 <strong className="font-medium text-master-green">{succeededCount}</strong>
              </span>
              <span className="rounded-md bg-master-red-soft px-2 py-0.5">
                失败 <strong className="font-medium text-master-red">{failedCount}</strong>
              </span>
              {(endedOtherCount > 0 || endedOther.length > 0) && (
                <span className="rounded-md bg-master-soft-3 px-2 py-0.5">
                  已取消/超时{' '}
                  <strong className="font-medium text-master-ink-muted">{endedOtherCount}</strong>
                </span>
              )}
              <span className="text-master-ink-faint">共 {runs.length} 条</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-master-ink-faint" />
            <input
              value={taskQuery}
              onChange={(event) => setTaskQuery(event.target.value)}
              placeholder="搜索任务"
              aria-label="搜索任务"
              className="h-8 w-[170px] rounded-md border border-master-line bg-master-surface pl-7 pr-2 text-size-caption text-master-ink-muted outline-none placeholder:text-master-ink-faint focus:border-master-ink-faint"
            />
          </label>
          <button
            type="button"
            onClick={() => setDispatchOpen(true)}
            data-testid="master-open-dispatch-inspector"
            className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <Network className="h-3.5 w-3.5" />
            派单实况
          </button>
          <button
            type="button"
            onClick={() => {
              void load(false)
              setSummaryTick((tick) => tick + 1)
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
        </div>
      </div>
    </header>
  )
}
