// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FallbackEvent } from '@ihui/api-client'
import type { ChatMessage } from '@/stores/chat'
import type { InlineDiffInfo, SubAgentActivity } from '@/components/ai/types'

/**
 * 统一流式对话面板（滚动壳 / 无限画布）对外暴露的消息区属性。
 *
 * 2027-01-02 自经典 MessageList 抽出：经典消息流下线后，各宿主（AI 面板、全屏工作台、
 * 总管面板等）仍以 `messageListProps` 传入空态文案、Inline Diff 回调、历史加载等参数，
 * 滚动壳 ChatScrollStream 与画布 ChatFlowCanvas 共用这份契约，避免第二套 props 定义。
 */
export interface MessageListProps {
  messages: ChatMessage[]
  isStreaming: boolean
  isLoading?: boolean
  emptyTitle: string
  emptyHint: string
  /** 空态附加内容(总管等宿主追加开屏提示;不改变空态主体与交互模板)。 */
  emptyExtra?: React.ReactNode
  /** 附加内容较多时收紧空态装饰件(见 ChatEmptyState denseExtra)。 */
  emptyExtraDense?: boolean
  /** 深链锚点失败时用 anchor-unresolved:空态不渲染「开始新任务」模板。 */
  emptyKind?: 'welcome' | 'anchor-unresolved'
  assistantLabel: string
  loadingLabel?: string
  onTemplateSelect?: (content: string) => void
  /** Inline Diff Accept 回调:把 edit_file/write_file 的 diff 写入文件系统 */
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  /** Inline Diff Reject 回调:纯前端标记为 rejected */
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  /** hunk 级部分应用回调,newContent 为已接受 hunk 重组后的最终内容 */
  onApplyPartialDiff?: (
    messageId: string,
    toolCallId: string,
    diffInfo: InlineDiffInfo,
    newContent: string,
  ) => Promise<void>
  /** 批量 Accept 回调:消息内全部待决 diff 卡逐文件顺序应用 */
  onApplyAllDiffs?: (messageId: string) => Promise<void>
  /** 批量 Reject 回调:消息内全部待决 diff 卡整体标记 rejected */
  onRejectAllDiffs?: (messageId: string) => void
  /** 是否还有更早的历史消息可加载(滚动到顶部时触发 onLoadMoreHistory) */
  hasMoreHistory?: boolean
  /** 是否正在加载更早的历史消息(显示顶部 loading 指示器) */
  loadingMoreHistory?: boolean
  /** 滚动到顶部时触发加载更多历史消息 */
  onLoadMoreHistory?: () => void
  /** 仅供调用方兼容:本层不再渲染任何横幅,换腿对用户无感 */
  fallbackNotice?: FallbackEvent | null
  /** 清除 fallback 通知(同上,保留签名免改调用方) */
  onClearFallbackNotice?: () => void
  /** SubAgent 活动列表(可选覆盖 store 派生) */
  subAgentActivities?: SubAgentActivity[]
  /** step budget 显示(目前用固定 60 上限) */
  stepBudget?: { used: number; total: number }
  /** 代码块默认折叠行数，<=0 表示不折叠 */
  codeCollapseLines?: number
  /** 消息流尾部插槽：渲染在滚动区内、最后一条消息之后 */
  trailing?: React.ReactNode
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
