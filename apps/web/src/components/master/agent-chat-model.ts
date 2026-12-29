// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 单聊抽屉的会话层（2026-12-10 O76 第二十二刀；2026-12-16 补齐历史对话）。
 *
 * 消息态、会话 ID 三处同步、历史回放与 SSE 收发都在这里，抽屉只剩界面骨架。
 *
 * 2026-12-16 改动：
 * - 会话列表从服务端来（GET `/api/master/chat/{id}/chat/sessions`，经 next rewrite 转到
 *   ai-service 的 `agents/{id}/chat/sessions`），可以切回旧对话、删掉不要的对话；
 * - localStorage 里的 `ihui.master.agentchat.<id>` 退为「上次看到哪段」的指针（兼旧数据回退），
 *   不再是唯一的历史线索；
 * - 顺带修掉单聊 404：流式路径仍是 `/api/master/chat/{id}/chat/stream`，由 next.config.ts
 *   更具体的 rewrite 改写到 `agents/{id}/chat/stream`。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { fetchApi } from '@ihui/api-client'
import {
  loadDesktopCustomInstructionsDirective,
  loadDesktopModelSpeed,
} from '@/lib/desktop-custom-instructions'
import type { ChatMessage } from '@/stores/chat'
import { toast } from '@/components/common/Toaster'
import { describeMasterError } from './master-error-text'
import { runMasterChatStream } from './master-chat-stream-reader'
import {
  SESSION_KEY_PREFIX,
  type AgentChatSession,
  type AgentChatTarget,
  type HistoryRow,
} from './agent-chat-types'

const SESSION_PAGE_SIZE = 30

export function useAgentChat({
  agent,
  displayName,
}: {
  agent: AgentChatTarget
  displayName: string
}) {
  const t = useTranslations('agentChatModel')
  const storageKey = `${SESSION_KEY_PREFIX}${agent.id}`
  const basePath = `/api/master/chat/${encodeURIComponent(agent.id)}/chat`
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [sessions, setSessions] = useState<AgentChatSession[]>([])
  const [sessionsTotal, setSessionsTotal] = useState(0)
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsFailed, setSessionsFailed] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const idRef = useRef(0)
  const sessionIdRef = useRef<string | undefined>(undefined)
  /** 连续切会话时只认最后一次回放，防止慢响应把新会话的消息盖回去。 */
  const loadSeqRef = useRef(0)

  /** 会话 ID 三处同步：ref 供本次发送读、state 供渲染、localStorage 记住「上次看到哪段」。 */
  const commitSession = useCallback(
    (sid: string) => {
      sessionIdRef.current = sid
      setSessionId(sid)
      try {
        window.localStorage.setItem(storageKey, sid)
      } catch {
        // 存不下只影响下次打开默认落点，不影响这一轮
      }
    },
    [storageKey],
  )

  const clearSession = useCallback(() => {
    loadSeqRef.current += 1
    sessionIdRef.current = undefined
    setSessionId(undefined)
    setMessages([])
    setHistoryLoading(false)
    try {
      window.localStorage.removeItem(storageKey)
    } catch {
      // 清不掉只影响下次打开时是否续上，不影响现在重开
    }
  }, [storageKey])

  const nextId = useCallback((role: string) => {
    idRef.current += 1
    return `${role}-${Date.now()}-${idRef.current}`
  }, [])

  const reloadSessions = useCallback(async (): Promise<AgentChatSession[]> => {
    setSessionsLoading(true)
    try {
      const payload = await fetchApi<{ sessions?: AgentChatSession[]; total?: number }>(
        `${basePath}/sessions?limit=${SESSION_PAGE_SIZE}&offset=0`,
      )
      if (payload.success && payload.data) {
        const list = Array.isArray(payload.data.sessions) ? payload.data.sessions : []
        setSessions(list)
        setSessionsTotal(typeof payload.data.total === 'number' ? payload.data.total : list.length)
        setSessionsFailed(false)
        return list
      }
      setSessionsFailed(true)
    } catch {
      // 列表读失败不打断对话；界面明确说读不到并给重试，不拿空列表冒充没有历史
      setSessionsFailed(true)
    } finally {
      setSessionsLoading(false)
    }
    return []
  }, [basePath])

  /** 继续加载更早的单聊历史；失败不把已读到的列表清空。 */
  const loadMoreSessions = useCallback(async (): Promise<void> => {
    if (sessionsLoading || sessions.length >= sessionsTotal) return
    setSessionsLoading(true)
    try {
      const payload = await fetchApi<{ sessions?: AgentChatSession[]; total?: number }>(
        `${basePath}/sessions?limit=${SESSION_PAGE_SIZE}&offset=${sessions.length}`,
      )
      if (payload.success && payload.data) {
        const next = Array.isArray(payload.data.sessions) ? payload.data.sessions : []
        setSessions((prev) => {
          const seen = new Set(prev.map((item) => item.session_id))
          return [...prev, ...next.filter((item) => !seen.has(item.session_id))]
        })
        if (typeof payload.data.total === 'number') setSessionsTotal(payload.data.total)
      }
    } catch {
      // 保留已加载列表，用户可再点一次重试。
    } finally {
      setSessionsLoading(false)
    }
  }, [basePath, sessions.length, sessionsLoading, sessionsTotal])

  /** 给一段单聊会话改名：复用总管同一套 session_title 行存储，成功后重拉列表。 */
  const renameSession = useCallback(
    async (sid: string, title: string): Promise<boolean> => {
      const text = title.trim()
      if (!sid || !text || sendingRef.current) return false
      try {
        const payload = await fetchApi<{ session_id?: string; title?: string }>(
          `${basePath}/sessions/${encodeURIComponent(sid)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: text }),
          },
        )
        if (!payload.success) return false
        await reloadSessions()
        return true
      } catch {
        return false
      }
    },
    [basePath, reloadSessions],
  )

  /** 回放某一段历史：读到才切过去；读不出来留在当前这段并提示，不把画面清空。 */
  const loadSession = useCallback(
    async (sid: string): Promise<boolean> => {
      const seq = ++loadSeqRef.current
      setHistoryLoading(true)
      try {
        const payload = await fetchApi<{ messages?: HistoryRow[] }>(
          `/api/master/chat/history?session_id=${encodeURIComponent(sid)}`,
        )
        if (seq !== loadSeqRef.current) return false
        if (!payload.success || !payload.data) {
          toast.error(t('historyFailed'), { description: t('historyFailedDesc') })
          return false
        }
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
        commitSession(sid)
        setMessages(restored)
        return true
      } catch {
        if (seq === loadSeqRef.current) {
          toast.error(t('historyFailed'), { description: t('historyFailedDesc') })
        }
        return false
      } finally {
        if (seq === loadSeqRef.current) setHistoryLoading(false)
      }
    },
    [commitSession, nextId, t],
  )

  /** 打开抽屉：先拉会话列表，再回放「上次那段」；没有指针就落最新一段。 */
  useEffect(() => {
    let cancelled = false
    let saved = ''
    try {
      saved = window.localStorage.getItem(storageKey) ?? ''
    } catch {
      saved = ''
    }
    void (async () => {
      setSessionsLoading(true)
      let list: AgentChatSession[] = []
      let total = 0
      try {
        const payload = await fetchApi<{ sessions?: AgentChatSession[]; total?: number }>(
          `${basePath}/sessions?limit=${SESSION_PAGE_SIZE}&offset=0`,
        )
        if (payload.success && payload.data && Array.isArray(payload.data.sessions)) {
          list = payload.data.sessions
          total = typeof payload.data.total === 'number' ? payload.data.total : list.length
          setSessionsFailed(false)
        } else {
          setSessionsFailed(true)
        }
      } catch {
        // 列表读失败退回只看本地指针
        setSessionsFailed(true)
      }
      if (cancelled) return
      setSessions(list)
      setSessionsTotal(total)
      setSessionsLoading(false)
      const target = saved || list[0]?.session_id || ''
      if (target) await loadSession(target)
    })()
    return () => {
      cancelled = true
      loadSeqRef.current += 1
    }
  }, [basePath, loadSession, storageKey])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const switchSession = useCallback(
    (sid: string) => {
      if (sendingRef.current || !sid) return
      abortRef.current?.abort()
      void loadSession(sid)
    },
    [loadSession],
  )

  const startNewSession = useCallback(() => {
    abortRef.current?.abort()
    clearSession()
  }, [clearSession])

  /** 删除一段历史：成功后若是当前这段就清空回新会话，并重拉列表。 */
  const deleteSession = useCallback(
    async (sid: string): Promise<boolean> => {
      if (sendingRef.current || !sid) return false
      try {
        const payload = await fetchApi<{ session_id?: string }>(
          `${basePath}/sessions/${encodeURIComponent(sid)}`,
          { method: 'DELETE' },
        )
        if (!payload.success) return false
        if (sessionIdRef.current === sid) clearSession()
        await reloadSessions()
        return true
      } catch {
        return false
      }
    },
    [basePath, clearSession, reloadSessions],
  )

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
          let customInstructions = ''
          try {
            customInstructions = await loadDesktopCustomInstructionsDirective()
          } catch {
            customInstructions = ''
          }
          const modelSpeed = await loadDesktopModelSpeed()
          const requestBody = {
            message,
            session_id: sessionIdRef.current,
            ...(customInstructions ? { custom_instructions: customInstructions } : {}),
            ...(modelSpeed === 'fastest' ? { model_speed: 'fastest' } : {}),
          }
          await runMasterChatStream({
            path: `${basePath}/stream`,
            body: JSON.stringify(requestBody),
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
                  // 新会话第一次落库后列表里才有它：补一拍让「历史对话」立刻能看到。
                  void reloadSessions()
                }
                const text = String(payload.final_response ?? '').trim()
                upsert(text || answer || t('noText', { name: displayName }))
              },
            },
          })

          if (!finalArrived) throw new Error(t('interrupted'))
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setMessages((prev) => [
              ...prev,
              {
                id: nextId('system'),
                role: 'system',
                content: t('stopped'),
                createdAt: Date.now(),
              },
            ])
            return
          }
          const text = describeMasterError(err, t('sendFailed'))
          upsert(t('replyFailed', { error: text }), text)
        } finally {
          sendingRef.current = false
          setSending(false)
        }
      })()

      return true
    },
    [basePath, commitSession, displayName, nextId, reloadSessions, t],
  )

  return {
    abortRef,
    deleteSession,
    historyLoading,
    loadMoreSessions,
    messages,
    reloadSessions,
    renameSession,
    sendMessage,
    sending,
    sessionId,
    sessionIdRef,
    sessions,
    sessionsFailed,
    sessionsLoading,
    sessionsTotal,
    setMessages,
    setSessionId,
    startNewSession,
    storageKey,
    switchSession,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
