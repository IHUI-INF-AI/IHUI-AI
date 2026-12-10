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
import type { QueryClient } from '@tanstack/react-query'
import type { ChatAttachmentInput } from '@ihui/types'

import type { ChatMessage } from '@/stores/chat'
import { masterStageText } from './master-utils'
import {
  MAX_ATTACHMENTS_PER_TURN,
  buildMasterChatBody,
  readAttachmentContext,
  toMasterToolCalls,
} from './master-chat-panel-model'
import type { MasterChatPanelProps } from './master-chat-panel-types'
import { createBubbleUpsert } from './master-chat-bubble'
import { postMasterFallback } from './master-chat-fallback'
import { readMasterStream } from './master-chat-stream-reader'

export interface UseMasterChatSendOptions {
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
}: UseMasterChatSendOptions) {
  return useCallback(
    (content: string, attachments?: ChatAttachmentInput[]) => {
      const message = content.trim()
      if (!message || sendingRef.current) return false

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
        // 2026-12-03 流式分段：过渡语（调工具前那句"我看看"）与最终答案分开累积。
        // 只有答案阶段才写进气泡正文，避免两种文字粘在一起、收尾时又整段被覆盖而跳字。
        let accumulated = ''
        let answer = ''
        let phase: 'opening' | 'tool' | 'answer' = 'opening'
        let finalArrived = false

        /** 同一条助手气泡按 id 就地更新：流式追加文字、收尾时用权威文本覆盖。 */
        const upsertBubble = createBubbleUpsert(assistantId, setMessages)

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
          const block = await readAttachmentContext(files)
          attachmentContext = block.context
          if (block.failures.length > 0) {
            appendSystem(
              `有些附件没能读成正文:\n${block.failures.map((item) => `- ${item}`).join('\n')}`,
            )
          }
        }

        const requestBody = buildMasterChatBody({
          message,
          sessionId,
          masterName,
          attachmentContext,
          pageContext,
          model,
        })

        try {
          // 2026-12-03 流式打磨：优先走 SSE —— 文字边生成边出现，工具调用有阶段提示。
          const response = await fetch('/api/master/chat/stream', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
            },
            body: requestBody,
            signal: controller.signal,
          })

          await readMasterStream(response, {
            onToken: (text) => {
              if (phase === 'tool') phase = 'answer'
              if (phase === 'answer') {
                answer += text
                upsertBubble(answer)
              } else {
                accumulated += text
                upsertBubble(accumulated)
              }
            },
            onStage: (stage, tools) => {
              if (stage === 'tool_call') {
                // 进入工具阶段：后续文字只可能是答案，过渡语到此为止。
                // 文案走 masterStageText：用户看「交给子智能体去做」，不看 agent_ops。
                phase = 'tool'
                upsertBubble(masterStageText(tools))
              } else if (stage === 'tool_result') {
                // 工具名对用户是黑话，这里只说结果到没到，不列英文名
                upsertBubble(answer || '工具跑完了，正在整理结果…')
              } else if (stage === 'summarize') {
                upsertBubble(answer || '正在整理结果…')
              }
            },
            onFinal: (data) => {
              finalArrived = true
              if (data.session_id) {
                setSessionId(data.session_id)
                onSessionIdChange?.(data.session_id)
              }
              const toolCalls = toMasterToolCalls(data.tool_calls)
              upsertBubble(data.final_response || `（${masterName}没有返回文本）`, {
                model: data.model,
                ...(toolCalls.length > 0 ? { toolCalls } : {}),
              })
            },
          })

          if (!finalArrived) {
            throw new Error('流式连接意外中断，请重试')
          }
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            appendSystem('已停止本次回答。')
            return
          }

          // 一个字的正文都没拿到 ⇒ 退回非流式老通道，不让"新通道故障"变成"完全不能用"。
          if (!accumulated && !answer) {
            try {
              const data = await postMasterFallback(requestBody, controller.signal)
              if (data.session_id) {
                setSessionId(data.session_id)
                onSessionIdChange?.(data.session_id)
              }
              const toolCalls = toMasterToolCalls(data.tool_calls)
              upsertBubble(data.final_response || `（${masterName}没有返回文本）`, {
                model: data.model,
                ...(toolCalls.length > 0 ? { toolCalls } : {}),
              })
              return
            } catch (fallbackErr) {
              if (fallbackErr instanceof Error && fallbackErr.name === 'AbortError') {
                appendSystem('已停止本次回答。')
                return
              }
              // 两条通道都失败：以**回落通道**的原因为准。
              // 流式那句"流式通道不可用（HTTP 403）"是内部降级路径的中间态，直接吐给用户
              // 等于让人去看实现细节；回落这一步才是真正让这次发送失败的地方。
              upsertBubble(
                `调用失败：${fallbackErr instanceof Error ? fallbackErr.message : '发送失败'}`,
                { error: true },
              )
              return
            }
          }

          const text = err instanceof Error ? err.message : '发送失败'
          upsertBubble(`调用失败：${text}`, { error: true })
        } finally {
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
      onSessionIdChange,
      pageContext,
      queryClient,
      sendingRef,
      sessionId,
      setMessages,
      setSending,
      setSessionId,
    ],
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
