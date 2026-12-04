// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」会话状态 —— RN 端与小程序端共用的一份数据层(2026-12-04 立)。
 *
 * 为什么要有它:两端薄壳此前各抄了一份 100 行的发请求/存会话逻辑,内容逐字相同;
 * 而"关掉再进来能接着聊"这件事在两端都缺失(会话 ID 只活在挂载期)。
 * 会话能力本身后端已经齐了(/chat、/chat/sessions、/chat/history、DELETE),
 * 缺的只是把它接到屏上 —— 所以把接线收到这一处,两端只注入 request 与 storage。
 *
 * 平台差异只有两处,都用注入口解决,不写 Platform.OS 分支:
 * - 网络:两端薄壳都传 `@ihui/api-client` 的 fetchApi(同一实现);
 * - 存储:RN 传 AsyncStorage 适配器、小程序传 Taro storage 适配器。
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MasterChatMessage, MasterSessionSummary } from './MasterScreen'

/**
 * 会话列表里的一条沿用屏体的同名类型(定义在 MasterScreen.tsx)。
 * 不在本文件另立一份:两处同名同形必然漂移,而屏要拿它渲染抽屉。
 */
export type { MasterSessionSummary }

/** 存储适配器。RN 的 AsyncStorage 与 Taro storage 都是同步/异步混用,统一成 Promise 口径。 */
export interface MasterChatStorage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

export type MasterRequest = <T>(
  url: string,
  init?: {
    method?: string
    headers?: Record<string, string>
    body?: string
    params?: Record<string, string | number>
  },
) => Promise<{ success: boolean; data?: T; message?: string }>

interface ChatPayload {
  session_id?: string
  final_response?: string
  display_name?: string
}

interface SessionsPayload {
  sessions?: Array<{
    session_id?: string
    title?: string
    last_message?: string
    updated_at?: string
  }>
}

interface HistoryPayload {
  session_id?: string
  messages?: Array<{ role?: string; content?: string; created_at?: string }>
}

export interface UseMasterChatOptions {
  request: MasterRequest
  storage?: MasterChatStorage
  /** 上次会话 ID 的落盘键;两端共用同一个键名,便于将来做跨端互通 */
  storageKey?: string
  /** 总管接口前缀;少了它,后面接 web 同款网关时不必改三处 */
  apiBase?: string
}

export interface UseMasterChatResult {
  messages: MasterChatMessage[]
  sending: boolean
  errorText: string
  sessionId: string | null
  /** 挂载即回放上次会话时为 true,宿主可借此显示骨架而不误判空态 */
  restoring: boolean
  sessions: MasterSessionSummary[]
  sessionsLoading: boolean
  send: (text: string) => Promise<void>
  newSession: () => void
  openSession: (sessionId: string) => Promise<void>
  deleteSession: (sessionId: string) => Promise<void>
  refreshSessions: () => Promise<void>
}

const FAIL_TEXT = '总管暂时没接上,稍后再试。'
const NET_TEXT = '网络不通,检查一下连接。'

export function useMasterChat({
  request,
  storage,
  storageKey = 'ihui.master.session-id',
  apiBase = '/v1/ai/master',
}: UseMasterChatOptions): UseMasterChatResult {
  const [messages, setMessages] = useState<MasterChatMessage[]>([])
  const [sending, setSending] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [sessions, setSessions] = useState<MasterSessionSummary[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)

  const sessionRef = useRef<string | null>(null)
  sessionRef.current = sessionId
  const sendingRef = useRef(false)
  sendingRef.current = sending
  const seqRef = useRef(0)
  const aliveRef = useRef(true)

  const nextId = (prefix: string) => {
    seqRef.current += 1
    return `${prefix}-${Date.now()}-${seqRef.current}`
  }

  const persist = useCallback(
    async (next: string | null) => {
      if (!storage) return
      try {
        if (next) await storage.setItem(storageKey, next)
        else await storage.removeItem(storageKey)
      } catch {
        // 落盘失败不该拦住对话:下次进来无非是回到空态,不是数据损坏
      }
    },
    [storage, storageKey],
  )

  const projectHistory = useCallback((rows: HistoryPayload['messages']): MasterChatMessage[] => {
    const out: MasterChatMessage[] = []
    for (let i = 0; i < (rows?.length ?? 0); i += 1) {
      const row = rows?.[i]
      const role = row?.role === 'user' ? 'user' : row?.role === 'assistant' ? 'assistant' : null
      if (!role) continue
      const content = String(row?.content ?? '').trim()
      if (!content) continue
      out.push({ id: `h-${i}`, role, content })
    }
    return out
  }, [])

  const loadHistory = useCallback(
    async (sid: string, keepOnFail: boolean) => {
      setRestoring(true)
      try {
        const res = await request<HistoryPayload>(`${apiBase}/chat/history`, {
          params: { session_id: sid, limit: 60 },
        })
        if (!aliveRef.current) return
        if (!res.success) {
          if (!keepOnFail) setErrorText('上次的对话没读回来。')
          return
        }
        const rows = projectHistory(res.data?.messages)
        setMessages(rows)
        setSessionId(sid)
      } catch {
        if (aliveRef.current && !keepOnFail) setErrorText(NET_TEXT)
      } finally {
        if (aliveRef.current) setRestoring(false)
      }
    },
    [apiBase, projectHistory, request],
  )

  // 挂载:取回上次会话。取不到就安静地停在空态 —— 打开就报错是最差的首屏。
  useEffect(() => {
    aliveRef.current = true
    let cancelled = false
    const boot = async () => {
      if (!storage) return
      let saved: string | null = null
      try {
        saved = await storage.getItem(storageKey)
      } catch {
        saved = null
      }
      if (cancelled || !saved) return
      await loadHistory(saved, true)
    }
    void boot()
    return () => {
      cancelled = true
      aliveRef.current = false
    }
    // storage/storageKey 在两端都是模块级常量,进依赖只会多跑一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const send = useCallback(
    async (text: string) => {
      const body = text.trim()
      if (!body || sendingRef.current) return
      setSending(true)
      setErrorText('')
      setMessages((prev) => [...prev, { id: nextId('u'), role: 'user', content: body }])
      try {
        const res = await request<ChatPayload>(`${apiBase}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: body,
            ...(sessionRef.current ? { session_id: sessionRef.current } : {}),
          }),
        })
        if (!aliveRef.current) return
        if (!res.success) {
          setErrorText(FAIL_TEXT)
          setMessages((prev) => [
            ...prev,
            { id: nextId('a'), role: 'assistant', content: '这次没接上。', error: true },
          ])
          return
        }
        const data = res.data
        const sid = data?.session_id
        if (sid && sid !== sessionRef.current) {
          sessionRef.current = sid
          setSessionId(sid)
          await persist(sid)
        }
        const answer = (data?.final_response ?? '').trim()
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('a'),
            role: 'assistant',
            content: answer || '这次没有拿到回复内容。',
            ...(answer ? {} : { error: true }),
          },
        ])
      } catch {
        if (!aliveRef.current) return
        setErrorText(NET_TEXT)
        setMessages((prev) => [
          ...prev,
          { id: nextId('a'), role: 'assistant', content: '网络不通。', error: true },
        ])
      } finally {
        if (aliveRef.current) setSending(false)
      }
    },
    [apiBase, persist, request],
  )

  const newSession = useCallback(() => {
    if (sendingRef.current) return
    sessionRef.current = null
    setSessionId(null)
    setMessages([])
    setErrorText('')
    void persist(null)
  }, [persist])

  const openSession = useCallback(
    async (sid: string) => {
      if (sendingRef.current || !sid || sid === sessionRef.current) return
      setErrorText('')
      await loadHistory(sid, false)
      await persist(sid)
    },
    [loadHistory, persist],
  )

  const refreshSessions = useCallback(async () => {
    setSessionsLoading(true)
    try {
      const res = await request<SessionsPayload>(`${apiBase}/chat/sessions`, {
        params: { limit: 50 },
      })
      if (!aliveRef.current) return
      if (!res.success) return
      const rows = res.data?.sessions ?? []
      const out: MasterSessionSummary[] = []
      for (const row of rows) {
        const sid = String(row?.session_id ?? '')
        if (!sid) continue
        out.push({
          sessionId: sid,
          title: String(row?.title ?? '').trim() || '未命名对话',
          lastMessage: String(row?.last_message ?? '').trim(),
          ...(row?.updated_at ? { updatedAt: String(row.updated_at) } : {}),
        })
      }
      setSessions(out)
    } catch {
      // 列表读失败不弹错:抽屉里给空态就够,别为了一个侧栏打断主对话
    } finally {
      if (aliveRef.current) setSessionsLoading(false)
    }
  }, [apiBase, request])

  const deleteSession = useCallback(
    async (sid: string) => {
      if (!sid) return
      try {
        const res = await request<{ session_id?: string }>(
          `${apiBase}/chat/sessions/${encodeURIComponent(sid)}`,
          { method: 'DELETE' },
        )
        if (!aliveRef.current) return
        if (!res.success) {
          setErrorText('这条对话没删掉,稍后再试。')
          return
        }
        setSessions((prev) => prev.filter((item) => item.sessionId !== sid))
        if (sessionRef.current === sid) {
          sessionRef.current = null
          setSessionId(null)
          setMessages([])
          void persist(null)
        }
      } catch {
        if (aliveRef.current) setErrorText(NET_TEXT)
      }
    },
    [apiBase, persist, request],
  )

  return {
    messages,
    sending,
    errorText,
    sessionId,
    restoring,
    sessions,
    sessionsLoading,
    send,
    newSession,
    openSession,
    deleteSession,
    refreshSessions,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
