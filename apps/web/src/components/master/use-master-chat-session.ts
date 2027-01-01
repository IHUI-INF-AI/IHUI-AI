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
import type {
  MasterAcceptance,
  MasterHistoryReply,
  MasterMemoryDistilled,
  MasterUndoChange,
} from './master-chat-panel-types'

/** 对话页「撤回条」的一条：与 `/api/master/chat/undo` 的 changes 行同形。 */
type MasterUndoListReply = { changes?: MasterUndoChange[]; manual?: MasterUndoChange | null }
type MasterUndoApplyReply = { ok?: boolean; message?: string }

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
  // 最近一条带结构化对账的消息（2026-12-30 对账卡）；切会话 / 新开 / 删除时清空。
  const [acceptance, setAcceptance] = useState<MasterAcceptance | null>(null)
  // 本会话还能撤回的改动（2026-12-30 撤回条，读 master_undo 同一份台账）。
  const [undoChanges, setUndoChanges] = useState<MasterUndoChange[]>([])
  // 最近一步本身不能自动撤回时（解散团队/工作台草稿等），给一条带 manual.href 的直达入口。
  const [undoManual, setUndoManual] = useState<MasterUndoChange | null>(null)
  const [undoing, setUndoing] = useState(false)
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
  const loadHistory = useCallback(
    async (
      sid: string,
    ): Promise<{ messages: ChatMessage[]; acceptance: MasterAcceptance | null } | null> => {
      try {
        const payload = await fetchApi<NonNullable<MasterHistoryReply['data']>>(
          `/api/master/chat/history?session_id=${encodeURIComponent(sid)}`,
          { credentials: 'include' },
        )
        if (!payload.success || !payload.data) return null
        const rows = payload.data.messages ?? []
        // 对账卡只看最近一条带 acceptance 的助手消息；更早的账已被后来的覆盖，不堆卡片。
        let latestAcceptance: MasterAcceptance | null = null
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          const candidate = rows[i]?.acceptance
          if (candidate && typeof candidate === 'object' && candidate.verdict) {
            latestAcceptance = candidate
            break
          }
        }
        const messages = rows
          .map((row, index) => historyMessageToChat(row, index))
          .filter((message): message is ChatMessage => message !== null)
        return { messages, acceptance: latestAcceptance }
      } catch {
        return null
      }
    },
    [],
  )

  /** 拉当前会话的可撤回改动（2026-12-30 撤回条）；读不到就不显示，不打断对话。 */
  const refreshUndo = useCallback(async (sid: string | undefined) => {
    if (!sid) {
      setUndoChanges([])
      setUndoManual(null)
      return
    }
    try {
      const payload = await fetchApi<MasterUndoListReply>(
        `/api/master/chat/undo?session_id=${encodeURIComponent(sid)}`,
        { credentials: 'include' },
      )
      if (!payload.success || !payload.data) return
      setUndoChanges(Array.isArray(payload.data.changes) ? payload.data.changes : [])
      setUndoManual(payload.data.manual ?? null)
    } catch {
      // 撤回条取不到是副功能，不影响主对话。
    }
  }, [])

  /** 点「撤回」：撤最近一条（或指定 changeId）改动，成功回执交给调用方提示。 */
  const undoLatest = useCallback(
    async (changeId?: string): Promise<{ ok: boolean; message: string }> => {
      if (!sessionId || undoing) return { ok: false, message: '' }
      setUndoing(true)
      try {
        const payload = await fetchApi<MasterUndoApplyReply>('/api/master/chat/undo', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id: sessionId, ...(changeId ? { changeId } : {}) }),
        })
        const data = payload.success ? payload.data : null
        const ok = Boolean(data?.ok)
        const message = String(data?.message ?? '')
        if (ok) await refreshUndo(sessionId)
        return { ok, message }
      } catch {
        return { ok: false, message: '' }
      } finally {
        setUndoing(false)
      }
    },
    [refreshUndo, sessionId, undoing],
  )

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
      setAcceptance(null)
      setUndoChanges([])
      setUndoManual(null)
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
      setMessages(restored.messages)
      setAcceptance(restored.acceptance)
      void refreshUndo(sid)
    },
    [loadHistory, onSessionIdChange, refreshUndo, sessionId, t],
  )

  /** 新开一段总管对话：清空 session 与画面，由下一轮发送生成 master- 前缀的新 ID。 */
  const startNewSession = useCallback(() => {
    if (sendingRef.current) return
    setSessionId(undefined)
    onSessionIdChange?.(null)
    setMessages([])
    setMemoryNotice(null)
    setAcceptance(null)
    setUndoChanges([])
    setUndoManual(null)
  }, [onSessionIdChange])

  /** 会话工具条把当前这条删了：画面与外层一起归零。 */
  const handleCurrentDeleted = useCallback(() => {
    setSessionId(undefined)
    onSessionIdChange?.(null)
    setMessages([])
    setMemoryNotice(null)
    setAcceptance(null)
    setUndoChanges([])
    setUndoManual(null)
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
      setAcceptance(null)
      setUndoChanges([])
      setUndoManual(null)
    }
  }, [initialSessionId])

  useEffect(() => {
    if (!initialSessionId) return
    if (messagesRef.current.length > 0) return

    let alive = true
    void (async () => {
      const restored = await loadHistory(initialSessionId)
      if (!alive || !restored) return
      if (restored.messages.length > 0) {
        setMessages((prev) => (prev.length > 0 ? prev : restored.messages))
      }
      if (restored.acceptance) setAcceptance(restored.acceptance)
      void refreshUndo(initialSessionId)
    })()
    return () => {
      alive = false
    }
  }, [initialSessionId, loadHistory, refreshUndo])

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
    acceptance,
    undoChanges,
    undoManual,
    undoing,
    refreshUndo,
    undoLatest,
  }
}
