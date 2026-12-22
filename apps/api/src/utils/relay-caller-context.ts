/**
 * 网关调用方身份解析（2026-12-20，对标 Magpie `ctx.caller = { agent, name, via }`）。
 *
 * 入口路由从请求头读取可选调用方信息并沿转发链传给中间件，让 `onRequest` 能在询问任何上游前
 * 按 agent 拒绝请求。识别头（大小写不敏感）：
 * - `x-ihui-caller-agent` / `x-magpie-caller-agent`：agent 标识（如 claude-code）
 * - `x-ihui-caller-name` / `x-magpie-caller-name`：显示名
 * - `x-ihui-caller-via` / `x-magpie-caller-via`：逗号分隔的中转链（如 magpie,team-gateway）
 * 三个头都没给时返回 undefined（不拿 User-Agent 猜测，避免把普通 HTTP 客户端误认成 agent）。
 */
import type { RelayMiddlewareCaller } from '../services/relay-plugin-middleware.js'

function headerValue(headers: Record<string, unknown> | undefined, names: string[]): string {
  const lower = new Map<string, unknown>()
  for (const [key, value] of Object.entries(headers ?? {})) lower.set(key.toLowerCase(), value)
  for (const name of names) {
    const raw = lower.get(name.toLowerCase())
    const value = Array.isArray(raw) ? raw[0] : raw
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value
}

export function callerFromHeaders(headers: Record<string, unknown> | undefined): RelayMiddlewareCaller | undefined {
  const agent = headerValue(headers, ['x-ihui-caller-agent', 'x-magpie-caller-agent'])
  const name = headerValue(headers, ['x-ihui-caller-name', 'x-magpie-caller-name'])
  const viaRaw = headerValue(headers, ['x-ihui-caller-via', 'x-magpie-caller-via'])
  const via = viaRaw
    ? viaRaw.split(',').map((v) => clip(v.trim(), 80)).filter(Boolean).slice(0, 8)
    : []
  if (!agent && !name && via.length === 0) return undefined
  return {
    ...(agent ? { agent: clip(agent, 80) } : {}),
    ...(name ? { name: clip(name, 120) } : {}),
    ...(via.length > 0 ? { via } : {}),
  }
}

/**
 * 会话路由标识（第 239 批，对标 Magpie `X-Magpie-Session`）：用于 `GET /v1/magpie/route`
 * 跟踪一次会话最近一轮请求的路由状态。也接受常见 agent 客户端自带的会话头。
 */
export function routeSessionOf(headers: Record<string, unknown> | undefined): string | undefined {
  const raw = headerValue(headers, [
    'x-magpie-session',
    'x-ihui-session',
    'x-claude-code-session-id',
    'x-session-id',
  ])
  if (!raw) return undefined
  return clip(raw, 200)
}
