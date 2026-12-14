// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 单聊抽屉的会话层（2026-12-10 O76 第二十二刀）。
 *
 * 消息态、会话 ID 三处同步、历史回放与 SSE 收发从抽屉原样搬出，
 * 抽屉只剩空态文案与骨架。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchApi } from '@ihui/api-client'
import type { ChatMessage } from '@/stores/chat'
import { describeMasterError } from './master-error-text'
import { runMasterChatStream } from './master-chat-stream-reader'
import { SESSION_KEY_PREFIX, type AgentChatTarget, type HistoryRow } from './agent-chat-types'

export function useAgentChat({
  agent,
  displayName,
}: {
  agent: AgentChatTarget
  displayName: string
}) {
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
        const payload = await fetchApi<{ messages?: HistoryRow[] }>(
          `/api/master/chat/history?session_id=${encodeURIComponent(saved)}`,
        )
        if (cancelled || !payload.success || !payload.data) return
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
          await runMasterChatStream({
            path: `/api/master/chat/${encodeURIComponent(agent.id)}/chat/stream`,
            body: JSON.stringify({ message, session_id: sessionIdRef.current }),
            signal: controller.signal,
            handlers: {
              onToken: (text) => {
                answer += text
                upsert(answer)
              },
              // 单聊通道不下发 stage 帧；总管那套过渡语在这里不适用。
              onStage: () => {},
              onFinal: (payload) => {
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
              },
            },
          })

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
          const text = describeMasterError(err, '单聊失败')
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

  return {
    abortRef,
    messages,
    sendMessage,
    sending,
    sessionIdRef,
    setMessages,
    setSessionId,
    storageKey,
  }
}
