// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Bot, Loader2, MessageSquarePlus, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import type { ChatMessage } from '@/stores/chat'

/**
 * 跟单个智能体单聊（2026-12-04）。
 *
 * 边界写在服务端而不是这里：人格来自该定义自己的 systemPrompt，
 * 工具面由服务端注入 subagent_tools（能干活、无治理权——增删改/审批只有总管有）。
 * 这个组件只负责"把话递过去、把字收回来"，不自己拼人格、不给客户端留伪造口子。
 *
 * 会话按定义分开存在 localStorage（`agent-<定义ID>-` 前缀由服务端生成），
 * 关掉抽屉再打开能接着上一段说；换一个智能体就是另一段会话。
 */

const SESSION_KEY_PREFIX = 'ihui.master.agentchat.'

export interface AgentChatTarget {
  id: string
  name?: string
  displayName?: string
  description?: string
  role?: string
}

interface HistoryRow {
  role?: string
  content?: string
  created_at?: string | null
}

export function MasterAgentChatDrawer({
  agent,
  onClose,
}: {
  agent: AgentChatTarget
  onClose: () => void
}) {
  const displayName = agent.displayName?.trim() || agent.name?.trim() || '这个智能体'
  const storageKey = `${SESSION_KEY_PREFIX}${agent.id}`
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [, setSessionId] = useState<string | undefined>(undefined)
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const idRef = useRef(0)
  const sessionIdRef = useRef<string | undefined>(undefined)

  /** 会话 ID 三处同步：ref 供本次发送读、state 供渲染、（调用方另存 localStorage）。 */
  const commitSession = useCallback((sid: string) => {
    sessionIdRef.current = sid
    setSessionId(sid)
  }, [])

  const nextId = useCallback((role: string) => {
    idRef.current += 1
    return `${role}-${Date.now()}-${idRef.current}`
  }, [])

  /** 回放历史：读不出来就当新会话，不阻断继续说话。 */
  useEffect(() => {
    let cancelled = false
    let saved = ''
    try {
      saved = window.localStorage.getItem(storageKey) ?? ''
    } catch {
      saved = ''
    }
    if (!saved) return
    void (async () => {
      try {
        const response = await fetch(
          `/api/master/chat/history?session_id=${encodeURIComponent(saved)}`,
        )
        const payload = (await response.json().catch(() => ({}))) as {
          code?: number
          data?: { messages?: HistoryRow[] }
        }
        if (cancelled || !response.ok || payload.code !== 0 || !payload.data) return
        const restored: ChatMessage[] = []
        for (const row of payload.data.messages ?? []) {
          if (row.role !== 'user' && row.role !== 'assistant') continue
          restored.push({
            id: nextId(row.role),
            role: row.role,
            content: String(row.content ?? ''),
            createdAt: row.created_at ? Date.parse(row.created_at) : Date.now(),
          })
        }
        setSessionId(saved)
        sessionIdRef.current = saved
        setMessages(restored)
      } catch {
        // 历史读失败保持空白，不影响发新消息
      }
    })()
    return () => {
      cancelled = true
    }
  }, [nextId, storageKey])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const sendMessage = useCallback(
    (content: string) => {
      const message = content.trim()
      if (!message || sendingRef.current) return false

      sendingRef.current = true
      setSending(true)
      setMessages((prev) => [
        ...prev,
        { id: nextId('user'), role: 'user', content: message, createdAt: Date.now() },
      ])

      const controller = new AbortController()
      abortRef.current = controller
      const assistantId = nextId('assistant')
      let answer = ''
      let finalArrived = false

      const upsert = (text: string, error?: string) => {
        setMessages((prev) => {
          const index = prev.findIndex((item) => item.id === assistantId)
          const current = index === -1 ? undefined : prev[index]
          if (!current) {
            const fresh: ChatMessage = {
              id: assistantId,
              role: 'assistant',
              content: text,
              createdAt: Date.now(),
            }
            if (error) fresh.error = true
            return [...prev, fresh]
          }
          const merged: ChatMessage = { ...current, content: text }
          if (error) merged.error = true
          const next = prev.slice()
          next[index] = merged
          return next
        })
      }

      void (async () => {
        try {
          const response = await fetch(
            `/api/master/chat/${encodeURIComponent(agent.id)}/chat/stream`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'text/event-stream',
              },
              body: JSON.stringify({ message, session_id: sessionIdRef.current }),
              signal: controller.signal,
            },
          )
          if (!response.ok || !response.body) {
            // 非流式兜底前先看错误正文：停用/看不到这类 4xx 要说人话，不要退回去再撞一次。
            const payload = (await response.json().catch(() => ({}))) as { detail?: string }
            throw new Error(payload.detail || `单聊通道不可用（HTTP ${response.status}）`)
          }

          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''

          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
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
                answer += String(payload.text ?? '')
                upsert(answer)
                continue
              }
              if (name === 'final') {
                finalArrived = true
                const sid = String(payload.session_id ?? '').trim()
                if (sid) {
                  commitSession(sid)
                  try {
                    window.localStorage.setItem(storageKey, sid)
                  } catch {
                    // 存不下只影响下次能否续上，不影响这一轮
                  }
                }
                const text = String(payload.final_response ?? '').trim()
                upsert(text || answer || `（${displayName}没有返回文本）`)
                continue
              }
              if (name === 'error') {
                throw new Error(String(payload.message ?? '单聊失败'))
              }
            }
          }

          if (!finalArrived) throw new Error('连接意外中断，请重试')
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setMessages((prev) => [
              ...prev,
              {
                id: nextId('system'),
                role: 'system',
                content: '已停止本次回答。',
                createdAt: Date.now(),
              },
            ])
            return
          }
          const text = err instanceof Error ? err.message : '单聊失败'
          upsert(`没能回上来：${text}`, text)
        } finally {
          sendingRef.current = false
          setSending(false)
        }
      })()

      return true
    },
    [agent.id, commitSession, displayName, nextId, storageKey],
  )

  const empty = (
    <div className="mx-auto flex max-w-[420px] flex-col items-center px-4 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Bot className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{displayName}</h3>
      {agent.description && (
        <p className="mt-1.5 text-size-label leading-5 text-master-ink-subtle">
          {agent.description}
        </p>
      )}
      <p className="mt-4 rounded-md border border-master-soft-4 bg-master-canvas px-3 py-2 text-size-caption leading-5 text-master-ink-muted">
        这是单独对话，不派单、不改配置。要它干活，回总管下达任务。
      </p>
    </div>
  )

  return (
    <div className="fixed inset-0 z-modal flex justify-end">
      <button
        type="button"
        aria-label="关闭对话"
        className="absolute inset-0 bg-black/35"
        onClick={() => {
          abortRef.current?.abort()
          onClose()
        }}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`与${displayName}对话`}
        className="relative flex h-full w-full max-w-[560px] flex-col border-l border-master-line-3 bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-master-soft-3 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
            <Bot className="h-4 w-4 text-master-gold" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-size-body font-semibold text-master-ink">{displayName}</p>
            <p className="truncate text-size-caption text-master-ink-subtle">
              单独对话 · 能直接动手 · 治理与发布回总管
            </p>
          </div>
          {sending && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-master-ink-faint" />}
          <button
            type="button"
            onClick={() => {
              // 新开一段：清掉本地记住的会话 ID，下一轮由服务端生成新的 agent- 前缀 ID。
              abortRef.current?.abort()
              sessionIdRef.current = undefined
              setSessionId(undefined)
              setMessages([])
              try {
                window.localStorage.removeItem(storageKey)
              } catch {
                // 清不掉只影响下次打开时是否续上，不影响现在重开
              }
            }}
            aria-label="新对话"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort()
              onClose()
            }}
            aria-label="关闭"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1">
          <ChatStreamPanel
            messages={messages}
            isStreaming={sending}
            empty={empty}
            onSend={sendMessage}
            onStop={() => abortRef.current?.abort()}
            placeholder={`问${displayName}任何事，它按自己的专长回答`}
            model="auto"
            onModelChange={() => undefined}
          />
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
