// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管对话面板(2026-11-29 收口为共用聊天组件)。
 *
 * 输入框与流式展示区不再自建一套:
 *  - 唯一共享壳 = `ChatStreamPanel`(内部固定 `MessageList` + `MessageInput`,
 *    与 AI 面板 / 新建任务面板 / 主聊天同一件);
 *  - 总管只额外提供三句开屏提示语(通过 MessageList 的空态附加槽),不复制气泡和输入框。
 * 人格、三工具、审批边界仍在 ai-service 固定,前端只负责传话和展示真实结果。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatAttachmentInput } from '@ihui/types'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import { ChatPaneProvider } from '@/stores/chat-pane-context'
import type { ChatMessage } from '@/stores/chat'

interface MasterToolCallRecord {
  tool?: string
  arguments?: Record<string, unknown>
  result?: unknown
  ok?: boolean
  duration_ms?: number
}

interface MasterReply {
  final_response?: string
  session_id?: string
  display_name?: string
  model?: string
  tool_calls?: MasterToolCallRecord[]
  trace?: unknown[]
}

interface MasterHistoryMessage {
  role?: string
  content?: string
  created_at?: string | null
  tool_calls?: MasterToolCallRecord[]
}

interface MasterHistoryReply {
  code?: number
  message?: string
  data?: { session_id?: string; messages?: MasterHistoryMessage[] }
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

/** 总管工具记录 → 共用消息组件的工具卡数据；让用户在气泡里看到真实调用，而不是只看到总结。 */
function toMasterToolCalls(
  records: MasterToolCallRecord[] | undefined,
): NonNullable<ChatMessage['toolCalls']> {
  return (records ?? []).map((record, index) => {
    const status: 'success' | 'error' = record.ok ? 'success' : 'error'
    return {
      id: `master-tool-${index}-${record.tool ?? 'tool'}`,
      toolName: record.tool ?? 'unknown',
      args: record.arguments ?? {},
      result: record.result,
      status,
      isError: !record.ok,
      iteration: index + 1,
      durationMs: record.duration_ms,
      serverSource: 'builtin',
    }
  })
}

/** 后端历史 → 共用消息形状；旧会话没有 metadata 时只回放文字。 */
function historyMessageToChat(row: MasterHistoryMessage, index: number): ChatMessage | null {
  if (row.role !== 'user' && row.role !== 'assistant') return null
  const toolCalls = toMasterToolCalls(Array.isArray(row.tool_calls) ? row.tool_calls : undefined)
  const parsed = row.created_at ? Date.parse(row.created_at) : Number.NaN
  return {
    id: `master-history-${row.role}-${index}`,
    role: row.role,
    content: row.content ?? '',
    createdAt: Number.isFinite(parsed) ? parsed : Date.now() + index,
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
  }
}

export function MasterChatPanel({
  masterName = '总管',
  initialSessionId,
  onSessionIdChange,
}: MasterChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId)
  const [model, setModel] = useState('auto')
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const idRef = useRef(0)
  const messagesRef = useRef<ChatMessage[]>(messages)
  const previousInitialSessionRef = useRef<string | undefined>(initialSessionId)
  messagesRef.current = messages

  useEffect(() => {
    const previous = previousInitialSessionRef.current
    previousInitialSessionRef.current = initialSessionId
    if (initialSessionId) {
      setSessionId(initialSessionId)
      return
    }
    // 「新建任务」会把 store 里的 masterSessionId 置空；此时必须清掉已显示的历史，
    // 否则用户点了新建，画面还停在上一轮。
    if (previous) {
      setSessionId(undefined)
      setMessages([])
    }
  }, [initialSessionId])

  useEffect(() => {
    if (!initialSessionId) return
    if (messagesRef.current.length > 0) return

    let alive = true
    void (async () => {
      try {
        const response = await fetch(
          `/api/master/chat/history?session_id=${encodeURIComponent(initialSessionId)}`,
        )
        const payload = (await response.json().catch(() => ({}))) as MasterHistoryReply
        if (!alive || !response.ok || payload.code !== 0 || !payload.data) return
        const restored = (payload.data.messages ?? [])
          .map((row, index) => historyMessageToChat(row, index))
          .filter((message): message is ChatMessage => message !== null)
        if (restored.length > 0) {
          setMessages((prev) => (prev.length > 0 ? prev : restored))
        }
      } catch {
        // 历史读取失败不阻断继续对话；用户仍可在同一 session 上发下一条。
      }
    })()
    return () => {
      alive = false
    }
  }, [initialSessionId])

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
        const assistantId = nextMessageId('assistant')
        // 2026-12-03 流式分段:过渡语(调工具前那句"我看看")与最终答案分开累积。
        // 只有答案阶段才写进气泡正文,避免两种文字粘在一起、收尾时又整段被覆盖而跳字。
        let accumulated = ''
        let answer = ''
        let phase: 'opening' | 'tool' | 'answer' = 'opening'
        let finalArrived = false

        /** 同一条助手气泡按 id 就地更新:流式追加文字、收尾时用权威文本覆盖。
         *  extra 只收三个可选展示字段,且逐个显式赋值 —— 用 `...extra` 整体覆盖会把
         *  ChatMessage 的必填身份字段(id/role/content/createdAt)推断成可选,类型检查直接红。
         *  注意 tsconfig 开了 noUncheckedIndexedAccess:prev[index] 是 `ChatMessage | undefined`,
         *  必须先判空再展开,否则 spread 会把 createdAt 也拉成可选。 */
        const upsertBubble = (
          content: string,
          extra?: Partial<Pick<ChatMessage, 'model' | 'toolCalls' | 'error'>>,
        ) => {
          setMessages((prev) => {
            const index = prev.findIndex((item) => item.id === assistantId)
            const current = index === -1 ? undefined : prev[index]
            if (!current) {
              const fresh: ChatMessage = {
                id: assistantId,
                role: 'assistant',
                content,
                createdAt: Date.now(),
              }
              if (extra?.model !== undefined) fresh.model = extra.model
              if (extra?.toolCalls !== undefined) fresh.toolCalls = extra.toolCalls
              if (extra?.error !== undefined) fresh.error = extra.error
              return [...prev, fresh]
            }
            const merged: ChatMessage = { ...current, content }
            if (extra?.model !== undefined) merged.model = extra.model
            if (extra?.toolCalls !== undefined) merged.toolCalls = extra.toolCalls
            if (extra?.error !== undefined) merged.error = extra.error
            const next = prev.slice()
            next[index] = merged
            return next
          })
        }

        const requestBody = JSON.stringify({
          message,
          session_id: sessionId,
          max_iterations: 6,
          master_name: masterName,
          ...(model && model !== 'auto' ? { model } : {}),
        })

        try {
          // 2026-12-03 流式打磨:优先走 SSE —— 文字边生成边出现,工具调用有阶段提示。
          const response = await fetch('/api/master/chat/stream', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
            },
            body: requestBody,
            signal: controller.signal,
          })
          if (!response.ok || !response.body) {
            throw new Error(`流式通道不可用（HTTP ${response.status}）`)
          }

          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''

          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            // SSE 帧以空行结束;兼容 \r\n 的写法
            for (;;) {
              const match = /\r?\n\r?\n/.exec(buffer)
              if (!match) break
              const frame = buffer.slice(0, match.index)
              buffer = buffer.slice(match.index + match[0].length)

              let name = 'message'
              const dataLines: string[] = []
              for (const line of frame.split(/\r?\n/)) {
                if (line.startsWith('event:')) name = line.slice(6).trim()
                else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
              }
              if (dataLines.length === 0) continue
              let payload: Record<string, unknown>
              try {
                payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>
              } catch {
                continue
              }

              if (name === 'token') {
                const text = String(payload.text ?? '')
                if (phase === 'tool') phase = 'answer'
                if (phase === 'answer') {
                  answer += text
                  upsertBubble(answer)
                } else {
                  accumulated += text
                  upsertBubble(accumulated)
                }
                continue
              }
              if (name === 'stage') {
                const tools = Array.isArray(payload.tools) ? payload.tools.join('、') : ''
                if (payload.stage === 'tool_call') {
                  // 进入工具阶段:后续文字只可能是答案,过渡语到此为止
                  phase = 'tool'
                  upsertBubble(tools ? `正在调用 ${tools}…` : '正在处理…')
                } else if (payload.stage === 'tool_result') {
                  // tool_result 的载荷是 results[]，不带 tools；用具名结果拼一句真实进度
                  const done = Array.isArray(payload.results)
                    ? payload.results
                        .map((item) => (item as { tool?: string }).tool)
                        .filter((tool): tool is string => Boolean(tool))
                        .join('、')
                    : ''
                  upsertBubble(answer || (done ? `已调用 ${done}，正在整理结果…` : '正在整理结果…'))
                } else if (payload.stage === 'summarize') {
                  upsertBubble(answer || '正在整理结果…')
                }
                continue
              }
              if (name === 'final') {
                finalArrived = true
                const data = payload as MasterReply
                if (data.session_id) {
                  setSessionId(data.session_id)
                  onSessionIdChange?.(data.session_id)
                }
                const toolCalls = toMasterToolCalls(data.tool_calls)
                upsertBubble(data.final_response || `（${masterName}没有返回文本）`, {
                  model: data.model,
                  ...(toolCalls.length > 0 ? { toolCalls } : {}),
                })
                continue
              }
              if (name === 'error') {
                throw new Error(String(payload.message ?? '流式调用失败'))
              }
            }
          }

          if (!finalArrived) {
            throw new Error('流式连接意外中断，请重试')
          }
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

          // 一个字的正文都没拿到 ⇒ 退回非流式老通道,不让"新通道故障"变成"完全不能用"。
          if (!accumulated && !answer) {
            try {
              const fallback = await fetch('/api/master/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: requestBody,
                signal: controller.signal,
              })
              const payload = (await fallback.json().catch(() => ({}))) as {
                code?: number
                message?: string
                errorCode?: string
                data?: MasterReply
              }
              if (!fallback.ok || payload.code !== 0 || !payload.data) {
                throw new Error(payload.errorCode || payload.message || `HTTP ${fallback.status}`)
              }
              if (payload.data.session_id) {
                setSessionId(payload.data.session_id)
                onSessionIdChange?.(payload.data.session_id)
              }
              const toolCalls = toMasterToolCalls(payload.data.tool_calls)
              upsertBubble(payload.data.final_response || `（${masterName}没有返回文本）`, {
                model: payload.data.model,
                ...(toolCalls.length > 0 ? { toolCalls } : {}),
              })
              return
            } catch (fallbackErr) {
              if (fallbackErr instanceof Error && fallbackErr.name === 'AbortError') {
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
              // 落到下面的统一错误提示
            }
          }

          const text = err instanceof Error ? err.message : '发送失败'
          upsertBubble(`调用失败：${text}`, { error: true })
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
      <p>你专心做你的，有进展或需要你拿主意的事，我会回来找你。</p>
      <p className="mt-1.5">我现在叫{masterName}，你也可以给我换个名字，以后随时能改。</p>
    </div>
  )

  return (
    <ChatPaneProvider paneId={MASTER_CHAT_PANE_ID}>
      <ChatStreamPanel
        data-testid="master-chat-panel"
        className="flex-1 bg-white"
        messages={messages}
        isStreaming={sending}
        onSend={sendMessage}
        onStop={stop}
        placeholder={`给${masterName}发消息，或者说说你今天想完成什么`}
        model={model}
        onModelChange={setModel}
        messageListProps={{
          emptyTitle: `嗨，我是${masterName}！`,
          emptyHint: '想做什么事，直接跟我说！拆步骤、派角色、查运行账本，这些我都接得住。',
          emptyExtra: welcomePrompts,
          assistantLabel: masterName,
        }}
        inputProps={{ forceToolbarText: true }}
      />
    </ChatPaneProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
