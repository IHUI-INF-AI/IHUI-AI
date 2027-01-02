// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { matchesPaneEvent, type ChatStore } from '@/stores/chat-pane-context'
import {
  regenerateMessage,
  branchMessage,
  editMessageAndRerun,
  editAiMessageAsVersion,
} from '@/hooks/use-chat/send-message'

/**
 * 消息动作事件桥（2027-01-02 自 MessageList 抽出，画布与经典消息流共用）。
 *
 * MessageItem / 画布气泡上的「重新生成 / 编辑 / AI 编辑 / 引用回复」等按钮只负责派发
 * `ihui:*` CustomEvent；真正的闭环（regenerateMessage / editMessageAndRerun /
 * editAiMessageAsVersion / setQuotedMessage）由本 hook 监听并执行。
 * 经典 MessageList 与 ChatFlowCanvas 各自挂一份；两处永不同时出现在同一窗格。
 */
export function useMessageActionBridge(
  chatStore: ChatStore,
  paneId: string | null | undefined,
): void {
  React.useEffect(() => {
    type PaneEventDetail = { paneId?: string | null }
    const onRegenerate = (e: Event) => {
      const detail = (e as CustomEvent<{ messageId: string } & PaneEventDetail>).detail
      if (!detail?.messageId || !matchesPaneEvent(detail.paneId, paneId)) return
      void regenerateMessage(detail.messageId, chatStore)
    }
    const onBranch = (e: Event) => {
      const detail = (e as CustomEvent<{ messageId: string } & PaneEventDetail>).detail
      if (!detail?.messageId || !matchesPaneEvent(detail.paneId, paneId)) return
      void branchMessage(detail.messageId, chatStore)
    }
    const onEdit = (e: Event) => {
      const detail = (
        e as CustomEvent<
          {
            messageId: string
            content: string
            rollbackFiles?: boolean
          } & PaneEventDetail
        >
      ).detail
      if (!detail?.messageId || !detail.content || !matchesPaneEvent(detail.paneId, paneId)) return
      void editMessageAndRerun(
        detail.messageId,
        detail.content,
        detail.rollbackFiles === true,
        chatStore,
      )
    }
    const onEditAi = (e: Event) => {
      const detail = (e as CustomEvent<{ messageId: string; content: string } & PaneEventDetail>)
        .detail
      if (!detail?.messageId || !detail.content || !matchesPaneEvent(detail.paneId, paneId)) return
      void editAiMessageAsVersion(detail.messageId, detail.content, chatStore)
    }
    const onReply = (e: Event) => {
      const detail = (e as CustomEvent<{ messageId: string } & PaneEventDetail>).detail
      if (!detail?.messageId || !matchesPaneEvent(detail.paneId, paneId)) return
      const target = chatStore.getState().messages.find((mm) => mm.id === detail.messageId)
      if (!target) return
      // 引用快照截断到 500 字符:超长 AI 回复只取开头摘要,完整正文 AI 上下文里本就有
      chatStore.getState().setQuotedMessage({
        id: target.id,
        role: target.role,
        content: target.content.length > 500 ? `${target.content.slice(0, 500)}…` : target.content,
      })
    }
    window.addEventListener('ihui:regenerate-message', onRegenerate as EventListener)
    window.addEventListener('ihui:branch-message', onBranch as EventListener)
    window.addEventListener('ihui:edit-message', onEdit as EventListener)
    window.addEventListener('ihui:edit-ai-message', onEditAi as EventListener)
    window.addEventListener('ihui:reply-message', onReply as EventListener)
    window.addEventListener('ihui:retry-message', onRegenerate as EventListener)
    return () => {
      window.removeEventListener('ihui:regenerate-message', onRegenerate as EventListener)
      window.removeEventListener('ihui:branch-message', onBranch as EventListener)
      window.removeEventListener('ihui:edit-message', onEdit as EventListener)
      window.removeEventListener('ihui:edit-ai-message', onEditAi as EventListener)
      window.removeEventListener('ihui:reply-message', onReply as EventListener)
      window.removeEventListener('ihui:retry-message', onRegenerate as EventListener)
    }
  }, [paneId, chatStore])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
