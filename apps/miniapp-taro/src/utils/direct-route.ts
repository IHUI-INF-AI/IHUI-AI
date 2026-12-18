// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端 直连/代理自动决策(2026-12-18 立,对齐 RN direct-transport 与 Web 根布局)。
 *
 * 背景:国内家宽只有 IPv6 直连入口 `https://fast.aizhs.top:8443` 可达,原域名
 * `https://www.aizhs.top` 走 Cloudflare 隧道(跨境回源慢)。此前只有 RN 端会在
 * "直连优先 + 失败回退"之间自动切换,小程序仍固定打 www。本模块补上同一套决策:
 *
 *  - 启动时调用 `warmUpDirectReachability()` 探测 `fast.aizhs.top:8443/api/health`
 *    (2s 超时);成功 → 之后 REST/SSE/WS/换票/上传全部走直连;失败 → 60s 冷却,
 *    期间一律走原代理域名,避免 IPv4-only / 无 IPv6 设备每次请求白等超时;
 *  - 已确认直连后若某次直连请求失败(网络切换/直连入口故障),立即回退本次请求到
 *    原 www 地址,并把状态置为不可用 + 60s 冷却,下次请求重新探测;
 *  - 只重写自有域名(www/aizhs/api.aizhs.top → fast.aizhs.top:8443),开发地址
 *    (localhost/内网/测试域)一律不动;
 *  - H5 构建不走本模块(浏览器端由 Web/自身同源处理,避免与 Taro H5 代理冲突)。
 *
 * 注意:微信/支付宝小程序后台需把 `https://fast.aizhs.top:8443`(request/uploadFile)
 * 与 `wss://fast.aizhs.top:8443`(socket)加入合法域名;未加入时平台会直接 fail,
 * 本模块会自动回退原域名(功能不受影响,只是走不到直连提速)。
 */
import Taro from '@tarojs/taro'
import { BASE_URL } from './api-config'

/** IPv6 直连入口(仅 AAAA 记录,国内可达;不带 /api) */
export const FAST_DIRECT_ORIGIN = 'https://fast.aizhs.top:8443'
export const FAST_DIRECT_API_BASE = `${FAST_DIRECT_ORIGIN}/api`
export const DIRECT_PROBE_PATH = '/api/health'
export const DIRECT_PROBE_TIMEOUT_MS = 2_000
export const DIRECT_TRY_TIMEOUT_MS = 5_000
export const DIRECT_RETRY_COOLDOWN_MS = 60_000

/** 可被自动切到直连入口的自有代理域名(无端口;带端口的开发/测试地址不重写) */
const PROXY_API_HOSTS = new Set(['www.aizhs.top', 'aizhs.top', 'api.aizhs.top'])

interface TaroRequestResultLike {
  statusCode?: number
  data?: unknown
  header?: Record<string, string>
}

export interface TaroDirectResponse<T = unknown> {
  statusCode: number
  data: T
  header?: Record<string, string>
}

/** 直连可达性状态:null=尚未探测,true=已确认可用,false=不可用(冷却中) */
let directConfirmed: boolean | null = null
let cooldownUntil = 0
let probeInFlight: Promise<boolean> | null = null

function isH5Runtime(): boolean {
  try {
    return (
      typeof Taro.getEnv === 'function' &&
      Boolean(Taro.ENV_TYPE) &&
      Taro.getEnv() === Taro.ENV_TYPE.WEB
    )
  } catch {
    return false
  }
}

/** 判断一个 API 基址是否属于可自动直连的生产域名 */
export function isDirectRouteEligibleBase(baseUrl: string): boolean {
  if (!baseUrl) return false
  const m = /^https:\/\/([^/?#]+)(?:[/?#]|$)/i.exec(baseUrl.trim())
  if (!m) return false
  const host = m[1]
  return Boolean(host && PROXY_API_HOSTS.has(host.toLowerCase()))
}

/** 测试用:重置模块级可达性/冷却状态 */
export function resetDirectRouteStateForTest(): void {
  directConfirmed = null
  cooldownUntil = 0
  probeInFlight = null
}

/** 测试用:读取当前状态 */
export function getDirectRouteStateForTest(): { directConfirmed: boolean | null; cooldownUntil: number } {
  return { directConfirmed, cooldownUntil }
}

export function isDirectRouteCoolingDown(now: number = Date.now()): boolean {
  return now < cooldownUntil
}

export function markDirectUnavailable(now: number = Date.now()): void {
  directConfirmed = false
  cooldownUntil = now + DIRECT_RETRY_COOLDOWN_MS
}

export function markDirectAvailable(): void {
  directConfirmed = true
  cooldownUntil = 0
}

/**
 * 当前请求是否应走直连。
 * @param baseUrl 当前端 API 基址(默认 BASE_URL)
 * @param now 当前时间戳(便于测试注入)
 * @param triggerProbe 未确认且不在冷却期时,是否顺带后台发起一次探测(仅请求路径用)
 */
export function shouldUseDirect(
  baseUrl: string = BASE_URL,
  now: number = Date.now(),
  triggerProbe: boolean = false,
): boolean {
  if (isH5Runtime() || !isDirectRouteEligibleBase(baseUrl)) return false
  if (now < cooldownUntil) return false
  if (directConfirmed === true) return true
  if (triggerProbe) void warmUpDirectReachability(baseUrl)
  return false
}

/** 探测直连入口 `/api/health`;2s 超时,结果写入模块级状态并返回是否可达。 */
export function warmUpDirectReachability(baseUrl: string = BASE_URL): Promise<boolean> {
  if (isH5Runtime() || !isDirectRouteEligibleBase(baseUrl)) return Promise.resolve(false)
  if (probeInFlight) return probeInFlight
  if (typeof Taro.request !== 'function') return Promise.resolve(false)

  const run = Promise.resolve()
    .then(() =>
      Taro.request({
        url: `${FAST_DIRECT_ORIGIN}${DIRECT_PROBE_PATH}`,
        method: 'GET',
        timeout: DIRECT_PROBE_TIMEOUT_MS,
        header: {},
      } as never) as unknown as Promise<TaroRequestResultLike>,
    )
    .then((res) => {
      const status = Number(res?.statusCode || 0)
      const ok = status >= 200 && status < 500
      if (ok) markDirectAvailable()
      else markDirectUnavailable()
      return ok
    })
    .catch(() => {
      markDirectUnavailable()
      return false
    })

  probeInFlight = run.finally(() => {
    probeInFlight = null
  })
  return probeInFlight
}

/** 把自有代理域名的 https URL 改写到 IPv6 直连入口(保留路径/查询串) */
export function rewriteUrlToDirect(url: string): string {
  const m = /^https:\/\/([^/?#]+)([\s\S]*)$/i.exec(String(url || ''))
  if (!m) return url
  const host = m[1]
  if (!host || !PROXY_API_HOSTS.has(host.toLowerCase())) return url
  return `${FAST_DIRECT_ORIGIN}${m[2] || '/'}`
}

/** 把自有代理域名的 wss URL 改写到 IPv6 直连入口 */
export function rewriteWsUrlToDirect(url: string): string {
  const m = /^wss:\/\/([^/?#]+)([\s\S]*)$/i.exec(String(url || ''))
  if (!m) return url
  const host = m[1]
  if (!host || !PROXY_API_HOSTS.has(host.toLowerCase())) return url
  return `wss://fast.aizhs.top:8443${m[2] || '/'}`
}

/** 根据当前路由状态决定 URL(未确认/冷却中/非自有域名原样返回) */
export function resolveDirectAwareUrl(
  url: string,
  baseUrl: string = BASE_URL,
  triggerProbe: boolean = false,
): string {
  if (!shouldUseDirect(baseUrl, Date.now(), triggerProbe)) return url
  return rewriteUrlToDirect(url)
}

/** WS 版路由决策(未确认/冷却中返回原地址) */
export function resolveDirectAwareWsUrl(
  url: string,
  baseUrl: string = BASE_URL,
  triggerProbe: boolean = false,
): string {
  if (!shouldUseDirect(baseUrl, Date.now(), triggerProbe)) return url
  return rewriteWsUrlToDirect(url)
}

/** Promise 风格单次 Taro.request(保持与现有 taro-ws-ticket 等调用方的 await 语义一致) */
export async function taroRequestOnce<T = unknown>(
  options: Record<string, unknown> & { url: string },
): Promise<TaroDirectResponse<T>> {
  if (typeof Taro.request !== 'function') throw new Error('Taro.request 不可用')
  const res = (await (Taro.request(options as never) as unknown as Promise<TaroRequestResultLike>)) || {}
  return {
    statusCode: Number(res.statusCode || 0),
    data: (res.data ?? null) as T,
    header: res.header,
  }
}

/** 直连优先 + 失败回退的 Taro.request(Promise 版,给换票/上传/上报等直接调用方复用) */
export async function taroRequestDirectAware<T = unknown>(
  options: Record<string, unknown> & { url: string },
  baseUrl: string = BASE_URL,
): Promise<TaroDirectResponse<T>> {
  const directUrl = shouldUseDirect(baseUrl) ? rewriteUrlToDirect(options.url) : ''
  if (!directUrl || directUrl === options.url) return taroRequestOnce<T>(options)
  try {
    const baseTimeout = Number(options.timeout || 30_000)
    const res = await taroRequestOnce<T>({
      ...options,
      url: directUrl,
      timeout: Math.min(baseTimeout, DIRECT_TRY_TIMEOUT_MS),
    })
    if (res.statusCode === 502 || res.statusCode === 503 || res.statusCode === 504) {
      markDirectUnavailable()
      return taroRequestOnce<T>(options)
    }
    return res
  } catch {
    markDirectUnavailable()
    return taroRequestOnce<T>(options)
  }
}
