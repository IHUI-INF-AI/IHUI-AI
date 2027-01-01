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
 * 2026-12-19：会话状态与历史回放进 use-master-chat-session，本文件只做装配。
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
import { MasterAcceptanceCard } from './master-acceptance-card'
import { MasterUndoBar } from './master-undo-bar'
import { MasterFloatAssist } from './master-float-assist'
import { MasterTodayBoard } from './MasterTodayBoard'
import { MasterContextCapsule } from './master-context-capsule'
import { useMasterFollowupStore } from '@/stores/master-followup'
import {
  buildPlanConfirmText,
  CONFIRM_PLAN_EVENT,
  type DispatchPlan,
} from './MasterDispatchPlanCard'
import { MasterSessionTasks } from './MasterSessionTasks'
import { MASTER_CHAT_PANE_ID } from './master-chat-panel-model'
import type { MasterChatPanelProps } from './master-chat-panel-types'
import { MasterChatWelcome } from './master-chat-welcome'
import { MasterSessionBar } from './master-session-bar'
import { MasterTierPicker } from './master-tier-picker'
import { WebMasterComposer } from './web-master-composer'
import { useMasterChatSend } from './use-master-chat-send'
import { useMasterChatSession } from './use-master-chat-session'
import type { ChatAttachmentInput } from '@ihui/types'

export function MasterChatPanel({
  masterName,
  initialSessionId,
  onSessionIdChange,
  focusOnMount = false,
  pageContext = null,
  showPageContextCapsule = true,
  minimalWelcome = false,
  floatAssist = false,
}: MasterChatPanelProps) {
  const t = useTranslations('masterChat')
  const tPlan = useTranslations('masterDispatch')
  // 名字缺省时按当前语言取「总管 / Supervisor」，不再硬编码中文。
  const displayName = masterName || t('masterName')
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
  const abortRef = useRef<AbortController | null>(null)
  // 2026-12-25：流式中点发送先记账，等当前回复收尾 sending=false 后再按队列发出，不打断当前回复。
  const pendingFollowUpRef = useRef<{
    content: string
    attachments?: ChatAttachmentInput[]
  } | null>(null)
  const idRef = useRef(0)
  const queryClient = useQueryClient()
  const {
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
  } = useMasterChatSession({ initialSessionId, onSessionIdChange })

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  // 一轮收尾（或切会话）后刷新可撤回改动：总管改完配置/建完定时任务，撤回条立即可见。
  useEffect(() => {
    if (sending || !sessionId) return
    void refreshUndo(sessionId)
  }, [sending, sessionId, refreshUndo])

  const nextMessageId = useCallback((role: ChatMessage['role']) => {
    idRef.current += 1
    return `master-${role}-${Date.now()}-${idRef.current}`
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const queueFollowUp = useCallback(
    (content: string, attachments?: ChatAttachmentInput[]) => {
      if (!sendingRef.current) return false
      pendingFollowUpRef.current = { content, attachments }
      return true
    },
    [sendingRef],
  )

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

  // 流式队列跟进：本轮收尾后按顺序发出刚记下的这一轮草稿（含附件），不停止当前回复。
  useEffect(() => {
    if (sending) return
    const pending = pendingFollowUpRef.current
    if (!pending) return
    pendingFollowUpRef.current = null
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
            {/* 最近一次异步派发的结构化对账（2026-12-30）：达成/部分达成/未达成/无法验证。 */}
            <MasterAcceptanceCard acceptance={acceptance} />
            {/* 本会话还能撤回的改动（2026-12-30）：一条人话 + 一键撤回，失败如实提示。 */}
            <MasterUndoBar
              changes={undoChanges}
              manual={undoManual}
              undoing={undoing}
              onUndo={undoLatest}
            />
            <MasterSessionTasks sessionId={sessionId} />
            {/* 悬浮窗 2.0：最近结果卡 + 三枚一键快速追问（Y1-Q4-02）。 */}
            {floatAssist ? (
              <MasterFloatAssist
                messages={messages}
                sending={sending}
                onSend={(text) => void sendMessage(text)}
              />
            ) : null}
          </>
        }
        messageListProps={{
          emptyTitle: t('emptyTitle', { name: displayName }),
          emptyHint: t('emptyHint'),
          // 今日总账 + 欢迎语块较高：中等高度下让空态隐去吉祥物/口号/提示，避免正文被输入框裁切
          emptyExtraDense: true,
          emptyExtra: minimalWelcome ? (
            <MasterChatWelcome
              masterName={displayName}
              onPrompt={(prompt) => void sendMessage(prompt)}
              showStarters={false}
            />
          ) : (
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
            onQueueFollowUp={queueFollowUp}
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
