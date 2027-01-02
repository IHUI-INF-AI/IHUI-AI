// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check, ChevronDown, ChevronRight, ChevronUp, Copy, Eye, EyeOff, Quote, RefreshCw } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { InlineDiffInfo } from '@/components/ai/types'
import type { ChatMessage } from '@/stores/chat'
import { MarkdownStream } from '@/components/ai/markdown-stream'
import { Tooltip } from '@/components/feedback'
import { MessageVersionMenu } from '@/components/chat/message-shared/message-version-menu'
import { MessageFeedbackActions } from '@/components/chat/message-shared/message-feedback-actions'
import { BusinessFormSection } from '@/components/ai/business-form-section'
import { CitationBar } from '@/components/ai/progress-sections/citation-bar'
import { ContextAssemblyBar } from '@/components/ai/injection-bar'
import { RetryNotice } from '@/components/ai/progress-sections/retry-notice'
import { CompressionDivider } from '@/components/ai/progress-sections/compression-divider'
import { FlowMessageNotices } from './chat-flow-message-notices'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { TraceReplay } from '@/components/ai/trace-replay'
import { TurnChangesCard } from '@/components/chat/message-shared/turn-changes-card'
import { MessageFileChips } from '@/components/chat/message-shared/file-chips'
import { MasterAgentLinks } from '@/components/chat/message-shared/master-agent-links'
import { MasterDefinitionLink } from '@/components/chat/message-shared/master-definition-link'
import { UserMessageBody } from '@/components/chat/message-shared/user-message-body'
import { ACTION_BTN_CLASS } from '@/components/chat/message-shared/message-item-parts'
import type { MessageVersionInfo } from '@/lib/message-version-family-index'
import { streamKindIcon } from '@/components/chat/stream/stream-ui'
import { FlowEditAction } from './chat-flow-node-edit'
import { FlowNodeMoreMenu } from './chat-flow-node-more'
import { MessageStyleMenu } from '@/components/chat/message-shared/message-style-menu'
import { messageStyleVars, useAppearanceScopeStore } from '@/stores/appearance-scope'
import { cn } from '@/lib/utils'
import {
  classifyFlowError,
  flowHighlightSegments,
  flowNodeCollapsePreview,
  flowNodeSnippet,
} from './chat-flow-canvas-model'
import type { FlowNode } from './chat-flow-canvas-model'

const KIND_KEY: Record<FlowNode['kind'], string> = {
  user: 'flow.kindUser',
  reasoning: 'flow.kindReasoning',
  tool: 'flow.kindTool',
  output: 'flow.kindOutput',
  pending: 'flow.kindPending',
  error: 'flow.kindError',
}

const ERROR_GUIDE_KEY: Record<
  ReturnType<typeof classifyFlowError>,
  { title: string; hint: string }
> = {
  modelNotConfigured: {
    title: 'flow.errorGuide.modelNotConfigured.title',
    hint: 'flow.errorGuide.modelNotConfigured.hint',
  },
  modelUnavailable: {
    title: 'flow.errorGuide.modelUnavailable.title',
    hint: 'flow.errorGuide.modelUnavailable.hint',
  },
  quota: { title: 'flow.errorGuide.quota.title', hint: 'flow.errorGuide.quota.hint' },
  rateLimited: {
    title: 'flow.errorGuide.rateLimited.title',
    hint: 'flow.errorGuide.rateLimited.hint',
  },
  auth: { title: 'flow.errorGuide.auth.title', hint: 'flow.errorGuide.auth.hint' },
  network: { title: 'flow.errorGuide.network.title', hint: 'flow.errorGuide.network.hint' },
  contextTooLong: {
    title: 'flow.errorGuide.contextTooLong.title',
    hint: 'flow.errorGuide.contextTooLong.hint',
  },
  unknown: { title: 'flow.errorGuide.unknown.title', hint: 'flow.errorGuide.unknown.hint' },
}

/** 输出正文收一档到 14px（仍会乘用户自己的对话字号倍率）——对标 Qoder 的正文观感 */
const FLOW_OUTPUT_BODY_STYLE = { '--text-strong': '14px' } as unknown as React.CSSProperties

/** 底部动作行图标按钮档：与消息流操作栏同源（icon-muted / icon-xs / 16px 图标 / ACTION_BTN_CLASS） */

/** 思考行图标与消息流思考行同源（单一真相源 SEMANTIC_ICON_COMPONENTS） */
const THINKING_ICON = streamKindIcon('thinking')

interface FlowNodeCardProps {
  node: FlowNode
  /** 该节点对应的原始会话消息（动作栏读反馈/收藏/样式等消息级状态用；pending 尾节点无） */
  message?: ChatMessage
  /** 整轮会话是否正在流式（编辑等动作的禁用判据，与经典消息流一致） */
  streaming?: boolean
  /** 是否为该消息的最后一个画布节点（业务表单卡等消息后挂件挂在它上面） */
  isLastOfMessage?: boolean
  copied: boolean
  highlighted?: boolean
  collapsed?: boolean
  collapsible?: boolean
  /** 从目录搜索跳转过来时带上关键词,在卡片顶部标出命中片段 */
  matchQuery?: string
  onToggleCollapse?: (nodeId: string) => void
  onCopy: (node: FlowNode) => void
  onQuote?: (text: string) => void
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  onRetry?: (messageId: string) => void
  /** 版本族位置(缺省 = 不渲染版本切换器) */
  versionInfo?: MessageVersionInfo | undefined
  /** 切换版本族激活版本 */
  onSelectMessageVersion?: ((rootId: string, messageId: string) => void) | undefined
}

/**
 * 画布节点框(2027-01-02 对标 Qoder 整体观感重做):
 *  - 无限画布与本节点流式排布保留(这是我们的容器/形态,比 Qoder 更高级,不动);
 *  - 用户输入 → 浅灰大圆角宽气泡,不再有类型徽章、标题行与时间;
 *  - 思考 → 默认折叠成一行「深度思考 ›」,点开才是浅色圆角框里的正文;
 *  - 输出 → 保留浅色圆角气泡(白底 + 细边 + 轻阴影),不显示徽章、标题行与时间;
 *  - 引用/复制等操作收到底部低对比一行;卡片上下的连接圆点去掉。
 * 工具 / 错误 / 等待三类过程框沿用原形态(不在本次确认清单内),仅去掉连接圆点。
 */
export const FlowNodeCard = React.memo(function FlowNodeCard({
  node,
  message,
  streaming = false,
  isLastOfMessage = false,
  copied,
  highlighted = false,
  collapsed = false,
  collapsible = false,
  matchQuery,
  onToggleCollapse,
  onCopy,
  onQuote,
  onApplyDiff,
  onRejectDiff,
  onRetry,
  versionInfo,
  onSelectMessageVersion,
}: FlowNodeCardProps) {
  const t = useTranslations('chat')
  const ta = useTranslations('a11y')
  const [errorDetailOpen, setErrorDetailOpen] = React.useState(false)
  const errorKind = classifyFlowError(node.text)
  const tc = node.toolCall
  const diffInfo = tc?.diffInfo
  const applyStatus = tc?.applyStatus ?? diffInfo?.applyStatus ?? 'pending'
  const isStreamingNode = Boolean(node.streaming)
  const blockMatch = /-(?:u|c)-(\d+)$/.exec(node.id)
  const blockIndex = blockMatch ? Number(blockMatch[1]) : 0
  const nodeTitle =
    node.kind === 'tool'
      ? node.title || t('flow.titleToolFallback')
      : node.kind === 'user'
        ? blockIndex === 0
          ? t('flow.titleUser')
          : t('flow.titleUserCont', { index: blockIndex + 1 })
        : node.kind === 'reasoning'
          ? t('flow.titleReasoning')
          : node.kind === 'output'
            ? blockIndex === 0
              ? t('flow.titleOutput')
              : t('flow.titleOutputCont', { index: blockIndex + 1 })
            : node.kind === 'error'
              ? t('flow.titleError')
              : t('flow.titlePending')
  const statusLabel = tc
    ? tc.status === 'running'
      ? t('flow.toolRunning')
      : tc.status === 'error' || tc.isError
        ? t('flow.toolFailed')
        : tc.status === 'cancelled'
          ? t('flow.toolCancelled')
          : tc.retryCount && tc.retryCount > 0
            ? t('flow.toolCompletedRetry', { count: tc.retryCount })
            : t('flow.toolCompleted')
    : ''

  const isReasoning = node.kind === 'reasoning'
  const isUser = node.kind === 'user'
  const isOutput = node.kind === 'output'

  // P1B-4 消息样式覆盖：与经典消息流同一份 appearance-scope 存储 + messageStyleVars CSS 变量
  const messageOverride = useAppearanceScopeStore((s) =>
    isOutput && message ? s.messages[message.id] : undefined,
  )
  const messageVars = React.useMemo(() => messageStyleVars(messageOverride), [messageOverride])
  // P1C：本轮变更卡需要的会话 id（与经典消息流同一 store 选择器）
  const tailChatStore = usePaneChatStore()
  const tailConversationId = tailChatStore((s) => s.conversationId)
  // P1B-5 可见性：与经典「眼睛」同语义——收起为 20 高度裁切预览，点开还原
  const [contentVisible, setContentVisible] = React.useState(true)

  /** 搜索命中片段条（各类卡片共用） */
  const matchBlock =
    matchQuery?.trim() && node.text ? (
      <div
        data-testid={`flow-node-match-${node.id}`}
        className="mt-1.5 flex items-start gap-1.5 rounded-md border border-line-divider bg-background px-2 py-1 text-size-caption leading-relaxed"
      >
        <span className="shrink-0 font-medium text-muted-foreground">{t('flow.searchHit')}</span>
        <span className="min-w-0 break-words text-foreground">
          {flowHighlightSegments(flowNodeSnippet(node, matchQuery, 80), matchQuery).map(
            (segment, segmentIndex) =>
              segment.match ? (
                <mark
                  key={`node-match-${segmentIndex}`}
                  className="rounded-xs bg-secondary px-0.5 font-semibold text-foreground"
                >
                  {segment.text}
                </mark>
              ) : (
                <React.Fragment key={`node-match-text-${segmentIndex}`}>
                  {segment.text}
                </React.Fragment>
              ),
          )}
        </span>
      </div>
    ) : null

  /** 底部图标动作行（输入 / 思考 / 输出三类卡片共用；与消息流操作栏同形：图标 + 悬浮提示） */
  const actionRow = node.text ? (
    <div
      className="mt-1.5 flex flex-wrap items-center gap-1 text-muted-foreground"
      data-flow-no-pan
    >
      {versionInfo && onSelectMessageVersion && node.messageId && (
        <MessageVersionMenu
          versions={versionInfo.entries}
          activeId={node.messageId}
          onSelect={(id) => onSelectMessageVersion(versionInfo.rootId, id)}
        />
      )}
      {!isReasoning && collapsible && onToggleCollapse && (
        <Tooltip content={collapsed ? ta('expand') : ta('collapse')} side="top">
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            className={ACTION_BTN_CLASS}
            aria-label={collapsed ? ta('expand') : ta('collapse')}
            aria-expanded={!collapsed}
            onClick={() => onToggleCollapse(node.id)}
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" aria-hidden />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden />
            )}
          </Button>
        </Tooltip>
      )}
      {isOutput && onRetry && node.messageId && (
        <Tooltip content={t('message.regenerate')} side="top">
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            className={ACTION_BTN_CLASS}
            data-testid={`flow-node-regenerate-${node.id}`}
            aria-label={t('message.regenerate')}
            onClick={() => onRetry(node.messageId as string)}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
          </Button>
        </Tooltip>
      )}
      {onQuote && (
        <Tooltip content={t('flow.quote')} side="top">
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            className={ACTION_BTN_CLASS}
            aria-label={t('flow.quoteAria')}
            onClick={() => onQuote(node.text)}
          >
            <Quote className="h-4 w-4" aria-hidden />
          </Button>
        </Tooltip>
      )}
      {/* 编辑：用户消息走经典消息流同一套 useMessageItemActions + MessageEditDialog（P1B-2） */}
      {isUser && message && <FlowEditAction message={message} isStreaming={streaming} />}
      <Tooltip content={copied ? t('flow.copied') : t('copy')} side="top">
        <Button
          type="button"
          size="icon-xs"
          variant="icon-muted"
          className={ACTION_BTN_CLASS}
          aria-label={copied ? t('flow.copied') : t('copy')}
          onClick={() => onCopy(node)}
        >
          {copied ? (
            <Check className="h-4 w-4" aria-hidden />
          ) : (
            <Copy className="h-4 w-4" aria-hidden />
          )}
        </Button>
      </Tooltip>
      {/* 点赞 / 点踩：与消息流同一实现（P1B-1）；流式中与无正文的输出不显示 */}
      {isOutput && node.messageId && message && !isStreamingNode && node.text.trim().length > 0 && (
        <MessageFeedbackActions messageId={node.messageId} initialRating={message.rating ?? null} />
      )}
      {/* 更多菜单：与经典消息流同一份 moreItems（P1B-3） */}
      {message && !isStreamingNode && (
        <FlowNodeMoreMenu
          message={message}
          isUser={isUser}
          isStreaming={streaming}
          menuTestId={`flow-node-more-${node.id}`}
        />
      )}
      {/* 可见性（眼睛）：AI 输出专属，与经典流同语义（P1B-5） */}
      {isOutput && (
        <Tooltip content={contentVisible ? t('message.hideContent') : t('message.showContent')} side="top">
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            className={ACTION_BTN_CLASS}
            data-testid={`flow-node-visibility-${node.id}`}
            aria-label={contentVisible ? t('message.hideContent') : t('message.showContent')}
            onClick={() => setContentVisible((v) => !v)}
          >
            {contentVisible ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
          </Button>
        </Tooltip>
      )}
      {/* 消息样式菜单：同一消息只在首个输出块挂一次（P1B-4） */}
      {message && blockIndex === 0 && <MessageStyleMenu messageId={message.id} />}
    </div>
  ) : null

  // ── 思考框：默认一行「深度思考 ›」,点开才显示浅色圆角框里的正文 ────────────────
  if (isReasoning) {
    return (
      <article
        data-flow-node={node.id}
        data-flow-node-kind={node.kind}
        data-flow-highlighted={highlighted ? '1' : undefined}
        data-flow-collapsed={collapsed ? '1' : undefined}
        className={cn(
          'relative mx-auto w-[92%] animate-in cursor-auto px-1 text-foreground transition-colors fade-in-0 slide-in-from-bottom-1 duration-200',
          highlighted && 'rounded-xl ring-1 ring-line-selected',
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="auto"
          aria-expanded={!collapsed}
          data-flow-no-pan
          className="flex items-center justify-start gap-1.5 rounded-md py-0.5 text-size-caption font-normal text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-line-focus"
          onClick={() => onToggleCollapse?.(node.id)}
        >
          <THINKING_ICON className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{t('flow.thinkingLabel')}</span>
          {isStreamingNode && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" aria-hidden />
          )}
          <ChevronRight
            className={cn('h-3.5 w-3.5 shrink-0 transition-transform', !collapsed && 'rotate-90')}
            aria-hidden
          />
        </Button>
        {!collapsed && node.text && (
          <>
            <div className="mt-1.5 rounded-2xl bg-muted-soft px-3.5 py-3">
              <div
                data-flow-selectable="true"
                data-flow-scroll="true"
                className="max-h-60 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words text-size-caption leading-relaxed text-muted-foreground"
              >
                {node.text}
              </div>
              {matchBlock}
            </div>
            {actionRow}
          </>
        )}
      </article>
    )
  }

  // ── 输入框 / 输出框：去徽章、去标题行;输入=浅灰气泡,输出=白底细边圆角气泡 ──────
  if (isUser || isOutput) {
    return (
      <article
        data-flow-node={node.id}
        data-flow-node-kind={node.kind}
        data-flow-highlighted={highlighted ? '1' : undefined}
        data-flow-collapsed={collapsed ? '1' : undefined}
        style={messageVars}
        className={cn(
          'relative mx-auto w-[92%] animate-in cursor-auto rounded-2xl text-foreground transition-colors fade-in-0 slide-in-from-bottom-1 duration-200',
          isUser && 'bg-muted-soft px-4 py-3',
          isOutput && 'border border-line-container bg-card px-4 py-3 shadow-elevation-sm',
          isOutput && isStreamingNode && 'border-line-selected',
          highlighted && 'ring-1 ring-line-selected',
        )}
      >
        {isOutput && message && blockIndex === 0 && message.compaction ? (
          <CompressionDivider compaction={message.compaction} />
        ) : null}
        {matchBlock}
        {collapsed && node.text ? (
          <div
            data-flow-selectable="true"
            className="line-clamp-6 cursor-text select-text whitespace-pre-wrap break-words text-body leading-relaxed"
          >
            {flowNodeCollapsePreview(node.text)}
          </div>
        ) : isOutput ? (
          <div
            data-flow-selectable="true"
            className={cn(
              'cursor-text select-text text-body leading-relaxed',
              !contentVisible && 'max-h-20 overflow-hidden',
            )}
            style={FLOW_OUTPUT_BODY_STYLE}
          >
            <MarkdownStream content={node.text} isStreaming={isStreamingNode} />
          </div>
        ) : (
          <div
            data-flow-selectable="true"
            className="cursor-text select-text whitespace-pre-wrap break-words text-body leading-relaxed"
          >
            {node.text ? (
              <UserMessageBody
                content={node.text}
                secretMaskLabels={{ show: t('secretMaskShow'), hide: t('secretMaskHide') }}
              />
            ) : (
              t('flow.emptyInput')
            )}
          </div>
        )}
        {isOutput && isStreamingNode && (
          <div className="mt-1.5 inline-flex items-center gap-1.5 text-size-caption text-muted-foreground">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" aria-hidden />
            {t('flow.streamingOutput')}
          </div>
        )}
        {actionRow}
        {/* P1C：引用来源条 / 上下文组装条 / 重试提示（与经典消息流同一批组件、同一份消息字段） */}
        {isOutput && message ? (
          <div className="mt-1.5 space-y-1.5">
            {message.citations && message.citations.length > 0 ? (
              <CitationBar citations={message.citations} />
            ) : null}
            {message.injections ? <ContextAssemblyBar injections={message.injections} /> : null}
            {message.retryNotice ? <RetryNotice notice={message.retryNotice} /> : null}
          </div>
        ) : null}
        {/* P1C-2 业务表单卡：无请求时组件自身返回 null 不占位（与经典消息流同一挂载语义） */}
        {isOutput && message && isLastOfMessage ? (
          <>
            <BusinessFormSection messageId={message.id} className="mt-2" />
            <FlowMessageNotices message={message} />
            {/* P1C：流结束后——执行轨迹回放、本轮变更卡、文件变更 chips、智能体链接（与经典流同序同组件） */}
            {!streaming ? (
              <div className="mt-2 space-y-1.5">
                {message.toolCalls && message.toolCalls.length >= 2 ? (
                  <TraceReplay toolCalls={message.toolCalls} />
                ) : null}
                <TurnChangesCard message={message} conversationId={tailConversationId} />
                <MessageFileChips toolCalls={message.toolCalls} />
                <MasterAgentLinks toolCalls={message.toolCalls} />
                <MasterDefinitionLink toolCalls={message.toolCalls} labelNamespace="quickKey" />
              </div>
            ) : null}
          </>
        ) : null}
      </article>
    )
  }

  // ── 工具 / 错误 / 等待：沿用原过程框形态,仅去掉卡片上下的连接圆点 ───────────
  return (
    <article
      data-flow-node={node.id}
      data-flow-node-kind={node.kind}
      data-flow-highlighted={highlighted ? '1' : undefined}
      data-flow-collapsed={collapsed ? '1' : undefined}
      className={cn(
        'relative mx-auto w-[92%] animate-in cursor-auto rounded-xl border border-line-container px-4 py-3 text-foreground shadow-elevation-sm transition-colors fade-in-0 slide-in-from-bottom-1 duration-200',
        node.kind === 'tool' && 'border-line-container bg-card',
        node.kind === 'error' && 'border-line-danger bg-card',
        node.kind === 'pending' && 'border-dashed border-line-container-strong bg-card',
        highlighted && 'border-line-selected shadow-elevation-md',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'shrink-0 rounded-xs px-1.5 py-0.5 text-size-badge font-medium',
              node.kind === 'tool' && 'bg-accent text-accent-foreground',
              node.kind === 'error' && 'bg-danger text-danger-foreground',
              node.kind === 'pending' && 'bg-muted text-muted-foreground',
            )}
          >
            {t(KIND_KEY[node.kind])}
          </span>
          <span className="min-w-0 truncate text-label font-medium">{nodeTitle}</span>
          {isStreamingNode && (
            <span className="inline-flex shrink-0 items-center gap-1 text-size-caption text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              {node.kind === 'tool' ? t('flow.running') : t('flow.streamingOutput')}
            </span>
          )}
          {node.time && (
            <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
              {node.time}
            </span>
          )}
        </div>
        {node.text && (
          <div className="flex shrink-0 items-center gap-0.5">
            {collapsible && onToggleCollapse && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                aria-label={collapsed ? ta('expand') : ta('collapse')}
                aria-expanded={!collapsed}
                onClick={() => onToggleCollapse(node.id)}
              >
                {collapsed ? ta('expand') : ta('collapse')}
              </Button>
            )}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="shrink-0"
              onClick={() => onCopy(node)}
            >
              {copied ? t('flow.copied') : t('copy')}
            </Button>
          </div>
        )}
      </div>

      {matchBlock}

      {node.kind === 'pending' && (
        <div className="mt-2 flex items-center gap-2 text-size-caption text-muted-foreground">
          <span className="inline-flex gap-1">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground" />
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground"
              style={{ animationDelay: '150ms' }}
            />
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground"
              style={{ animationDelay: '300ms' }}
            />
          </span>
          {t('flow.pendingHint')}
        </div>
      )}

      {collapsed && node.text && (
        <div
          data-flow-selectable="true"
          className={cn(
            'mt-2 cursor-text select-text whitespace-pre-wrap break-words line-clamp-6',
            node.kind === 'error' && 'text-size-caption text-danger',
            node.kind !== 'error' && 'text-body leading-relaxed',
          )}
        >
          {flowNodeCollapsePreview(node.text)}
        </div>
      )}

      {!collapsed && node.kind === 'tool' && tc && (
        <div className="mt-2 space-y-1.5" data-flow-selectable="true">
          <div className="flex flex-wrap items-center gap-1.5 text-size-caption text-muted-foreground">
            <span
              className={cn(
                'rounded-xs px-1.5 py-0.5 text-size-badge',
                tc.status === 'running' && 'bg-muted text-muted-foreground',
                tc.status === 'success' && !tc.isError && 'bg-accent text-accent-foreground',
                (tc.status === 'error' || tc.isError) && 'bg-danger text-danger-foreground',
                tc.status === 'cancelled' && 'bg-muted text-muted-foreground',
              )}
            >
              {statusLabel}
            </span>
            {typeof tc.durationMs === 'number' && tc.durationMs >= 0 && (
              <span className="tabular-nums">{Math.round(tc.durationMs)} ms</span>
            )}
          </div>
          {node.text && (
            <pre
              data-flow-scroll="true"
              className="max-h-36 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-line-divider bg-background p-2 font-mono text-size-caption text-muted-foreground"
            >
              {node.text}
            </pre>
          )}
          {diffInfo && node.messageId && (
            <div className="flex flex-wrap items-center gap-1.5" data-flow-no-pan>
              <span className="min-w-0 truncate text-size-caption text-muted-foreground">
                {t('flow.modifiedFile', { file: diffInfo.file_path || t('flow.codeFile') })}
              </span>
              {applyStatus === 'applied' ? (
                <span className="text-size-caption text-primary">{t('flow.applied')}</span>
              ) : applyStatus === 'rejected' ? (
                <span className="text-size-caption text-muted-foreground">
                  {t('flow.rejected')}
                </span>
              ) : (
                <>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void onApplyDiff?.(node.messageId ?? '', tc.id, diffInfo)}
                  >
                    {t('flow.applyChanges')}
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => onRejectDiff?.(node.messageId ?? '', tc.id)}
                  >
                    {t('flow.reject')}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {!collapsed && node.kind === 'error' && (
        <div className="mt-2 space-y-1.5" data-flow-selectable="true">
          <div className="text-body font-medium leading-snug text-danger">
            {t(ERROR_GUIDE_KEY[errorKind].title)}
          </div>
          <div className="text-size-caption leading-relaxed text-muted-foreground">
            {t(ERROR_GUIDE_KEY[errorKind].hint)}
          </div>
          {onRetry && node.messageId && (
            <div data-flow-no-pan>
              <Button
                type="button"
                size="xs"
                variant="default"
                data-testid={`flow-node-error-retry-${node.id}`}
                onClick={() => onRetry(node.messageId as string)}
              >
                {t('retry')}
              </Button>
            </div>
          )}
          {node.text && (
            <div data-flow-no-pan>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                data-testid={`flow-node-error-detail-${node.id}`}
                aria-expanded={errorDetailOpen}
                onClick={() => setErrorDetailOpen((open) => !open)}
              >
                {errorDetailOpen ? t('flow.errorHideDetail') : t('flow.errorShowDetail')}
              </Button>
              {errorDetailOpen && (
                <pre
                  data-flow-scroll="true"
                  data-testid={`flow-node-error-raw-${node.id}`}
                  className="mt-1 max-h-40 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-line-divider bg-background p-2 font-mono text-size-caption text-muted-foreground"
                >
                  {node.text}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  )
})
