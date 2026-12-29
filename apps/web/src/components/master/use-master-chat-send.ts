// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管对话的「发一轮」（2026-12-10 O76 第三十七刀），从 MasterChatPanel 整段抽出。
 *
 * 这段是面板里最长也最险的一块：SSE 流式、过渡语与答案分段、断线回落非流式、
 * 中止、附件上下文。混在 UI 里读不出主链，抽成 hook 后规则只有一句：
 * **先流式，流不动就回落，回落也失败才报错** —— 绝不让"新通道故障"变成"完全不能用"。
 */
import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import { useTranslations } from 'next-intl'
import type { QueryClient } from '@tanstack/react-query'
import type { ChatAttachmentInput } from '@ihui/types'
import {
  INITIAL_MASTER_TURN_STATE,
  masterTurnFinished,
  masterTurnText,
  masterWaitText,
  reduceMasterTurn,
  type MasterTurnState,
} from '@ihui/shared/master/chat'
import { masterStageText } from '@ihui/shared'

import type { ChatMessage } from '@/stores/chat'
import {
  loadDesktopCustomInstructionsDirective,
  loadDesktopModelSpeed,
} from '@/lib/desktop-custom-instructions'
import { describeMasterError } from './master-error-text'
import {
  MAX_ATTACHMENTS_PER_TURN,
  buildMasterChatBody,
  readAttachmentContext,
  toMasterToolCalls,
} from './master-chat-panel-model'
import type { MasterChatPanelProps, MasterMemoryDistilled } from './master-chat-panel-types'
import { createBubbleUpsert } from './master-chat-bubble'
import { postMasterFallback } from './master-chat-fallback'
import { runMasterChatStream } from './master-chat-stream-reader'

interface UseMasterChatSendOptions {
  masterName: string
  model: string
  pageContext: MasterChatPanelProps['pageContext']
  sessionId?: string
  setSessionId: (sid: string | undefined) => void
  onSessionIdChange?: (sessionId: string | null) => void
  queryClient: QueryClient
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>
  setSending: (value: boolean) => void
  nextMessageId: (role: ChatMessage['role']) => string
  sendingRef: MutableRefObject<boolean>
  abortRef: MutableRefObject<AbortController | null>
  /** 每轮开始时清空、最终结果带回沉淀信息时上报（2026-12-16 记忆透明提示用）。 */
  onMemoryDistilled?: (info: MasterMemoryDistilled | null) => void
}

export function useMasterChatSend({
  masterName,
  model,
  pageContext,
  sessionId,
  setSessionId,
  onSessionIdChange,
  queryClient,
  setMessages,
  setSending,
  nextMessageId,
  sendingRef,
  abortRef,
  onMemoryDistilled,
}: UseMasterChatSendOptions) {
  const t = useTranslations('masterChatSend')
  const rootT = useTranslations()
  const chatFeedT = useTranslations('master.chatFeed')
  // 等待分段与文案取词走共享层同一份判据（@ihui/shared/master/chat），RN 端同一份；
  // 「已等 X」的文案在 shared 词库 master.chatFeed 下，Web 与手机端读到同一套。
  const formatWait = (seconds: number): string =>
    masterWaitText(seconds, (key, params) => chatFeedT(key, params))
  // 阶段话术（2026-12-29 跨端统一）：tool→词条键映射与拼接规则都在 shared 的
  // masterStageText 里，RN/小程序同一份；词条在 shared 词库 master.chatFeed 下。
  const stageText = (tools?: readonly string[] | null): string =>
    masterStageText(tools, (key, params) => chatFeedT(key, params))
  return useCallback(
    (content: string, attachments?: ChatAttachmentInput[]) => {
      const message = content.trim()
      if (!message || sendingRef.current) return false

      // 新的一轮开始：上一轮的记忆提示不能继续挂在输入框上方冒充这一轮。
      onMemoryDistilled?.(null)

      // 附件先收下，正文在异步块里读（2026-12-04：此前这里直接拒收，用户想扔份
      // PDF / 日志给总管看只能靠口述）。上限与 api 层同值，超出的不读、不静默。
      const files = (attachments ?? []).slice(0, MAX_ATTACHMENTS_PER_TURN)

      sendingRef.current = true
      setSending(true)
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId('user'),
          role: 'user',
          content:
            files.length > 0
              ? `${message}\n\n📎 ${files.map((file) => file.name).join('、')}`
              : message,
          createdAt: Date.now(),
        },
      ])

      const controller = new AbortController()
      abortRef.current = controller

      void (async () => {
        const assistantId = nextMessageId('assistant')
        // 2026-12-22 跨端统一：过渡语 / 工具阶段 / 答案阶段的状态推进走共享 reducer
        // （@ihui/shared/master/chat），RN 端同一份；Web 这里只加阶段话术与等待计时。
        let turn: MasterTurnState = INITIAL_MASTER_TURN_STATE

        /** 同一条助手气泡按 id 就地更新：流式追加文字、收尾时用权威文本覆盖。 */
        const upsertBubble = createBubbleUpsert(assistantId, setMessages)

        // 等待计时（2026-12-15）：派活是同步等待，一两分钟很常见。界面只有一行不动的
        // 阶段话术时，用户分不清"在跑"和"卡死"。每 5 秒把「已等 X」拼到阶段话术后面；
        // 一旦有答案进来、进入下一阶段或本轮结束就停，不让秒数粘在答案上。
        let waitTimer: ReturnType<typeof setInterval> | null = null
        let waitBase = ''
        let waitStart = 0
        const stopWaitTimer = () => {
          if (waitTimer) {
            clearInterval(waitTimer)
            waitTimer = null
          }
        }
        const startWaitTimer = (line: string) => {
          stopWaitTimer()
          waitBase = line.replace(/…$/, '')
          waitStart = Date.now()
          waitTimer = setInterval(() => {
            const span = formatWait(Math.round((Date.now() - waitStart) / 1000))
            if (span) upsertBubble(chatFeedT('waiting', { base: waitBase, span }))
          }, 5000)
        }

        // 系统消息（附件失败/中止）走同一处追加，别在三处各写一份 setMessages。
        const appendSystem = (text: string) => {
          setMessages((prev) => [
            ...prev,
            { id: nextMessageId('system'), role: 'system', content: text, createdAt: Date.now() },
          ])
        }

        // 附件正文：先按 fileId 转 markdown，再整块走 attachment_context 上送。
        // 不拼进 message —— message 上限 8000 字，一份 PDF 动辄数万字，拼进去只会被截掉。
        let attachmentContext = ''
        if (files.length > 0) {
          const block = await readAttachmentContext(files, t, rootT)
          attachmentContext = block.context
          if (block.failures.length > 0) {
            appendSystem(
              t('attachmentFailures', {
                failures: block.failures.map((item) => `- ${item}`).join('\n'),
              }),
            )
          }
        }

        let customInstructions = ''
        let modelSpeed = 'default'
        try {
          customInstructions = await loadDesktopCustomInstructionsDirective()
          modelSpeed = await loadDesktopModelSpeed()
        } catch {
          customInstructions = ''
          modelSpeed = 'default'
        }

        const requestBody = buildMasterChatBody(
          {
            message,
            sessionId,
            masterName,
            attachmentContext,
            pageContext,
            model,
            modelSpeed,
            customInstructions,
          },
          rootT,
        )

        try {
          // 2026-12-03 流式打磨：优先走 SSE —— 文字边生成边出现，工具调用有阶段提示。
          await runMasterChatStream({
            path: '/api/master/chat/stream',
            body: requestBody,
            signal: controller.signal,
            handlers: {
              onToken: (text) => {
                stopWaitTimer()
                turn = reduceMasterTurn(turn, { type: 'token', text })
                upsertBubble(masterTurnText(turn, ''))
              },
              onStage: (stage, tools) => {
                const before = turn
                turn = reduceMasterTurn(turn, { type: 'stage', stage, tools })
                if (stage === 'tool_call') {
                  // 进入工具阶段：后续文字只可能是答案，过渡语到此为止。
                  // 文案走 masterStageText：用户看「交给子智能体去做」，不看 agent_ops。
                  const stageLine = stageText(tools)
                  startWaitTimer(stageLine)
                  upsertBubble(stageLine)
                } else if (stage === 'tool_result') {
                  // 工具名对用户是黑话，这里只说结果到没到，不列英文名。
                  // 计时继续：整理结果是整轮里最长的一段，这里停表等于最长那段看不见秒数。
                  // 已经有答案在流时不计时——那时气泡里是正文，拼「已等」会把正文搅乱。
                  stopWaitTimer()
                  if (before.answer) {
                    upsertBubble(masterTurnText(turn, ''))
                  } else {
                    startWaitTimer(t('toolDone'))
                    upsertBubble(t('toolDone'))
                  }
                } else if (stage === 'summarize') {
                  stopWaitTimer()
                  if (before.answer) {
                    upsertBubble(masterTurnText(turn, ''))
                  } else {
                    startWaitTimer(t('summarizing'))
                    upsertBubble(t('summarizing'))
                  }
                }
              },
              onFinal: (data) => {
                stopWaitTimer()
                turn = reduceMasterTurn(turn, { type: 'final', reply: data })
                onMemoryDistilled?.(data.memory_distilled ?? null)
                if (data.session_id) {
                  setSessionId(data.session_id)
                  onSessionIdChange?.(data.session_id)
                }
                const toolCalls = toMasterToolCalls(data.tool_calls)
                upsertBubble(masterTurnText(turn, t('noText', { name: masterName })), {
                  model: data.model,
                  ...(toolCalls.length > 0 ? { toolCalls } : {}),
                })
              },
            },
          })

          if (!masterTurnFinished(turn)) {
            throw new Error(t('streamInterrupted'))
          }
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            appendSystem(t('stopped'))
            return
          }

          // 一个字的正文都没拿到 ⇒ 退回非流式老通道，不让"新通道故障"变成"完全不能用"。
          if (!turn.opening && !turn.answer) {
            try {
              const data = await postMasterFallback(requestBody, controller.signal)
              onMemoryDistilled?.(data.memory_distilled ?? null)
              if (data.session_id) {
                setSessionId(data.session_id)
                onSessionIdChange?.(data.session_id)
              }
              const toolCalls = toMasterToolCalls(data.tool_calls)
              upsertBubble(data.final_response || t('noText', { name: masterName }), {
                model: data.model,
                ...(toolCalls.length > 0 ? { toolCalls } : {}),
              })
              return
            } catch (fallbackErr) {
              if (fallbackErr instanceof Error && fallbackErr.name === 'AbortError') {
                appendSystem(t('stopped'))
                return
              }
              // 两条通道都失败：以**回落通道**的原因为准。
              // 流式那句"流式通道不可用（HTTP 403）"是内部降级路径的中间态，直接吐给用户
              // 等于让人去看实现细节；回落这一步才是真正让这次发送失败的地方。
              // 文案同样要过 describeMasterError：裸 err.message 会把
              // "Failed to fetch"、"Cannot read properties of null" 这类英文原文甩给用户。
              upsertBubble(
                t('callFailed', { error: describeMasterError(fallbackErr, t('sendFailed')) }),
                {
                  error: true,
                },
              )
              return
            }
          }

          const text = describeMasterError(err, t('sendFailed'))
          upsertBubble(t('callFailed', { error: text }), { error: true })
        } finally {
          stopWaitTimer()
          sendingRef.current = false
          setSending(false)
          if (abortRef.current === controller) abortRef.current = null
          // 一段对话结束后列表里的"最近更新"要跟上，否则抽屉里还是旧标题与旧时间。
          void queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
        }
      })()

      return true
    },
    [
      abortRef,
      masterName,
      model,
      nextMessageId,
      onMemoryDistilled,
      onSessionIdChange,
      pageContext,
      queryClient,
      rootT,
      sendingRef,
      sessionId,
      setMessages,
      setSending,
      setSessionId,
      t,
    ],
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
