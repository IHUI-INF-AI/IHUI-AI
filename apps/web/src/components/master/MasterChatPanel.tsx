// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管对话面板(2026-11-29 收口为共用聊天组件)。
 *
 * 输入框与流式展示区不再自建一套:
 *  - 消息区 = 仓库共用 `MessageList`(与 AI 面板 / 新建任务面板同一件);
 *  - 输入区 = 仓库共用 `MessageInput`(同一套工具栏、发送态、停止态、附件入口);
 *  - 总管只额外提供三句开屏提示语(通过 MessageList 的空态附加槽),不复制气泡和输入框。
 * 人格、三工具、审批边界仍在 ai-service 固定,前端只负责传话和展示真实结果。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { ChatAttachmentInput } from '@ihui/types'

import { MessageList } from '@/components/chat/message-list/MessageList'
import { MessageInput } from '@/components/chat/message-input'
import { ChatPaneProvider } from '@/stores/chat-pane-context'
import type { ChatMessage } from '@/stores/chat'

interface MasterReply {
  final_response?: string
  session_id?: string
  display_name?: string
  model?: string
  trace?: unknown[]
}

interface MasterChatPanelProps {
  masterName?: string
  /** 当前总管对话 sessionId(面板重开时继续同一会话;由 ai-panel store 提供) */
  initialSessionId?: string
  /** 会话创建/续接时把 sessionId 交给外层,供总管对话续接；运行列表按 owner 收口，不再按会话裁剪 */
  onSessionIdChange?: (sessionId: string) => void
}

/** 总管对话专属的 pane 身份:让共用 MessageInput 的草稿/附件态与主聊天互不串扰。 */
const MASTER_CHAT_PANE_ID = 'master-chat-panel'

export function MasterChatPanel({
  masterName = '总管',
  initialSessionId,
  onSessionIdChange,
}: MasterChatPanelProps) {
  const t = useTranslations('chat')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId)
  const [model, setModel] = useState('auto')
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const idRef = useRef(0)

  const nextMessageId = useCallback((role: ChatMessage['role']) => {
    idRef.current += 1
    return `master-${role}-${Date.now()}-${idRef.current}`
  }, [])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const sendMessage = useCallback(
    (content: string, attachments?: ChatAttachmentInput[]) => {
      const message = content.trim()
      if (!message || sendingRef.current) return false

      if (attachments && attachments.length > 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextMessageId('system'),
            role: 'system',
            content: '总管对话暂不支持附件，请直接用文字描述需求。',
            createdAt: Date.now(),
          },
        ])
        return false
      }

      sendingRef.current = true
      setSending(true)
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId('user'),
          role: 'user',
          content: message,
          createdAt: Date.now(),
        },
      ])

      const controller = new AbortController()
      abortRef.current = controller

      void (async () => {
        try {
          const response = await fetch('/api/master/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message,
              session_id: sessionId,
              max_iterations: 6,
              master_name: masterName,
              ...(model && model !== 'auto' ? { model } : {}),
            }),
            signal: controller.signal,
          })
          const payload = (await response.json().catch(() => ({}))) as {
            code?: number
            message?: string
            errorCode?: string
            data?: MasterReply
          }
          if (!response.ok || payload.code !== 0 || !payload.data) {
            throw new Error(payload.errorCode || payload.message || `HTTP ${response.status}`)
          }
          if (payload.data.session_id) {
            setSessionId(payload.data.session_id)
            onSessionIdChange?.(payload.data.session_id)
          }
          setMessages((prev) => [
            ...prev,
            {
              id: nextMessageId('assistant'),
              role: 'assistant',
              content:
                payload.data?.final_response || `（${masterName}没有返回文本）`,
              createdAt: Date.now(),
              model: payload.data?.model,
            },
          ])
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setMessages((prev) => [
              ...prev,
              {
                id: nextMessageId('system'),
                role: 'system',
                content: '已停止本次回答。',
                createdAt: Date.now(),
              },
            ])
            return
          }
          const text = err instanceof Error ? err.message : '发送失败'
          setMessages((prev) => [
            ...prev,
            {
              id: nextMessageId('assistant'),
              role: 'assistant',
              content: `调用失败：${text}`,
              createdAt: Date.now(),
              error: true,
            },
          ])
        } finally {
          sendingRef.current = false
          setSending(false)
          if (abortRef.current === controller) abortRef.current = null
        }
      })()

      return true
    },
    [masterName, model, nextMessageId, onSessionIdChange, sessionId],
  )

  const welcomePrompts = (
    <div className="rounded-xl border border-border/70 bg-card/40 px-4 py-3 text-left text-body leading-6 text-muted-foreground">
      <p>
        你专心做你的，有进展或需要你拿主意的事，我会回来找你。
      </p>
      <p className="mt-1.5">
        我现在叫{masterName}，你也可以给我换个名字，以后随时能改。
      </p>
    </div>
  )

  return (
    <ChatPaneProvider paneId={MASTER_CHAT_PANE_ID}>
      <section
        className="flex h-full min-h-0 flex-1 flex-col bg-white"
        data-testid="master-chat-panel"
      >
        <div className="min-h-0 flex-1">
          <MessageList
            messages={messages}
            isStreaming={sending}
            emptyTitle={`嗨，我是${masterName}！`}
            emptyHint="想做什么事，直接跟我说！拆步骤、派角色、查运行账本，这些我都接得住。"
            emptyExtra={welcomePrompts}
            assistantLabel={masterName}
            loadingLabel={t('loading')}
          />
        </div>

        <MessageInput
          onSend={sendMessage}
          onStop={stop}
          isStreaming={sending}
          placeholder={`给${masterName}发消息，或者说说你今天想完成什么`}
          sendLabel={t('send')}
          stopLabel={t('stop')}
          model={model}
          onModelChange={setModel}
          modelLabel={t('model')}
          forceToolbarText
        />
      </section>
    </ChatPaneProvider>
  )
}
