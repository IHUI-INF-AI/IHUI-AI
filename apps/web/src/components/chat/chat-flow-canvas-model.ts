// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { clampNumber } from '@ihui/shared/utils/clamp'
import { truncateText } from '@ihui/shared/utils/truncate'
import type { ChatMessage, ToolCall } from '@/stores/chat'
import type { InlineDiffInfo } from '@/components/ai/types'

export const WORLD_MAX_WIDTH = 760
export const WORLD_MIN_WIDTH = 300
export const FLOW_BLOCK_SOFT_LIMIT = 140
export const FLOW_VISIBLE_STEP = 80
export const MIN_SCALE = 0.4
export const MAX_SCALE = 1.8

export type FlowNodeKind = 'user' | 'reasoning' | 'tool' | 'output' | 'pending' | 'error'

export interface FlowNode {
  id: string
  kind: FlowNodeKind
  title: string
  text: string
  time: string
  streaming?: boolean
  messageId?: string
  toolCall?: ToolCall
}

export interface FlowTransform {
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

export function clamp(value: number, min: number, max: number): number {
  return clampNumber(value, min, max)
}

let clockFormatter: Intl.DateTimeFormat | null = null

export function formatClock(createdAt: number | undefined): string {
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

export function safePreview(value: unknown, maxLength = 320): string {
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
  return truncateText(text, maxLength)
}

export function toolStatusLabel(tc: ToolCall): string {
  if (tc.status === 'running') return '执行中'
  if (tc.status === 'error' || tc.isError) return '执行失败'
  if (tc.status === 'cancelled') return '已取消'
  return tc.retryCount && tc.retryCount > 0 ? `已完成 · 重试 ${tc.retryCount} 次` : '已完成'
}

export interface FlowBuildCache {
  byMessageId: Map<string, { message: ChatMessage; streaming: boolean; nodes: FlowNode[] }>
  tail?: FlowNode
}

export function sameFlowNode(a: FlowNode, b: FlowNode): boolean {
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

export function reuseFlowNodes(next: FlowNode[], previous: FlowNode[] | undefined): FlowNode[] {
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
): FlowNode[] {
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
          title: '你输入',
          text: '',
          time,
          messageId: message.id,
        })
      } else {
        inputBlocks.forEach((block, blockIndex) => {
          messageNodes.push({
            id: `${baseId}-u-${blockIndex}`,
            kind: 'user',
            title: blockIndex === 0 ? '你输入' : `你输入 · 续 ${blockIndex + 1}`,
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
          title: '思考过程',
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
        if (argsText) detailParts.push(`入参\n${argsText}`)
        if (resultText) detailParts.push(`结果\n${resultText}`)
        if (toolCall.partialDiff) detailParts.push(`改动预览\n${toolCall.partialDiff}`)
        messageNodes.push({
          id: `${baseId}-t-${toolCall.id || toolIndex}`,
          kind: 'tool',
          title: toolCall.toolName || '工具调用',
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
            title: blockIndex === 0 ? 'AI 输出' : `AI 输出 · 续 ${blockIndex + 1}`,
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
          title: '出错了',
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
            title: 'AI 正在思考',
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
      title: 'AI 正在思考',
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

export const KIND_LABEL: Record<FlowNodeKind, string> = {
  user: '输入',
  reasoning: '思考',
  tool: '工具',
  output: '输出',
  pending: '等待',
  error: '错误',
}

export function flowNodeExcerpt(node: FlowNode): string {
  const flat = node.text.replace(/\s+/g, ' ').trim()
  if (!flat) return node.title
  return flat.length > 36 ? `${flat.slice(0, 36)}…` : flat
}
