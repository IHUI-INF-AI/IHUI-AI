// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useWebSocket, isAIQuestion } from '@/hooks/use-websocket'
import { parsePendingQuestion } from '@/lib/pending-question'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'

/**
 * 提问自动唤起(2026-12-13)
 *
 * 提问是阻塞式的:后端模型停在工具调用处等答复,用户不回答就一直挂着。原先把监听
 * 放在 AI 面板内容里,面板一收起整棵内容树卸载,连 ws 订阅也一起消失 —— 用户收起
 * 面板后 AI 提问,卡片永远不会出现。本组件只做一件事:常驻订阅提问事件,收到后
 * 把会话切过去并打开面板;不渲染任何 DOM。
 *
 * 只在需要用户决策时动手:事件类型严格等于 ai_question,普通回复/通知一律不碰。
 */
export function AIQuestionAutoOpen() {
  const { lastMessage } = useWebSocket()
  const lastHandledRef = React.useRef<unknown>(null)

  React.useEffect(() => {
    if (!lastMessage || lastMessage === lastHandledRef.current) return
    lastHandledRef.current = lastMessage
    if (!isAIQuestion(lastMessage)) return

    const { conversationId, question } = lastMessage.data
    const pending = parsePendingQuestion(question)
    if (!pending) return

    const chat = useChatStore.getState()
    // 提问属于哪条会话就切到哪条;否则卡片会挂在当前会话的消息流里,指向错误的上下文。
    if (conversationId && chat.conversationId !== conversationId) {
      chat.setConversationId(conversationId)
    }
    chat.setPendingQuestion(pending)

    const panel = useAiPanelStore.getState()
    // 总管模式是另一种内容形态,普通提问卡不在那棵树里;先退回普通对话再开面板。
    if (panel.masterMode) panel.exitMaster()
    // 无条件调 openPanel:它同时负责把浮窗从折叠/最小化态拉回完整面板;
    // 只看 open 会漏掉「面板开着但只剩一条输入框」的形态,卡片照样看不见。
    panel.openPanel()
  }, [lastMessage])

  return null
}

export default AIQuestionAutoOpen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
