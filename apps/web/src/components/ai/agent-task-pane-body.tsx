// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  ChevronDown,
  Loader2,
  Package,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { InlineQuestionCard } from '@/components/ai/inline-question-card'
import type {
  QuestionAnswerPayload,
  QuestionResponseStatus,
} from '@/hooks/use-chat/question-response'
import type {
  AgentToolCall,
  Subagent,
  UseAgentProgressReturn,
} from '@/hooks/use-agent-progress'
import type { UseAgentRuntimeReturn } from '@/hooks/use-agent-runtime'
import { HookReadout } from '@/components/ai/hook-readout'
import { FoldableSection, FoldableSectionProvider } from './progress-sections/foldable-section'
import { ThinkingSection } from './progress-sections/thinking-section'
import { ToolCallsSection } from './progress-sections/tool-calls-section'
import { ChangesSection } from './progress-sections/changes-section'
import { TerminalSection } from './progress-sections/terminal-section'
import { OverviewSection } from './progress-sections/overview-section'
import { AgentTaskSubagentBatch, type SubagentBatchStats } from './agent-task-subagent-batch'
import { AgentTaskEmptyState } from './agent-task-empty-state'
import { AgentTaskHookRunNotice } from './agent-task-hook-run-notice'
import { AgentTaskSessionEndNotice } from './agent-task-session-end-notice'
import { AgentTaskPlanList } from './agent-task-plan-list'
import { DeliveryReviewPanel } from '@/components/agents/DeliveryReviewPanel'
import { ReviewStatsBar, RuntimeStepRow } from './agent-task-pane-widgets'
import type { FailedAgentSummary } from './progress-sections/failed-agent-summary'

export const EMPTY_TOOLS: readonly AgentToolCall[] = Object.freeze(
  [] as AgentToolCall[],
) as readonly AgentToolCall[]

export interface AgentTaskPaneBodyProps {
  progress: UseAgentProgressReturn
  runtime: UseAgentRuntimeReturn
  threadId: string | null
  scrollRef: React.RefObject<HTMLDivElement | null>
  onScroll: React.UIEventHandler<HTMLDivElement>
  planStepLinkMap: Map<string, { messageId: string; preview: string | null }>
  toolsByStep: Map<string, readonly AgentToolCall[]>
  isStepHighlighted: (stepId: string, linkedMessageId: string | null) => boolean
  completedCount: number
  totalTokens: number
  tokenRate: number
  etaMs: number | null
  contextUsage: number
  hookAuditStats: React.ComponentProps<typeof HookReadout>['auditStats']
  hookConfigNotice: string | null
  hookConfigStaleBy: string | null
  expandAll: boolean | null
  setExpandAll: React.Dispatch<React.SetStateAction<boolean | null>>
  onSectionsKeyDown: React.KeyboardEventHandler<HTMLDivElement>
  subagentBatchStats: SubagentBatchStats
  batchCollapsed: boolean
  onBatchCollapsedChange: (next: boolean) => void
  bottleneckLiveMs: number | null
  failedSummaries: FailedAgentSummary[]
  sortedSubagents: Subagent[]
  onJumpFailedByKind: (kind: string) => void
  onJumpFailedBySource: (source: string) => void
  showJumpToLatest: boolean
  onJumpToLatest: () => void
  onSubmitQuestion: (
    sessionId: string,
    response: QuestionAnswerPayload,
  ) => Promise<QuestionResponseStatus | void>
}

/** 面板内容区：挂起提问、计划、运行时事件、折叠分区与跳最新按钮。纯展示。 */
export function AgentTaskPaneBody(props: AgentTaskPaneBodyProps) {
  const t = useTranslations('ai.pane')
  const {
    progress,
    runtime,
    threadId,
    scrollRef,
    onScroll,
    planStepLinkMap,
    toolsByStep,
    isStepHighlighted,
    completedCount,
    totalTokens,
    tokenRate,
    etaMs,
    contextUsage,
    hookAuditStats,
    hookConfigNotice,
    hookConfigStaleBy,
    expandAll,
    setExpandAll,
    onSectionsKeyDown,
    subagentBatchStats,
    batchCollapsed,
    onBatchCollapsedChange,
    bottleneckLiveMs,
    failedSummaries,
    sortedSubagents,
    onJumpFailedByKind,
    onJumpFailedBySource,
    showJumpToLatest,
    onJumpToLatest,
    onSubmitQuestion,
  } = props

  const { planSteps, isStreaming, subagents, tools, changes, terminals, overview, currentTask } =
    progress
  const {
    thinkingContent: runtimeThinking,
    planSteps: runtimePlanSteps,
    hookRuns,
    hookStats: runtimeHookStats,
    sessionEnd: runtimeSessionEnd,
    permissionMode: runtimePermissionMode,
    terminalDeltas: runtimeTerminalDeltas,
    lastMessageSend: runtimeLastMessageSend,
    sessionDeliverables: runtimeSessionDeliverables,
    pendingQuestion: runtimePendingQuestion,
  } = runtime
  const lastHookRun = hookRuns[hookRuns.length - 1]
  const submitWorkbenchQuestion = onSubmitQuestion
  const jumpToLatest = onJumpToLatest
  const jumpToFailedSubagentByKind = onJumpFailedByKind
  const jumpToFailedSubagentBySource = onJumpFailedBySource

  return (
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
          data-testid="plan-list"
        >
          {/* 2026-11-17:挂起提问置顶(与聊天侧同一张内联卡,不是弹窗、不抢焦点) */}
          {runtimePendingQuestion && (
            <div className="px-2 pt-2" data-testid="pane-question-card">
              <InlineQuestionCard
                question={runtimePendingQuestion.question}
                onSubmit={(response) =>
                  submitWorkbenchQuestion(runtimePendingQuestion.sessionId, response)
                }
                className="mb-2"
              />
            </div>
          )}
          {/* 2026-12-12 O76a-3：空态搬到 agent-task-empty-state.tsx */}
          {!threadId && <AgentTaskEmptyState t={t} />}

          {threadId && planSteps.length === 0 && (
            // v20(2026-08-02):删除 v13 假 skeleton 4 行(50/62/74/86% 宽度假数据),
            // 改为 1 行真实"等待 AI 规划"状态。语义:
            // - threadId 存在 + plan 还没下发 → 用户看到的是"AI 在思考,plan 即将到来"真实信号
            // - 无论 isStreaming 与否,只要有 threadId 且 planSteps 为空,就显示等待提示,
            //   避免点击 trigger 后 pane 完全空白(用户反馈"点 button 也没有显示任务计划列表")
            <div
              className="flex items-center gap-1.5 px-2 py-1.5 text-size-caption text-muted-foreground/70"
              data-testid="pane-waiting-for-plan"
              aria-live="polite"
            >
              <Loader2
                className="h-3 w-3 shrink-0 animate-spin text-primary"
                aria-hidden
                data-testid="pane-waiting-spinner"
              />
              <span>{t('waitingForPlan')}</span>
            </div>
          )}

          {/* 2026-12-12 O76a-6：计划列表搬到 agent-task-plan-list.tsx */}
          {planSteps.length > 0 && (
            <AgentTaskPlanList
              planSteps={planSteps}
              planStepLinkMap={planStepLinkMap}
              toolsByStep={toolsByStep}
              EMPTY_TOOLS={EMPTY_TOOLS}
              isStepHighlighted={isStepHighlighted}
              completedCount={completedCount}
              isStreaming={isStreaming}
              t={t}
            />
          )}

          {/* P0-5(2026-09-13):workbench plan-step 时间线(命名 SSE 事件,step_index 幂等);
              仅当运行时链路有步骤时渲染,复用 planListLabel 文案 */}
          {runtimePlanSteps.length > 0 && (
            <div className="mx-2 mt-1.5 space-y-1" data-testid="pane-runtime-steps">
              {/* D85(G-116):聚合条位于决策区块顶部,与逐条徽章同源(runtimePlanSteps 派生) */}
              <ReviewStatsBar steps={runtimePlanSteps} />
              <div role="list" aria-label={t('planListLabel')}>
                {runtimePlanSteps.map((step) => (
                  <RuntimeStepRow key={`${step.runId}-${step.stepIndex}`} step={step} />
                ))}
              </div>
            </div>
          )}

          {/* 2026-11-21 第 43 项:两条挂载点读数(会话累计 / 台账回落)抽成组件,
              显示优先级只在组件内一份;这里只决定要不要渲染它。 */}
          <HookReadout sessionStats={runtimeHookStats} auditStats={hookAuditStats} t={t} />

          {/* 2026-11-20 第 26 项:hook-run 逐钩子结果(命名 SSE 事件,最近一帧)。
              与 hook-failed 分工:这里报"钩子正常工作并给出裁决/改写/超时"。 */}
          {/* 2026-11-20 第 26 项：hook-run 逐钩子结果 —— 2026-12-12 O76a-4 搬到 agent-task-hook-run-notice.tsx */}
          {lastHookRun && <AgentTaskHookRunNotice run={lastHookRun} t={t} />}

          {/* 2026-11-20 第 31 项:钩子配置未生效时给出原因(未受信任 / 配置损坏)。
              trusted / 未配置都不显示 —— 后者是合法默认档,不该报警。 */}
          {hookConfigNotice && (
            <div
              className="mx-2 mt-1 flex items-center gap-1 text-size-badge text-amber-600"
              data-testid="pane-runtime-hook-config"
            >
              <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{hookConfigNotice}</span>
              {hookConfigStaleBy && (
                <span className="shrink-0 text-muted-foreground opacity-70">
                  {hookConfigStaleBy}
                </span>
              )}
            </div>
          )}

          {/* P1(2026-09-19):workbench 运行时新状态 — permission-mode / message_send /
              terminal-delta / session_end;全部条件渲染,null/空数组不出 DOM。
              TerminalSection 有自己的数据源(chat store),运行时增量输出单独成区。 */}
          {runtimePermissionMode && (
            <div
              className="mx-2 mt-1.5 flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 text-size-caption text-foreground/80"
              data-testid="pane-runtime-permission-mode"
            >
              <ShieldCheck className="h-3 w-3 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1 truncate">
                {t('runtimePermissionMode', {
                  mode: runtimePermissionMode.mode,
                  tool: runtimePermissionMode.tool,
                  decision: runtimePermissionMode.decision,
                })}
              </span>
            </div>
          )}

          {runtimeLastMessageSend && (
            <div
              className="mx-2 mt-1 flex items-center gap-1.5 text-size-caption text-muted-foreground"
              data-testid="pane-runtime-message-send"
            >
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate tabular-nums">
                {t('runtimeMessageSend', {
                  iteration: runtimeLastMessageSend.iteration,
                  count: runtimeLastMessageSend.messagesCount,
                })}
              </span>
            </div>
          )}

          {runtimeTerminalDeltas && runtimeTerminalDeltas.length > 0 && (
            <div className="mx-2 mt-1.5" data-testid="pane-runtime-terminal-deltas">
              <div className="flex items-center gap-1 text-size-badge text-muted-foreground">
                <TerminalSquare className="h-3 w-3 shrink-0" aria-hidden />
                <span>{t('runtimeTerminalOutput')}</span>
                <span className="min-w-0 truncate font-mono opacity-70">
                  {runtimeTerminalDeltas[runtimeTerminalDeltas.length - 1]?.command}
                </span>
              </div>
              <div className="mt-0.5 max-h-24 space-y-0.5 overflow-y-auto font-mono text-size-badge leading-4">
                {runtimeTerminalDeltas.map((delta) => (
                  <div
                    key={delta.id}
                    className={cn(
                      'break-all',
                      delta.stream === 'stderr' ? 'text-red-500' : 'text-foreground/80',
                    )}
                  >
                    {delta.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2026-12-12 O76a-5：会话结束条搬到 agent-task-session-end-notice.tsx */}
          {runtimeSessionEnd && <AgentTaskSessionEndNotice sessionEnd={runtimeSessionEnd} t={t} />}

          {/* D27(2026-09-20 立):实时交付卡 — session_end 成功且携带可解析交付清单时展示。
              数据直接来自 useAgentRuntime 对 session_end wire payload 的二次提取(无额外
              fetch);复用 FoldableSection 折叠卡 + DeliveryReviewPanel 三段式渲染,
              默认折叠,条件不满足时整卡不出现(不出空 DOM)。 */}
          {runtimeSessionEnd?.success && runtimeSessionDeliverables && (
            <div className="mx-2" data-testid="pane-runtime-session-deliverables">
              <FoldableSection
                title={t('runtimeSessionDeliverables')}
                summary={t('runtimeSessionDeliverablesSummary', {
                  n: runtimeSessionDeliverables.filesChanged.length,
                })}
                icon={Package}
                defaultOpen={false}
                data-testid="pane-runtime-session-deliverables-card"
              >
                <DeliveryReviewPanel deliverables={runtimeSessionDeliverables} />
              </FoldableSection>
            </div>
          )}

          {threadId && (
            <FoldableSectionProvider value={{ expandAll, setExpandAll }}>
              <div
                onKeyDown={onSectionsKeyDown}
                role="toolbar"
                aria-label={t('sectionsToolbarLabel')}
                data-testid="sections-container"
                className="min-h-0 overflow-y-auto overflow-x-hidden"
              >
                <ThinkingSection
                  content={overview.content || runtimeThinking}
                  currentNode={overview.currentNode}
                  isStreaming={isStreaming}
                  isGrowing={!isStreaming && runtimeThinking.length > 0}
                />
                {/* v19(2026-08-02 整合):当前任务摘要条 — 替代之前 v9 在 trigger 下方弹
                  的 TaskListPopover。当前任务(规划/MCP/插件调用/工具调用/终端/子代理)
                  以统一 label + spinner 形式显示在 Pane 顶部,用户在 AI 面板右上角
                  直接看到实时活动,无需额外 popover。 */}
                {currentTask && currentTask.kind !== 'idle' && currentTask.label && (
                  <div
                    className="mx-1.5 mt-1 flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 text-size-caption text-foreground/80"
                    data-testid="pane-current-task-summary"
                    data-task-kind={currentTask.kind}
                  >
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-primary" aria-hidden />
                    <TruncatedText value={currentTask.label} className="min-w-0 flex-1" />
                  </div>
                )}
                {/* 2026-09-19 v2:传入 planSteps 供工具卡显示"所属步骤" chip */}
                <ToolCallsSection tools={tools} planSteps={planSteps} />
                {/* Phase 19: BatchHeader 包装 subagents(默认折叠,展开后展示 SubAgentTaskTree) */}
          {subagents.length > 0 && (
            <AgentTaskSubagentBatch
              t={t}
              stats={subagentBatchStats}
              batchCollapsed={batchCollapsed}
              onBatchCollapsedChange={onBatchCollapsedChange}
              bottleneckLiveMs={bottleneckLiveMs}
              failedSummaries={failedSummaries}
              sortedSubagents={sortedSubagents}
              onJumpFailedByKind={jumpToFailedSubagentByKind}
              onJumpFailedBySource={jumpToFailedSubagentBySource}
            />
          )}
                <ChangesSection changes={changes} />
                <TerminalSection terminals={terminals} />
                <OverviewSection
                  overview={overview}
                  isStreaming={isStreaming}
                  totalTokens={totalTokens}
                  tokenRate={tokenRate}
                  etaMs={etaMs}
                  contextUsage={contextUsage}
                />
              </div>
            </FoldableSectionProvider>
          )}

          {/* Phase 17: 跟随事件流按钮(2026-09-22 文案与对话列 chat.jumpToLatest 差异化,消同屏歧义) */}
          {showJumpToLatest && (
            <Tooltip content={t('followEvents')}>
              <button
                type="button"
                onClick={jumpToLatest}
                aria-label={t('followEvents')}
                className="absolute bottom-2 left-1/2 inline-flex h-6 -translate-x-1/2 items-center gap-0.5 rounded-md border border-stroke-strong bg-popover px-2 text-size-badge text-muted-foreground shadow-elevation-sm transition-all hover:bg-accent hover:text-accent-foreground"
                data-testid="pane-jump-latest"
              >
                {/* 与对话列滚动按钮同字形族:跳到最新一律 ChevronDown,不用带竖杆的 ArrowDown */}
                <ChevronDown className="h-2.5 w-2.5" />
                <span>{t('latest')}</span>
              </button>
            </Tooltip>
          )}
        </div>
  )
}
