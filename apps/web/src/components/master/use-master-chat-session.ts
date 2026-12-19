// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import { fetchApi } from '@ihui/api-client'
import type { ChatMessage } from '@/stores/chat'
import { historyMessageToChat } from './master-chat-panel-model'
import type { MasterHistoryReply, MasterMemoryDistilled } from './master-chat-panel-types'

/**
 * 总管对话的会话状态（2026-12-19 从 MasterChatPanel 拆出）：
 * 读历史回放、切换会话、新开一段、删除当前会话后的归零，以及「新建任务把 prop 置空」的清理。
 */
export function useMasterChatSession({
  initialSessionId,
  onSessionIdChange,
}: {
  initialSessionId?: string
  onSessionIdChange?: (sid: string | null) => void
}) {
  const t = useTranslations('masterChat')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId)
  // 本轮沉淀了长期记忆才亮提示（2026-12-16）；切会话 / 新开 / 删除时清空。
  const [memoryNotice, setMemoryNotice] = useState<MasterMemoryDistilled | null>(null)
  const sendingRef = useRef(false)
  const messagesRef = useRef<ChatMessage[]>(messages)
  const previousInitialSessionRef = useRef<string | undefined>(initialSessionId)
  // 2026-12-04：当前会话 ID 的 ref 副本。effect 里不能直接用 sessionId（会把自己挂进依赖循环），
  // 也不能只信 previousInitialSessionRef —— 从历史列表切过去的会话只改了 state、prop 仍是 undefined，
  // 点「新建任务」时 previous 读到空就清不掉画面。
  const sessionIdRef = useRef<string | undefined>(initialSessionId)
  messagesRef.current = messages
  sessionIdRef.current = sessionId

  /**
   * 读一个会话的历史并将其还原成消息数组（2026-12-04 抽成公共件）。
   *
   * 抽出来的理由：初始化回放与"从历史列表切过去"必须用同一份读取口径，
   * 两份实现迟早会有一份忘记处理 403/空数据。
   * 失败返回 null 而不抛：历史读不出来不该阻断"继续在同一会话上说话"。
   */
  const loadHistory = useCallback(async (sid: string): Promise<ChatMessage[] | null> => {
    try {
      const payload = await fetchApi<NonNullable<MasterHistoryReply['data']>>(
        `/api/master/chat/history?session_id=${encodeURIComponent(sid)}`,
        { credentials: 'include' },
      )
      if (!payload.success || !payload.data) return null
      return (payload.data.messages ?? [])
        .map((row, index) => historyMessageToChat(row, index))
        .filter((message): message is ChatMessage => message !== null)
    } catch {
      return null
    }
  }, [])

  /**
   * 切到某个历史会话。
   *
   * 流式中不切：正在跑的回答属于当前会话，切走会让它在错误的上下文里落库。
   * 切换后立即清空画面再异步回填 —— 否则用户会先看到上一段对话停留在屏幕上。
   */
  const switchToSession = useCallback(
    async (sid: string) => {
      if (sendingRef.current) return
      if (sid === sessionId) return
      const previousSid = sessionId
      const previousMessages = messagesRef.current
      setSessionId(sid)
      onSessionIdChange?.(sid)
      setMessages([])
      setMemoryNotice(null)
      const restored = await loadHistory(sid)
      if (restored === null) {
        // 读不到就退回上一段：不能让一次点击把用户正在看的对话清空，
        // 也不要把 sessionId 留在一个没读出来的会话上。
        setSessionId(previousSid)
        onSessionIdChange?.(previousSid ?? null)
        setMessages(previousMessages)
        toast.error(t('toastError'), { description: t('toastErrorDesc') })
        return
      }
      setMessages(restored)
    },
    [loadHistory, onSessionIdChange, sessionId, t],
  )

  /** 新开一段总管对话：清空 session 与画面，由下一轮发送生成 master- 前缀的新 ID。 */
  const startNewSession = useCallback(() => {
    if (sendingRef.current) return
    setSessionId(undefined)
    onSessionIdChange?.(null)
    setMessages([])
    setMemoryNotice(null)
  }, [onSessionIdChange])

  /** 会话工具条把当前这条删了：画面与外层一起归零。 */
  const handleCurrentDeleted = useCallback(() => {
    setSessionId(undefined)
    onSessionIdChange?.(null)
    setMessages([])
    setMemoryNotice(null)
  }, [onSessionIdChange])

  useEffect(() => {
    const previous = previousInitialSessionRef.current
    previousInitialSessionRef.current = initialSessionId
    if (initialSessionId) {
      setSessionId(initialSessionId)
      return
    }
    // 「新建任务」会把 store 里的 masterSessionId 置空；此时必须清掉已显示的历史，
    // 否则用户点了新建，画面还停在上一轮。sessionIdRef 覆盖"从历史列表切过去"那条路：
    // 那条路上 prop 一直是 undefined，只看 previous 会漏。
    if (previous || sessionIdRef.current) {
      setSessionId(undefined)
      setMessages([])
    }
  }, [initialSessionId])

  useEffect(() => {
    if (!initialSessionId) return
    if (messagesRef.current.length > 0) return

    let alive = true
    void (async () => {
      const restored = await loadHistory(initialSessionId)
      if (!alive || !restored || restored.length === 0) return
      setMessages((prev) => (prev.length > 0 ? prev : restored))
    })()
    return () => {
      alive = false
    }
  }, [initialSessionId, loadHistory])

  return {
    messages,
    setMessages,
    sessionId,
    setSessionId,
    memoryNotice,
    setMemoryNotice,
    sendingRef,
    switchToSession,
    startNewSession,
    handleCurrentDeleted,
  }
}
