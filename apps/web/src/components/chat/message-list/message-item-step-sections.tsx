// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import * as React from 'react'
import { Ban, CheckCheck } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import type { ChatMessage } from '@/stores/chat'
import type { InlineDiffInfo } from '@/components/ai/types'
import { StreamGroup } from '@/components/chat/stream/stream-ui'
import { ToolCallSummaryCard } from '@/components/ai/progress-sections/tool-call-summary-card'
import { SubAgentActivityFeed } from '@/components/ai/sub-agent-activity-feed'
import { TerminalSection } from '@/components/ai/progress-sections/terminal-section'
import { PlanStepsCard } from '@/components/ai/progress-sections/plan-steps-card'
import { MessageToolCalls } from './message-item-tool-calls'
import type { ToolCall } from '@/stores/chat'

/** O76b-5:步骤区(StreamGroup 折叠容器)— 从 MessageItem 抽出,行为与布局逐字保持 */
export interface MessageStepSectionsProps {
  /** 所属消息(读到 id / meta.durationMs / toolCallSummary / toolCalls / subagentActivities / terminalTasks / planSteps) */
  message: ChatMessage
  /** chat 命名空间的翻译函数 */
  t: (key: string, values?: Record<string, string | number | Date>) => string
  /** ai.toolCall 命名空间的翻译函数(透传给 MessageToolCalls) */
  tTool: (key: string) => string
  /** 本条消息是否正在流式输出(决定组头 active 与各卡 isStreaming) */
  streamingThis: boolean
  /** D21 折叠策略档 —— 作 StreamGroup 的 key,配置变更时重挂载 */
  foldPolicyMode: string
  /** 四类区段总数(步骤区存在的前提) */
  stepSectionsCount: number
  /** 原有步骤区在渲染位内联的宿主判据条件 */
  stepsHeadline: string | null | undefined
  idleActivityHeadline: string | undefined
  showSteps: boolean
  setShowSteps: (action: boolean | ((prev: boolean) => boolean)) => void
  diffStats: {
    total: number
    pending: number
    applied: number
    rejected: number
    applying: boolean
  }
  onApplyAllDiffs?: (messageId: string) => Promise<void>
  onRejectAllDiffs?: (messageId: string) => void
  foldSummaryLine: string
  visibleToolCalls: readonly ToolCall[]
  imageGallery: Array<{ url: string }>
  galleryIndexByCallId: Map<string, number>
  galleryIndices: Record<string, number>
  setGalleryIndices: React.Dispatch<React.SetStateAction<Record<string, number>>>
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  onApplyPartialDiff?: (
    messageId: string,
    toolCallId: string,
    diffInfo: InlineDiffInfo,
    newContent: string,
  ) => Promise<void>
  toolCallWindow: { hiddenCount: number }
  setActivityExpanded: (action: boolean | ((prev: boolean) => boolean)) => void
  canFold: boolean
  foldedView: boolean
  setFoldedView: (action: boolean | ((prev: boolean) => boolean)) => void
}

function MessageStepSectionsImpl({
  message: m,
  t,
  tTool,
  streamingThis,
  foldPolicyMode,
  stepSectionsCount,
  stepsHeadline,
  idleActivityHeadline,
  showSteps,
  setShowSteps,
  diffStats,
  onApplyAllDiffs,
  onRejectAllDiffs,
  foldSummaryLine,
  visibleToolCalls,
  imageGallery,
  galleryIndexByCallId,
  galleryIndices,
  setGalleryIndices,
  onApplyDiff,
  onRejectDiff,
  onApplyPartialDiff,
  toolCallWindow,
  setActivityExpanded,
  canFold,
  foldedView,
  setFoldedView,
}: MessageStepSectionsProps) {
  if (!(stepSectionsCount > 0)) return null
  return (
    <StreamGroup
      key={foldPolicyMode}
      active={streamingThis}
      kind="steps"
      stepCount={stepSectionsCount}
      headline={stepsHeadline ?? idleActivityHeadline}
      elapsedMs={typeof m.meta?.durationMs === 'number' ? m.meta.durationMs : null}
      open={showSteps}
      onOpenChange={setShowSteps}
      testId={`message-steps-group-${m.id}`}
      className="mt-0"
    >
      <div className="space-y-1">
        {/* #14 批量 Accept/Reject 按钮条(2026-09-13 立):
            仅当消息含 ≥2 个 diff 卡且已注册批量回调时显示;左侧聚合徽章展示应用进度 */}
        {diffStats.total >= 2 && (onApplyAllDiffs || onRejectAllDiffs) && (
          <div
            className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-1.5"
            data-testid={`batch-diff-bar-${m.id}`}
          >
            <span className="text-label text-muted-foreground">
              {diffStats.applying
                ? t('batchDiff.applying')
                : diffStats.pending === 0
                  ? t('batchDiff.done', {
                      applied: diffStats.applied,
                      rejected: diffStats.rejected,
                    })
                  : t('batchDiff.pendingCount', {
                      count: diffStats.pending,
                      total: diffStats.total,
                    })}
            </span>
            <div className="flex items-center gap-1.5">
              {onApplyAllDiffs && diffStats.pending > 0 && !diffStats.applying && (
                <Button
                  size="xs"
                  className="px-2 text-label"
                  onClick={() => void onApplyAllDiffs(m.id)}
                  data-testid={`batch-diff-accept-all-${m.id}`}
                >
                  <CheckCheck className="mr-1 h-3.5 w-3.5" />
                  {t('batchDiff.acceptAll')}
                </Button>
              )}
              {onRejectAllDiffs && diffStats.pending > 0 && !diffStats.applying && (
                <Button
                  size="xs"
                  variant="outline"
                  className="px-2 text-label"
                  onClick={() => onRejectAllDiffs(m.id)}
                  data-testid={`batch-diff-reject-all-${m.id}`}
                >
                  <Ban className="mr-1 h-3.5 w-3.5" />
                  {t('batchDiff.rejectAll')}
                </Button>
              )}
            </div>
          </div>
        )}
        {/* Qoder 借鉴清单第 4 项:折叠摘要行 —— 连续同类活动折成一句计数短语。
            只在**确有被折起来的行**时出现(全是被保留的 group/item ⇒ 摘要为空 ⇒ 不占位)。
            流式中不出(此刻组头已经在说"正在做什么",再叠一句会打架)。 */}
        {!streamingThis && foldSummaryLine !== '' && (
          <p
            className="text-label text-muted-foreground/80"
            data-testid={`message-fold-summary-${m.id}`}
          >
            {foldSummaryLine}
          </p>
        )}
        {/*
          O76b-3:工具调用列表已抽为独立组件,行为/布局逐字保持;
          块内派生值(effectiveDiffInfo/effectiveArtifacts 等)随迁到该组件回调内。
        */}
        {visibleToolCalls.length > 0 && (
          <MessageToolCalls
            visibleToolCalls={visibleToolCalls}
            messageId={m.id}
            imageGallery={imageGallery}
            galleryIndexByCallId={galleryIndexByCallId}
            galleryIndices={galleryIndices}
            setGalleryIndices={setGalleryIndices}
            onApplyDiff={onApplyDiff}
            onRejectDiff={onRejectDiff}
            onApplyPartialDiff={onApplyPartialDiff}
            tTool={tTool}
          />
        )}
        {/* 2026-10-29 立:工具卡窗口化的展开出口 —— 默认只挂首段,
            其余条目在点击后全量挂载(状态在本消息内,切换会话即复原)。
            只在确有折叠项时出现;toolCalls 为空时不渲染。 */}
        {toolCallWindow.hiddenCount > 0 && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="px-2 text-label text-muted-foreground"
            onClick={() => setActivityExpanded(true)}
            data-testid={`activity-expand-more-${m.id}`}
          >
            {t('activityExpandMore', { n: toolCallWindow.hiddenCount })}
          </Button>
        )}
        {/* Qoder 借鉴清单第 4 项:折叠视图开关 —— 只收起「被折成摘要」的那批卡
            (含永不折叠工具的行与单条活动一律留台面,判据在 lib 的 `foldedAwayIds`)。
            `visibleToolCalls` 已按窗口与折叠双重过滤,故「挂载数 ≤ 窗口上限」不受影响。 */}
        {canFold && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="px-2 text-label text-muted-foreground"
            onClick={() => setFoldedView((prev) => !prev)}
            aria-expanded={foldedView}
            data-testid={`activity-fold-toggle-${m.id}`}
          >
            {t(foldedView ? 'activityFoldShowAll' : 'activityFoldCollapse')}
          </Button>
        )}
        {/* 2026-07-31 立,AI 对话可视化深度接入:工具调用汇总卡片 inline 到 AI 回复末尾 */}
        <ToolCallSummaryCard
          summary={m.toolCallSummary}
          toolCalls={m.toolCalls}
          isStreaming={streamingThis}
          data-testid={`message-tool-call-summary-${m.id}`}
        />
        {/* 2026-08-01 Phase 4b/4c/4d:消息级 subagent/terminal/plan inline 到消息气泡 */}
        {m.subagentActivities && m.subagentActivities.length > 0 && (
          <SubAgentActivityFeed
            swarmId={m.id}
            activities={m.subagentActivities}
            completed={!streamingThis}
          />
        )}
        {/* W1(2026-09-12 立):终端区外层套一层纯定位容器 */}
        {m.terminalTasks && m.terminalTasks.length > 0 && (
          <div data-testid={`message-terminal-${m.id}`}>
            <TerminalSection terminals={m.terminalTasks} />
          </div>
        )}
        {m.planSteps && m.planSteps.length > 0 && (
          <PlanStepsCard
            steps={m.planSteps}
            isStreaming={streamingThis}
            data-testid={`message-plan-steps-${m.id}`}
          />
        )}
      </div>
    </StreamGroup>
  )
}

/**
 * 步骤区只消费消息的工具/计划/终端/子代理等元数据,不消费流式正文 content。
 * 流式每 token 都会换新的 message 对象;旧实现无 memo,整棵工具卡/计划步骤子树随正文重渲染。
 * 自定义判等:message 只比本组件实际读取的字段,其余 props 浅比较。
 */
function messageStepSectionsPropsEqual(
  prev: MessageStepSectionsProps,
  next: MessageStepSectionsProps,
): boolean {
  const a = prev.message
  const b = next.message
  if (a !== b) {
    const aDuration = typeof a.meta?.durationMs === 'number' ? a.meta.durationMs : null
    const bDuration = typeof b.meta?.durationMs === 'number' ? b.meta.durationMs : null
    if (
      a.id !== b.id ||
      a.toolCallSummary !== b.toolCallSummary ||
      a.toolCalls !== b.toolCalls ||
      a.subagentActivities !== b.subagentActivities ||
      a.terminalTasks !== b.terminalTasks ||
      a.planSteps !== b.planSteps ||
      aDuration !== bDuration
    ) {
      return false
    }
  }
  for (const key of Object.keys(next) as Array<keyof MessageStepSectionsProps>) {
    if (key === 'message') continue
    if (!Object.is(prev[key], next[key])) return false
  }
  return true
}

export const MessageStepSections = React.memo(
  MessageStepSectionsImpl,
  messageStepSectionsPropsEqual,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
