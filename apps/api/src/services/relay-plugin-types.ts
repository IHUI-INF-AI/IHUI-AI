// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关插件中间件公共类型与工具（2026-12-20 自 relay-plugin-middleware.ts 拆出）。
 * 只放类型、可控拒绝异常、超时与 JSON 小工具，不碰文件系统与插件加载。
 */

export type RelayMiddlewarePluginName = string

/** 调用方 agent 信息（Magpie `ctx.caller`：{agent,name,via}），由入口从请求头解析并沿转发链传递。 */
export interface RelayMiddlewareCaller {
  agent?: string
  name?: string
  via?: string[]
}

export interface RelayMiddlewareRequest {
  body: Record<string, unknown>
  model: string
  endpoint: string
  userId?: string
  stream: boolean
  /** 请求内共享状态（onRequest → onProvider → onAccount 同一对象） */
  state?: Record<string, unknown>
  /** 插件在 plugins.json 中配置的 options（只读副本，按插件注入） */
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
}

export interface RelayMiddlewareResponse {
  json: unknown
  model: string
  endpoint: string
  userId?: string
  state?: Record<string, unknown>
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
}

export interface RelayMiddlewareEventMeta {
  model?: string
  endpoint?: string
  userId?: string
  state?: Record<string, unknown>
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
  reject?: (status: number, message: string) => never
}

export interface RelayMiddlewareProviderMeta {
  provider: {
    id: string
    name?: string
    account?: Record<string, unknown>
    model?: string
    origin?: string
  }
  model?: string
  endpoint?: string
  userId?: string
  state?: Record<string, unknown>
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
  reject?: (status: number, message: string) => never
}

/** 中间件调用 ctx.reject 时抛出的可控拒绝（不按插件故障吞掉，交上层转成 HTTP 状态）。 */
export class MiddlewareRejectError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'MiddlewareRejectError'
    this.status = Number.isFinite(status) ? Math.trunc(status) : 403
  }
}

export function rejectWith(status: number, message: string): never {
  throw new MiddlewareRejectError(status, message || 'Rejected by gateway middleware')
}

function positiveEnvMs(name: string, fallback: number): number {
  const raw = Number(process.env[name] ?? '')
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : fallback
}

/** 请求类钩子超时（Magpie：15 秒，env 可调用于测试）；超时按插件故障回滚。 */
export function requestHookTimeoutMs(): number {
  return positiveEnvMs('RELAY_PLUGIN_HOOK_TIMEOUT_MS', 15_000)
}

/** 事件钩子超时（Magpie：1 秒，env 可调用于测试）；超时保留原事件。 */
export function eventHookTimeoutMs(): number {
  return positiveEnvMs('RELAY_PLUGIN_EVENT_TIMEOUT_MS', 1_000)
}

export async function withHookTimeout<T>(
  label: string,
  ms: number,
  run: () => T | Promise<T>,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve().then(run),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} 执行超时（${ms}ms）`)), ms)
        timer.unref?.()
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** 兼容 Magpie 双参数签名 `(body, ctx)`：ctx 提供 state/options/reject/agent。 */
export function magpieCtx(
  meta: Record<string, unknown>,
  provider?: RelayMiddlewareProviderMeta['provider'],
): Record<string, unknown> {
  const caller = isPlainObject(meta['caller']) ? meta['caller'] : null
  const agent =
    typeof meta['agent'] === 'string' && meta['agent']
      ? meta['agent']
      : caller && typeof caller['agent'] === 'string'
        ? caller['agent']
        : ''
  return {
    ...meta,
    ...(agent ? { agent } : {}),
    ...(provider ? { provider } : {}),
    state: isPlainObject(meta['state']) ? meta['state'] : {},
    options: isPlainObject(meta['options']) ? meta['options'] : {},
    reject: rejectWith,
  }
}

export type RelayRequestHook = (
  ctx: RelayMiddlewareRequest,
) => void | Partial<RelayMiddlewareRequest> | Promise<void | Partial<RelayMiddlewareRequest>>

export type RelayResponseHook = (
  ctx: RelayMiddlewareResponse,
) => void | Partial<RelayMiddlewareResponse> | Promise<void | Partial<RelayMiddlewareResponse>>

export type RelayEventHook = (
  event: Record<string, unknown>,
  meta: RelayMiddlewareEventMeta,
) => void | Record<string, unknown> | null | Promise<void | Record<string, unknown> | null>

export type RelayProviderHook = (
  body: Record<string, unknown>,
  ctx: Record<string, unknown>,
) => void | Record<string, unknown> | Promise<void | Record<string, unknown>>

export type RelayAccountHook = (
  account: Record<string, unknown>,
  ctx: Record<string, unknown>,
) =>
  | void
  | { skip?: boolean; [key: string]: unknown }
  | Promise<void | { skip?: boolean; [key: string]: unknown }>

export interface RelayMiddlewarePlugin {
  name?: RelayMiddlewarePluginName
  /** 插件级 options（来自 ~/.ihui-relay/plugins.json 的 plugins[<name>].options） */
  options?: Record<string, unknown>
  /** 插件自带的示例/默认 options，未配置时自动作为 ctx.options 初值 */
  exampleOptions?: Record<string, unknown>
  /** onEvent 事件过滤：仅当事件 type 在列表中才调用（如 ["message_start"]） */
  events?: string[]
  onRequest?:
    RelayRequestHook | ((body: Record<string, unknown>, ctx: Record<string, unknown>) => unknown)
  onEvent?: RelayEventHook
  onResponse?: RelayResponseHook | ((body: unknown, ctx: Record<string, unknown>) => unknown)
  onProvider?: RelayProviderHook
  onAccount?: RelayAccountHook
}

export interface MiddlewareRunResult<T> {
  value: T
  /** 成功执行过的插件名（按执行顺序） */
  applied: string[]
  /** 插件失败记录（name: message），非空只代表该插件被跳过，不影响主流程 */
  errors: string[]
}

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
