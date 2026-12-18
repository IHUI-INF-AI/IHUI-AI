// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatFlowCanvas — 对话「流式无限画布」渲染器(2026-12-17 立)。
 *
 * 把一条会话从「一列死消息」改造成一张可平移/缩放的无限画布:
 *  - 用户每次输入 = 一个输入框节点;
 *  - 助手思考、每个工具调用、每段输出各自成框,沿中轴自上而下排布;
 *  - 流式期间随着内容增长不断追加新框,最后一个框内文字实时刷新;
 *  - 自动跟随最新输出(用户手动平移/缩放后暂停跟随,可点「跟随最新」恢复);
 *  - 画布底层为点阵网格,支持滚轮平移、Ctrl/⌘ + 滚轮缩放、拖拽平移、双击适应。
 *
 * 本组件只消费消息数据与选中回调,不持有会话状态;发送/停止仍由宿主
 * (AISidePanel 的 MessageInput 或画布对话节点内的输入框)负责。
 */
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import type { ChatMessage, ToolCall } from '@/stores/chat'
import type { InlineDiffInfo } from '@/components/ai/types'
import { MarkdownStream } from '@/components/ai/markdown-stream'
import { EmptyState } from '@/components/chat/message-list/EmptyState'
import { cn } from '@/lib/utils'

const WORLD_MAX_WIDTH = 760
const WORLD_MIN_WIDTH = 300
const FLOW_BLOCK_SOFT_LIMIT = 140
const FLOW_VISIBLE_STEP = 80
const MIN_SCALE = 0.4
const MAX_SCALE = 1.8

type FlowNodeKind = 'user' | 'reasoning' | 'tool' | 'output' | 'pending' | 'error'

interface FlowNode {
  id: string
  kind: FlowNodeKind
  title: string
  text: string
  time: string
  streaming?: boolean
  messageId?: string
  toolCall?: ToolCall
}

interface FlowTransform {
  x: number
  y: number
  scale: number
}

export interface ChatFlowCanvasProps {
  messages: ChatMessage[]
  isStreaming: boolean
  className?: string
  /** 嵌入无限画布节点等窄容器时使用:空态更紧凑、工具栏更克制 */
  compact?: boolean
  /** 会话标识:用于切换会话时重置画布视图(不传则退回首条消息 id) */
  conversationKey?: string
  isLoading?: boolean
  loadingLabel?: string
  emptyTitle?: string
  emptyHint?: string
  emptyExtra?: React.ReactNode
  emptyKind?: 'welcome' | 'anchor-unresolved'
  onTemplateSelect?: (content: string) => void
  hasMoreHistory?: boolean
  loadingMoreHistory?: boolean
  onLoadMoreHistory?: () => void
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  /** 把某个节点框里的文字引用回输入框(由宿主写入草稿) */
  onQuote?: (text: string) => void
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

let clockFormatter: Intl.DateTimeFormat | null = null

function formatClock(createdAt: number | undefined): string {
  if (!createdAt || !Number.isFinite(createdAt)) return ''
  try {
    // 性能:此前每条消息每次流式增量都新建一个 Intl.DateTimeFormat(慢且分配对象),
    // 全画布共用一个即可 —— 时分格式与入参无关。
    clockFormatter ??= new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' })
    return clockFormatter.format(createdAt)
  } catch {
    return ''
  }
}

/**
 * 把一段文本拆成多个「输出框」:
 *  - 先按空行分段(围栏代码块内部不拆);
 *  - 长段落再按句子边界切成不超过 FLOW_BLOCK_SOFT_LIMIT 的块,
 *    流式增长时切点稳定,已出现的框不会跳字。
 */
export function splitFlowContentBlocks(raw: string): string[] {
  const normalized = String(raw ?? '').replace(/\r\n?/g, '\n')
  if (!normalized.trim()) return []

  const lines = normalized.split('\n')
  const paragraphs: string[] = []
  let buffer: string[] = []
  let inFence = false

  const flush = () => {
    const text = buffer.join('\n').trim()
    if (text) paragraphs.push(text)
    buffer = []
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      buffer.push(line)
      continue
    }
    if (!inFence && line.trim() === '') {
      flush()
      continue
    }
    buffer.push(line)
  }
  flush()

  const blocks: string[] = []
  for (const paragraph of paragraphs) {
    if (paragraph.includes('```') || paragraph.length <= FLOW_BLOCK_SOFT_LIMIT) {
      blocks.push(paragraph)
      continue
    }
    let rest = paragraph
    while (rest.length > FLOW_BLOCK_SOFT_LIMIT) {
      const slice = rest.slice(0, FLOW_BLOCK_SOFT_LIMIT)
      let cut = -1
      const floor = Math.floor(FLOW_BLOCK_SOFT_LIMIT * 0.45)
      for (let i = slice.length - 1; i >= floor; i -= 1) {
        if (/[。！？.!?；;\n]/.test(slice[i] ?? '')) {
          cut = i + 1
          break
        }
      }
      if (cut <= 0) cut = FLOW_BLOCK_SOFT_LIMIT
      blocks.push(rest.slice(0, cut).trim())
      rest = rest.slice(cut).trimStart()
    }
    if (rest.trim()) blocks.push(rest.trim())
  }
  return blocks.filter(Boolean)
}

function safePreview(value: unknown, maxLength = 320): string {
  if (value === null || value === undefined) return ''
  let text: string
  if (typeof value === 'string') {
    text = value
  } else {
    try {
      text = JSON.stringify(value, null, 2)
    } catch {
      text = String(value)
    }
  }
  if (!text) return ''
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

type FlowTranslator = (key: string, values?: Record<string, string | number>) => string

function toolStatusLabel(tc: ToolCall, translate: FlowTranslator): string {
  if (tc.status === 'running') return translate('running')
  if (tc.status === 'error' || tc.isError) return translate('failed')
  if (tc.status === 'cancelled') return translate('cancelled')
  return tc.retryCount && tc.retryCount > 0
    ? translate('doneRetry', { count: tc.retryCount })
    : translate('done')
}

export interface FlowBuildCache {
  byMessageId: Map<string, { message: ChatMessage; streaming: boolean; nodes: FlowNode[] }>
  tail?: FlowNode
}

function sameFlowNode(a: FlowNode, b: FlowNode): boolean {
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.title === b.title &&
    a.text === b.text &&
    a.time === b.time &&
    a.streaming === b.streaming &&
    a.messageId === b.messageId &&
    a.toolCall === b.toolCall
  )
}

function reuseFlowNodes(next: FlowNode[], previous: FlowNode[] | undefined): FlowNode[] {
  if (!previous || previous.length === 0) return next
  const byId = new Map(previous.map((node) => [node.id, node]))
  return next.map((node) => {
    const old = byId.get(node.id)
    return old && sameFlowNode(old, node) ? old : node
  })
}

/**
 * 消息 → 节点框。
 *
 * 性能(2026-12-17 对标 Chrome · 流式增量只重渲染最后一块):
 * - 传入 `cache` 时,未变化的消息/输出块直接复用上一帧的 FlowNode 对象引用 ——
 *   `FlowNodeCard` 是 React.memo,node 引用不变就整棵 Markdown 子树跳过重渲染;
 * - 同一条正在流式的消息也会按 id 复用未变化的输出块,每帧只让正在增长的最后一块重解析;
 * - 不传 cache 时行为与原纯函数完全一致(测试与外部调用不受影响)。
 */
export function buildFlowNodes(
  messages: ChatMessage[],
  isStreaming: boolean,
  cache?: FlowBuildCache,
  translate?: FlowTranslator,
): FlowNode[] {
  const tr: FlowTranslator = translate ?? ((key) => key)
  const nodes: FlowNode[] = []
  const lastIndex = messages.length - 1
  const activeIds = cache ? new Set<string>() : null

  messages.forEach((message, messageIndex) => {
    const baseId = message.id || `${message.role}-${messageIndex}`
    const isStreamingThis =
      isStreaming && messageIndex === lastIndex && message.role === 'assistant'
    activeIds?.add(baseId)

    const cached = cache?.byMessageId.get(baseId)
    if (cached && cached.message === message && cached.streaming === isStreamingThis) {
      nodes.push(...cached.nodes)
      return
    }

    const time = formatClock(message.createdAt)
    const messageNodes: FlowNode[] = []

    if (message.role === 'user') {
      const inputBlocks = splitFlowContentBlocks(String(message.content ?? ''))
      if (inputBlocks.length === 0) {
        messageNodes.push({
          id: `${baseId}-u-0`,
          kind: 'user',
          title: tr('you'),
          text: '',
          time,
          messageId: message.id,
        })
      } else {
        inputBlocks.forEach((block, blockIndex) => {
          messageNodes.push({
            id: `${baseId}-u-${blockIndex}`,
            kind: 'user',
            title: blockIndex === 0 ? tr('you') : tr('youCont', { index: blockIndex + 1 }),
            text: block,
            time,
            messageId: message.id,
          })
        })
      }
    } else if (message.role !== 'system') {
      const reasoning = typeof message.reasoning === 'string' ? message.reasoning.trim() : ''
      if (reasoning) {
        messageNodes.push({
          id: `${baseId}-r`,
          kind: 'reasoning',
          title: tr('reasoningTitle'),
          text: reasoning,
          time,
          streaming:
            isStreamingThis &&
            !String(message.content ?? '').trim() &&
            !(message.toolCalls && message.toolCalls.length > 0),
          messageId: message.id,
        })
      }

      for (let toolIndex = 0; toolIndex < (message.toolCalls?.length ?? 0); toolIndex += 1) {
        const toolCall = message.toolCalls?.[toolIndex]
        if (!toolCall) continue
        const argsText = safePreview(toolCall.partialArgs ?? toolCall.args)
        const resultText = safePreview(toolCall.result)
        const detailParts: string[] = []
        if (argsText) detailParts.push(`${tr('argsLabel')}\n${argsText}`)
        if (resultText) detailParts.push(`${tr('resultLabel')}\n${resultText}`)
        if (toolCall.partialDiff) detailParts.push(`${tr('diffPreviewLabel')}\n${toolCall.partialDiff}`)
        messageNodes.push({
          id: `${baseId}-t-${toolCall.id || toolIndex}`,
          kind: 'tool',
          title: toolCall.toolName || tr('toolCall'),
          text: detailParts.join('\n\n'),
          time,
          streaming: toolCall.status === 'running',
          messageId: message.id,
          toolCall,
        })
      }

      const content = typeof message.content === 'string' ? message.content : ''
      const contentBlocks = splitFlowContentBlocks(content)
      if (contentBlocks.length > 0) {
        contentBlocks.forEach((block, blockIndex) => {
          const isLastBlock = blockIndex === contentBlocks.length - 1
          messageNodes.push({
            id: `${baseId}-c-${blockIndex}`,
            kind: 'output',
            title: blockIndex === 0 ? tr('aiOutput') : tr('aiOutputCont', { index: blockIndex + 1 }),
            text: block,
            time,
            streaming: isStreamingThis && isLastBlock && message.streamCompleted !== true,
            messageId: message.id,
          })
        })
      }

      if (message.error) {
        messageNodes.push({
          id: `${baseId}-e`,
          kind: 'error',
          title: tr('errorTitle'),
          text: String(message.error),
          time,
          messageId: message.id,
        })
      }

      if (isStreamingThis && contentBlocks.length === 0 && !reasoning) {
        const hasRunningTool = Boolean(message.toolCalls?.some((tc) => tc.status === 'running'))
        if (!hasRunningTool) {
          messageNodes.push({
            id: `${baseId}-pending`,
            kind: 'pending',
            title: tr('aiThinking'),
            text: '',
            time,
            streaming: true,
            messageId: message.id,
          })
        }
      }
    }

    const stableNodes = reuseFlowNodes(messageNodes, cached?.nodes)
    if (cache) {
      cache.byMessageId.set(baseId, { message, streaming: isStreamingThis, nodes: stableNodes })
    }
    nodes.push(...stableNodes)
  })

  if (cache && activeIds) {
    for (const key of cache.byMessageId.keys()) {
      if (!activeIds.has(key)) cache.byMessageId.delete(key)
    }
  }

  if (isStreaming && !nodes.some((node) => node.streaming)) {
    const nextTail: FlowNode = {
      id: `pending-tail-${messages.length}`,
      kind: 'pending',
      title: tr('aiThinking'),
      text: '',
      time: '',
      streaming: true,
    }
    const prevTail = cache?.tail
    const tail = prevTail && sameFlowNode(prevTail, nextTail) ? prevTail : nextTail
    if (cache) cache.tail = tail
    nodes.push(tail)
  } else if (cache) {
    cache.tail = undefined
  }

  return nodes
}

const KIND_LABEL_KEYS: Record<FlowNodeKind, string> = {
  user: 'kindInput',
  reasoning: 'kindReasoning',
  tool: 'kindTool',
  output: 'kindOutput',
  pending: 'kindPending',
  error: 'kindError',
}

function flowNodeExcerpt(node: FlowNode): string {
  const flat = node.text.replace(/\s+/g, ' ').trim()
  if (!flat) return node.title
  return flat.length > 36 ? `${flat.slice(0, 36)}…` : flat
}

interface FlowNodeCardProps {
  node: FlowNode
  copied: boolean
  highlighted?: boolean
  onCopy: (node: FlowNode) => void
  onQuote?: (text: string) => void
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
}

const FlowNodeCard = React.memo(function FlowNodeCard({
  node,
  copied,
  highlighted = false,
  onCopy,
  onQuote,
  onApplyDiff,
  onRejectDiff,
}: FlowNodeCardProps) {
  const t = useTranslations('chatFlow')
  const tc = node.toolCall
  const diffInfo = tc?.diffInfo
  const applyStatus = tc?.applyStatus ?? diffInfo?.applyStatus ?? 'pending'
  const isStreamingNode = Boolean(node.streaming)

  return (
    <article
      data-flow-node={node.id}
      data-flow-node-kind={node.kind}
      data-flow-highlighted={highlighted ? '1' : undefined}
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
            {t(KIND_LABEL_KEYS[node.kind])}
          </span>
          <span className="min-w-0 truncate text-label font-medium">{node.title}</span>
          {isStreamingNode && (
            <span className="inline-flex shrink-0 items-center gap-1 text-size-caption text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              {node.kind === 'tool' ? t('running') : t('streamingOutput')}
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
            {onQuote &&
              (node.kind === 'user' || node.kind === 'output' || node.kind === 'reasoning') && (
                <Button
                  type="button"
                  size="2xs"
                  variant="ghost"
                  aria-label={t('quoteAria')}
                  onClick={() => onQuote(node.text)}
                >
                  {t('quote')}
                </Button>
              )}
            <Button
              type="button"
              size="2xs"
              variant="ghost"
              className="shrink-0"
              onClick={() => onCopy(node)}
            >
              {copied ? t('copied') : t('copy')}
            </Button>
          </div>
        )}
      </div>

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
          {t('pendingHint')}
        </div>
      )}

      {node.kind === 'reasoning' && node.text && (
        <div
          data-flow-selectable="true"
          data-flow-scroll="true"
          className="mt-2 max-h-36 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words text-size-caption leading-relaxed text-muted-foreground"
        >
          {node.text}
        </div>
      )}

      {node.kind === 'user' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text whitespace-pre-wrap break-words text-body leading-relaxed"
        >
          {node.text || t('emptyInput')}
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
              {toolStatusLabel(tc, t)}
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
                {t('modifiedFile', { name: diffInfo.file_path || t('codeFile') })}
              </span>
              {applyStatus === 'applied' ? (
                <span className="text-size-caption text-primary">{t('applied')}</span>
              ) : applyStatus === 'rejected' ? (
                <span className="text-size-caption text-muted-foreground">{t('rejected')}</span>
              ) : (
                <>
                  <Button
                    type="button"
                    size="2xs"
                    variant="outline"
                    onClick={() => void onApplyDiff?.(node.messageId ?? '', tc.id, diffInfo)}
                  >
                    {t('applyChanges')}
                  </Button>
                  <Button
                    type="button"
                    size="2xs"
                    variant="ghost"
                    onClick={() => onRejectDiff?.(node.messageId ?? '', tc.id)}
                  >
                    {t('reject')}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {node.kind === 'output' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text text-body leading-relaxed"
        >
          <MarkdownStream content={node.text} isStreaming={isStreamingNode} />
        </div>
      )}

      {node.kind === 'error' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text whitespace-pre-wrap break-words text-size-caption text-danger"
        >
          {node.text}
        </div>
      )}
    </article>
  )
})

/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- 自定义无限画布本体需要可聚焦并接收指针/键盘手势,已声明 role="application" 与 aria-label */
export function ChatFlowCanvas({
  messages,
  isStreaming,
  className,
  compact = false,
  conversationKey,
  isLoading,
  loadingLabel,
  emptyTitle,
  emptyHint,
  emptyExtra,
  emptyKind,
  onTemplateSelect,
  hasMoreHistory,
  loadingMoreHistory,
  onLoadMoreHistory,
  onApplyDiff,
  onRejectDiff,
  onQuote,
}: ChatFlowCanvasProps) {
  const t = useTranslations('chat')
  const flowT = useTranslations('chatFlow')
  const tCommon = useTranslations('common')

  const flowCacheRef = React.useRef<FlowBuildCache>({ byMessageId: new Map() })
  const nodes = React.useMemo(
    () => buildFlowNodes(messages, isStreaming, flowCacheRef.current, flowT),
    [messages, isStreaming, flowT],
  )

  const viewportRef = React.useRef<HTMLDivElement | null>(null)
  const worldRef = React.useRef<HTMLDivElement | null>(null)
  const [viewportSize, setViewportSize] = React.useState({ w: 0, h: 0 })
  const viewportSizeRef = React.useRef(viewportSize)
  viewportSizeRef.current = viewportSize
  const worldHeightRef = React.useRef(0)
  const followRafRef = React.useRef<number | null>(null)
  const [transform, setTransform] = React.useState<FlowTransform>({ x: 0, y: 16, scale: 1 })
  const transformRef = React.useRef(transform)
  transformRef.current = transform
  const [follow, setFollow] = React.useState(true)
  const followRef = React.useRef(true)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const copyTimerRef = React.useRef<number | null>(null)
  const [outlineOpen, setOutlineOpen] = React.useState(false)
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null)
  const highlightTimerRef = React.useRef<number | null>(null)

  const resetKey = conversationKey ?? messages[0]?.id ?? ''
  /** 超长会话只铺开最近的窗口,往上可一键展开更早的节点(避免几百个框同时挂载卡顿)。
   * 初始值直接按当前节点数收口 —— 旧写法先挂满全量节点再由 effect 裁到 80,首帧白白大卡一次。 */
  const [visibleFloor, setVisibleFloor] = React.useState(() =>
    Math.max(0, nodes.length - FLOW_VISIBLE_STEP),
  )
  const [floorResetKey, setFloorResetKey] = React.useState(resetKey)
  if (floorResetKey !== resetKey) {
    // 切换会话/首条消息落地:窗口从最新 80 个框重新起算(render 期收敛,避免多渲染一帧全量)
    setFloorResetKey(resetKey)
    setVisibleFloor(Math.max(0, nodes.length - FLOW_VISIBLE_STEP))
  }
  const effectiveFloor = Math.max(0, Math.min(visibleFloor, nodes.length - 1))
  const visibleNodes = effectiveFloor > 0 ? nodes.slice(effectiveFloor) : nodes
  const hiddenNodeCount = effectiveFloor

  const worldWidth =
    viewportSize.w > 0
      ? Math.max(WORLD_MIN_WIDTH, Math.min(WORLD_MAX_WIDTH, viewportSize.w - 16))
      : WORLD_MIN_WIDTH
  const worldWidthRef = React.useRef(worldWidth)
  worldWidthRef.current = worldWidth
  const hasNodes = nodes.length > 0

  /**
   * 把视口滚到最新节点底部(跟随流式输出)。
   * 性能(2026-12-17 对标 Chrome):高度取 ResizeObserver 缓存的 worldHeightRef,
   * 不再每帧读 world.offsetHeight 强制同步布局;视口尺寸取 ref 缓存值。
   */
  const applyFollow = React.useCallback((contentHeight?: number) => {
    if (!followRef.current) return
    const { w: vw, h: vh } = viewportSizeRef.current
    if (vh <= 0 || vw <= 0) return
    const worldW = worldWidthRef.current
    const measured = contentHeight ?? worldHeightRef.current
    setTransform((prev) => {
      const scaledHeight = measured * prev.scale
      const nextY = scaledHeight + 24 > vh ? vh - 24 - scaledHeight : 16
      const nextX = (vw - worldW * prev.scale) / 2
      if (Math.abs(prev.y - nextY) < 0.5 && Math.abs(prev.x - nextX) < 0.5) return prev
      return { ...prev, x: nextX, y: nextY }
    })
  }, [])

  /** 同一个 rAF 内只跟随一次:流式每帧多次内容变更(ResizeObserver / 尺寸 effect)合并成一次写入 */
  const scheduleFollow = React.useCallback(() => {
    if (!followRef.current) return
    if (followRafRef.current !== null) return
    let ran = false
    const id = requestAnimationFrame(() => {
      ran = true
      followRafRef.current = null
      applyFollow()
    })
    if (!ran) followRafRef.current = id
  }, [applyFollow])

  React.useEffect(
    () => () => {
      if (followRafRef.current !== null) cancelAnimationFrame(followRafRef.current)
      followRafRef.current = null
    },
    [],
  )

  // 视口尺寸观测(同值不 setState,避免每次观察回调都触发重渲染)
  React.useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const apply = () => {
      const next = { w: el.clientWidth, h: el.clientHeight }
      viewportSizeRef.current = next
      setViewportSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next))
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [hasNodes])

  // 切换会话或首次出现消息:回到画布顶部并重新开启跟随(窗口已在 render 期按 resetKey 重置)
  const prevResetKeyRef = React.useRef('')
  React.useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return
    prevResetKeyRef.current = resetKey
    followRef.current = true
    setFollow(true)
    setTransform({ x: 0, y: 16, scale: 1 })
    scheduleFollow()
  }, [resetKey, scheduleFollow])

  // 流式开始 → 自动恢复跟随最新
  const prevStreamingRef = React.useRef(isStreaming)
  React.useEffect(() => {
    if (isStreaming && !prevStreamingRef.current) {
      followRef.current = true
      setFollow(true)
    }
    prevStreamingRef.current = isStreaming
  }, [isStreaming])

  // 内容高度变化由 ResizeObserver 驱动跟随:不再每条增量都跑 useLayoutEffect + 读 offsetHeight
  // (那只会在每个 token 上强制一次同步布局,并多排一轮 setState)。
  React.useEffect(() => {
    const world = worldRef.current
    if (!world) return
    worldHeightRef.current = world.offsetHeight
    const ro = new ResizeObserver((entries) => {
      const entry = entries?.[0]
      const borderBox = entry?.borderBoxSize?.[0]
      const height = borderBox ? borderBox.blockSize : entry?.contentRect.height
      if (typeof height === 'number' && height > 0) worldHeightRef.current = height
      scheduleFollow()
    })
    ro.observe(world)
    return () => ro.disconnect()
  }, [hasNodes, scheduleFollow])

  // 视口宽度变化时保持画布水平居中(用户未缩放/拖拽时)
  React.useEffect(() => {
    if (!viewportSize.w) return
    if (!followRef.current) return
    scheduleFollow()
  }, [viewportSize.w, viewportSize.h, worldWidth, scheduleFollow])

  const zoomBy = React.useCallback((factor: number, clientX?: number, clientY?: number) => {
    const viewport = viewportRef.current
    if (!viewport) return
    const rect = viewport.getBoundingClientRect()
    const localX = clientX !== undefined ? clientX - rect.left : rect.width / 2
    const localY = clientY !== undefined ? clientY - rect.top : rect.height / 2
    followRef.current = false
    setFollow(false)
    setTransform((prev) => {
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE)
      if (Math.abs(nextScale - prev.scale) < 0.0001) return prev
      const worldX = (localX - prev.x) / prev.scale
      const worldY = (localY - prev.y) / prev.scale
      return {
        scale: nextScale,
        x: localX - worldX * nextScale,
        y: localY - worldY * nextScale,
      }
    })
  }, [])

  const fitView = React.useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    followRef.current = true
    setFollow(true)
    const vw = viewport.clientWidth
    const worldW = worldWidthRef.current
    setTransform({ scale: 1, x: (vw - worldW) / 2, y: 16 })
    scheduleFollow()
  }, [scheduleFollow])

  /** 恢复自动跟随并滚到最新输出(工具栏、底部悬浮按钮共用) */
  const resumeFollow = React.useCallback(() => {
    followRef.current = true
    setFollow(true)
    scheduleFollow()
  }, [scheduleFollow])

  /** 一键恢复 100% 并保持水平居中(工具栏百分比按钮与快捷键 0 共用) */
  const resetZoom = React.useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    followRef.current = false
    setFollow(false)
    setTransform((prev) => ({
      scale: 1,
      x: (viewport.clientWidth - worldWidthRef.current) / 2,
      y: prev.y,
    }))
  }, [])

  /** 节点目录跳转:把目标框移到视口中央并短暂高亮 */
  const jumpToNode = React.useCallback(
    (nodeId: string) => {
      const world = worldRef.current
      const viewport = viewportRef.current
      if (!world || !viewport) return
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(nodeId)
          : nodeId.replace(/"/g, '\\"')
      const el = world.querySelector<HTMLElement>(`[data-flow-node="${escaped}"]`)
      if (!el) {
        // 目标节点还在折叠的早期窗口里:先展开到它,下一帧再定位
        const index = nodes.findIndex((node) => node.id === nodeId)
        if (index >= 0) {
          setVisibleFloor(index)
          window.setTimeout(() => jumpToNode(nodeId), 80)
        }
        return
      }
      const scale = transformRef.current.scale
      const worldRect = world.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      const relTop = (rect.top - worldRect.top) / scale
      const relHeight = rect.height / scale
      const nextX = (viewport.clientWidth - worldWidthRef.current * scale) / 2
      const nextY = viewport.clientHeight / 2 - (relTop + relHeight / 2) * scale
      followRef.current = false
      setFollow(false)
      setTransform((prev) => ({ ...prev, x: nextX, y: nextY }))
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
      setHighlightedId(nodeId)
      highlightTimerRef.current = window.setTimeout(() => setHighlightedId(null), 1800)
    },
    [nodes],
  )

  /** 画布聚焦时的键盘快捷键:+ / - 缩放、0 重置 100%、F 或 End {flowT('backToLatest')} */
  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        target !== viewportRef.current &&
        target.closest('button,a,input,textarea,select,[contenteditable="true"]')
      ) {
        return
      }
      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        zoomBy(1.2)
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        zoomBy(1 / 1.2)
      } else if (event.key === '0') {
        event.preventDefault()
        resetZoom()
      } else if (event.key === 'f' || event.key === 'F' || event.key === 'End') {
        event.preventDefault()
        resumeFollow()
      }
    },
    [zoomBy, resetZoom, resumeFollow],
  )

  // 滚轮:普通滚轮平移画布,Ctrl/⌘ + 滚轮以光标为中心缩放
  React.useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const handleWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('[data-flow-scroll="true"]')) return
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
        const factor = Math.exp(-event.deltaY * 0.0015)
        zoomBy(factor, event.clientX, event.clientY)
        return
      }
      event.preventDefault()
      if (event.deltaX === 0 && event.deltaY === 0) return
      followRef.current = false
      setFollow(false)
      setTransform((prev) => ({
        ...prev,
        x: prev.x - event.deltaX,
        y: prev.y - event.deltaY,
      }))
    }
    viewport.addEventListener('wheel', handleWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', handleWheel)
  }, [zoomBy, hasNodes])

  // 指针拖拽平移 + 触屏双指捏合缩放(输入控件、可选中文本与按钮不触发)
  const dragRef = React.useRef<{
    pointerId: number
    startX: number
    startY: number
    startTx: number
    startTy: number
  } | null>(null)
  const pointersRef = React.useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = React.useRef<{
    dist: number
    scale: number
    worldX: number
    worldY: number
    midX: number
    midY: number
  } | null>(null)
  const handlePointerDown = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const target = event.target as HTMLElement | null
    if (
      target?.closest(
        'button,a,input,textarea,select,[contenteditable="true"],[data-flow-no-pan],[data-flow-selectable="true"]',
      )
    ) {
      return
    }
    const viewport = viewportRef.current
    if (!viewport) return
    setOutlineOpen(false)
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try {
      viewport.setPointerCapture(event.pointerId)
    } catch {
      // 捕获失败不阻断拖拽
    }
    if (pointersRef.current.size >= 2) {
      const points = Array.from(pointersRef.current.values()).slice(0, 2)
      const rect = viewport.getBoundingClientRect()
      const midX = (points[0]!.x + points[1]!.x) / 2 - rect.left
      const midY = (points[0]!.y + points[1]!.y) / 2 - rect.top
      const dist = Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y)
      const current = transformRef.current
      pinchRef.current = {
        dist: Math.max(dist, 1),
        scale: current.scale,
        worldX: (midX - current.x) / current.scale,
        worldY: (midY - current.y) / current.scale,
        midX,
        midY,
      }
      dragRef.current = null
      followRef.current = false
      setFollow(false)
      return
    }
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTx: transformRef.current.x,
      startTy: transformRef.current.y,
    }
    followRef.current = false
    setFollow(false)
  }, [])

  const handlePointerMove = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    const pinch = pinchRef.current
    if (pinch && pointersRef.current.size >= 2) {
      const viewport = viewportRef.current
      if (!viewport) return
      const points = Array.from(pointersRef.current.values()).slice(0, 2)
      const rect = viewport.getBoundingClientRect()
      const midX = (points[0]!.x + points[1]!.x) / 2 - rect.left
      const midY = (points[0]!.y + points[1]!.y) / 2 - rect.top
      const dist = Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y)
      const nextScale = clamp(pinch.scale * (dist / pinch.dist), MIN_SCALE, MAX_SCALE)
      setTransform({
        scale: nextScale,
        x: midX - pinch.worldX * nextScale,
        y: midY - pinch.worldY * nextScale,
      })
      return
    }
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    setTransform((prev) => ({
      ...prev,
      x: drag.startTx + dx,
      y: drag.startTy + dy,
    }))
  }, [])

  const endDrag = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    const drag = dragRef.current
    if (drag && drag.pointerId === event.pointerId) dragRef.current = null
    try {
      viewportRef.current?.releasePointerCapture(event.pointerId)
    } catch {
      // 已释放则忽略
    }
  }, [])

  const handleCopy = React.useCallback((node: FlowNode) => {
    if (!node.text) return
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
    if (!clipboard) return
    void clipboard
      .writeText(node.text)
      .then(() => {
        setCopiedId(node.id)
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600)
      })
      .catch(() => undefined)
  }, [])

  React.useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
    },
    [],
  )

  const gridSize = 24 * transform.scale
  const hasContent = hasNodes

  if (!hasContent && !isStreaming) {
    if (compact) {
      return (
        <div
          className={cn(
            'relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-md bg-background p-4 text-center',
            className,
          )}
          style={{
            backgroundImage:
              'radial-gradient(circle, var(--color-line-container) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <p className="max-w-[260px] text-size-caption leading-relaxed text-muted-foreground">
            {isLoading
              ? (loadingLabel ?? t('loading'))
              : flowT('emptyHintLong')}
          </p>
        </div>
      )
    }
    return (
      <div
        className={cn('relative h-full min-h-0 w-full overflow-hidden bg-background', className)}
        data-testid="chat-flow-canvas-empty"
        style={{
          backgroundImage:
            'radial-gradient(circle, var(--color-line-container) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <EmptyState
          isLoading={isLoading}
          loadingLabel={loadingLabel ?? t('loading')}
          emptyTitle={emptyTitle ?? t('empty')}
          emptyHint={emptyHint ?? t('emptyHint')}
          extra={emptyExtra}
          onTemplateSelect={emptyKind === 'anchor-unresolved' ? undefined : onTemplateSelect}
          brandSlogan={emptyKind === 'welcome' ? tCommon('brandSlogan') : undefined}
          t={t}
        />
      </div>
    )
  }

  return (
    <div
      ref={viewportRef}
      data-testid="chat-flow-canvas"
      data-flow-scale={transform.scale.toFixed(2)}
      data-flow-node-count={nodes.length}
      data-flow-visible-count={visibleNodes.length}
      tabIndex={0}
      role="application"
      aria-label={flowT('canvasAria')}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={(event) => {
        const target = event.target as HTMLElement | null
        if (
          target?.closest(
            'button,a,input,textarea,select,[contenteditable="true"],[data-flow-no-pan],[data-flow-selectable="true"]',
          )
        ) {
          return
        }
        fitView()
      }}
      className={cn(
        'relative h-full min-h-0 w-full touch-none select-none overflow-hidden bg-background focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-line-focus',
        className,
      )}
      style={{
        backgroundImage:
          'radial-gradient(circle, var(--color-line-container) 1px, transparent 1px)',
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${transform.x}px ${transform.y}px`,
        cursor: 'grab',
      }}
    >
      <div
        ref={worldRef}
        data-testid="chat-flow-world"
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{
          width: worldWidth,
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      >
        <div className={cn('relative flex flex-col gap-6 px-1 pb-8', compact ? 'pt-16' : 'pt-24')}>
          {hasMoreHistory && onLoadMoreHistory && (
            <div className="flex justify-center" data-flow-no-pan>
              <Button
                type="button"
                size="2xs"
                variant="outline"
                disabled={Boolean(loadingMoreHistory)}
                onClick={() => {
                  setVisibleFloor(0)
                  onLoadMoreHistory()
                }}
              >
                {loadingMoreHistory ? flowT('loadingHistory') : flowT('loadEarlier')}
              </Button>
            </div>
          )}

          {hiddenNodeCount > 0 && (
            <div className="flex justify-center" data-flow-no-pan>
              <Button
                type="button"
                size="2xs"
                variant="outline"
                onClick={() => setVisibleFloor((prev) => Math.max(0, prev - FLOW_VISIBLE_STEP))}
              >
                {flowT('showEarlier', {
                  shown: Math.min(hiddenNodeCount, FLOW_VISIBLE_STEP),
                  hidden: hiddenNodeCount,
                })}
              </Button>
            </div>
          )}

          {visibleNodes.map((node, index) => (
            <div key={node.id} className="relative">
              {(index > 0 || hiddenNodeCount > 0) && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-6 left-1/2 h-6 w-px -translate-x-1/2 bg-line-container-strong"
                />
              )}
              <FlowNodeCard
                node={node}
                copied={copiedId === node.id}
                highlighted={highlightedId === node.id}
                onCopy={handleCopy}
                onQuote={onQuote}
                onApplyDiff={onApplyDiff}
                onRejectDiff={onRejectDiff}
              />
            </div>
          ))}

          {isStreaming && (
            <div className="flex justify-center pb-1">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-line-container bg-card px-2.5 py-1 text-size-caption text-muted-foreground shadow-elevation-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                {flowT('streamingHint')}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-1.5 p-2">
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-card px-2 py-1 shadow-elevation-sm"
          data-flow-no-pan
        >
          {!compact && (
            <span className="text-size-caption font-medium text-foreground">{flowT('canvasTitle')}</span>
          )}
          <span className="text-size-badge tabular-nums text-muted-foreground">
            {flowT('frameCount', { count: nodes.length })}
          </span>
          {isStreaming && (
            <span className="inline-flex items-center gap-1 text-size-badge text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              {flowT('liveStreaming')}
            </span>
          )}
          <Button
            type="button"
            size="2xs"
            variant={outlineOpen ? 'default' : 'ghost'}
            aria-label={flowT('outlineAria')}
            aria-expanded={outlineOpen}
            onClick={() => setOutlineOpen((open) => !open)}
          >
            {flowT('outline')}
          </Button>
        </div>
        <div
          className="pointer-events-auto flex items-center gap-1 rounded-lg bg-card px-1.5 py-1 shadow-elevation-sm"
          data-flow-no-pan
        >
          <Button
            type="button"
            size="2xs"
            variant="ghost"
            onClick={() => zoomBy(1 / 1.2)}
            aria-label={flowT('zoomOutAria')}
          >
            {flowT('zoomOut')}
          </Button>
          <Button
            type="button"
            size="2xs"
            variant="ghost"
            className="min-w-10 tabular-nums"
            onClick={resetZoom}
            aria-label={flowT('zoomResetAria')}
          >
            {Math.round(transform.scale * 100)}%
          </Button>
          <Button
            type="button"
            size="2xs"
            variant="ghost"
            onClick={() => zoomBy(1.2)}
            aria-label={flowT('zoomInAria')}
          >
            {flowT('zoomIn')}
          </Button>
          <Button type="button" size="2xs" variant="outline" onClick={fitView}>
            {flowT('fit')}
          </Button>
        </div>
      </div>

      {outlineOpen && (
        <div
          className="pointer-events-auto absolute left-2 top-12 z-30 flex max-h-72 w-64 max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-lg border border-line-container bg-card shadow-elevation-md"
          data-flow-no-pan
        >
          <div className="flex items-center justify-between gap-2 border-b border-line-divider px-2.5 py-1.5">
            <span className="text-size-caption font-medium text-foreground">{flowT('outlineTitle')}</span>
            <span className="text-size-badge tabular-nums text-muted-foreground">
              {flowT('outlineTotal', { count: nodes.length })}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-1">
            {nodes.map((node, index) => (
              <div key={node.id} className="flex min-w-0">
                <Button
                  type="button"
                  size="2xs"
                  variant="ghost"
                  className="min-w-0 flex-1 justify-start overflow-hidden text-left"
                  aria-label={flowT('jumpToAria', {
                    index: index + 1,
                    kind: flowT(KIND_LABEL_KEYS[node.kind]),
                    excerpt: flowNodeExcerpt(node),
                  })}
                  onClick={() => {
                    setOutlineOpen(false)
                    jumpToNode(node.id)
                  }}
                >
                  <span className="min-w-0 truncate">
                    {flowT('outlineItem', {
                      index: index + 1,
                      kind: flowT(KIND_LABEL_KEYS[node.kind]),
                      excerpt: flowNodeExcerpt(node),
                    })}
                  </span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!follow && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center"
          data-flow-no-pan
        >
          <Button
            type="button"
            size="2xs"
            variant="default"
            className="pointer-events-auto rounded-md shadow-elevation-md"
            onClick={resumeFollow}
          >{flowT('backToLatest')}</Button>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
