// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { Activity, Loader2, Settings2 } from 'lucide-react'

import { masterStatusStyle, stripInternalIds } from './master-utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import {
  buildRunFollowupText,
  useMasterFollowupStore,
  type RunFollowupKind,
} from '@/stores/master-followup'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import type { MasterRunView as AgentRunView } from './master-types'
import {
  RUNNING_STATUSES,
  agentLabel,
  humanGoal,
  modeLabel,
  statusIcon,
  statusLabel,
  taskName,
  timeText,
} from './my-tasks-shared'

export function RunGroup({
  title,
  hint,
  runs,
  emptyText,
  onControl,
  onInspect,
}: {
  title: string
  hint: string
  runs: AgentRunView[]
  emptyText: string
  onControl: (runId: string) => void
  onInspect: (run: AgentRunView) => void
}) {
  return (
    <section className="pt-5 first:pt-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-1.5">
        <h3 className="text-size-body-sm font-semibold text-master-ink">{title}</h3>
        <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
          {runs.length}
        </span>
        <span className="text-size-badge text-master-ink-faint">{hint}</span>
      </div>
      {runs.length === 0 ? (
        <p className="rounded-md border border-dashed border-master-line-3 bg-master-canvas px-3 py-4 text-center text-size-badge text-master-ink-faint">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {runs.map((run) => (
            <AgentRunRow key={run.id} run={run} onControl={onControl} onInspect={onInspect} />
          ))}
        </ul>
      )}
    </section>
  )
}

export function AgentRunRow({
  run,
  onControl,
  onInspect,
}: {
  run: AgentRunView
  onControl: (runId: string) => void
  onInspect: (run: AgentRunView) => void
}) {
  const isActive = RUNNING_STATUSES.has(run.status)
  const title = taskName(run.goal)
  const showFullGoal = run.goal.trim() !== title
  // 2026-12-09:失败恢复三选一。按钮只把一句人话放进队列并打开总管，
  // 换谁、怎么重派仍由总管按注册表与成功率判断，前端不替它挑人。
  const followup = (kind: RunFollowupKind) => {
    useMasterFollowupStore.getState().enqueue(
      buildRunFollowupText(kind, {
        runId: run.id,
        definitionName: run.definitionName,
        goal: run.goal,
        errorMessage: run.errorMessage,
      }),
    )
    useAiPanelStore.getState().openMaster()
  }
  return (
    <li className="rounded-lg border border-master-soft-4 bg-master-canvas px-2.5 py-2 transition hover:border-master-line-2 hover:bg-master-surface">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-master-soft-3">
          {isActive ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-master-gold" aria-label="进行中" />
          ) : (
            statusIcon(run.status)
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="min-w-0 truncate text-size-label font-semibold text-master-ink">
              {title}
            </h4>
            <span
              className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
            >
              {statusLabel(run.status)}
            </span>
          </div>
          {showFullGoal && (
            <p className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-ink-muted">
              {humanGoal(run.goal)}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1 text-size-badge text-master-ink-faint">
            <span>{agentLabel(run.definitionName)}</span>
            <span>·</span>
            <span>{timeText(run.createdAt)} 派出</span>
            {run.parentRunId ? (
              <span className="rounded bg-master-gold-soft px-1 py-0.5 text-master-gold">
                子任务
              </span>
            ) : (
              run.mode && <span>· {modeLabel(run.mode)}</span>
            )}
            {run.artifactCount > 0 && <span>· {run.artifactCount} 个产物</span>}
            {run.errorMessage && (
              <span className="text-master-red">· {stripInternalIds(run.errorMessage)}</span>
            )}
            <TooltipProvider>
              <Tooltip content={run.id}>
                <span className="truncate text-master-ink-faint">· 编号 {run.id.slice(0, 8)}</span>
              </Tooltip>
            </TooltipProvider>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onInspect(run)}
                className="inline-flex items-center rounded-md border border-master-line bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
              >
                详情
              </button>
              <button
                type="button"
                onClick={() => onControl(run.id)}
                className="inline-flex items-center gap-0.5 rounded border border-master-line bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
              >
                <Settings2 className="h-3 w-3" />
                控制
              </button>
            </span>
          </div>
          {run.status === 'failed' && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => followup('retry')}
                className="rounded border border-master-line bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
              >
                重试
              </button>
              <button
                type="button"
                onClick={() => followup('reassign')}
                className="rounded border border-master-gold-soft bg-master-gold-soft px-1.5 py-0.5 text-size-badge text-master-gold transition hover:opacity-90"
              >
                换人重跑
              </button>
              <button
                type="button"
                onClick={() => followup('takeover')}
                className="rounded border border-master-line bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
              >
                我接手
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Activity className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
