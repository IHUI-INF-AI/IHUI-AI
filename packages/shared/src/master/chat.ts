// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管对话的跨端协议内核（2026-12-22 立）。
 *
 * Web 的 `useMasterChatSend` / `master-chat-stream-reader` 与 RN 共享层的
 * `use-master-chat` / `master-chat-stream` 以前各自拼请求体、各自解 SSE 帧、
 * 各自把工具记录与历史记录折成气泡形状 —— 两套实现，迟早有一端漏字段。
 *
 * 这里只放「与渲染无关、与传输方式无关」的同一份判据：
 * - 请求体怎么拼（`session_id` / `master_name` / `page_context` / `attachment_context` / `model`）；
 * - SSE 帧怎么切、`token` / `stage` / `final` / `error` 怎么解；
 * - 一轮里的过渡语、答案、阶段与最终回复怎么推进；
 * - 工具记录与历史消息怎么折成两端共用的形状。
 *
 * 各端只保留自己的传输实现（Web 走 `runResumableSSEStream`，RN 走 XHR）与界面文案。
 */

import { masterText, type MasterTextFn } from './i18n'

const CHAT_CONTEXT_PREFIX = 'master.chatContext.'

/** 总管当前所在页面的坐标（Web 常驻侧栏自动采集；RN 取进入总管前的来源页）。 */
export interface MasterPageContext {
  pageName: string
  pathname: string
  heading?: string | null
  alert?: string | null
}

/** 拼成一段纯文本；空行整行省略，不写空壳字段。传翻译器则按当前语言输出，缺词条回落旧中文。 */
export function buildMasterPageContextLine(
  ctx: MasterPageContext,
  t?: MasterTextFn | null,
): string {
  const lines = [
    masterText(t, CHAT_CONTEXT_PREFIX, 'pageLine', '当前页面：{pageName}（{pathname}）', {
      pageName: ctx.pageName,
      pathname: ctx.pathname,
    }),
  ]
  if (ctx.heading) {
    lines.push(
      masterText(t, CHAT_CONTEXT_PREFIX, 'headingLine', '页面标题：{heading}', {
        heading: ctx.heading,
      }),
    )
  }
  if (ctx.alert) {
    lines.push(
      masterText(t, CHAT_CONTEXT_PREFIX, 'alertLine', '页面提示：{alert}', { alert: ctx.alert }),
    )
  }
  return lines.join('\n')
}

export interface MasterChatPayloadInput {
  message: string
  sessionId?: string | null
  masterName?: string | null
  attachmentContext?: string
  pageContext?: MasterPageContext | null
  model?: string | null
  modelSpeed?: string | null
  customInstructions?: string | null
}

/**
 * 一轮总管请求的请求体（对象形态）。
 *
 * 空值字段直接不出现，避免把 `session_id: undefined`、`model: 'auto'`
 * 这类占位送进后端。`attachment_context` 走独立字段而不是拼进 message：
 * message 上限 8000 字，一份 PDF 动辄数万字，拼进去只会被截掉。
 */
export function buildMasterChatPayload(
  input: MasterChatPayloadInput,
  t?: MasterTextFn | null,
): Record<string, unknown> {
  const next: Record<string, unknown> = { message: input.message }
  if (input.sessionId) next.session_id = input.sessionId
  if (input.masterName) next.master_name = input.masterName
  if (input.attachmentContext) next.attachment_context = input.attachmentContext
  if (input.pageContext) next.page_context = buildMasterPageContextLine(input.pageContext, t)
  if (input.model && input.model !== 'auto') next.model = input.model
  if (
    String(input.modelSpeed ?? '')
      .trim()
      .toLowerCase() === 'fastest'
  ) {
    next.model_speed = 'fastest'
  }
  if (input.customInstructions && input.customInstructions.trim()) {
    next.custom_instructions = input.customInstructions
  }
  return next
}

/** 与 `buildMasterChatPayload` 同源，序列化后再交给各端传输层。 */
export function buildMasterChatBody(
  input: MasterChatPayloadInput,
  t?: MasterTextFn | null,
): string {
  return JSON.stringify(buildMasterChatPayload(input, t))
}

export interface MasterMemoryDistilled {
  added?: number
  merged?: number
  skipped?: number
  total?: number
  added_ids?: string[]
}

export interface MasterToolCallRecord {
  tool?: string
  arguments?: Record<string, unknown>
  result?: unknown
  ok?: boolean
  duration_ms?: number
}

export interface MasterReply {
  final_response?: string
  session_id?: string
  display_name?: string
  model?: string
  model_tier?: string
  tool_calls?: MasterToolCallRecord[]
  trace?: unknown[]
  memory_distilled?: MasterMemoryDistilled | null
}

export interface MasterAcceptanceChecklistItem {
  item?: string
  status?: string
  note?: string
}

/**
 * 异步派发写回时落在消息 metadata 里的结构化对账（2026-12-27 服务端落数据；
 * 2026-12-30 提到对话页「对账卡」，Web 与 RN 共用这一份字段名，不改名不另立）。
 */
export interface MasterAcceptance {
  verdict?: string
  verdictLabel?: string
  goal?: string
  checklist?: MasterAcceptanceChecklistItem[]
  summary?: string
  next?: string
  judgedAt?: string
  source?: string
}

/** 不能自动撤回时的「手动处理」入口：label 给人看，href 直达对应页面。 */
export interface MasterUndoManualAction {
  label?: string | null
  href?: string | null
}

/** 对话框「撤回条」的一条：与 `master_undo.list_changes` 的 slim 形状逐一对应。 */
export interface MasterUndoChange {
  changeId?: string | null
  summary?: string | null
  tool?: string | null
  action?: string | null
  targetName?: string | null
  targetId?: string | null
  ts?: string | null
  undoable?: boolean
  undone?: boolean
  undoneAt?: string | null
  manual?: MasterUndoManualAction | null
}

export interface MasterHistoryRow {
  role?: string
  content?: string
  created_at?: string | null
  tool_calls?: MasterToolCallRecord[]
  acceptance?: MasterAcceptance | null
}

/** 消息气泡里的工具卡数据（与 Web ChatMessage['toolCalls'] 逐字段同形）。 */
export interface MasterToolCallView {
  id: string
  toolName: string
  args: Record<string, unknown>
  result: unknown
  status: 'success' | 'error'
  isError: boolean
  iteration: number
  durationMs?: number
  serverSource: 'builtin'
}

/** 工具记录 → 气泡工具卡；让历史回放与流式 final 用同一种形状。 */
export function toMasterToolCalls(
  records: MasterToolCallRecord[] | undefined,
): MasterToolCallView[] {
  return (Array.isArray(records) ? records : []).map((record, index) => ({
    id: `master-tool-${index}-${record.tool ?? 'tool'}`,
    toolName: record.tool ?? 'unknown',
    args: record.arguments ?? {},
    result: record.result,
    status: record.ok ? 'success' : 'error',
    isError: !record.ok,
    iteration: index + 1,
    durationMs: record.duration_ms,
    serverSource: 'builtin',
  }))
}

export interface MasterHistoryTurn {
  role: 'user' | 'assistant'
  content: string
  /** 已解析的毫秒时间戳；缺时间或格式不合法时为 null，由端内决定兜底显示。 */
  createdAt: number | null
  toolCalls: MasterToolCallView[]
  /** 这条消息带结构化对账（异步派发写回才有）；旧消息没有这个字段。 */
  acceptance?: MasterAcceptance
}

/** 后端历史 → 共用消息形状；只认 user / assistant 两种角色。 */
export function projectMasterHistory(rows: MasterHistoryRow[] | undefined): MasterHistoryTurn[] {
  const list = Array.isArray(rows) ? rows : []
  const out: MasterHistoryTurn[] = []
  for (const row of list) {
    const role = row?.role === 'user' ? 'user' : row?.role === 'assistant' ? 'assistant' : null
    if (!role) continue
    const createdAt = row.created_at ? Date.parse(row.created_at) : Number.NaN
    const acceptance =
      row.acceptance && typeof row.acceptance === 'object' ? row.acceptance : undefined
    out.push({
      role,
      content: row.content ?? '',
      createdAt: Number.isFinite(createdAt) ? createdAt : null,
      toolCalls: toMasterToolCalls(Array.isArray(row.tool_calls) ? row.tool_calls : undefined),
      ...(acceptance ? { acceptance } : {}),
    })
  }
  return out
}

// ── SSE 帧切分与协议解码 ────────────────────────────────────────────────────

export interface SseFrame {
  name: string
  data: string
}

/**
 * 把流式文本块切成完整 SSE 帧：帧以空行结束，兼容 \r\n 与 \n，data 多行用 \n 拼。
 * 返回的 consumer 自己保留跨块半帧尾巴，调用方不用拼。
 */
export function createSseFrameParser(onEvent: (frame: SseFrame) => void): (chunk: string) => void {
  let buffer = ''
  return (chunk: string) => {
    if (!chunk) return
    buffer += chunk
    for (;;) {
      const match = /\r?\n\r?\n/.exec(buffer)
      if (!match) break
      const frame = buffer.slice(0, match.index)
      buffer = buffer.slice(match.index + match[0].length)
      if (!frame.trim()) continue
      let name = 'message'
      const dataLines: string[] = []
      for (const line of frame.split(/\r?\n/)) {
        if (line.startsWith('event:')) name = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
      }
      if (dataLines.length === 0) continue
      onEvent({ name, data: dataLines.join('\n') })
    }
  }
}

/** 单独切一帧（已经由行回调拼好的整帧）：没有 data 行返回 null。 */
export function parseSseFrame(frame: string): SseFrame | null {
  let name = 'message'
  const dataLines: string[] = []
  for (const line of frame.split(/\r?\n/)) {
    if (line.startsWith('event:')) name = line.slice(6).trim()
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }
  if (dataLines.length === 0) return null
  return { name, data: dataLines.join('\n') }
}

export type MasterSseEvent =
  | { type: 'token'; text: string }
  | { type: 'stage'; stage: string; tools: string[] }
  | { type: 'final'; reply: MasterReply }
  | { type: 'error'; message: string }

/**
 * 总管流协议解码：`token` / `stage` / `final` / `error` 四种事件。
 * 坏 JSON 只跳过这一帧（不抛），返回 null；未知事件同样忽略。
 * error 帧缺 message 时用 `fallbackErrorText` 兜底。
 */
export function parseMasterSseEvent(
  name: string,
  data: string,
  fallbackErrorText = '',
): MasterSseEvent | null {
  if (!data) return null
  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(data) as Record<string, unknown>
  } catch {
    return null
  }
  if (!payload || typeof payload !== 'object') return null
  if (name === 'token') return { type: 'token', text: String(payload.text ?? '') }
  if (name === 'stage') {
    const tools = Array.isArray(payload.tools) ? payload.tools.map((tool) => String(tool)) : []
    return { type: 'stage', stage: String(payload.stage ?? ''), tools }
  }
  if (name === 'final') return { type: 'final', reply: payload as MasterReply }
  if (name === 'error') {
    const message = String(payload.message ?? '').trim()
    return { type: 'error', message: message || fallbackErrorText }
  }
  return null
}

// ── 一轮对话的状态推进 ──────────────────────────────────────────────────────

export type MasterTurnPhase = 'opening' | 'tool' | 'answer'

/**
 * 单轮流式状态。Web 用它区分“过渡语 / 工具阶段 / 答案阶段”，RN 用同一份推进
 * 决定气泡里该显示什么 —— 两端不再各写一套 token 拼接规则。
 */
export interface MasterTurnState {
  phase: MasterTurnPhase
  /** 进工具阶段之前的过渡语 */
  opening: string
  /** 最终答案（token 累积或 final 覆盖） */
  answer: string
  /** 最近一次 stage 事件；没有为 null */
  stage: { name: string; tools: string[] } | null
  /** final 帧原样；未收到为 null */
  finalReply: MasterReply | null
  sessionId?: string
  memory?: MasterMemoryDistilled | null
  /** memory_distilled 字段是否出现（出现 null 也要清旧提示） */
  hasMemory: boolean
  /** error 帧的正文；没有为空串 */
  error: string
}

export const INITIAL_MASTER_TURN_STATE: MasterTurnState = {
  phase: 'opening',
  opening: '',
  answer: '',
  stage: null,
  finalReply: null,
  memory: undefined,
  hasMemory: false,
  error: '',
}

export function reduceMasterTurn(state: MasterTurnState, event: MasterSseEvent): MasterTurnState {
  if (event.type === 'token') {
    if (!event.text) {
      return state.phase === 'tool' ? { ...state, phase: 'answer' } : state
    }
    if (state.phase === 'tool') {
      return { ...state, phase: 'answer', answer: state.answer + event.text }
    }
    if (state.phase === 'answer') {
      return { ...state, answer: state.answer + event.text }
    }
    return { ...state, opening: state.opening + event.text }
  }
  if (event.type === 'stage') {
    return {
      ...state,
      phase: event.stage === 'tool_call' ? 'tool' : state.phase,
      stage: { name: event.stage, tools: event.tools },
    }
  }
  if (event.type === 'final') {
    const reply = event.reply
    const hasMemory = Object.prototype.hasOwnProperty.call(reply, 'memory_distilled')
    return {
      ...state,
      finalReply: reply,
      ...(reply.session_id ? { sessionId: reply.session_id } : {}),
      ...(hasMemory ? { memory: reply.memory_distilled ?? null, hasMemory: true } : {}),
    }
  }
  return { ...state, error: event.message }
}

/** 当前应当显示在气泡里的正文；final 已到按 final 的权威正文覆盖。 */
export function masterTurnText(state: MasterTurnState, fallbackText: string): string {
  if (state.finalReply) return state.finalReply.final_response || fallbackText
  return state.phase === 'answer' ? state.answer : state.opening
}

/** 是否已收到 final（流读完还没收到即可判为中断）。 */
export function masterTurnFinished(state: MasterTurnState): boolean {
  return state.finalReply !== null
}

// ── 等待计时的同一份判据（Web 与 RN 共用）──────────────────────────────────

/**
 * 等待时长的展示分段：60 秒以内按秒说，超过按分钟说（整分不带秒）。
 * 派活是同步等待，一两分钟很常见；不报秒数，用户分不清「在跑」和「卡死」。
 */
export type MasterWaitSpan =
  { kind: 'sec'; n: number } | { kind: 'min'; n: number } | { kind: 'minSec'; m: number; s: number }

/** 秒数 → 展示分段。负数 / 非数字按 0 秒处理，绝不把「已等 -1 秒」摆给用户。 */
export function masterWaitSpan(seconds: number): MasterWaitSpan {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  if (total < 60) return { kind: 'sec', n: total }
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return rest === 0 ? { kind: 'min', n: minutes } : { kind: 'minSec', m: minutes, s: rest }
}

/** 等待分段取词器：Web 传 `useTranslations('master.chatFeed')` 的 t，RN 传 `useMasterT()` 的 t。 */
export type MasterWaitLabelFn = (
  key: 'waitSec' | 'waitMin' | 'waitMinSec',
  params: Record<string, string | number>,
) => string

/** 等待时长 → 已本地化的「N 秒 / N 分 / M 分 S 秒」；两端同一份分段与取词规则。 */
export function masterWaitText(seconds: number, label: MasterWaitLabelFn): string {
  const span = masterWaitSpan(seconds)
  if (span.kind === 'sec') return label('waitSec', { n: span.n })
  if (span.kind === 'min') return label('waitMin', { n: span.n })
  return label('waitMinSec', { m: span.m, s: span.s })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
