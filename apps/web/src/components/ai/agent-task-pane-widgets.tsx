// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown, Maximize2 } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Ban, Check, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { stepDecisionLabel, stepDecisionState } from '@ihui/shared/chat'
import { Loading, Button } from '@ihui/ui-react'
import { TruncatedText } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import type { AgentPlanStepEvent } from '@/hooks/use-agent-runtime'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'

// ─── MinimizedSummaryBar:最小化模式摘要条(Phase 23,2026-07-29 立) ───
// 点击 minimize 按钮后,pane 不完全隐藏,而是显示 1-2 行摘要条:
// [AI 执行中 · 3 工具调用 · 2 子智能体 · 45% [展开]]
interface MinimizedSummaryBarProps {
  progress: number
  toolCallCount: number
  subagentCount: number
  onExpand: () => void
}

export function MinimizedSummaryBar({
  progress,
  toolCallCount,
  subagentCount,
  onExpand,
}: MinimizedSummaryBarProps) {
  const t = useTranslations('ai.pane')
  return (
    <div
      className="flex items-center gap-2 rounded-lg bg-card px-3 py-1.5 text-label shadow-elevation-md"
      data-testid="pane-minimized-bar"
      role="status"
      aria-live="polite"
    >
      <Loading iconOnly size="md" className="h-3 w-3 text-primary" />
      <span className="font-medium text-foreground">{t('minimizedRunning')}</span>
      <span className="text-muted-foreground">·</span>
      <span className="text-muted-foreground">
        {toolCallCount} {t('minimizedTools')}
      </span>
      {subagentCount > 0 && (
        <>
          <span className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">
            {subagentCount} {t('minimizedSubagents')}
          </span>
        </>
      )}
      <span className="text-muted-foreground">·</span>
      <span className="font-medium text-primary">{Math.round(progress)}%</span>
      {/* 迷你进度条 */}
      <div
        className="h-1 w-16 overflow-hidden rounded-md bg-muted/40"
        aria-hidden
        data-testid="pane-minimized-progress-track"
      >
        <div
          className="h-full rounded-md bg-primary transition-all duration-300"
          style={{ width: `${clampPercent(progress)}%` }}
          data-testid="pane-minimized-progress-fill"
        />
      </div>
      <Tooltip content={t('expand')}>
        <Button
          size="icon"
          onClick={onExpand}
          aria-label={t('expand')}
          data-testid="pane-expand"
          className="ml-auto rounded-md hover:bg-accent/30 hover:text-foreground"
          variant="icon-muted"
        >
          <Maximize2 aria-hidden />
        </Button>
      </Tooltip>
    </div>
  )
}

// ─── 主组件(v13:Phase 20 全量集成) ─────────────────────────────────

/** P0-5(2026-09-13):workbench plan-step 单行(状态图标 + 工具名 + 决策/原因) */
export function RuntimeStepRow({ step }: { step: AgentPlanStepEvent }) {
  // D55(G-66):决策取词走共享词汇表,认不出原样显示(此前直显 security_blocked 等英文码)
  const tDecision = useTranslations('stepDecision')
  const decisionView =
    typeof step.decision === 'string' && step.decision !== ''
      ? stepDecisionLabel(step.decision, tDecision)
      : null
  return (
    <div
      className="flex items-center gap-1.5 py-0.5 text-size-caption"
      role="listitem"
      data-testid={`runtime-step-${step.stepIndex}`}
      data-status={step.status}
    >
      {step.status === 'completed' ? (
        <Check className="h-3 w-3 shrink-0 text-emerald-500" aria-hidden />
      ) : step.status === 'blocked' ? (
        <Ban className="h-3 w-3 shrink-0 text-amber-500" aria-hidden />
      ) : (
        <Loading iconOnly size="md" className="h-3 w-3 shrink-0 text-primary" />
      )}
      <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground/60">
        {step.stepIndex + 1}
      </span>
      <TruncatedText
        value={step.toolName}
        className="min-w-0 flex-1 font-mono text-foreground/80"
      />
      {(decisionView || step.reason) && (
        <span
          className="max-w-[40%] shrink-0 truncate text-muted-foreground/60"
          data-decision-state={decisionView?.state}
        >
          {decisionView?.text ?? step.reason}
        </span>
      )}
    </div>
  )
}

// ─── D85(G-116):自动审查统计聚合条 + 命令历史展开 ──────────────────────────
// 与 D55 决策徽章同源(验收硬判据):统计与逐条徽章都从同一份 runtimePlanSteps 派生,
// 分类复用 @ihui/shared/chat 的 stepDecisionState —— 组件内不存在第二份独立计数状态。
// Trae 有代批无统计、Codex 有统计无逐条理由文案;本聚合条一次补齐「统计 + 逐条理由缺省」。

/** 自动审查聚合摘要(纯函数,从 steps 派生,单一真相源) */
export interface ReviewStatsSummary {
  /** 含非空 decision 的步骤数(已发生自动审查) */
  hasDecision: number
  /** 决策态 = approved(已接受) */
  accepted: number
  /** 决策态 = rejected(已拒绝) */
  rejected: number
  /** 决策态 = needsUser(待用户) */
  needsUser: number
  /** 决策态 = unknown(未知/原样) */
  unknown: number
  /** 有决策但缺 reason 的步骤数(自动审查未提供理由) */
  noReason: number
}

/** 同源派生:遍历 steps,复用 stepDecisionState 分类,与逐条徽章 stepDecisionLabel 同一套语义 */
export function deriveReviewStats(steps: readonly AgentPlanStepEvent[]): ReviewStatsSummary {
  const acc: ReviewStatsSummary = {
    hasDecision: 0,
    accepted: 0,
    rejected: 0,
    needsUser: 0,
    unknown: 0,
    noReason: 0,
  }
  for (const step of steps) {
    if (typeof step.decision !== 'string' || step.decision === '') continue
    acc.hasDecision += 1
    const state = stepDecisionState(step.decision)
    if (state === 'approved') acc.accepted += 1
    else if (state === 'rejected') acc.rejected += 1
    else if (state === 'needsUser') acc.needsUser += 1
    else acc.unknown += 1
    if (!step.reason || step.reason === '') acc.noReason += 1
  }
  return acc
}

/** D85 聚合条:决策区块顶部一行摘要 + 可展开的「命令历史」紧凑时间线 */
export function ReviewStatsBar({ steps }: { steps: readonly AgentPlanStepEvent[] }) {
  const t = useTranslations('ai.pane')
  const tDecision = useTranslations('stepDecision')
  const [expanded, setExpanded] = React.useState<boolean>(false)

  // 同源:统计从同一份 steps 派生,无第二份计数状态
  const stats = React.useMemo(() => deriveReviewStats(steps), [steps])
  // 仅列出已发生自动审查(含非空 decision)的步骤,避免把 in_progress 噪声塞进时间线
  const decided = React.useMemo(
    () => steps.filter((s) => typeof s.decision === 'string' && s.decision !== ''),
    [steps],
  )

  return (
    <div
      className="rounded-md bg-muted/30 px-2 py-1 text-size-caption"
      data-testid="review-stats-bar"
    >
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-controls="review-stats-history"
        aria-label={t('reviewStats.expandAria')}
        className="flex w-full items-center gap-1.5 rounded-md text-left transition-colors hover:bg-accent/30"
        data-testid="review-stats-toggle"
      >
        <span className="font-medium text-foreground/80">{t('reviewStats.title')}</span>
        <span className="text-muted-foreground/50">·</span>
        {stats.hasDecision === 0 ? (
          <span className="text-muted-foreground/60">{t('reviewStats.noDecision')}</span>
        ) : (
          <>
            <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
              {t('reviewStats.accepted', { n: stats.accepted })}
            </span>
            <span className="text-muted-foreground/40">/</span>
            <span className="font-medium tabular-nums text-red-600 dark:text-red-400">
              {t('reviewStats.rejected', { n: stats.rejected })}
            </span>
            {stats.noReason > 0 && (
              <span className="font-medium tabular-nums text-amber-600 dark:text-amber-400">
                {t('reviewStats.noReason', { n: stats.noReason })}
              </span>
            )}
          </>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-0.5 text-muted-foreground/50">
          <span>{t('reviewStats.commandHistory')}</span>
          {expanded ? (
            <ChevronDown className="h-3 w-3" aria-hidden />
          ) : (
            <ChevronRight className="h-3 w-3" aria-hidden />
          )}
        </span>
      </Button>
      {expanded && (
        <div
          id="review-stats-history"
          role="list"
          className="mt-1 space-y-0.5 pt-1"
          data-testid="review-stats-history"
        >
          {decided.length === 0 ? (
            <div className="text-muted-foreground/50">{t('reviewStats.noDecision')}</div>
          ) : (
            decided.map((step) => {
              const view = stepDecisionLabel(step.decision, tDecision)
              return (
                <div
                  key={`${step.runId}-${step.stepIndex}`}
                  role="listitem"
                  className="flex items-center gap-1.5"
                >
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-1 text-size-badge font-medium',
                      view.state === 'approved' &&
                        'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                      view.state === 'rejected' && 'bg-red-500/10 text-red-600 dark:text-red-400',
                      view.state === 'needsUser' &&
                        'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                      view.state === 'unknown' && 'bg-muted text-muted-foreground/70',
                    )}
                    data-decision-state={view.state}
                  >
                    {view.text}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono text-foreground/70">
                    {step.toolName}
                  </span>
                  {/* 决策无 reason → 显式缺省文案(非空白、非"-") */}
                  <span className="max-w-[45%] shrink-0 truncate text-muted-foreground/60">
                    {step.reason && step.reason !== ''
                      ? step.reason
                      : t('reviewStats.noReasonText')}
                  </span>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
