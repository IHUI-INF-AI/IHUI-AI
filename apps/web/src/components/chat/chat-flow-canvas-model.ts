// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 端适配层:拆框、节点构建、流式引用复用全部来自 @ihui/shared/chat 的单一真相源。
 * 本文件只保留 Web 专属类型(本地 ChatMessage / ToolCall / 内联 Diff 回调)与组件 props。
 */
import * as React from 'react'
import type { ChatMessage, ToolCall } from '@/stores/chat'
import type { MessageVersionInfo } from '@ihui/types'
import type { InlineDiffInfo } from '@/components/ai/types'
import type { MessageVersionInfo } from '@/lib/message-version-family-index'
import {
  buildFlowNodes as buildSharedFlowNodes,
  reuseFlowNodes as reuseSharedFlowNodes,
  sameFlowNode as sameSharedFlowNode,
  type FlowBuildCache as SharedFlowBuildCache,
  type FlowNode as SharedFlowNode,
} from '@ihui/shared/chat'

export {
  FLOW_BLOCK_SOFT_LIMIT,
  FLOW_COLLAPSE_CHARS,
  FLOW_COLLAPSE_LINES,
  FLOW_DIRECTORY_FILTERS,
  FLOW_DIRECTORY_ORDERS,
  FLOW_VISIBLE_STEP,
  KIND_LABEL,
  MAX_SCALE,
  MIN_SCALE,
  WORLD_MAX_WIDTH,
  WORLD_MIN_WIDTH,
  appendFlowQuote,
  clamp,
  classifyFlowError,
  flowConversationMarkdown,
  flowHighlightSegments,
  flowNodeCollapsePreview,
  flowNodeCollapsible,
  flowNodeExcerpt,
  flowNodeSnippet,
  flowSearchNodeFocus,
  formatClock,
  lastFlowOutputNodeId,
  safePreview,
  searchFlowNodes,
  stepFlowSearchIndex,
  splitFlowContentBlocks,
  toolStatusLabel,
} from '@ihui/shared/chat'

export type {
  FlowDirectoryOrder,
  FlowNodeKind,
  FlowNodeKindFilter,
  FlowTransform,
} from '@ihui/shared/chat'

export type FlowNode = SharedFlowNode<ToolCall>
export type FlowBuildCache = SharedFlowBuildCache<ToolCall>

export function sameFlowNode(a: FlowNode, b: FlowNode): boolean {
  return sameSharedFlowNode(a, b)
}

export function reuseFlowNodes(next: FlowNode[], previous: FlowNode[] | undefined): FlowNode[] {
  return reuseSharedFlowNodes(next, previous)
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
  /** 错误消息重试 / 最新回答重新生成(由宿主接重新生成链路;不传则隐藏对应按钮) */
  onRetry?: (messageId: string) => void
  /** 版本族索引(按消息 id 取版本位置;缺省或单版本不渲染切换器) */
  versionInfoByMessageId?: ReadonlyMap<string, MessageVersionInfo>
  /** 切换版本族激活版本 */

  onSelectMessageVersion?: (rootId: string, messageId: string) => void
}

export function buildFlowNodes(
  messages: ChatMessage[],
  isStreaming: boolean,
  cache?: FlowBuildCache,
): FlowNode[] {
  return buildSharedFlowNodes(messages, isStreaming, cache)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
