// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WebView ↔ 原生的结果回传协议（跨端唯一真相源，2026-12-05 立）
 *
 * 背景：RN 的 WebViewScreen 与小程序 pages/webview 各有一套回传口径 —— RN 只认
 * SSO deep link，小程序只认 `wx.miniProgram.postMessage` 里裸的 sso_code；支付结果、
 * 关闭页面、登录态刷新没有共同信封。于是同一个 H5 页面在两端的回跳行为不同。
 *
 * 本文件只定义**信封与纯函数**，不碰任何端的运行时：
 *   - H5 侧注入 `window.IHUIWebView.post(event)`（RN 走 ReactNativeWebView，小程序走 wx.miniProgram）
 *   - 原生侧用 `parseWebviewBridgeEvent` 校验后分发；旧消息（裸 sso_code）仍走各自旧解析，
 *     新协议是**增量**，不做破坏性替换。
 *   - 信封字段刻意只允许原始值：禁函数、禁原型链、限长，避免 H5 侧把任意对象塞进桥。
 */

export const WEBVIEW_BRIDGE_VERSION = 1 as const

/** 事件大类：导航 / 登录态 / 支付 / 通用结果 */
export type WebviewBridgeType = 'nav' | 'auth' | 'payment' | 'result'
/** 结果态：成功 / 用户取消 / 失败 */
export type WebviewBridgeStatus = 'ok' | 'cancel' | 'fail'

export interface WebviewBridgeEvent {
  v: typeof WEBVIEW_BRIDGE_VERSION
  type: WebviewBridgeType
  /** 动作名，如 back / refresh / paid / closed；1–64 字符，只允许 [a-zA-Z0-9._-] */
  action: string
  status: WebviewBridgeStatus
  /** 扁平原始值载荷；键 ≤32、字符串 ≤512 字符 */
  payload?: Record<string, string | number | boolean | null>
  /** 事件时间戳（毫秒）；缺省由接收端补 */
  ts: number
}

const TYPES: readonly WebviewBridgeType[] = ['nav', 'auth', 'payment', 'result']
const STATUSES: readonly WebviewBridgeStatus[] = ['ok', 'cancel', 'fail']
const ACTION_RE = /^[a-zA-Z0-9._-]{1,64}$/
const MAX_PAYLOAD_KEYS = 32
const MAX_STRING = 512

function isPlainPayload(value: unknown): value is Record<string, string | number | boolean | null> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  const entries = Object.entries(value as Record<string, unknown>)
  if (entries.length > MAX_PAYLOAD_KEYS) return false
  return entries.every(([k, v]) => {
    if (k.length === 0 || k.length > 64) return false
    if (v === null || typeof v === 'number' || typeof v === 'boolean') return true
    return typeof v === 'string' && v.length <= MAX_STRING
  })
}

/** 构造一封合法事件；非法入参直接抛错（构造侧 fail-fast，接收侧 fail-closed） */
export function createWebviewBridgeEvent(input: {
  type: WebviewBridgeType
  action: string
  status?: WebviewBridgeStatus
  payload?: Record<string, string | number | boolean | null>
  ts?: number
}): WebviewBridgeEvent {
  if (!TYPES.includes(input.type))
    throw new Error(`webview-bridge: 非法 type ${String(input.type)}`)
  if (!ACTION_RE.test(input.action)) throw new Error(`webview-bridge: 非法 action ${input.action}`)
  const status = input.status ?? 'ok'
  if (!STATUSES.includes(status)) throw new Error(`webview-bridge: 非法 status ${String(status)}`)
  if (input.payload !== undefined && !isPlainPayload(input.payload)) {
    throw new Error('webview-bridge: payload 只允许扁平原始值且限长')
  }
  return {
    v: WEBVIEW_BRIDGE_VERSION,
    type: input.type,
    action: input.action,
    status,
    ...(input.payload ? { payload: input.payload } : {}),
    ts: input.ts ?? Date.now(),
  }
}

/**
 * 接收侧校验：字符串先 JSON.parse；任何不合规一律返回 null。
 * 只认 v=1；未来升版必须新开解析器，不得在本函数里兼容多版。
 */
export function parseWebviewBridgeEvent(raw: unknown): WebviewBridgeEvent | null {
  let value = raw
  if (typeof raw === 'string') {
    if (raw.length === 0 || raw.length > 8192) return null
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const e = value as Record<string, unknown>
  if (e.v !== WEBVIEW_BRIDGE_VERSION) return null
  if (typeof e.type !== 'string' || !TYPES.includes(e.type as WebviewBridgeType)) return null
  if (typeof e.action !== 'string' || !ACTION_RE.test(e.action)) return null
  if (typeof e.status !== 'string' || !STATUSES.includes(e.status as WebviewBridgeStatus))
    return null
  if (typeof e.ts !== 'number' || !Number.isFinite(e.ts) || e.ts < 0) return null
  if (e.payload !== undefined && !isPlainPayload(e.payload)) return null
  return {
    v: WEBVIEW_BRIDGE_VERSION,
    type: e.type as WebviewBridgeType,
    action: e.action,
    status: e.status as WebviewBridgeStatus,
    ...(e.payload ? { payload: e.payload as WebviewBridgeEvent['payload'] } : {}),
    ts: e.ts,
  }
}

/** 注入 H5 的运行时：RN 与小程序共用一个入口，页面只认 window.IHUIWebView.post */
export function buildWebviewBridgeRuntimeScript(): string {
  return `(function(){try{if(window.IHUIWebView&&window.IHUIWebView.__v===1)return;window.IHUIWebView={__v:1,post:function(event){try{var body=typeof event==='string'?event:JSON.stringify(event);if(window.ReactNativeWebView&&typeof window.ReactNativeWebView.postMessage==='function'){window.ReactNativeWebView.postMessage(body);return;}if(window.wx&&window.wx.miniProgram&&typeof window.wx.miniProgram.postMessage==='function'){window.wx.miniProgram.postMessage({data:body});}}catch(_e){}}};}catch(_e){}})();`
}

/**
 * H5 页面侧的唯一发送入口（2026-12-05 补）。
 *
 * 运行时脚本把桥挂在 `globalThis.IHUIWebView`；页面不直接摸 `ReactNativeWebView` /
 * `wx.miniProgram`，也不自己 JSON.stringify。普通浏览器里没有桥，返回 false 不抛错，
 * 页面逻辑可无损复用。
 */
export function postWebviewBridgeEvent(event: WebviewBridgeEvent): boolean {
  const host = (
    globalThis as unknown as { IHUIWebView?: { post?: (event: WebviewBridgeEvent) => void } }
  ).IHUIWebView
  if (!host || typeof host.post !== 'function') return false
  try {
    host.post(event)
    return true
  } catch {
    return false
  }
}

/** deep-link 回跳形态：ihui://webview/result?v=1&type=...&action=...&status=...&payload=<encoded json> */
export function buildWebviewResultUrl(scheme: string, event: WebviewBridgeEvent): string {
  const base = `${scheme.replace(/:\/*$/, '')}://webview/result`
  const query = [
    `v=${event.v}`,
    `type=${encodeURIComponent(event.type)}`,
    `action=${encodeURIComponent(event.action)}`,
    `status=${encodeURIComponent(event.status)}`,
    `ts=${event.ts}`,
  ]
  if (event.payload) query.push(`payload=${encodeURIComponent(JSON.stringify(event.payload))}`)
  return `${base}?${query.join('&')}`
}

/** 解析 deep-link 回跳；不依赖 URL 实现（小程序 / 旧 JSC 均可跑），非法返回 null */
export function parseWebviewResultUrl(url: string): WebviewBridgeEvent | null {
  if (!url || typeof url !== 'string' || url.length > 8192) return null
  const marker = '://webview/result'
  const at = url.indexOf(marker)
  if (at < 0) return null
  const queryAt = url.indexOf('?', at + marker.length)
  if (queryAt < 0) return null
  const params: Record<string, string> = {}
  for (const pair of url.slice(queryAt + 1).split('&')) {
    if (!pair) continue
    const eq = pair.indexOf('=')
    if (eq <= 0) continue
    const key = pair.slice(0, eq)
    try {
      params[key] = decodeURIComponent(pair.slice(eq + 1))
    } catch {
      return null
    }
  }
  const payloadRaw = params.payload
  let payload: unknown
  if (payloadRaw) {
    try {
      payload = JSON.parse(payloadRaw)
    } catch {
      return null
    }
  }
  return parseWebviewBridgeEvent({
    v: Number(params.v),
    type: params.type,
    action: params.action,
    status: params.status,
    ts: Number(params.ts),
    ...(payloadRaw ? { payload } : {}),
  })
}
