// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'
import type { FallbackEvent } from '@ihui/api-client'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { useApplyDiff } from '@/hooks/use-apply-diff'
import { fetchApi } from '@/lib/api'
import { logger } from '@/lib/logger'
// 遵循统一工程规范):命名错误码的分类处置词表
// (标题/建议仍取 ai.pane.errorCatalog 的既有 139 码表,本层只加"动作"这一维)。
import { useStreamErrorLabels } from '@/lib/stream-error-view'
import { getStreamRuntime } from './use-chat/stream-runtime'
import {
  QUESTION_RESOLVED_EVENT,
  applyQuestionResolvedEvent,
  parseQuestionResolvedPayload,
} from './use-chat/question-resolved'
import { clearCompactionPreview } from './use-chat/stream-handlers'
import {
  clearPendingQuestionIfAny,
  shouldTerminateForModelSwitch,
  terminateActiveStream,
} from './use-chat/model-switch'
import { toast } from '@/components/common'
import type { UseChatReturn, ChatActionContext } from './use-chat/types'

export type { UseChatReturn } from './use-chat/types'

export interface UseChatOptions {
  /**
   * 是否在调用方订阅 messages(默认 true,行为不变)。
   * 流式输出每来一个 token 都会换 messages 数组引用;根级大组件(AISidePanel)传 false 后
   * 不再跟着每 token 整树重渲染,消息区改由内部按需订阅消息的组件自己更新。
   */
  subscribeMessages?: boolean
}

const EMPTY_MESSAGES: never[] = []

export function useChat(options?: UseChatOptions): UseChatReturn {
  const subscribeMessages = options?.subscribeMessages !== false
  // 票60 步序四:窗格寻址入口。无 ChatPaneProvider 时恒返回单例 useChatStore,
  // 行为与改造前逐字节等价;Provider 内返回该窗格的独立实例。
  const chatStore = usePaneChatStore()
  const messages = chatStore((s) => (subscribeMessages ? s.messages : EMPTY_MESSAGES))
  const currentModel = chatStore((s) => s.currentModel)
  const isStreaming = chatStore((s) => s.isStreaming)
  const error = chatStore((s) => s.error)
  // P4-2: fallback 通知状态(主模型失败切换到备用模型时设置,UI 展示横幅)
  const [fallbackNotice, setFallbackNotice] = React.useState<FallbackEvent | null>(null)

  const router = useRouter()
  const queryClient = useQueryClient()
  // ChatMode 斜杠命令 toast i18n(2026-07-28 立,模块级函数无法调 hook,由此处传入 t)
  const t = useTranslations('chat')
  // 遵循统一工程规范)。
  // 与 chat 命名空间**刻意分开** —— chat 正被并行工作流写,共用一支必然冲突。
  const streamErrorLabels = useStreamErrorLabels()
  // 票60 步序三(2026-10-18):abort 域收进按 store 实例隔离的运行时记录(stream-runtime.ts)。
  // 步序四起 chatStore 来自 usePaneChatStore():无 Provider 时仍是单例 useChatStore,
  // 恒同一份记录 ⇒ 与原 React.useRef 行为逐字节等价;窗格实例各挂各的记录,互不串扰。
  const abortRef = getStreamRuntime(chatStore).abortRef
  // P1 错误重试(2026-07-23):保存最后发送内容,toast 加 retry 按钮
  const lastSentContentRef = React.useRef('')
  // #10 sendAnswer 错误重试(2026-07-25 立):保存最后回答内容,toast 加 retry 按钮
  // 与 lastSentContentRef 对称,sendAnswer catch 块复用 sendMessage 路径的 retry 模式
  const lastSentAnswerRef = React.useRef<{ answer: string; questionId: string } | null>(null)
  // 2026-08-06 修复:聊天发送在途锁。原防重仅靠 store.isStreaming,但 sendMessage
  // 在 createConversation 网络往返完成后才 setStreaming(true),期间用户快速连按
  // Enter/双击发送可重复建会话/发消息。此 ref 在函数入口即置位,覆盖所有 await 间隙。
  const sendInFlightRef = React.useRef(false)

  const conversationId = chatStore((s) => s.conversationId)
  // 2026-08-21 修复(C3):流代际计数。每次新流开始 ++;旧流 finally 据此判断
  // 自己是否仍是最新流,避免被 abort 的旧流把新流/新会话的 isStreaming 错误置 false。
  const streamGenerationRef = React.useRef(0)
  // 2026-08-21 修复(C3):当前活跃流绑定的会话 id,用于切换会话时识别并 abort 旧流
  const streamConversationRef = React.useRef<string | null>(null)
  React.useEffect(() => {
    // 2026-08-21 修复(C5):仅在"离开流绑定的会话"时清空重试上下文。
    // 原缺陷:sendMessage 新建会话也会触发 conversationId 变化(null → newId),
    // 无条件清空会把刚存入的 lastSentContentRef 抹掉,导致新会话里流失败后
    // retry 按钮调 sendMessage('') 静默 return,重试永远无效。
    // 判定:活跃流绑定会话 === 新会话 id(sendMessage 刚创建)→ 保留;否则清空。
    const streamConv = streamConversationRef.current
    const leftStreamConversation = !abortRef.current || streamConv !== conversationId
    if (leftStreamConversation) {
      lastSentContentRef.current = ''
      lastSentAnswerRef.current = null
    }
    // 2026-08-21 修复(C3):切换会话时终止旧会话进行中的流。
    // 原缺陷:旧流不终止 → ① 全局 isStreaming 锁死新会话输入(重连时最长数分钟)
    // ② 旧流 token 持续消耗计费但无处显示 ③ 旧流 onAgentDelta 持续写入全局
    // subAgentActivities,污染新会话的 SubAgent 面板。
    // abort 后走 catch 的 AbortError 静默分支(非超时 abort 不报错),finally 由
    // 代际守卫跳过全局状态清理,不影响新会话。
    if (abortRef.current && streamConv !== conversationId) {
      // 2026-09-21 修复:旧流被 abort 后其 finally 会被代际守卫跳过,全局"压缩中"预告态
      // 必须在这里回收,否则灰条跟着用户留在新会话界面里。
      clearCompactionPreview()
      abortRef.current.abort()
    }
  }, [conversationId])

  const ctx: ChatActionContext = {
    t,
    router,
    queryClient,
    setFallbackNotice,
    abortRef,
    lastSentContentRef,
    lastSentAnswerRef,
    sendInFlightRef,
    streamGenerationRef,
    streamConversationRef,
    // 遵循统一工程规范):命名错误码的分类处置词表。
    // 这里把 hook 的产物**一次性**塞进 ctx,发送链内部就不必再调 hook(它是模块级函数)。
    streamErrorLabels,
  }

  // 2026-12-20 首屏瘦身：发送链（send-message 约 14 万字节 + send-answer 约 4.6 万字节，
  // 连同它们依赖的媒体模型校验/检查点/工作区等）只在用户真正发送/作答时才需要执行。
  // 原先在模块加载期同步 import，导致每个页面首屏都要多下载并解析这一大包。改为调用瞬间
  // 才动态加载；本次渲染的 ctx / chatStore 放进 ref，保证动作里拿到最新的路由、i18n 与 store。
  const actionDepsRef = React.useRef({ ctx, chatStore })
  actionDepsRef.current = { ctx, chatStore }

  const sendMessage = React.useCallback<UseChatReturn['sendMessage']>(
    async (content, opts) => {
      try {
        const { createSendMessage } = await import('./use-chat/send-message')
        const deps = actionDepsRef.current
        return await createSendMessage(deps.ctx, deps.chatStore)(content, opts)
      } catch (err) {
        logger.error('sendMessage module load failed', err)
        toast.error(t('sendFailed'))
        return false
      }
    },
    [t],
  )
  const sendAnswer = React.useCallback<UseChatReturn['sendAnswer']>(
    async (answer) => {
      try {
        const { createSendAnswer } = await import('./use-chat/send-answer')
        const deps = actionDepsRef.current
        await createSendAnswer(deps.ctx, deps.chatStore)(answer)
      } catch (err) {
        logger.error('sendAnswer module load failed', err)
        toast.error(t('sendFailed'))
      }
    },
    [t],
  )
  // 2026-11-08 立:内联提问卡的结构化答复(阻塞式端点优先,404/失败回退旧链路)
  const submitQuestionResponse = React.useCallback<UseChatReturn['submitQuestionResponse']>(
    async (response) => {
      const { createSubmitQuestionResponse } = await import('./use-chat/send-answer')
      const deps = actionDepsRef.current
      return await createSubmitQuestionResponse(deps.ctx, deps.chatStore)(response)
    },
    [],
  )

  // V3 #68(2026-09-27 立):终止在途流的**唯一**出口,由「停止」按钮与「流式中切换模型」共用。
  // 动作与原 stop() 逐条等值(标记中断 → 通知网关 → abort → 回收压缩预告),
  // 差别只在 notice:用户自己点停止不需要额外解释,被动终止(换模型)必须让他看见理由。
  const terminateStream = React.useCallback(
    (notice?: string): boolean =>
      terminateActiveStream({
        abortRef,
        conversationId: chatStore.getState().conversationId,
        findInterruptedAssistantId: () => {
          const st = chatStore.getState()
          return (
            st.messages.find((m) => m.role === 'assistant' && m.streamCompleted === false)?.id ??
            null
          )
        },
        setInterruptedMessage: (id) => chatStore.getState().setInterruptedMessage(id),
        // 2026-09-18 立:停止动作的服务端闭环 —— 本地 abort 只断开 SSE 连接,网关侧上游
        // fetch 原要等 15s 宽限期超时才中止,期间 ai-service 的工具子进程/浏览器操作仍
        // 继续执行(浪费额度 + 留下脏状态)。这里同步通知网关中止该会话的上游流。
        // fire-and-forget:失败静默降级,绝不阻塞本地停止(体验优先)。
        notifyServerAbort: (payload) => {
          void fetchApi('/api/ai/chat/abort', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }).catch(() => {})
        },
        clearCompactionPreview,
        // 提问挂在这条流上:终止时一并清掉未回答的提问,否则弹窗残留、
        // 答案投给一条已终止的流(用户以为生效了)。返回"是否真清到"驱动提示。
        clearPendingQuestion: () => clearPendingQuestionIfAny(chatStore.getState()),
        questionCancelledNotice: t('questionCancelledByStop'),
        notice,
        // 两条说明合成一条:标题说提问被取消,描述说为什么停(不叠两条 toast)。
        showNotice: (message, description) =>
          toast.info(message, description ? { description } : undefined),
      }),
    [chatStore, t],
  )

  const stop = React.useCallback(() => {
    // #21 中断后追加指令继续(2026-09-13 立):abort 前记录被中断的 assistant 消息,
    // 输入框上方据此显示「追加指令继续」提示条。
    terminateStream()
  }, [terminateStream])

  // V3 #68:流式中切换模型 → 终止当前这一轮,并让下一轮自动用新模型(用户不必重发/重开对话)。
  // 与"切换会话"effect 同一条设计:abort 后走 catch 的 AbortError 静默分支,
  // 该流自己的 finally 仍是最新代际 ⇒ isStreaming 正常置回 false,界面不会看着像卡住。
  const previousModelRef = React.useRef(currentModel)
  React.useEffect(() => {
    const previousModel = previousModelRef.current
    previousModelRef.current = currentModel
    if (
      !shouldTerminateForModelSwitch({
        previousModel,
        currentModel,
        hasLiveStream: Boolean(abortRef.current),
      })
    ) {
      return
    }
    // 无在途流 = 纯换档,静默生效,不打扰(下面 terminateStream 也会兜同样的判据)。
    terminateStream(t('modelSwitchStopped', { model: currentModel }))
  }, [currentModel, terminateStream, t])

  // 跳过当前挂起的提问:不续流 LLM,允许用户继续发新消息
  const skipQuestion = React.useCallback(() => {
    chatStore.getState().clearPendingQuestion()
  }, [chatStore])

  // SSE `question-resolved` 结算帧落地点(2026-11-08 立)。
  // 当前 api-client 只把 `question` 帧交给 onQuestion,`question-resolved` 尚未有专用回调;
  // 传输层(streamChat 的解析分支 / WS 中继)解析出该帧后 dispatch `ihui:question-resolved`,
  // detail 为对象或 SSE data 原文。这里只做「按 questionId 匹配 → 清挂起态」:
  // 不匹配的帧一律忽略,不覆盖当前提问。api-client 补上 onQuestionResolved 后,
  // 在 send-message.ts 的同名回调里调 applyQuestionResolvedEvent 即可,无需改本层。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const handleResolved = (event: Event): void => {
      const frame = parseQuestionResolvedPayload((event as CustomEvent<unknown>).detail)
      if (!frame) return
      applyQuestionResolvedEvent(chatStore, frame)
    }
    window.addEventListener(QUESTION_RESOLVED_EVENT, handleResolved as EventListener)
    return () =>
      window.removeEventListener(QUESTION_RESOLVED_EVENT, handleResolved as EventListener)
  }, [chatStore])

  // 组件卸载时中止进行中的流式请求,避免后台僵尸请求
  React.useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const clearMessages = chatStore((s) => s.clearMessages)
  const setModel = chatStore((s) => s.setModel)
  const pendingQuestion = chatStore((s) => s.pendingQuestion)
  // P4-2: 清除 fallback 通知(用户关闭横幅时调用)
  const clearFallbackNotice = React.useCallback(() => setFallbackNotice(null), [])

  // P3 Inline Diff Apply 工作流:Accept 调 API 写入文件,Reject 纯前端标记
  // #14 批量:applyAllDiffs/rejectAllDiffs 面向消息内全部待决 diff 卡(2026-09-13 立)
  const { applyDiff, rejectDiff, applyAllDiffs, rejectAllDiffs, applyDiffSelection } =
    useApplyDiff()

  return {
    messages,
    currentModel,
    isStreaming,
    error,
    pendingQuestion,
    fallbackNotice,
    sendMessage,
    sendAnswer,
    submitQuestionResponse,
    skipQuestion,
    stop,
    clearMessages,
    setModel,
    clearFallbackNotice,
    applyDiff,
    rejectDiff,
    applyAllDiffs,
    rejectAllDiffs,
    applyDiffSelection,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
