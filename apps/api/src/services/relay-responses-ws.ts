/**
 * OpenAI Responses WebSocket 协议翻译（第 258 批，对标 Magpie `/v1/responses` WebSocket）。
 *
 * WebSocket 帧 `{type:"response.create", ...}` 交给既有 HTTP `POST /v1/responses`
 * 完整链路处理（鉴权、模型解析、路由组、计费、SSE 事件生成均不重写），
 * 本模块只负责请求体整理、凭据头白名单转发与 SSE → JSON 事件解析。
 */

export const RESPONSES_WS_MAX_FRAME_BYTES = 2 * 1024 * 1024

export interface ResponsesWsErrorEvent {
  type: 'error'
  status: number
  error: {
    type: string
    message: string
    code?: string
  }
}

export type ResponsesWsBuildResult =
  { ok: true; payload: Record<string, unknown> } | { ok: false; error: ResponsesWsErrorEvent }

const FORWARD_HEADERS = new Set([
  'authorization',
  'x-api-key',
  'x-api-secret',
  'x-magpie-session',
  'x-ihui-fast-mode',
  'x-ihui-caller-agent',
  'x-ihui-caller-name',
  'x-ihui-caller-via',
  'x-magpie-caller-agent',
  'x-magpie-caller-name',
  'x-magpie-caller-via',
  'x-request-id',
])

/** 构造 OpenAI Responses WebSocket `error` 事件。 */
export function responsesWsErrorEvent(
  status: number,
  message: string,
  type = 'invalid_request_error',
  code?: string,
): ResponsesWsErrorEvent {
  return {
    type: 'error',
    status,
    error: {
      type,
      message,
      ...(code ? { code } : {}),
    },
  }
}

/** 把客户端 `response.create` 帧整理为既有 HTTP Responses 请求体。 */
export function buildResponsesWsForwardPayload(input: unknown): ResponsesWsBuildResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      error: responsesWsErrorEvent(
        400,
        'WebSocket 帧必须是 JSON 对象',
        'invalid_request_error',
        'invalid_json',
      ),
    }
  }
  const frame = input as Record<string, unknown>
  if (frame.type !== 'response.create') {
    const got = typeof frame.type === 'string' && frame.type.trim() ? frame.type.trim() : 'missing'
    return {
      ok: false,
      error: responsesWsErrorEvent(
        400,
        `不支持的 WebSocket 事件类型：${got}`,
        'invalid_request_error',
        'unsupported_ws_event',
      ),
    }
  }
  const payload: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(frame)) {
    if (key === 'type') continue
    payload[key] = value
  }
  if (Object.keys(payload).length === 0) {
    return {
      ok: false,
      error: responsesWsErrorEvent(
        400,
        'response.create 缺少请求字段',
        'invalid_request_error',
        'empty_request',
      ),
    }
  }
  payload.stream = true
  return { ok: true, payload }
}

/** 只转发网关鉴权、调用方识别与 fast mode 相关头，避免把升级头带进内部注入请求。 */
export function responsesWsForwardHeaders(
  headers: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = { 'content-type': 'application/json' }
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase()
    if (!FORWARD_HEADERS.has(lower)) continue
    const first = Array.isArray(value) ? value[0] : value
    if (typeof first === 'string' && first.trim()) out[lower] = first
  }
  return out
}

/** 解析 HTTP Responses 路由生成的 SSE 文本为 WebSocket 事件对象列表。 */
export function parseResponsesSseEvents(body: string): Record<string, unknown>[] {
  const events: Record<string, unknown>[] = []
  let eventName = ''
  let dataLines: string[] = []
  const flush = () => {
    if (dataLines.length === 0) {
      eventName = ''
      return
    }
    const raw = dataLines.join('\n').trim()
    const name = eventName
    eventName = ''
    dataLines = []
    if (!raw || raw === '[DONE]') return
    try {
      const parsed = JSON.parse(raw) as unknown
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
      const row = parsed as Record<string, unknown>
      if (typeof row.type !== 'string' && name) row.type = name
      if (typeof row.type === 'string') events.push(row)
    } catch {
      /* 跳过无法解析的帧，不影响其余事件 */
    }
  }
  for (const line of body.split(/\r?\n/)) {
    if (line === '') {
      flush()
      continue
    }
    if (line.startsWith(':')) continue
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
      continue
    }
    if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).replace(/^ /, ''))
    }
  }
  flush()
  return events
}

/** 把 HTTP Responses 的非 2xx 响应转换为 WebSocket `error` 事件。 */
export function responsesWsErrorFromResponse(status: number, body: string): ResponsesWsErrorEvent {
  let message = `Responses 请求失败 (HTTP ${status})`
  let type = status >= 500 ? 'server_error' : 'invalid_request_error'
  let code: string | undefined
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>
    const rawError = parsed.error
    if (rawError && typeof rawError === 'object' && !Array.isArray(rawError)) {
      const error = rawError as Record<string, unknown>
      if (typeof error.message === 'string' && error.message.trim()) message = error.message.trim()
      if (typeof error.type === 'string' && error.type.trim()) type = error.type.trim()
      if (typeof error.code === 'string' && error.code.trim()) code = error.code.trim()
    } else if (typeof parsed.message === 'string' && parsed.message.trim()) {
      message = parsed.message.trim()
    }
  } catch {
    /* 非 JSON 错误体使用默认文案 */
  }
  return responsesWsErrorEvent(status, message, type, code)
}
