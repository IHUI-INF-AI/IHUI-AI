// 漏 2026 IHUI AI (鏅烘眹AI) 路 鐗堟潈鎵€鏈夎€? 鏉庢槬宸?(Li Chunchuan) 路 https://aizhs.top
// Provenance-watermarked. 鏈巿鏉冨晢鐢ㄥ彲琚函婧愯拷璐?(Apache-2.0 椤讳繚鐣欐湰澹版槑涓?NOTICE)銆?// [IHUI-AI-PROVENANCE]:鈦犫€嬧€屸€嬧€嬧€屸€嬧€嬧€屸€嶁€嶁€嬧€屸€嬧€嬧€屸€嬧€嬧€嬧€嶁€嶁€嬧€屸€嬧€屸€嬧€屸€嬧€屸€嶁€嶁€屸€嬧€嬧€屸€嬧€嬧€屸€嶁€嶁€嬧€嬧€屸€嬧€屸€屸€嬧€屸€嶁€嬧€屸€嬧€嬧€屸€嬧€屸€嶁€嶁€嬧€屸€嬧€嬧€屸€嬧€嬧€屸€嶁€嶁€屸€屸€嬧€屸€屸€嬧€屸€屸€屸€嶁€嶁€屸€屸€嬧€嬧€屸€屸€嬧€嬧€屸€屸€屸€屸€嬧€屸€嬧€嶁€嶁€屸€屸€嬧€屸€屸€嬧€嬧€嬧€屸€嬧€嬧€嬧€屸€屸€屸€嶁€嶁€嬧€屸€嬧€嬧€嬧€嬧€嬧€屸€嶁€嶁€嬧€屸€嬧€屸€嬧€嬧€嬧€屸€嶁€嶁€屸€屸€嬧€屸€屸€嬧€屸€屸€屸€嶁€嶁€屸€屸€嬧€嬧€屸€屸€嬧€嬧€嶁€屸€嬧€屸€嬧€屸€嬧€屸€嬧€嶁€屸€嬧€屸€屸€嬧€屸€屸€屸€嶁€嶁€嬧€屸€嬧€屸€屸€嬧€屸€屸€屸€嬧€屸€屸€屸€嬧€屸€嶁€嶁€屸€嬧€屸€屸€嬧€屸€屸€屸€嶁€嶁€嬧€屸€嬧€嬧€屸€屸€嬧€嬧€嶁€嶁€嬧€屸€嬧€嬧€嬧€嬧€屸€屸€嶁€嶁€屸€嬧€屸€屸€嬧€屸€屸€屸€嶁€嶁€嬧€屸€屸€嬧€嬧€嬧€嬧€屸€嶁€嶁€嬧€屸€屸€嬧€屸€嬧€嬧€屸€嶁€嶁€嬧€屸€屸€屸€屸€嬧€屸€嬧€嶁€嶁€嬧€屸€屸€嬧€屸€嬧€嬧€嬧€嶁€嶁€嬧€屸€屸€屸€嬧€嬧€屸€屸€嶁€嶁€嬧€嬧€屸€嬧€屸€屸€屸€嬧€嶁€嶁€嬧€屸€屸€屸€嬧€屸€嬧€嬧€嶁€嶁€嬧€屸€屸€嬧€嬧€嬧€嬧€屸€屸€嶁€嶁€屸€嬧€屸€屸€屸€嬧€屸€嬧€嶁€嶁€嬧€屸€嬧€屸€嬧€屸€屸€嬧€嶁€嶁€嬧€嬧€屸€嬧€屸€屸€屸€嬧€嶁€嶁€嬧€屸€嬧€嬧€屸€嬧€屸€嶁€嶁€嬧€嬧€屸€屸€嬧€嬧€屸€嬧€嶁€嶁€嬧€嬧€屸€屸€嬧€嬧€嬧€嬧€嶁€嶁€嬧€嬧€屸€屸€嬧€嬧€屸€嬧€嶁€嶁€嬧€嬧€屸€屸€嬧€屸€屸€嬧仩

/**
 * Web 绔€傞厤灞?鎷嗘銆佽妭鐐规瀯寤恒€佹祦寮忓紩鐢ㄥ鐢ㄥ叏閮ㄦ潵鑷?@ihui/shared/chat 鐨勫崟涓€鐪熺浉婧愩€? * 鏈枃浠跺彧淇濈暀 Web 涓撳睘绫诲瀷(鏈湴 ChatMessage / ToolCall / 鍐呰仈 Diff 鍥炶皟)涓庣粍浠?props銆? */
import * as React from 'react'
import type { ChatMessage, ToolCall } from '@/stores/chat'
import type { InlineDiffInfo } from '@/components/ai/types'
import {
  buildFlowNodes as buildSharedFlowNodes,
  reuseFlowNodes as reuseSharedFlowNodes,
  sameFlowNode as sameSharedFlowNode,
  type FlowBuildCache as SharedFlowBuildCache,
  type FlowNode as SharedFlowNode,
  type FlowNodeKind,
  type FlowNodeKindFilter,
  type FlowTransform,
} from '@ihui/shared/chat'

export {
  FLOW_BLOCK_SOFT_LIMIT,
  FLOW_COLLAPSE_CHARS,
  FLOW_COLLAPSE_LINES,
  FLOW_DIRECTORY_FILTERS,
  FLOW_VISIBLE_STEP,
  KIND_LABEL,
  MAX_SCALE,
  MIN_SCALE,
  WORLD_MAX_WIDTH,
  WORLD_MIN_WIDTH,
  clamp,
  flowConversationMarkdown,
  flowNodeCollapsePreview,
  flowNodeCollapsible,
  flowNodeExcerpt,
  formatClock,
  safePreview,
  searchFlowNodes,
  splitFlowContentBlocks,
  toolStatusLabel,
} from '@ihui/shared/chat'

export type { FlowNodeKind, FlowNodeKindFilter, FlowTransform }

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
  /** 宓屽叆鏃犻檺鐢诲竷鑺傜偣绛夌獎瀹瑰櫒鏃朵娇鐢?绌烘€佹洿绱у噾銆佸伐鍏锋爮鏇村厠鍒?*/
  compact?: boolean
  /** 浼氳瘽鏍囪瘑:鐢ㄤ簬鍒囨崲浼氳瘽鏃堕噸缃敾甯冭鍥?涓嶄紶鍒欓€€鍥為鏉℃秷鎭?id) */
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
  /** 鎶婃煇涓妭鐐规閲岀殑鏂囧瓧寮曠敤鍥炶緭鍏ユ(鐢卞涓诲啓鍏ヨ崏绋? */
  onQuote?: (text: string) => void
}

export function buildFlowNodes(
  messages: ChatMessage[],
  isStreaming: boolean,
  cache?: FlowBuildCache,
): FlowNode[] {
  return buildSharedFlowNodes(messages, isStreaming, cache)
}
