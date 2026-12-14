// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useEffect, useState } from 'react'
import { Loader2, Settings2 } from 'lucide-react'

import { masterStatusStyle, stripInternalIds } from './master-utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import type { MasterRunStep as RunStep, MasterRunView as AgentRunView } from './master-types'
import { MasterButton } from './master-button'
import { MasterReviewFailureButton } from './master-review-failure-button'
import { humanizeError } from './master-failure-brief'
import {
  RUN_DETAIL_OVERLAY_ID,
  agentLabel,
  durationText,
  humanGoal,
  loadRunSteps,
  modeLabel,
  statusLabel,
  taskName,
} from './my-tasks-shared'
import { Button } from '@ihui/ui-react'

export function RunDetailDialog({
  run,
  onClose,
  onControl,
}: {
  run: AgentRunView
  onClose: () => void
  onControl: (runId: string) => void
}) {
  const [steps, setSteps] = useState<RunStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setSteps([])
    void loadRunSteps(run.id).then((result) => {
      if (!alive) return
      setSteps(result.steps)
      setError(result.error ?? '')
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [run.id])

  useEffect(() => {
    pushOverlay(RUN_DETAIL_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!isTopOverlay(RUN_DETAIL_OVERLAY_ID)) return
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(RUN_DETAIL_OVERLAY_ID)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="run-detail-title"
    >
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-lg border border-master-soft-4 bg-master-surface p-5 shadow-elevation-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-size-caption text-master-ink-faint">任务详情</p>
            <h2
              id="run-detail-title"
              className="mt-1 break-words text-size-subtitle font-semibold leading-7 text-master-ink"
            >
              {taskName(run.goal)}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-subtle">
              <span
                className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
              >
                {statusLabel(run.status)}
              </span>
              <span>{agentLabel(run.metadata?.leadAgent || run.definitionName)}</span>
              <span>· {modeLabel(run.mode)}</span>
            </div>
          </div>
          <MasterButton size="caption" type="button" onClick={onClose} className="shrink-0 py-1">
            关闭
          </MasterButton>
        </div>

        <div className="mt-4 rounded-md border border-master-soft-4 bg-master-canvas px-3 py-2.5">
          <p className="text-size-caption text-master-ink-faint">完整目标</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-size-label leading-5 text-master-ink-muted">
            {humanGoal(run.goal)}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-master-soft-4 px-3 py-2.5 text-size-caption">
          <span className="text-master-ink-faint">创建时间</span>
          <span className="text-right text-master-ink-muted">{fullTime(run.createdAt)}</span>
          <span className="text-master-ink-faint">结束时间</span>
          <span className="text-right text-master-ink-muted">{fullTime(run.endedAt)}</span>
          <span className="text-master-ink-faint">产物</span>
          <span className="text-right text-master-ink-muted">{run.artifactCount} 个</span>
          <span className="text-master-ink-faint">任务编号</span>
          <TooltipProvider>
            <Tooltip content={run.id}>
              <span className="truncate text-right font-mono text-size-badge text-master-ink-subtle">
                {run.id}
              </span>
            </Tooltip>
          </TooltipProvider>
        </div>

        {run.errorMessage && (
          <div className="mt-3 rounded-md border border-master-red-soft bg-master-red-soft px-3 py-2 text-size-label leading-5 text-master-red">
            {stripInternalIds(humanizeError(run.errorMessage))}
          </div>
        )}

        {/* 报错就在眼前，动作也放在眼前：不用把报错抄进对话框再问一遍。 */}
        <MasterReviewFailureButton run={run} onDone={onClose} className="mt-1.5" />

        <div className="mt-4">
          <p className="text-size-label font-medium text-master-ink-muted">执行明细</p>
          {loading ? (
            <p className="mt-2 flex items-center gap-1.5 text-size-caption text-master-ink-faint">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在读取…
            </p>
          ) : error ? (
            <p className="mt-2 text-size-caption text-master-red">{error}</p>
          ) : steps.length === 0 ? (
            <p className="mt-2 text-size-caption text-master-ink-faint">
              这条任务没有留下分步明细。
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {steps.map((step, index) => (
                <li
                  key={`${step.agent ?? 'step'}-${index}`}
                  className="flex items-center gap-2 rounded border border-master-soft-4 bg-master-surface px-2 py-1 text-size-caption"
                >
                  <span className="min-w-0 flex-1 truncate text-master-ink-muted">
                    {step.agent ? agentLabel(step.agent) : `步骤 ${index + 1}`}
                  </span>
                  <span className="text-master-ink-subtle">
                    {step.status === 'succeeded'
                      ? '已完成'
                      : step.status === 'failed'
                        ? '没跑成'
                        : '执行中'}
                  </span>
                  {step.durationMs ? (
                    <span className="text-master-ink-faint">{durationText(step.durationMs)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <MasterButton size="caption" type="button" onClick={onClose} className="h-7 px-3 py-0">
            先不处理
          </MasterButton>
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={() => {
              onControl(run.id)
              onClose()
            }}
            className=" inline-flex items-center gap-1.5 rounded-md bg-master-gold px-3 text-size-caption font-medium text-master-gold-foreground hover:bg-master-gold"
          >
            <Settings2 className="h-3.5 w-3.5" />
            控制这条任务
          </Button>
        </div>
      </div>
    </div>
  )
}

export function fullTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 任务详情不跳走、不要复制粘贴；完整目标和执行明细都在这里。 */
