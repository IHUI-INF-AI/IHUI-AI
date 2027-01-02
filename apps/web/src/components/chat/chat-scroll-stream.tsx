// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'


import * as React from 'react'
import { useTranslations } from 'next-intl'
import type { InlineDiffInfo } from '@/components/ai/types'
import type { ChatMessage } from '@/stores/chat'
import { useOptionalPaneId, usePaneChatStore } from '@/stores/chat-pane-context'
import type { MessageVersionInfo } from '@/lib/message-version-family-index'
import { useKeyedCopyFeedback } from '@/hooks/use-copy-feedback'
import { cn } from '@/lib/utils'
import { buildFlowNodes, flowNodeCollapsible } from './chat-flow-canvas-model'
import type { FlowBuildCache } from './chat-flow-canvas-model'
import { FlowNodeCard } from './chat-flow-node-card'
import { useMessageActionBridge } from '@/components/chat/message-shared/use-message-action-bridge'

export interface ChatScrollStreamProps {
  messages: readonly ChatMessage[]
  isStreaming: boolean
  className?: string
  conversationKey?: string
  onQuote?: (text: string) => void
  onRetry?: (messageId: string) => void
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  versionInfoByMessageId?: ReadonlyMap<string, MessageVersionInfo>
  onSelectMessageVersion?: (rootId: string, messageId: string) => void
  /** 历史消息分页：与画布一致，还有更早消息时在顶部给「加载更早消息」入口 */
  hasMoreHistory?: boolean
  onLoadMoreHistory?: () => void | Promise<void>
}

/**
 * P2-1 纵向滚动壳：全屏工作台 / AI 总管 / 分屏窗格等「不换成无限画布」的入口使用。
 * 与 ChatFlowCanvas 共用同一份 FlowNodeCard 气泡 + 同一套消息动作桥（buildFlowNodes / useMessageActionBridge），
 * 不保留第二套气泡实现；排布是普通纵向滚动列表。
 */
export function ChatScrollStream({
  messages,
  isStreaming,
  className,
  conversationKey,
  onQuote,
  onRetry,
  onApplyDiff,
  onRejectDiff,
  versionInfoByMessageId,
  onSelectMessageVersion,
  hasMoreHistory,
  onLoadMoreHistory,
}: ChatScrollStreamProps) {
  const t = useTranslations('chat')
  const [loadingMoreHistory, setLoadingMoreHistory] = React.useState(false)
  const cacheRef = React.useRef<FlowBuildCache>({ byMessageId: new Map() })
  const nodes = React.useMemo(
    () => buildFlowNodes(messages, isStreaming, cacheRef.current),
    [messages, isStreaming],
  )
  const messageById = React.useMemo(() => {
    const map = new Map<string, ChatMessage>()
    for (const item of messages) {
      if (item?.id) map.set(item.id, item)
    }
    return map
  }, [messages])
  const streamingMessageId = isStreaming ? messages[messages.length - 1]?.id : undefined
  // 与画布同一套事件桥：编辑/重新生成等 ihui:* 事件在这里也有人接住
  const chatStore = usePaneChatStore()
  const paneId = useOptionalPaneId()
  useMessageActionBridge(chatStore, paneId)

  const { copiedKey: copiedId, copy: copyKey } = useKeyedCopyFeedback<string>(1600)
  const handleCopy = React.useCallback(
    (node: { id: string; text: string }) => {
      if (node.text) void copyKey(node.id, node.text)
    },
    [copyKey],
  )

  const latestOutputNodeId = React.useMemo(() => {
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      if (nodes[i]?.kind === 'output') return nodes[i]!.id
    }
    return null
  }, [nodes])

  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set())
  const resetKey = conversationKey ?? messages[0]?.id ?? ''
  const prevResetRef = React.useRef('')
  React.useEffect(() => {
    if (prevResetRef.current === resetKey) return
    prevResetRef.current = resetKey
    setExpandedIds(new Set())
  }, [resetKey])
  const toggleNodeCollapsed = React.useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId)
      else next.add(nodeId)
      return next
    })
  }, [])

  // 新消息落地或流式收尾时滚到底部（与滚动流“跟随最新”直觉一致）
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [nodes.length, isStreaming])

  return (
    <div
      ref={scrollRef}
      data-testid="chat-scroll-stream"
      className={cn('min-h-0 flex-1 overflow-y-auto', className)}
    >
      <div className="mx-auto flex w-full flex-col gap-5 py-6">
        {hasMoreHistory && onLoadMoreHistory ? (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={loadingMoreHistory}
              onClick={async () => {
                setLoadingMoreHistory(true)
                try {
                  await Promise.resolve(onLoadMoreHistory())
                } finally {
                  setLoadingMoreHistory(false)
                }
              }}
              data-testid="chat-scroll-load-earlier"
              className="rounded-2xl border border-line-divider bg-background px-3 py-1 text-size-caption text-muted-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              {loadingMoreHistory ? t('flow.loadHistoryLoading') : t('flow.loadEarlier')}
            </button>
          </div>
        ) : null}
        {nodes.map((node) => {
          const collapsible =
            flowNodeCollapsible(node) ||
            (node.kind === 'reasoning' && node.text.trim().length > 0)
          const collapsed = collapsible && !expandedIds.has(node.id)
          return (
            <div key={node.id} className="relative">
              <FlowNodeCard
                node={node}
                message={
                  node.messageId && node.messageId !== streamingMessageId
                    ? messageById.get(node.messageId)
                    : undefined
                }
                streaming={isStreaming}
                isLastOfMessage={nodes[nodes.indexOf(node) + 1]?.messageId !== node.messageId}
                copied={copiedId === node.id}
                collapsed={collapsed}
                collapsible={collapsible}
                onToggleCollapse={toggleNodeCollapsed}
                onCopy={handleCopy}
                onQuote={onQuote}
                onRetry={
                  isStreaming || !onRetry
                    ? undefined
                    : node.kind === 'error' || node.id === latestOutputNodeId
                      ? onRetry
                      : undefined
                }
                versionInfo={
                  node.kind === 'output' && node.id === `${node.messageId}-c-0`
                    ? versionInfoByMessageId?.get(node.messageId ?? '')
                    : undefined
                }
                onSelectMessageVersion={onSelectMessageVersion}
                onApplyDiff={onApplyDiff}
                onRejectDiff={onRejectDiff}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
