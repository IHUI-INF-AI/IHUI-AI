// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback } from 'react'
import { ChatStreamPanel, type ChatStreamPanelProps } from '@/components/chat/chat-stream-panel'
import { regenerateMessage } from '@/hooks/use-chat/send-message'
import { usePaneChatStore } from '@/stores/chat-pane-context'

type ConversationStreamHostProps = Omit<ChatStreamPanelProps, 'messages' | 'isStreaming'>

/**
 * 对话流宿主：单独订阅 messages / isStreaming，流式每来一个 token 只重渲染这一层及消息列表，
 * 不再把外层根组件整树拖下水（AI 侧栏与窗格主体共用同一实现）。
 */
export function ConversationStreamHost(props: ConversationStreamHostProps) {
  const chatStore = usePaneChatStore()
  const messages = chatStore((s) => s.messages)
  const isStreaming = chatStore((s) => s.isStreaming)
  const activeVersionByRoot = chatStore((s) => s.activeVersionByRoot)
  const handleFlowRetry = useCallback(
    (messageId: string) => {
      void regenerateMessage(messageId, chatStore)
    },
    [chatStore],
  )
  const handleSelectFlowVersion = useCallback(
    (rootId: string, messageId: string) => {
      chatStore.getState().setActiveMessageVersion(rootId, messageId)
    },
    [chatStore],
  )
  return (
    <ChatStreamPanel
      {...props}
      messages={messages}
      isStreaming={isStreaming}
      flowRetry={props.flowRetry ?? handleFlowRetry}
      flowActiveVersionByRoot={activeVersionByRoot}
      flowSelectVersion={handleSelectFlowVersion}
    />
  )
}
