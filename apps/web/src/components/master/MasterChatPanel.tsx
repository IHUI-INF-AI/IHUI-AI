// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管对话面板（2026-11-29 收口为共用聊天组件；2026-12-10 O76 第三十七刀只剩装配）。
 *
 * 输入框与流式展示区不再自建一套：
 *  - 唯一共享壳 = `ChatStreamPanel`（内部固定 `MessageList` + `MessageInput`，
 *    与 AI 面板 / 新建任务面板 / 主聊天同一件）；
 *  - 总管只额外提供三句开屏提示语（通过 MessageList 的空态附加槽），不复制气泡和输入框。
 * 人格、五件治理工具（注册表/调度/记忆/交付物/工具包）、审批边界仍在 ai-service 固定，前端只负责传话和展示真实结果。
 *
 * 拆分（O76）：类型 → master-chat-panel-types，取数与翻译 → master-chat-panel-model，
 * 会话工具条 → master-session-bar，空态 → master-chat-welcome，发一轮 → use-master-chat-send。
 * 本文件现在只做一件事：把会话状态接到共用壳上。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import { ChatPaneProvider } from '@/stores/chat-pane-context'
import type { ChatMessage } from '@/stores/chat'
import { MasterNudge } from './MasterNudge'
import { MasterMorningBrief } from './MasterMorningBrief'
import { MasterMemoryNotice } from './MasterMemoryNotice'
import { MasterTodayBoard } from './MasterTodayBoard'
import { MasterContextCapsule } from './master-context-capsule'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { toast } from '@/components/common/Toaster'
import {
  buildPlanConfirmText,
  CONFIRM_PLAN_EVENT,
  type DispatchPlan,
} from './MasterDispatchPlanCard'
import { MasterSessionTasks } from './MasterSessionTasks'
import { MASTER_CHAT_PANE_ID, historyMessageToChat } from './master-chat-panel-model'
import { fetchApi } from '@ihui/api-client'
import type {
  MasterChatPanelProps,
  MasterHistoryReply,
  MasterMemoryDistilled,
} from './master-chat-panel-types'
import { MasterChatWelcome } from './master-chat-welcome'
import { MasterSessionBar } from './master-session-bar'
import { MasterTierPicker } from './master-tier-picker'
import { WebMasterComposer } from './web-master-composer'
import { useMasterChatSend } from './use-master-chat-send'
import type { ChatAttachmentInput } from '@ihui/types'

export type { MasterChatPanelProps } from './master-chat-panel-types'

export function MasterChatPanel({
  masterName,
  initialSessionId,
  onSessionIdChange,
  focusOnMount = false,
  pageContext = null,
  showPageContextCapsule = true,
}: MasterChatPanelProps) {
  const t = useTranslations('masterChat')
  const tPlan = useTranslations('masterDispatch')
  // 名字缺省时按当前语言取「总管 / Supervisor」，不再硬编码中文。
  const displayName = masterName || t('masterName')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId)
  // 2026-12-16：对话里不再做 per-turn 的模型覆盖（通用模型下拉会把人格设置里的档位架空）。
  // 选腿只剩一处：工具条上的 MasterTierPicker → 保存到 /api/master/profile 的 modelTier；
  // 这里固定传 'auto'，让 buildMasterChatBody 不发 model 字段，后端按 persona 档位选。
  const model = 'auto'
  const handleModelChange = useCallback(() => {}, [])
  // 用户点 × 撤下页面上下文时记下是哪一页；换一页自动重新带上，回到原页
  // 仍保持撤下，直到点「恢复」。这样「这次不带」不会变成永久失明。
  const [pageContextOffPath, setPageContextOffPath] = useState<string | null>(null)
  const pageContextOff = Boolean(pageContext && pageContextOffPath === pageContext.pathname)
  const effectivePageContext = pageContextOff ? null : pageContext
  const [sending, setSending] = useState(false)
  // 本轮沉淀了长期记忆才亮提示（2026-12-16）；新一轮开始由发消息钩子清空。
  const [memoryNotice, setMemoryNotice] = useState<MasterMemoryDistilled | null>(null)
  const sendingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  // 2026-12-18：流式中点「打断并发送」先记账，等中止收尾 sending=false 后再发这一轮。
  const pendingInterruptRef = useRef<{
    content: string
    attachments?: ChatAttachmentInput[]
  } | null>(null)
  const idRef = useRef(0)
  const messagesRef = useRef<ChatMessage[]>(messages)
  const previousInitialSessionRef = useRef<string | undefined>(initialSessionId)
  // 2026-12-04：当前会话 ID 的 ref 副本。effect 里不能直接用 sessionId（会把自己挂进依赖循环），
  // 也不能只信 previousInitialSessionRef —— 从历史列表切过去的会话只改了 state、prop 仍是 undefined，
  // 点「新建任务」时 previous 读到空就清不掉画面。
  const sessionIdRef = useRef<string | undefined>(initialSessionId)
  messagesRef.current = messages
  sessionIdRef.current = sessionId
  const queryClient = useQueryClient()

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
    [loadHistory, onSessionIdChange, sessionId],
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

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const nextMessageId = useCallback((role: ChatMessage['role']) => {
    idRef.current += 1
    return `master-${role}-${Date.now()}-${idRef.current}`
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const interruptAndSend = useCallback((content: string, attachments?: ChatAttachmentInput[]) => {
    if (!sendingRef.current) return false
    pendingInterruptRef.current = { content, attachments }
    abortRef.current?.abort()
    return true
  }, [])

  const sendMessage = useMasterChatSend({
    masterName: displayName,
    model,
    pageContext: effectivePageContext,
    sessionId,
    setSessionId,
    onSessionIdChange,
    queryClient,
    setMessages,
    setSending,
    nextMessageId,
    sendingRef,
    abortRef,
    onMemoryDistilled: setMemoryNotice,
  })

  // 2026-12-09：方案卡确认。卡片只广播方案，不直接调派发接口 ——
  // 真派的上下文（会话、权限、模型）都在总管这一轮里，交回给总管最稳。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onConfirmPlan = (event: Event) => {
      const detail = (event as CustomEvent<{ plan?: DispatchPlan }>).detail
      if (!detail?.plan) return
      sendMessage(buildPlanConfirmText(detail.plan, tPlan))
    }
    window.addEventListener(CONFIRM_PLAN_EVENT, onConfirmPlan)
    return () => window.removeEventListener(CONFIRM_PLAN_EVENT, onConfirmPlan)
  }, [sendMessage, tPlan])

  // 2026-12-09：失败任务卡的「重试 / 换人重跑 / 我接手」把一句人话放进队列。
  // 这里的口径：不打断正在流式的那一轮；等它结束（sending=false）再取队头发出去。
  const followupPending = useMasterFollowupStore((state) => state.pending)
  useEffect(() => {
    if (!followupPending || sending) return
    const next = useMasterFollowupStore.getState().consume()
    if (next) sendMessage(next)
  }, [followupPending, sending, sendMessage])

  // 流式「打断并发送」：中止收尾后立刻补发刚记下的这一轮草稿（含附件）。
  useEffect(() => {
    if (sending) return
    const pending = pendingInterruptRef.current
    if (!pending) return
    pendingInterruptRef.current = null
    sendMessage(pending.content, pending.attachments)
  }, [sending, sendMessage])

  return (
    <ChatPaneProvider paneId={MASTER_CHAT_PANE_ID}>
      <ChatStreamPanel
        data-testid="master-chat-panel"
        className="flex-1 bg-master-surface"
        messages={messages}
        isStreaming={sending}
        onSend={sendMessage}
        onStop={stop}
        placeholder={t('inputPlaceholder', { name: displayName })}
        model={model}
        onModelChange={handleModelChange}
        messageListBefore={
          <MasterSessionBar
            sessionId={sessionId}
            onSwitch={(sid) => void switchToSession(sid)}
            onNew={startNewSession}
            onCurrentDeleted={handleCurrentDeleted}
            busy={sending}
          />
        }
        // 派活之后进度就长在输入框上方：不用切到「我的任务」才知道跑没跑完。
        // 再往上一条是总管自己的留言：审批卡住或任务失败时它先开口，不等用户来问。
        beforeInput={
          <>
            {/* 总管看的是哪一页，先说在前面：默认带上，点 × 只撤下这一页；
                发送时 effectivePageContext 同步变为 null，请求体里不再有 page_context。 */}
            {pageContext && showPageContextCapsule ? (
              <MasterContextCapsule
                context={pageContext}
                off={pageContextOff}
                onDismiss={() => setPageContextOffPath(pageContext.pathname)}
                onRestore={() => setPageContextOffPath(null)}
              />
            ) : null}
            <MasterNudge sessionId={sessionId} />
            {/* 每天第一次打开时把昨儿的账说一句；当天播过、昨天没跑、取不到数都不出声。 */}
            <MasterMorningBrief />
            {/* 本轮刚沉淀了长期记忆才亮：说清记住几条，真新增的可一键撤销。 */}
            <MasterMemoryNotice
              notice={memoryNotice}
              onDismiss={() => setMemoryNotice(null)}
              onUndone={() => setMemoryNotice(null)}
            />
            <MasterSessionTasks sessionId={sessionId} />
          </>
        }
        messageListProps={{
          emptyTitle: t('emptyTitle', { name: displayName }),
          emptyHint: t('emptyHint'),
          emptyExtra: (
            <div className="space-y-2">
              <MasterTodayBoard />
              <MasterChatWelcome
                masterName={displayName}
                onPrompt={(prompt) => void sendMessage(prompt)}
              />
            </div>
          ),
          assistantLabel: displayName,
        }}
        composerSlot={
          <WebMasterComposer
            placeholder={t('inputPlaceholder', { name: displayName })}
            isStreaming={sending}
            onSend={sendMessage}
            onStop={stop}
            onInterruptAndSend={interruptAndSend}
            focusOnMount={focusOnMount}
            modelSlot={<MasterTierPicker disabled={sending} />}
            onNewSession={startNewSession}
          />
        }
      />
    </ChatPaneProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
