// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { GitBranch } from 'lucide-react'

import { masterStatusStyle } from './master-utils'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import type {} from './master-types'
import {
  ChildRunView,
  HierarchyView,
  SubAgentAvatar,
  agentLabel,
  durationText,
  humanGoal,
  runTime,
  statusLabel,
  taskIndexLabel,
  taskName,
} from './my-tasks-shared'
import { Button } from '@ihui/ui-react'

export function HierarchySection({
  hierarchy,
  clearable = false,
  onClear,
}: {
  hierarchy: HierarchyView
  clearable?: boolean
  onClear?: () => void
}) {
  const { parent, children } = hierarchy
  const requestedTasks = parent.metadata?.dispatchPayload?.maxConversationTasks ?? children.length
  const requestedSubTasks = parent.metadata?.dispatchPayload?.maxSubTasks ?? 2
  const totalSubAgents = children.reduce(
    (total, child) => total + Math.max(child.steps.length, requestedSubTasks),
    0,
  )

  return (
    <section className="mt-3 overflow-hidden rounded-xl border border-master-line-2 bg-master-surface">
      <div className="flex flex-wrap items-center gap-1.5 bg-master-gold-soft px-3 py-1.5">
        <span className="flex h-5 w-5 items-center justify-center rounded bg-master-gold-soft">
          <GitBranch className="h-3 w-3 text-master-gold" />
        </span>
        <h3 className="text-size-label font-semibold text-master-ink">总管派发 · 任务分解</h3>
        <span className="rounded bg-master-green-soft px-1.5 py-0.5 text-size-badge text-master-green">
          真实落库
        </span>
        <span className="text-size-badge text-master-ink-subtle">
          总管拆成 {requestedTasks} 个任务 · 共 {totalSubAgents} 个子智能体
        </span>
        {clearable && onClear && (
          <Button
            variant="bare"
            type="button"
            onClick={onClear}
            className="h-auto ml-auto rounded-md border border-master-line-3 bg-master-surface px-2 py-0.5 text-size-badge text-master-gold transition hover:bg-master-gold-soft"
          >
            清除记录
          </Button>
        )}
      </div>

      <div className="p-3">
        <div className="rounded-lg border border-master-line-2 bg-master-surface px-2.5 py-2">
          <div className="flex items-start gap-2">
            <SubAgentAvatar seed={parent.id} name="总管" className="mt-0.5 h-7 w-7" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-master-ink px-1.5 py-0.5 text-size-badge font-medium text-master-ink-foreground">
                  总管任务
                </span>
                <h4 className="text-size-label font-semibold text-master-ink">总管</h4>
                <span
                  className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(parent.status)}`}
                >
                  {statusLabel(parent.status)}
                </span>
                <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                  两级编排
                </span>
                <span className="ml-auto text-size-badge text-master-ink-faint">
                  {runTime(parent)} 派出
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-size-badge leading-4 text-master-ink-muted">
                {humanGoal(parent.goal)}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1 text-size-badge text-master-ink-faint">
                <span>{requestedTasks} 个任务</span>
                <span>·</span>
                <span>每个任务 {requestedSubTasks} 个子智能体并行</span>
                <span>·</span>
                <TooltipProvider>
                  <Tooltip content={parent.id}>
                    <span>任务编号 {parent.id.slice(0, 8)}</span>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
          </div>
        </div>

        <div className="relative ml-2.5 mt-2 space-y-1.5 border-l-2 border-master-line-2 pl-2.5">
          {children.length === 0 ? (
            <p className="rounded-md border border-dashed border-master-line-3 bg-master-canvas px-3 py-3 text-center text-size-badge text-master-ink-faint">
              总管任务已建立，等待拆出任务…
            </p>
          ) : (
            children.map((child, index) => (
              <ChildTaskCard
                key={child.run.id}
                child={child}
                index={child.run.metadata?.conversationTaskIndex ?? index + 1}
                expectedSubTasks={requestedSubTasks}
              />
            ))
          )}
        </div>
      </div>
    </section>
  )
}

export function ChildTaskCard({
  child,
  index,
  expectedSubTasks,
}: {
  child: ChildRunView
  index: number
  expectedSubTasks: number
}) {
  const { run, steps, stepsError } = child
  const expected = Math.max(steps.length, expectedSubTasks)
  const lead = run.metadata?.leadAgent || run.definitionName
  const title = taskName(run.goal)
  const showFullGoal = run.goal.trim() !== title

  return (
    <article className="relative rounded-lg border border-master-soft-4 bg-master-canvas px-2 py-1.5">
      <span className="absolute -left-[15px] top-3.5 h-1.5 w-1.5 rounded-full border-2 border-master-surface bg-master-gold" />
      <div className="flex items-start gap-1.5">
        <SubAgentAvatar seed={`${run.id}-${lead}`} name={lead} className="mt-0.5 h-6 w-6" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-master-gold-soft px-1.5 py-0.5 text-size-badge font-medium text-master-gold">
              {taskIndexLabel(index)}
            </span>
            <h4 className="min-w-0 truncate text-size-caption font-semibold text-master-ink">
              {title}
            </h4>
            <span
              className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
            >
              {statusLabel(run.status)}
            </span>
            <span className="ml-auto text-size-badge text-master-ink-faint">
              {runTime(run)} 派出
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-size-badge text-master-ink-faint">
            <span>执行：{agentLabel(lead)}</span>
            <span>·</span>
            <span>{expected} 个子智能体并行</span>
            {steps.length > 0 && (
              <span className="text-master-green">· 已回报 {steps.length} 步</span>
            )}
          </div>
          {showFullGoal && (
            <p className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-ink-muted">
              {humanGoal(run.goal)}
            </p>
          )}

          <div className="mt-1 rounded border border-master-soft-4 bg-master-surface px-1.5 py-1">
            <div className="flex flex-wrap gap-1">
              {steps.length === 0 ? (
                <span className="text-size-badge text-master-ink-faint">
                  {stepsError ?? '暂无执行明细'}
                </span>
              ) : (
                steps.map((step, stepIndex) => (
                  <span
                    key={`${run.id}-${stepIndex}-${step.agent ?? ''}`}
                    className="inline-flex items-center gap-1 rounded border border-master-line-3 bg-master-canvas px-1 py-0.5 text-size-badge text-master-ink-muted"
                  >
                    <SubAgentAvatar
                      seed={`${run.id}-${stepIndex}-${step.agent ?? ''}`}
                      name={step.agent}
                      className="h-4 w-4"
                    />
                    <span className="font-medium">{agentLabel(step.agent)}</span>
                    <span className="text-master-ink-faint">子任务 {stepIndex + 1}</span>
                    <span
                      className={
                        step.status === 'succeeded' ? 'text-master-green' : 'text-master-gold'
                      }
                    >
                      {step.status === 'succeeded'
                        ? '已完成'
                        : step.status === 'failed'
                          ? '没跑成'
                          : '执行中'}
                    </span>
                    {step.durationMs ? (
                      <span className="text-master-ink-faint">{durationText(step.durationMs)}</span>
                    ) : null}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
