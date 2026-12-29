// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 派活进度时间线（2026-12-27 立，总管入口唯一性收敛 P2-4）。
 *
 * 一次运行落账的「步骤」此前有三处各画各的：对话内任务坞（纯文本）／任务详情弹层（卡片行）／
 * 我的任务展开行（箭头行），同一批步骤三种长相，看着也分不清走到哪一步、哪步没跑成。
 * 现在统一由这一份画成竖向时间线：
 *   - 圆点颜色取共享层语义档 `masterStatusTone`（Web 只翻成 master-* 色令牌）；
 *   - 智能体名走 `agentDisplayName`（英文角色名译成中文，译不出才用调用方兜底）；
 *   - 状态词走 `masterRunLabels` 现有词条，耗时走共享层 `executionDurationLabel`；
 *   - 只呈现账本里真有的步骤，缺字段不补造，不新增任何文案键。
 */

import { useTranslations } from 'next-intl'
import { agentDisplayName } from '@ihui/shared'
import { executionDurationLabel } from '@ihui/shared/master'

import { cn } from '@/lib/utils'
import { masterStatusDotStyle } from './master-utils'
import { masterStatusLabelKey } from './master-run-label-keys'

export interface MasterRunStepLike {
  agent?: string | null
  status?: string | null
  durationMs?: number | null
}

interface MasterRunStepTimelineProps {
  steps: readonly MasterRunStepLike[]
  /** 没有可读智能体名时的兜底话术；传函数可按下标（从 0 起）拼「步骤 N」 */
  fallbackAgent: string | ((index: number) => string)
  className?: string
  testId?: string
}

export function MasterRunStepTimeline({
  steps,
  fallbackAgent,
  className,
  testId = 'master-run-step-timeline',
}: MasterRunStepTimelineProps) {
  const statusT = useTranslations('masterRunLabels')
  const fallbackOf = (index: number) =>
    typeof fallbackAgent === 'function' ? fallbackAgent(index) : fallbackAgent

  return (
    <ol data-testid={testId} className={cn('relative', className)}>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        const name = agentDisplayName(step.agent, '') || fallbackOf(index)
        const duration = executionDurationLabel(step.durationMs)
        return (
          <li key={index} className="relative flex items-start gap-2 pb-2 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-[2.5px] top-2.5 w-px bg-master-line-3"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full',
                masterStatusDotStyle(step.status),
              )}
            />
            <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
              <span className="min-w-0 flex-1 truncate text-size-badge leading-4 text-master-ink-muted">
                {name}
              </span>
              {step.status ? (
                <span className="shrink-0 text-size-badge leading-4 text-master-ink-faint">
                  {statusT(masterStatusLabelKey(step.status))}
                </span>
              ) : null}
              {duration ? (
                <span className="shrink-0 text-size-badge leading-4 tabular-nums text-master-ink-faint">
                  {duration}
                </span>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
