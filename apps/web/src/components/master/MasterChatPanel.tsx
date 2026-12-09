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
 * 人格、五件治理工具（注册表/调度/记忆/交付物/工具包）、审批边界仍在 ai-service 固定，前端只负责传话和展示真实结果。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, History, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import type { ChatAttachmentInput } from '@ihui/types'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import { ChatPaneProvider } from '@/stores/chat-pane-context'
import type { ChatMessage } from '@/stores/chat'
import { MasterNudge } from './MasterNudge'
import { useMasterFollowupStore } from '@/stores/master-followup'
import {
  buildPlanConfirmText,
  CONFIRM_PLAN_EVENT,
  type DispatchPlan,
} from './MasterDispatchPlanCard'
import { MasterSessionTasks } from './MasterSessionTasks'
import { masterStageText } from './master-utils'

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

/** GET /chat/sessions 的一行(2026-12-04)。 */
interface MasterSessionSummary {
  session_id: string
  title: string
  last_message: string
  updated_at: string | null
}

/**
 * 会话时间显示(月-日 时:分)。
 * 用 Intl 而不是手拼 —— 手拼要自己处理补零与 12/24 小时制,是全仓反复踩过的坑。
 */
function formatSessionTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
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
  onSessionIdChange?: (sessionId: string | null) => void
  /** 挂载后把光标交给输入框（桌面悬浮窗唤起即说，2026-12-05）。默认关，其他宿主行为不变。 */
  focusOnMount?: boolean
  /**
   * 主窗口当前所在页（2026-12-05 立，桌面悬浮窗专用）。
   *
   * 悬浮窗是独立 BrowserWindow，读不到主窗口的路由；由 `master-page-bridge`
   * 跨窗口广播过来。传了就把这段拼在用户话前面一起上送，让总管开口就知道
   * 用户在哪儿、这一页写着什么 —— 否则它只能反问"你现在在哪个页面"。
   * `heading` / `alert` 是主窗口采好的页面标题与可见提示（可能是 null：
   * DOM 还没就绪时采集不到，这时只报页名，不编内容）。
   * 不传则完全不影响请求体（浏览器里的总管面板、其他宿主行为不变）。
   */
  pageContext?: {
    pageName: string
    pathname: string
    heading?: string | null
    alert?: string | null
  } | null
}

/** 总管对话专属的 pane 身份:让共用 MessageInput 的草稿/附件态与主聊天互不串扰。 */
const MASTER_CHAT_PANE_ID = 'master-chat-panel'

/**
 * 把页面坐标拼成一段纯文本(2026-12-05 立)。
 *
 * 三行分别回答三个问题:我在哪一页、这一页叫什么、这一页现在写着什么。
 * 空行整行省略 —— 采集不到标题/提示时不写"页面标题:"这种空壳,免得模型以为
 * 那是一个空字符串的事实。
 */
function buildPageContextLine(ctx: {
  pageName: string
  pathname: string
  heading?: string | null
  alert?: string | null
}): string {
  const lines = [`当前页面：${ctx.pageName}（${ctx.pathname}）`]
  if (ctx.heading) lines.push(`页面标题：${ctx.heading}`)
  if (ctx.alert) lines.push(`页面提示：${ctx.alert}`)
  return lines.join('\n')
}

/** 单轮最多读几个附件 —— 与 api 层 MAX_CHAT_ATTACHMENTS 同值,超出直接不读、不静默截号。 */
const MAX_ATTACHMENTS_PER_TURN = 10
/**
 * 附件正文总预算:与 api 的 MAX_CHAT_ATTACHMENT_CHARS 同值(60k 字符,约 1.5 万 token)。
 * 超预算时截断并在正文末尾显式标注 —— 宁可让总管知道"后面还有",也不能让它以为读全了。
 */
const MAX_ATTACHMENT_CONTEXT_CHARS = 60_000

interface AttachmentContextBlock {
  context: string
  failures: string[]
}

/**
 * 把附件读成正文块(2026-12-04 立)。
 *
 * 为什么走 `/api/files/:id/convert-markdown` 而不是前端硬解:
 * PDF / 旧版 Office 在前端没有稳定的文本层,主聊天早就把抽取放在服务端
 * (`apps/api/src/services/chat-attachment-context.ts`),总管这里复用同一套,
 * 不再造第二份解析器 —— 两份解析器的结果迟早会漂。
 *
 * 失败不阻断本轮:每个没读成的文件写一条原因,由调用方作为系统消息显示,
 * 避免用户以为总管"看过了"。
 */
async function readAttachmentContext(
  files: ChatAttachmentInput[],
): Promise<AttachmentContextBlock> {
  const chunks: string[] = []
  const failures: string[] = []

  for (const file of files) {
    const isImage = (file.mimeType ?? '').startsWith('image/')
    if (isImage) {
      // 总管这条链是纯文本 tool loop,图片正文进不来;如实说清并给出可走的路,
      // 比塞一句"已收到图片"然后让模型瞎猜要诚实。
      failures.push(`${file.name}:图片暂时读不到内容,请用文字描述,或把图片放到工作区后告诉我路径`)
      continue
    }
    try {
      const response = await fetch(
        `/api/files/${encodeURIComponent(file.fileId)}/convert-markdown`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        },
      )
      const payload = (await response.json().catch(() => ({}))) as {
        code?: number
        message?: string
        data?: { markdown?: string; fileName?: string }
      }
      const markdown = payload.data?.markdown
      if (!response.ok || payload.code !== 0 || typeof markdown !== 'string' || !markdown.trim()) {
        failures.push(`${file.name}:${payload.message || `解析失败(HTTP ${response.status})`}`)
        continue
      }
      chunks.push(`【附件:${file.name}】\n${markdown.trim()}`)
    } catch (err) {
      failures.push(`${file.name}:${err instanceof Error ? err.message : '读取失败'}`)
    }
  }

  let context = chunks.join('\n\n')
  if (context.length > MAX_ATTACHMENT_CONTEXT_CHARS) {
    context = `${context.slice(0, MAX_ATTACHMENT_CONTEXT_CHARS)}\n\n(附件正文过长,已截断)`
  }
  return { context, failures }
}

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
  focusOnMount = false,
  pageContext = null,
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
  // 2026-12-04:当前会话 ID 的 ref 副本。effect 里不能直接用 sessionId(会把自己挂进依赖循环),
  // 也不能只信 previousInitialSessionRef —— 从历史列表切过去的会话只改了 state、prop 仍是 undefined,
  // 点「新建任务」时 previous 读到空就清不掉画面。
  const sessionIdRef = useRef<string | undefined>(initialSessionId)
  messagesRef.current = messages
  sessionIdRef.current = sessionId
  const [historyOpen, setHistoryOpen] = useState(false)
  // 2026-12-04 立:删除做成两段式 —— 点一次进待删态,3 秒内再点才真删。
  // 不用 window.confirm:本仓禁用原生提示窗;会话删掉只是从列表消失,回滚代价低。
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  /** O74 会话搜索:抽屉顶部输入框,客户端按标题+末条消息过滤,不打额外接口。 */
  const [sessionFilter, setSessionFilter] = useState('')
  /** O74 会话改名:行内输入(禁原生 prompt),renamingId 标记正在改哪条。 */
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renamingText, setRenamingText] = useState('')
  const [renameBusy, setRenameBusy] = useState(false)

  /**
   * 读一个会话的历史并将其还原成消息数组(2026-12-04 抽成公共件)。
   *
   * 抽出来的理由:初始化回放与"从历史列表切过去"必须用同一份读取口径,
   * 两份实现迟早会有一份忘记处理 403/空数据。
   * 失败返回 null 而不抛:历史读不出来不该阻断"继续在同一会话上说话"。
   */
  const loadHistory = useCallback(async (sid: string): Promise<ChatMessage[] | null> => {
    try {
      const response = await fetch(`/api/master/chat/history?session_id=${encodeURIComponent(sid)}`)
      const payload = (await response.json().catch(() => ({}))) as MasterHistoryReply
      if (!response.ok || payload.code !== 0 || !payload.data) return null
      return (payload.data.messages ?? [])
        .map((row, index) => historyMessageToChat(row, index))
        .filter((message): message is ChatMessage => message !== null)
    } catch {
      return null
    }
  }, [])

  /**
   * 切到某个历史会话。
   *
   * 流式中不切:正在跑的回答属于当前会话,切走会让它在错误的上下文里落库。
   * 切换后立即清空画面再异步回填 —— 否则用户会先看到上一段对话停留在屏幕上。
   */
  const switchToSession = useCallback(
    async (sid: string) => {
      if (sendingRef.current) return
      setHistoryOpen(false)
      if (sid === sessionId) return
      setSessionId(sid)
      onSessionIdChange?.(sid)
      setMessages([])
      const restored = await loadHistory(sid)
      setMessages(restored ?? [])
    },
    [loadHistory, onSessionIdChange, sessionId],
  )

  /** 新开一段总管对话:清空 session 与画面,由下一轮发送生成 master- 前缀的新 ID。 */
  const startNewSession = useCallback(() => {
    if (sendingRef.current) return
    setHistoryOpen(false)
    setSessionId(undefined)
    onSessionIdChange?.(null)
    setMessages([])
  }, [onSessionIdChange])

  const queryClient = useQueryClient()

  /** 删一段总管会话(2026-12-04 立):成功后失效列表;正删的是当前会话就一并清屏。 */
  const deleteSession = useCallback(
    async (sid: string) => {
      if (sendingRef.current) return
      try {
        const response = await fetch(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'DELETE',
        })
        if (!response.ok) throw new Error(String(response.status))
        if (sid === sessionId) {
          setSessionId(undefined)
          onSessionIdChange?.(null)
          setMessages([])
        }
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
      } catch {
        // 失败保持列表原样:下次打开抽屉会重新拉,用户能看见它还在
      } finally {
        setPendingDeleteId(null)
      }
    },
    [onSessionIdChange, queryClient, sessionId],
  )

  /** O74 改一段总管会话的标题:PATCH 成功后失效列表;空标题不发,失败保持原样。 */
  const renameSession = useCallback(
    async (sid: string, title: string) => {
      const text = title.trim()
      if (!text || renameBusy) return
      setRenameBusy(true)
      try {
        const response = await fetch(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: text }),
        })
        if (!response.ok) throw new Error(String(response.status))
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
        setRenamingId(null)
        setRenamingText('')
      } catch {
        // 失败保持列表原样,行内输入留着让用户重试
      } finally {
        setRenameBusy(false)
      }
    },
    [queryClient, renameBusy],
  )

  /** 历史列表:只在抽屉打开时拉,避免每次打开面板都扫一遍会话空间。 */
  const sessionsQuery = useQuery({
    queryKey: ['master-chat-sessions'],
    enabled: historyOpen,
    staleTime: 10_000,
    queryFn: async (): Promise<MasterSessionSummary[]> => {
      const response = await fetch('/api/master/chat/sessions')
      const payload = (await response.json().catch(() => ({}))) as {
        code?: number
        data?: { sessions?: MasterSessionSummary[] }
      }
      if (!response.ok || payload.code !== 0 || !payload.data) {
        throw new Error('会话列表读取失败')
      }
      return payload.data.sessions ?? []
    },
  })

  useEffect(() => {
    const previous = previousInitialSessionRef.current
    previousInitialSessionRef.current = initialSessionId
    if (initialSessionId) {
      setSessionId(initialSessionId)
      return
    }
    // 「新建任务」会把 store 里的 masterSessionId 置空；此时必须清掉已显示的历史，
    // 否则用户点了新建，画面还停在上一轮。sessionIdRef 覆盖"从历史列表切过去"那条路:
    // 那条路上 prop 一直是 undefined,只看 previous 会漏。
    if (previous || sessionIdRef.current) {
      setSessionId(undefined)
      setMessages([])
    }
  }, [initialSessionId])

  useEffect(() => {
    if (!initialSessionId) return
    if (messagesRef.current.length > 0) return

    let alive = true
    void (async () => {
      const restored = await loadHistory(initialSessionId)
      if (!alive || !restored || restored.length === 0) return
      setMessages((prev) => (prev.length > 0 ? prev : restored))
    })()
    return () => {
      alive = false
    }
  }, [initialSessionId, loadHistory])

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

      // 附件先收下,正文在异步块里读(2026-12-04:此前这里直接拒收,用户想扔份
      // PDF / 日志给总管看只能靠口述)。上限与 api 层同值,超出的不读、不静默。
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

        // 附件正文:先按 fileId 转 markdown,再整块走 attachment_context 上送。
        // 不拼进 message —— message 上限 8000 字,一份 PDF 动辄数万字,拼进去只会被截掉。
        let attachmentContext = ''
        if (files.length > 0) {
          const block = await readAttachmentContext(files)
          attachmentContext = block.context
          if (block.failures.length > 0) {
            setMessages((prev) => [
              ...prev,
              {
                id: nextMessageId('system'),
                role: 'system',
                content: `有些附件没能读成正文:\n${block.failures
                  .map((item) => `- ${item}`)
                  .join('\n')}`,
                createdAt: Date.now(),
              },
            ])
          }
        }

        const requestBody = JSON.stringify({
          message,
          session_id: sessionId,
          // 轮次预算只由服务端决定（master_chat.py 的 Field 默认值）。这里再写一份 6，
          // 调预算就变成两处改，前端漏改会静默把总管拉回旧上限。
          master_name: masterName,
          ...(attachmentContext ? { attachment_context: attachmentContext } : {}),
          ...(pageContext ? { page_context: buildPageContextLine(pageContext) } : {}),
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
                const tools = Array.isArray(payload.tools)
                  ? payload.tools.map((tool) => String(tool))
                  : []
                if (payload.stage === 'tool_call') {
                  // 进入工具阶段:后续文字只可能是答案,过渡语到此为止。
                  // 文案走 masterStageText:用户看「交给子智能体去做」,不看 agent_ops。
                  phase = 'tool'
                  upsertBubble(masterStageText(tools))
                } else if (payload.stage === 'tool_result') {
                  // 工具名对用户是黑话,这里只说结果到没到,不列英文名
                  upsertBubble(answer || '工具跑完了，正在整理结果…')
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
              // 两条通道都失败:以**回落通道**的原因为准。
              // 流式那句"流式通道不可用（HTTP 403）"是内部降级路径的中间态,直接吐给用户
              // 等于让人去看实现细节;回落这一步才是真正让这次发送失败的地方。
              // (2026-12-04:此前落到下面的统一提示用的是外层 err,报的正是那句内部术语。)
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
          // 一段对话结束后列表里的"最近更新"要跟上,否则抽屉里还是旧标题与旧时间。
          void queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
        }
      })()

      return true
    },
    [masterName, model, nextMessageId, onSessionIdChange, pageContext, sessionId, queryClient],
  )

  // 2026-12-09:方案卡确认。卡片只广播方案，不直接调派发接口 ——
  // 真派的上下文（会话、权限、模型）都在总管这一轮里，交回给总管最稳。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onConfirmPlan = (event: Event) => {
      const detail = (event as CustomEvent<{ plan?: DispatchPlan }>).detail
      if (!detail?.plan) return
      sendMessage(buildPlanConfirmText(detail.plan))
    }
    window.addEventListener(CONFIRM_PLAN_EVENT, onConfirmPlan)
    return () => window.removeEventListener(CONFIRM_PLAN_EVENT, onConfirmPlan)
  }, [sendMessage])

  // 2026-12-09:失败任务卡的「重试 / 换人重跑 / 我接手」把一句人话放进队列。
  // 这里的口径：不打断正在流式的那一轮；等它结束（sending=false）再取队头发出去。
  const followupPending = useMasterFollowupStore((state) => state.pending)
  useEffect(() => {
    if (!followupPending || sending) return
    const next = useMasterFollowupStore.getState().consume()
    if (next) sendMessage(next)
  }, [followupPending, sending, sendMessage])

  /**
   * 面板顶部的一行会话工具(2026-12-04 立,对应"总管对话找不回来"这条)。
   *
   * 摆放口径:不用分割线,靠留白与圆角浮层区分层级 —— 本仓禁止把单边边框当分隔线。
   * 颜色一律取 token(bg-master-surface / text-master-ink-muted / border-stroke-default),
   * 不写死 hex,暗色主题下与其余界面同源。
   */
  // O74 搜索:客户端按标题+末条消息过滤(大小写不敏感),零额外接口。
  const sessionKeyword = sessionFilter.trim().toLowerCase()
  const visibleSessions = (sessionsQuery.data ?? []).filter((item) =>
    sessionKeyword
      ? `${item.title} ${item.last_message}`.toLowerCase().includes(sessionKeyword)
      : true,
  )

  const sessionBar = (
    <div className="flex items-center justify-between gap-2 px-3 pt-2">
      <div className="relative">
        {historyOpen ? (
          <div className="fixed inset-0 z-40" aria-hidden onClick={() => setHistoryOpen(false)} />
        ) : null}
        <button
          type="button"
          onClick={() => setHistoryOpen((open) => !open)}
          aria-expanded={historyOpen}
          className="font-[weight:inherit] relative z-50 inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
        >
          <History className="h-3.5 w-3.5" aria-hidden />
          <span>历史对话</span>
        </button>
        {historyOpen ? (
          <div className="absolute left-0 top-full z-50 mt-1 max-h-80 w-72 overflow-y-auto rounded-lg border border-stroke-default bg-master-surface p-1 shadow-elevation-lg">
            {sessionsQuery.isPending ? (
              <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
                正在读取…
              </p>
            ) : sessionsQuery.isError ? (
              <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
                会话列表读取失败，稍后再试。
              </p>
            ) : (sessionsQuery.data?.length ?? 0) === 0 ? (
              <p className="font-[weight:inherit] px-3 py-6 text-center text-label leading-5 text-master-ink-muted">
                还没有历史对话。从这里开始，你跟我说过的每一段都会记在这。
              </p>
            ) : (
              <div>
                <div className="sticky top-0 z-10 mb-1 flex items-center gap-1.5 rounded-md bg-master-soft px-2 py-1.5">
                  <Search className="h-3.5 w-3.5 shrink-0 text-master-ink-faint" aria-hidden />
                  <input
                    value={sessionFilter}
                    onChange={(event) => setSessionFilter(event.target.value)}
                    placeholder="搜索对话标题或内容"
                    aria-label="搜索历史对话"
                    className="font-[weight:inherit] w-full bg-transparent text-label text-master-ink outline-none placeholder:text-master-ink-faint"
                  />
                  {sessionFilter ? (
                    <button
                      type="button"
                      onClick={() => setSessionFilter('')}
                      aria-label="清空搜索"
                      className="shrink-0 rounded p-0.5 text-master-ink-faint transition-colors hover:text-master-ink"
                    >
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  ) : null}
                </div>
                {visibleSessions.length === 0 ? (
                  <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
                    没有匹配的对话。
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {visibleSessions.map((item) => (
                      <li key={item.session_id} className="relative">
                        {renamingId === item.session_id ? (
                          <div className="flex items-center gap-1 rounded-md bg-master-soft px-2 py-1.5">
                            <input
                              autoFocus
                              value={renamingText}
                              onChange={(event) => setRenamingText(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter')
                                  void renameSession(item.session_id, renamingText)
                                if (event.key === 'Escape') {
                                  setRenamingId(null)
                                  setRenamingText('')
                                }
                              }}
                              maxLength={60}
                              aria-label="会话新名称"
                              className="font-[weight:inherit] w-full rounded-md border border-stroke-default bg-master-surface px-1.5 py-0.5 text-label text-master-ink outline-none focus:border-stroke-focus"
                            />
                            <button
                              type="button"
                              disabled={renameBusy}
                              onClick={() => void renameSession(item.session_id, renamingText)}
                              aria-label="保存名称"
                              className="shrink-0 rounded p-1 text-master-green transition-colors hover:bg-master-green-soft disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(null)
                                setRenamingText('')
                              }}
                              aria-label="取消改名"
                              className="shrink-0 rounded p-1 text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => void switchToSession(item.session_id)}
                              className={`w-full rounded-md px-2 py-1.5 pr-12 text-left transition-colors hover:bg-master-soft ${
                                item.session_id === sessionId ? 'bg-master-soft' : ''
                              }`}
                            >
                              <span className="block truncate text-label font-medium text-master-ink">
                                {item.title}
                              </span>
                              <span className="font-[weight:inherit] mt-0.5 flex items-center gap-1 text-label text-master-ink-muted">
                                <span className="truncate">{item.last_message}</span>
                                <span className="shrink-0">{formatSessionTime(item.updated_at)}</span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(item.session_id)
                                setRenamingText(item.title)
                                setPendingDeleteId(null)
                              }}
                              aria-label={`重命名「${item.title}」`}
                              className="absolute right-7 top-1 rounded p-1 text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
                            >
                              <Pencil className="h-3 w-3" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                pendingDeleteId === item.session_id
                                  ? void deleteSession(item.session_id)
                                  : setPendingDeleteId(item.session_id)
                              }
                              aria-label={
                                pendingDeleteId === item.session_id
                                  ? `再点一次确认删除「${item.title}」`
                                  : `删除「${item.title}」`
                              }
                              className="absolute right-1 top-1 rounded p-1 text-master-ink-faint transition-colors hover:bg-master-red-soft hover:text-master-red"
                            >
                              {pendingDeleteId === item.session_id ? (
                                <span className="text-size-badge font-medium">确认</span>
                              ) : (
                                <Trash2 className="h-3 w-3" aria-hidden />
                              )}
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={startNewSession}
        className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        <span>新对话</span>
      </button>
    </div>
  )

  const welcomePrompts = (
    <div className="rounded-xl border border-master-line/70 bg-master-surface/40 px-4 py-3 text-left text-body leading-6 text-master-ink-muted">
      <p>你专心做你的，有进展或需要你拿主意的事，我会回来找你。</p>
      <p className="mt-1.5">我现在叫{masterName}，你也可以给我换个名字，以后随时能改。</p>
      {/* 2026-12-04:空态只写"直接跟我说"等于把冷启动成本全丢给用户,给三句能被照抄的开口 */}
      <div className="mt-3">
        <p className="text-size-label font-medium text-master-ink">可以这样开口</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {['看看我现在有哪些智能体', '建一个专写小红书文案的智能体', '查一下今天跑了哪些任务'].map(
            (prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="rounded-md border border-master-line/70 bg-master-surface px-2.5 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 hover:text-master-ink"
              >
                {prompt}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  )

  return (
    <ChatPaneProvider paneId={MASTER_CHAT_PANE_ID}>
      <ChatStreamPanel
        data-testid="master-chat-panel"
        className="flex-1 bg-master-surface"
        messages={messages}
        isStreaming={sending}
        onSend={sendMessage}
        onStop={stop}
        placeholder={`给${masterName}发消息，或者说说你今天想完成什么`}
        model={model}
        onModelChange={setModel}
        messageListBefore={sessionBar}
        // 派活之后进度就长在输入框上方：不用切到「我的任务」才知道跑没跑完。
        // 再往上一条是总管自己的留言：审批卡住或任务失败时它先开口，不等用户来问。
        beforeInput={
          <>
            <MasterNudge sessionId={sessionId} />
            <MasterSessionTasks sessionId={sessionId} />
          </>
        }
        messageListProps={{
          emptyTitle: `嗨，我是${masterName}！`,
          emptyHint: '想做什么事，直接跟我说！拆步骤、派角色、查运行账本，这些我都接得住。',
          emptyExtra: welcomePrompts,
          assistantLabel: masterName,
        }}
        inputProps={{ forceToolbarText: true, focusOnMount }}
      />
    </ChatPaneProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
