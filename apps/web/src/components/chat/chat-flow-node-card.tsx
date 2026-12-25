// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { InlineDiffInfo } from '@/components/ai/types'
import { MarkdownStream } from '@/components/ai/markdown-stream'
import { MessageVersionMenu } from '@/components/chat/message-list/message-version-menu'
import type { MessageVersionInfo } from '@/lib/message-version-family-index'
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

interface FlowNodeCardProps {
  node: FlowNode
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

export const FlowNodeCard = React.memo(function FlowNodeCard({
  node,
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

  return (
    <article
      data-flow-node={node.id}
      data-flow-node-kind={node.kind}
      data-flow-highlighted={highlighted ? '1' : undefined}
      data-flow-collapsed={collapsed ? '1' : undefined}
      className={cn(
        'relative mx-auto w-[92%] animate-in cursor-auto rounded-xl border border-line-container px-4 py-3 text-foreground shadow-elevation-sm transition-colors fade-in-0 slide-in-from-bottom-1 duration-200',
        node.kind === 'user' && 'border-line-container-strong bg-muted',
        node.kind === 'reasoning' && 'border-line-container bg-muted',
        node.kind === 'tool' && 'border-line-container bg-card',
        node.kind === 'output' && 'border-line-container bg-card',
        node.kind === 'error' && 'border-line-danger bg-card',
        node.kind === 'pending' && 'border-dashed border-line-container-strong bg-card',
        isStreamingNode && node.kind === 'output' && 'border-line-selected',
        highlighted && 'border-line-selected shadow-elevation-md',
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-line-container-strong bg-background"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-line-container-strong bg-background"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'shrink-0 rounded-xs px-1.5 py-0.5 text-size-badge font-medium',
              node.kind === 'user' && 'bg-foreground text-background',
              node.kind === 'reasoning' && 'bg-background text-muted-foreground',
              node.kind === 'tool' && 'bg-accent text-accent-foreground',
              node.kind === 'output' && 'bg-muted text-foreground',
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
            {versionInfo && onSelectMessageVersion && node.messageId && (
              <MessageVersionMenu
                versions={versionInfo.entries}
                activeId={node.messageId}
                onSelect={(id) => onSelectMessageVersion(versionInfo.rootId, id)}
              />
            )}
            {collapsible && onToggleCollapse && (
              <Button
                type="button"
                size="2xs"
                variant="ghost"
                aria-label={collapsed ? ta('expand') : ta('collapse')}
                aria-expanded={!collapsed}
                onClick={() => onToggleCollapse(node.id)}
              >
                {collapsed ? ta('expand') : ta('collapse')}
              </Button>
            )}
            {node.kind === 'output' && onRetry && node.messageId && (
              <Button
                type="button"
                size="2xs"
                variant="ghost"
                className="shrink-0"
                data-testid={`flow-node-regenerate-${node.id}`}
                onClick={() => onRetry(node.messageId as string)}
              >
                {t('message.regenerate')}
              </Button>
            )}
            {onQuote &&
              (node.kind === 'user' || node.kind === 'output' || node.kind === 'reasoning') && (
                <Button
                  type="button"
                  size="2xs"
                  variant="ghost"
                  aria-label={t('flow.quoteAria')}
                  onClick={() => onQuote(node.text)}
                >
                  {t('flow.quote')}
                </Button>
              )}
            <Button
              type="button"
              size="2xs"
              variant="ghost"
              className="shrink-0"
              onClick={() => onCopy(node)}
            >
              {copied ? t('flow.copied') : t('copy')}
            </Button>
          </div>
        )}
      </div>

      {matchQuery?.trim() && node.text && (
        <div
          data-testid={`flow-node-match-${node.id}`}
          className="mt-2 flex items-start gap-1.5 rounded-md border border-line-divider bg-background px-2 py-1 text-size-caption leading-relaxed"
        >
          <span className="shrink-0 font-medium text-muted-foreground">{t('flow.searchHit')}</span>
          <span className="min-w-0 break-words text-foreground">
            {flowHighlightSegments(flowNodeSnippet(node, matchQuery, 80), matchQuery).map(
              (segment, segmentIndex) =>
                segment.match ? (
                  <mark
                    key={`node-match-${segmentIndex}`}
                    className="rounded-sm bg-secondary px-0.5 font-semibold text-foreground"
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
      )}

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
            node.kind === 'reasoning' && 'text-size-caption leading-relaxed text-muted-foreground',
            node.kind === 'error' && 'text-size-caption text-danger',
            node.kind !== 'reasoning' && node.kind !== 'error' && 'text-body leading-relaxed',
          )}
        >
          {flowNodeCollapsePreview(node.text)}
        </div>
      )}

      {!collapsed && node.kind === 'reasoning' && node.text && (
        <div
          data-flow-selectable="true"
          data-flow-scroll="true"
          className="mt-2 max-h-36 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words text-size-caption leading-relaxed text-muted-foreground"
        >
          {node.text}
        </div>
      )}

      {!collapsed && node.kind === 'user' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text whitespace-pre-wrap break-words text-body leading-relaxed"
        >
          {node.text || t('flow.emptyInput')}
        </div>
      )}

      {node.kind === 'tool' && tc && (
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
                    size="2xs"
                    variant="outline"
                    onClick={() => void onApplyDiff?.(node.messageId ?? '', tc.id, diffInfo)}
                  >
                    {t('flow.applyChanges')}
                  </Button>
                  <Button
                    type="button"
                    size="2xs"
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

      {!collapsed && node.kind === 'output' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text text-body leading-relaxed"
        >
          <MarkdownStream content={node.text} isStreaming={isStreamingNode} />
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
                size="2xs"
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
                size="2xs"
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
