// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Ban } from 'lucide-react'
import {
  TapTarget, Loading } from '@ihui/ui-react'
import { formatTokenCount } from '@ihui/shared/utils'
import type { AgentTaskStatus } from '@ihui/types'
import { cn } from '@/lib/utils'
import type { PlanStep, PlanStepStatus, AgentToolCall } from '@/hooks/use-agent-progress'
import { Tooltip } from '@/components/feedback'
import { useOptionalPaneId } from '@/stores/chat-pane-context'
import { useProgressJumpStoreForPane } from '@/stores/progress-jump-store'
import { useHoverPreview } from '@/hooks/use-hover-preview'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { formatDuration } from './progress-sections/foldable-section'
import { HoverPreviewCard } from './progress-sections/hover-preview-card'
import { Checklist, type ChecklistItemData } from './progress-sections/checklist'
import { CopyButton } from './progress-sections/copy-button'

/** 每 step 默认预览的工具调用条数上限 */
const PREVIEW_TOOL_LIMIT = 4

// ─── G-815977 SV3 对账锚 ──────────────────────────────────────────────
// plan 步骤域(PlanStepStatus,ai 契约)与看板任务域(@ihui/types 的 AGENT_TASK_STATUSES)
// 共享 in_progress 拼写但分属两域、不经此互转;本别名把共享拼写钉在同笔上 —— 任一侧
// 改掉该拼写,Extract 归空、下行赋值编译期点名,不再冒出无人认领的第三种写法。
const PLAN_IN_PROGRESS: Extract<PlanStepStatus, AgentTaskStatus> = 'in_progress'

// ─── 状态图标映射(2026-09-19 v2 五态:skipped=Ban 灰 / failed=AlertCircle 红) ──
// 通用状态语义(pending/in_progress/completed/failed)从真相源取,与全端一致;
// skipped 是 plan 域专属态(真相源 canceled 语义不同),保留 Ban。
const PLAN_ICON: Record<PlanStepStatus, React.ComponentType<{ className?: string }>> = {
  pending: semanticIconComponent('pending'),
  in_progress: semanticIconComponent('loading'),
  completed: semanticIconComponent('success'),
  skipped: Ban,
  failed: semanticIconComponent('error'),
}
const PLAN_CLS: Record<PlanStepStatus, string> = {
  pending: 'text-muted-foreground/60',
  in_progress: 'text-primary',
  completed: 'text-emerald-500',
  skipped: 'text-muted-foreground/40',
  failed: 'text-red-500',
}

// ─── Preview 数据类型(传给 useHoverPreview 的 data) ──────────────────
interface PlanStepPreviewData {
  step: PlanStep
  index: number
  linkedMessagePreview: string | null
  relatedToolCount: number
}

// ─── 单个 plan step 渲染(v13:i18n 化 hover 预览) ────────────────────
const PlanStepItem = React.memo(function PlanStepItem({
  step,
  index,
  linkedMessageId,
  linkedMessagePreview,
  relatedTools,
  isHighlighted,
}: {
  step: PlanStep
  index: number
  linkedMessageId: string | null
  linkedMessagePreview: string | null
  relatedTools: readonly AgentToolCall[]
  isHighlighted: boolean
}) {
  const t = useTranslations('ai.pane')
  // 票60:跳转事件带发起方窗格身份,消费侧按 matchesPaneEvent 门控(缺省 null = 根,零回归)
  const paneId = useOptionalPaneId()
  const anchorRef = React.useRef<HTMLDivElement>(null)
  const Icon = PLAN_ICON[step.status]

  // ProgressJumpStore 接入点(票60 残余:按窗格寻址,根窗以外各一份)
  const jumpStore = useProgressJumpStoreForPane()
  const setHoveredPlanStep = jumpStore((s) => s.setHoveredPlanStep)
  const setHoveredMessage = jumpStore((s) => s.setHoveredMessage)
  const requestJumpToMessage = jumpStore((s) => s.requestJumpToMessage)
  const flashHighlight = jumpStore((s) => s.flashHighlight)

  const stepLabel =
    step.status === 'in_progress'
      ? t('stepInProgress', { n: index + 1, step: step.step })
      : step.status === 'completed'
        ? t('stepCompleted', { n: index + 1, step: step.step })
        : t('stepPending', { n: index + 1, step: step.step })

  // HoverPreviewCard 接入点:buildContent + useHoverPreview(250ms 延迟 / 100ms 关闭)
  const previewData = React.useMemo<PlanStepPreviewData | null>(() => {
    if (
      step.status === 'pending' &&
      !step.explanation &&
      !linkedMessagePreview &&
      relatedTools.length === 0
    ) {
      return null
    }
    return {
      step,
      index,
      linkedMessagePreview,
      relatedToolCount: relatedTools.length,
    }
  }, [step, index, linkedMessagePreview, relatedTools.length])

  const buildPreviewContent = React.useCallback(
    (data: PlanStepPreviewData) => (
      <div className="space-y-1">
        <div className="text-size-badge text-muted-foreground/70">
          {t('previewStepNumberAndName', { n: data.index + 1, step: data.step.step })}
        </div>
        {data.step.explanation && (
          <div className="text-size-badge leading-relaxed text-muted-foreground/80">
            {data.step.explanation}
          </div>
        )}
        <div className="flex flex-wrap gap-x-2 text-size-badge text-muted-foreground/60">
          {data.step.durationMs !== undefined && (
            <span>{t('previewDuration', { duration: formatDuration(data.step.durationMs) })}</span>
          )}
          {data.step.tokenUsage !== undefined && data.step.tokenUsage > 0 && (
            <span>{t('previewTokenK', { k: Math.round(data.step.tokenUsage / 1000) })}</span>
          )}
          {data.relatedToolCount > 0 && (
            <span>{t('previewToolCalls', { n: data.relatedToolCount })}</span>
          )}
        </div>
        {data.linkedMessagePreview && (
          <div className="pt-1 text-size-badge text-muted-foreground/60">
            <span className="font-medium text-foreground/70">{t('previewRelatedMessage')}</span>{' '}
            {data.linkedMessagePreview}
          </div>
        )}
      </div>
    ),
    [t],
  )

  const { visible, position, content, hoverHandlers } = useHoverPreview<PlanStepPreviewData>({
    buildContent: buildPreviewContent,
    // anchorRef 类型兼容:useHoverPreview 期望 RefObject<HTMLElement>,实际是 HTMLDivElement
    anchorRef: anchorRef as React.RefObject<HTMLElement>,
    data: previewData,
    delayMs: 250,
    closeDelayMs: 100,
  })

  // 点击跳转接入点
  const onClick = React.useCallback(() => {
    if (!linkedMessageId) return
    requestJumpToMessage(linkedMessageId)
    flashHighlight(linkedMessageId)
    // 最佳努力滚动:用 data-message-id 选择器(若 MessageList 加上即可工作)
    const el = document.querySelector(
      `[data-message-id="${linkedMessageId}"]`,
    ) as HTMLElement | null
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    // 派发自定义事件,MessageList 未来监听可响应
    window.dispatchEvent(
      new CustomEvent('ihui:scroll-to-message', {
        detail: { messageId: linkedMessageId, paneId },
      }),
    )
  }, [linkedMessageId, requestJumpToMessage, flashHighlight, paneId])

  // 鼠标 hover 接入点:同步 store(setHoveredPlanStep + setHoveredMessage)
  const onMouseEnter = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      hoverHandlers.onMouseEnter(e)
      setHoveredPlanStep(step.id)
      if (linkedMessageId) setHoveredMessage(linkedMessageId)
    },
    [hoverHandlers, setHoveredPlanStep, setHoveredMessage, step.id, linkedMessageId],
  )
  const onMouseLeave = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      hoverHandlers.onMouseLeave(e)
      setHoveredPlanStep(null)
      setHoveredMessage(null)
    },
    [hoverHandlers, setHoveredPlanStep, setHoveredMessage],
  )
  // 键盘无障碍:Enter / Space 触发跳转(满足 jsx-a11y/click-events-have-key-events)
  const onKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onClick()
      }
    },
    [onClick],
  )

  // 步骤关联工具调用的精简 Checklist(仅 in_progress 时显示,避免噪声)
  const checklistItems: ChecklistItemData[] = React.useMemo(() => {
    if (relatedTools.length === 0) return []
    return relatedTools.slice(0, PREVIEW_TOOL_LIMIT).map<ChecklistItemData>((tool) => ({
      id: tool.id,
      label: tool.toolName,
      // 2026-09-19 v2 语义修正:error → failed(原误映射 skipped),cancelled → skipped
      status:
        tool.status === 'success'
          ? 'completed'
          : tool.status === 'error'
            ? 'failed'
            : tool.status === 'cancelled'
              ? 'skipped'
              : PLAN_IN_PROGRESS,
      meta: tool.durationMs !== undefined ? formatDuration(tool.durationMs) : undefined,
    }))
  }, [relatedTools])

  // v13: status 变化时短暂 scale + transition 动画(从 in_progress 切到 completed 时尤其明显)
  // 用 ref 跟踪 prev status,变化时触发 400ms 缩放回弹
  const [iconBumpKey, setIconBumpKey] = React.useState<number>(0)
  const prevStatusRef = React.useRef<PlanStepStatus>(step.status)
  React.useEffect(() => {
    if (prevStatusRef.current !== step.status) {
      prevStatusRef.current = step.status
      setIconBumpKey((k) => k + 1)
    }
  }, [step.status])

  return (
    <>
      <TapTarget asChild><div
        ref={anchorRef}
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onFocus={hoverHandlers.onFocus}
        onBlur={hoverHandlers.onBlur}
        className={cn(
          'flex cursor-pointer items-start gap-1.5 px-2 py-0.5 text-size-caption leading-relaxed transition-colors',
          step.status === 'in_progress' && 'bg-muted-soft',
          isHighlighted && 'bg-muted-soft ring-1 ring-line-focus',
        )}
        aria-label={stepLabel}
        data-testid={`plan-step-${step.id}`}
        data-plan-step-id={step.id}
      >
        <Icon
          // v13: 加 transition-all + scale 切换动画;key 变化时 React 重新挂载,触发原生 CSS 动画
          key={`icon-${iconBumpKey}`}
          className={cn(
            'mt-0.5 h-3 w-3 shrink-0 transition-all duration-300',
            PLAN_CLS[step.status],
            step.status === 'in_progress' && 'animate-spin',
            // status 切换时短暂放大回弹(在 tailwind 配置中需支持 animate-icon-pop)
            'animate-icon-pop',
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'flex-1 break-all',
                step.status === 'pending' && 'text-muted-foreground/60',
              )}
            >
              {index + 1}. {step.step}
            </span>
            {step.durationMs !== undefined && step.status !== 'pending' && (
              <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground/70">
                {formatDuration(step.durationMs)}
              </span>
            )}
            {step.tokenUsage !== undefined && step.tokenUsage > 0 && (
              <Tooltip content={`${step.tokenUsage} tokens`}>
                <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground/60">
                  {formatTokenCount(step.tokenUsage)}
                </span>
              </Tooltip>
            )}
          </div>
          {step.status === 'in_progress' && step.explanation && (
            <div className="mt-0.5 break-all text-size-badge text-muted-foreground/60">
              {step.explanation}
            </div>
          )}
          {/* Phase 19: 步骤关联工具调用 Checklist(仅 in_progress 时展开,避免长列表) */}
          {step.status === 'in_progress' && checklistItems.length > 0 && (
            <div className="mt-0.5">
              <Checklist items={checklistItems} dense data-testid={`plan-step-tools-${step.id}`} />
              {relatedTools.length > PREVIEW_TOOL_LIMIT && (
                <div className="pl-3 text-size-badge text-muted-foreground/50">
                  {t('moreItems', { n: relatedTools.length - PREVIEW_TOOL_LIMIT })}
                </div>
              )}
            </div>
          )}
        </div>
      </div></TapTarget>
      {visible && content !== null && (
        <HoverPreviewCard
          visible={visible}
          position={position}
          content={content}
          data-testid={`hover-preview-${step.id}`}
        />
      )}
    </>
  )
})

interface AgentTaskPlanListProps {
  planSteps: PlanStep[]
  planStepLinkMap: Map<string, { messageId: string; preview: string | null }>
  toolsByStep: Map<string, readonly AgentToolCall[]>
  EMPTY_TOOLS: readonly AgentToolCall[]
  isStepHighlighted: (stepId: string, linkedMessageId: string | null) => boolean
  completedCount: number
  isStreaming: boolean
  t: (key: string, values?: Record<string, string | number>) => string
}

/**
 * 计划步骤列表（含进度计数 / 复制计划 / 执行中提示）。
 * 单个步骤的渲染、hover 预览、跳转交互都在 PlanStepItem 内，这里只做列表编排。
 */
export function AgentTaskPlanList(props: AgentTaskPlanListProps) {
  const {
    planSteps,
    planStepLinkMap,
    toolsByStep,
    EMPTY_TOOLS,
    isStepHighlighted,
    completedCount,
    isStreaming,
    t,
  } = props

  return (
    <>
      <div role="list" aria-label={t('planListLabel')}>
        {planSteps.map((step, idx) => {
          const link = planStepLinkMap.get(step.id) ?? null
          return (
            <PlanStepItem
              key={step.id}
              step={step}
              index={idx}
              linkedMessageId={link?.messageId ?? null}
              linkedMessagePreview={link?.preview ?? null}
              relatedTools={toolsByStep.get(step.id) ?? EMPTY_TOOLS}
              isHighlighted={isStepHighlighted(step.id, link?.messageId ?? null)}
            />
          )
        })}
      </div>
      <div
        className="mx-2 mt-1.5 flex items-center justify-between text-size-badge text-muted-foreground/60"
        aria-live="polite"
        aria-atomic="true"
      >
        <span className="flex items-center gap-1">
          <span>{t('completedCount', { done: completedCount, total: planSteps.length })}</span>
          <CopyButton
            text={planSteps.map((s, i) => `${i + 1}. [${s.status}] ${s.step}`).join('\n')}
            aria-label={t('copyPlan')}
            data-testid="copy-plan-btn"
          />
        </span>
        {isStreaming && (
          <span className="flex items-center gap-0.5 text-primary" role="status">
            <Loading iconOnly size="md" className="h-2.5 w-2.5" />
            {t('executing')}
          </span>
        )}
      </div>
    </>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠