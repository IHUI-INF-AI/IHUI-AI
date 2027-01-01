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
 *
 * 2026-12-10 O76 第二十八刀：类型搬进 master-chat-types，取数搬进 master-chat-feed，
 * 本文件只剩状态、流式拼装与调用顺序。
 */

import { useCallback, useMemo, useRef, useState } from 'react'
import { buildMasterChatBody } from '@ihui/shared/master/chat'
import type { MasterUndoChange } from '@ihui/shared/master/chat'
import type { MasterChatMessage, MasterSessionSummary } from './MasterScreen'
import {
  type MasterSendOptions,
  type UseMasterChatOptions,
  type UseMasterChatResult,
} from './master-chat-types'
import {
  deleteSessionById,
  renameSessionById,
  fetchSessionHistory,
  fetchSessionList,
  postChatOnce,
} from './master-chat-feed'
import { createIdFactory, createSessionPersist } from './master-chat-local'
import { runStreamReply } from './master-chat-stream'
import { useMasterT } from './master-i18n'
import { useSessionBoot } from './master-chat-restore'

export type {
  MasterChatStorage,
  MasterRequest,
  MasterStreamRequest,
  MasterStreamStarter,
  UseMasterChatOptions,
  UseMasterChatResult,
} from './master-chat-types'

export function useMasterChat({
  request,
  stream,
  storage,
  storageKey = 'ihui.master.session-id',
  apiBase = '/v1/ai/master',
  historyBase,
  masterName,
  model,
  pageContext,
}: UseMasterChatOptions): UseMasterChatResult {
  const t = useMasterT()
  const [messages, setMessages] = useState<MasterChatMessage[]>([])
  const [sending, setSending] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [sessions, setSessions] = useState<MasterSessionSummary[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [memoryNotice, setMemoryNotice] = useState<UseMasterChatResult['memoryNotice']>(null)
  // 本会话还能撤回的改动（2026-12-30 撤回条，与 Web 同一份 /chat/undo 台账）。
  const [undoChanges, setUndoChanges] = useState<MasterUndoChange[]>([])
  // 最新一步不能自动撤回时的手动直达入口（解散团队/工作台草稿/自定义角色等）。
  const [undoManual, setUndoManual] = useState<MasterUndoChange | null>(null)
  const [undoing, setUndoing] = useState(false)

  const sessionRef = useRef<string | null>(null)
  sessionRef.current = sessionId
  const sendingRef = useRef(false)
  sendingRef.current = sending
  const seqRef = useRef(0)
  const aliveRef = useRef(true)
  /** 每次 send/stop 递增：停止后旧请求的回包即使晚到也一律丢弃，避免串轮覆盖新对话。 */
  const runSeqRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  const nextId = useMemo(() => createIdFactory(seqRef), [])

  const persist = useMemo(() => createSessionPersist(storage, storageKey), [storage, storageKey])

  /** 拉当前会话的可撤回改动（2026-12-30 撤回条）；取不到就不显示，不打断对话。 */
  const refreshUndo = useCallback(
    async (sid: string | null) => {
      if (!sid) {
        setUndoChanges([])
        setUndoManual(null)
        return
      }
      try {
        const res = await request<{ changes?: MasterUndoChange[]; manual?: MasterUndoChange | null }>(
          `${historyBase ?? apiBase}/chat/undo`,
          { params: { session_id: sid } },
        )
        if (!aliveRef.current) return
        if (res.success && res.data) {
          setUndoChanges(Array.isArray(res.data.changes) ? res.data.changes : [])
          setUndoManual(res.data.manual ?? null)
        }
      } catch {
        // 撤回条是副功能：读不到不打断主对话。
      }
    },
    [apiBase, historyBase, request],
  )

  /** 点「撤回」：撤最近一条（或指定 changeId）改动，失败原因原样交给宿主提示。 */
  const undoLatest = useCallback(
    async (changeId?: string): Promise<{ ok: boolean; message: string }> => {
      const sid = sessionRef.current
      if (!sid || undoing) return { ok: false, message: '' }
      setUndoing(true)
      try {
        const res = await request<{ ok?: boolean; message?: string }>(
          `${historyBase ?? apiBase}/chat/undo`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sid, ...(changeId ? { changeId } : {}) }),
          },
        )
        const ok = Boolean(res.success && res.data?.ok)
        const message = res.success ? (res.data?.message ?? '') : (res.message ?? '')
        if (ok) await refreshUndo(sid)
        return { ok, message }
      } catch {
        return { ok: false, message: '' }
      } finally {
        if (aliveRef.current) setUndoing(false)
      }
    },
    [apiBase, historyBase, refreshUndo, request, undoing],
  )

  const loadHistory = useCallback(
    async (sid: string, keepOnFail: boolean) => {
      setRestoring(true)
      const outcome = await fetchSessionHistory(request, historyBase ?? apiBase, sid)
      if (!aliveRef.current) {
        setRestoring(false)
        return
      }
      if (!outcome.ok) {
        if (!keepOnFail) setErrorText(outcome.message)
      } else {
        setMessages(outcome.value)
        setSessionId(sid)
        void refreshUndo(sid)
      }
      setRestoring(false)
    },
    [apiBase, historyBase, refreshUndo, request],
  )

  // 挂载:取回上次会话。取不到就安静地停在空态 —— 打开就报错是最差的首屏。
  useSessionBoot({ storage, storageKey, isAlive: aliveRef, loadHistory })

  const send = useCallback(
    async (text: string, options?: MasterSendOptions) => {
      const body = text.trim()
      if (!body || sendingRef.current) return
      const runSeq = runSeqRef.current + 1
      runSeqRef.current = runSeq
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
      abortRef.current = controller
      const isCurrent = () => aliveRef.current && runSeqRef.current === runSeq
      const finish = () => {
        if (runSeqRef.current !== runSeq) return
        sendingRef.current = false
        abortRef.current = null
        if (aliveRef.current) setSending(false)
        // 总管这一轮可能刚改了配置/建了定时任务：收尾后刷新撤回条（2026-12-30）。
        void refreshUndo(sessionRef.current)
      }
      sendingRef.current = true
      setSending(true)
      setErrorText('')
      setMemoryNotice(null)
      const files = options?.attachments ?? []
      const userContent =
        files.length > 0 ? `${body}\n\n📎 ${files.map((file) => file.name).join('、')}` : body
      setMessages((prev) => [
        ...prev,
        { id: nextId('u'), role: 'user', content: userContent, createdAt: Date.now() },
        ...(options?.attachmentFailuresText
          ? [
              {
                id: nextId('s'),
                role: 'system' as const,
                content: options.attachmentFailuresText,
                createdAt: Date.now(),
              },
            ]
          : []),
      ])

      const requestBody = buildMasterChatBody(
        {
          message: body,
          sessionId: sessionRef.current,
          masterName,
          model,
          pageContext,
          attachmentContext: options?.attachmentContext,
        },
        t,
      )

      // ── 路线一:流式(hook 消费者给了 stream 才走)──
      if (stream) {
        const assistantId = nextId('a')

        const flush = (content: string) => {
          if (!isCurrent()) return
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === assistantId)
            if (idx === -1) {
              return [
                ...prev,
                { id: assistantId, role: 'assistant', content, createdAt: Date.now() },
              ]
            }
            const current = prev[idx]
            // 索引越界守卫:滚动更新期间 prev 可能已被别处替换,宁可不改也不要写坏某条
            if (!current) return prev
            const next = prev.slice()
            next[idx] = { ...current, content }
            return next
          })
        }

        const result = await runStreamReply({
          apiBase,
          body: requestBody,
          stream,
          flush,
          signal: controller?.signal,
          onSession: (sid) => {
            if (!isCurrent() || sid === sessionRef.current) return
            sessionRef.current = sid
            setSessionId(sid)
            void persist(sid)
          },
          onMemory: (notice) => {
            if (isCurrent()) setMemoryNotice(notice)
          },
          onTools: (tools) => {
            if (!isCurrent()) return
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, toolCalls: tools } : m)),
            )
          },
          isAlive: isCurrent,
        })

        // 已被「停止」或新一轮发送取代：旧流的结果不再触碰任何状态。
        if (!isCurrent()) return
        if (result.handled) {
          if (result.error) setErrorText(result.error)
          finish()
          return
        }
        // 流式通道不可用(该端不支持/网络中断)⇒ 撤掉占位气泡,原地回落非流式。
        // "通道不支持"绝不能被用户读成"这个功能坏了"。
        setMessages((prev) => prev.filter((m) => m.id !== assistantId))
      }

      // ── 路线二:非流式(原路径,也是流式不可用时的兜底)──
      const outcome = await postChatOnce(request, apiBase, requestBody)
      if (!isCurrent()) return
      if (!outcome.ok) {
        setErrorText(outcome.message)
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('a'),
            role: 'assistant',
            content: outcome.bubble,
            error: true,
            createdAt: Date.now(),
          },
        ])
        finish()
        return
      }
      const { sessionId: sid, answer, memory } = outcome.value
      if (memory !== undefined) setMemoryNotice(memory)
      if (sid && sid !== sessionRef.current) {
        sessionRef.current = sid
        setSessionId(sid)
        await persist(sid)
        if (!isCurrent()) return
      }
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('a'),
          role: 'assistant',
          content: answer || t('master.chatHook.emptyReply'),
          createdAt: Date.now(),
          ...(outcome.value.toolCalls && outcome.value.toolCalls.length > 0
            ? { toolCalls: outcome.value.toolCalls }
            : {}),
          ...(answer ? {} : { error: true }),
        },
      ])
      finish()
    },
    [apiBase, masterName, model, pageContext, persist, refreshUndo, request, stream, t],
  )

  /** 停止当前回复：立即释放发送锁并中止流，已收到的部分文本保留，可立刻再发下一句。 */
  const stop = useCallback(() => {
    if (!sendingRef.current) return
    runSeqRef.current += 1
    sendingRef.current = false
    const controller = abortRef.current
    abortRef.current = null
    if (aliveRef.current) setSending(false)
    controller?.abort()
  }, [])

  const newSession = useCallback(() => {
    if (sendingRef.current) return
    sessionRef.current = null
    setSessionId(null)
    setMessages([])
    setErrorText('')
    setMemoryNotice(null)
    setUndoChanges([])
    setUndoManual(null)
    void persist(null)
  }, [persist])

  const openSession = useCallback(
    async (sid: string) => {
      if (sendingRef.current || !sid || sid === sessionRef.current) return
      setErrorText('')
      setMemoryNotice(null)
      await loadHistory(sid, false)
      await persist(sid)
    },
    [loadHistory, persist],
  )

  const dismissMemoryNotice = useCallback(() => {
    setMemoryNotice(null)
  }, [])

  /** 撤销刚沉淀的记忆：与 Web 同一份 DELETE 端点，逐条删 added_ids 里的条目。 */
  const undoMemoryNotice = useCallback(async () => {
    const ids = memoryNotice?.added_ids ?? []
    if (ids.length === 0) return { ok: false, undone: 0, error: t('master.chatHook.noUndoItems') }
    let undone = 0
    try {
      for (const id of ids) {
        const res = await request<{ deleted?: string }>(
          `/api/longterm-memory/entries/${encodeURIComponent(id)}`,
          { method: 'DELETE' },
        )
        if (!res.success) return { ok: false, undone, error: t('master.chatHook.undoFailed') }
        undone += 1
      }
      if (aliveRef.current) setMemoryNotice(null)
      return { ok: true, undone }
    } catch {
      return { ok: false, undone, error: t('master.chatHook.undoNetwork') }
    }
  }, [memoryNotice, request, t])

  const refreshSessions = useCallback(async () => {
    setSessionsLoading(true)
    const rows = await fetchSessionList(request, apiBase)
    if (!aliveRef.current) {
      setSessionsLoading(false)
      return
    }
    setSessions(rows)
    setSessionsLoading(false)
  }, [apiBase, request])

  const deleteSession = useCallback(
    async (sid: string) => {
      if (!sid) return
      const outcome = await deleteSessionById(request, apiBase, sid)
      if (!aliveRef.current) return
      if (!outcome.ok) {
        setErrorText(outcome.message)
        return
      }
      setSessions((prev) => prev.filter((item) => item.sessionId !== sid))
      if (sessionRef.current === sid) {
        sessionRef.current = null
        setSessionId(null)
        setMessages([])
        setMemoryNotice(null)
        setUndoChanges([])
        setUndoManual(null)
        void persist(null)
      }
    },
    [apiBase, persist, request],
  )

  const renameSession = useCallback(
    async (sid: string, title: string): Promise<{ ok: boolean; message?: string }> => {
      if (!sid) return { ok: false, message: t('master.chatFeed.renameFailed') }
      const outcome = await renameSessionById(request, apiBase, sid, title)
      if (!aliveRef.current) return { ok: true }
      if (!outcome.ok) return { ok: false, message: outcome.message }
      setSessions((prev) =>
        prev.map((item) =>
          item.sessionId === sid ? { ...item, title: outcome.value } : item,
        ),
      )
      return { ok: true }
    },
    [apiBase, request, t],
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
    stop,
    newSession,
    openSession,
    deleteSession,
    renameSession,
    refreshSessions,
    memoryNotice,
    dismissMemoryNotice,
    undoMemoryNotice,
    undoChanges,
    undoManual,
    undoing,
    undoLatest,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
