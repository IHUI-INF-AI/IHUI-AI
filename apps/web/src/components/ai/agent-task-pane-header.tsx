// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  ChevronsDownUp,
  ChevronsUpDown,
  HelpCircle,
  Minimize2,
  Pin,
  PinOff,
  Timer,
} from 'lucide-react'
import { TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { PlanStep } from '@/hooks/use-agent-progress'
import { ProgressRing } from './progress-sections/progress-ring'
import { ResourceBudget } from './progress-sections/resource-budget'
import { Tooltip } from '@/components/feedback'

/** 步骤预算上限(对齐 AI 工作台 60 step budget) */
export const STEP_BUDGET_TOTAL = 60

/* eslint-disable jsx-a11y/no-static-element-interactions -- 整条 header 是拖动 handle，内嵌按钮用 closest('button') 早退，保留独立 onClick。 */

export interface AgentTaskPaneHeaderProps {
  planSteps: readonly PlanStep[]
  progressPct: number
  ringState: 'idle' | 'in_progress' | 'completed'
  isStreaming: boolean
  elapsedLabel: string
  expandAll: boolean | null
  setExpandAll: React.Dispatch<React.SetStateAction<boolean | null>>
  showHelp: boolean
  setShowHelp: React.Dispatch<React.SetStateAction<boolean>>
  pinned: boolean
  togglePin: () => void
  setIsMinimized: React.Dispatch<React.SetStateAction<boolean>>
  onHandleMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void
}

/** 面板头部：拖动 handle + 进度环 + 步骤预算 + 工具按钮。纯展示，状态由父件持有。 */
export function AgentTaskPaneHeader(props: AgentTaskPaneHeaderProps) {
  const t = useTranslations('ai.pane')
  const {
    planSteps,
    progressPct,
    ringState,
    isStreaming,
    elapsedLabel,
    expandAll,
    setExpandAll,
    showHelp,
    setShowHelp,
    pinned,
    togglePin,
    setIsMinimized,
    onHandleMouseDown,
  } = props

  return (
        <div
          className={cn('flex h-8 shrink-0 select-none items-center gap-1.5 px-2')}
          onMouseDown={onHandleMouseDown}
          data-testid="pane-header"
        >
          {planSteps.length > 0 && (
            <div>
              <ProgressRing
                value={progressPct}
                state={ringState}
                centerMode="percent"
                size={16}
                strokeWidth={2}
                aria-label={t('progressLabel', { pct: Math.round(progressPct) })}
              />
            </div>
          )}
          {/* Phase 19: 步骤预算指示器(内联模式,显示在 header) */}
          {planSteps.length > 0 && (
            <div>
              <ResourceBudget
                used={planSteps.length}
                total={STEP_BUDGET_TOTAL}
                label={t('stepBudgetLabel')}
                variant="inline"
                active={isStreaming}
                className="ml-0.5 hidden min-[640px]:inline-flex"
                data-testid="pane-step-budget"
              />
            </div>
          )}
          {elapsedLabel && (
            <Tooltip content={t('elapsedTitle', { time: elapsedLabel })}>
              <span
                className="ml-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-md bg-muted/50 px-1 text-size-badge tabular-nums text-muted-foreground/70"
                data-testid="pane-elapsed"
                aria-label={t('elapsedTitle', { time: elapsedLabel })}
              >
                <Timer
                  className={cn(
                    'h-2.5 w-2.5',
                    // 2026-11-21 定档:计时图标颜色恒定,流式中的活信号由外层文字扫光承担
                    isStreaming ? 'text-primary' : 'text-muted-foreground/60',
                  )}
                  aria-hidden
                />
                {elapsedLabel}
              </span>
            </Tooltip>
          )}
          <div className="flex-1" />
          <Tooltip content={expandAll === true ? t('collapseAll') : t('expandAll')}>
            <TapTarget
              type="button"
              onClick={() => setExpandAll(expandAll === true ? false : true)}
              aria-label={expandAll === true ? t('collapseAll') : t('expandAll')}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              data-testid="pane-expand-all"
            >
              {expandAll === true ? (
                <ChevronsDownUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronsUpDown className="h-3.5 w-3.5" />
              )}
            </TapTarget>
          </Tooltip>
          {/* v13: 帮助按钮(打开/关闭快捷键面板) */}
          <Tooltip content={t('helpToggle')}>
            <TapTarget
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              aria-label={t('helpToggle')}
              aria-expanded={showHelp}
              aria-controls="pane-help-panel"
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors',
                showHelp
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
              data-testid="pane-help-toggle"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </TapTarget>
          </Tooltip>
          <Tooltip
            content={
              pinned
                ? `${t('unpin')}(${t('pinHintUnpinned')})`
                : `${t('pin')}(${t('pinHintPinned')})`
            }
          >
            <TapTarget
              type="button"
              onClick={togglePin}
              aria-label={pinned ? t('unpin') : t('pin')}
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors',
                pinned
                  ? 'bg-primary/10 text-primary hover:bg-primary/20'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
              data-testid="pane-pin"
            >
              {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
            </TapTarget>
          </Tooltip>
          <Tooltip content={`${t('minimize')}(${t('minimizeHint')})`}>
            <TapTarget
              type="button"
              onClick={() => setIsMinimized(true)}
              aria-label={t('minimize')}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              data-testid="pane-minimize"
            >
              <Minimize2 className="h-3.5 w-3.5" />
            </TapTarget>
          </Tooltip>
        </div>
  )
}
