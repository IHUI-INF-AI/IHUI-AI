// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端「国内 IPv6 直连优先 + 原域名兜底」传输层（2026-12-17 立）。
 *
 * 背景：生产 REST/WS 走 Cloudflare 隧道，跨境链路 TTFB 常在 1–10s 且偶发断流；
 * 旧服务器家宽 IPv4 入站不可用（运营商级 NAT），但 IPv6 入站可达且国内实测 30ms 级。
 * 因此统一复用 fast.aizhs.top:8443（仅 AAAA 直连旧服务器；非 /ws 走 8801 Web 前门，
 * /ws 走 8802 API）：客户端先把原本发往 API_BASE_URL/WEB_BASE_URL 的 REST 请求改写到直连域名；若设备无 IPv6、直连 5s 内未建立连接或异常，
 * 立刻回退原 URL（现有隧道域名）。失败后 60s 内不再尝试直连，避免 IPv4-only 设备每次
 * 请求都白等 5s。
 *
 * 只改传输目标，不改鉴权/重试/SSE 语义：url 仍是原基址拼出来的，凭据判定不受影响，
 * 直连与回退发的是同一路径同一请求头。Web 端不走这里（CORS 与浏览器同源策略不同）。
 */
import { setStreamTransport, setTransport } from '@ihui/api-client'
import { API_BASE_URL, DIRECT_WEB_BASE_URL, WEB_BASE_URL } from './config'

export const DIRECT_TRY_TIMEOUT_MS = 5_000
export const DIRECT_RETRY_COOLDOWN_MS = 60_000

export type DirectFetchInit = RequestInit & { cache?: RequestCache }

export type DirectFetchImpl = (url: string, init?: DirectFetchInit) => Promise<Response>

export interface DirectFetchFallbackOptions {
  /** 主站基址；支持多个（API 基址 www 与 Web 基址裸域都被 RN 的 fetchApi 使用）。 */
  primaryBase: string | readonly string[]
  directBase: string
  timeoutMs?: number
  cooldownMs?: number
  now?: () => number
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '')
}

/**
 * 取出原 URL 的 Host 头值（含非默认端口）。直连改写只换物理连接目标域名，
 * HTTP 层的 Host 仍应保持原站主机名：后端按 Host 解析租户/站点，反代边缘也按它
 * 归属主站。缺失或非法 URL 返回 null（调用方原样发请求，不猜主机）。
 */
export function hostHeaderForUrl(url: string): string | null {
  try {
    const host = new URL(url).host.trim()
    return host || null
  } catch {
    return null
  }
}

/**
 * 直连请求补上原站 Host；已有 Host（大小写不敏感）不重复覆盖。
 * 返回 Headers 实例，兼容原 init.headers 的多种入参形态且不修改调用方对象。
 */
export function withDirectHostHeaders(
  headers: HeadersInit | undefined,
  originalUrl: string,
): HeadersInit | undefined {
  const host = hostHeaderForUrl(originalUrl)
  if (!host) return headers
  const merged = new Headers(headers)
  if (!merged.has('host')) merged.set('Host', host)
  return merged
}

/** 仅当 url 属于任一 primaryBase 同源同前缀时改写到 directBase；其他外链/空配置原样返回 null。 */
export function rewriteUrlToDirect(
  url: string,
  primaryBase: string | readonly string[],
  directBase: string,
): string | null {
  if (typeof directBase !== 'string' || !directBase) return null
  const bases = typeof primaryBase === 'string' ? [primaryBase] : primaryBase
  const direct = trimTrailingSlash(directBase)
  if (!direct) return null
  for (const base of bases) {
    if (typeof base !== 'string' || !base) continue
    const primary = trimTrailingSlash(base)
    if (!primary || primary === direct) continue
    if (url === primary || url.startsWith(`${primary}/`)) {
      return `${direct}${url.slice(primary.length)}`
    }
  }
  return null
}

/**
 * 构造带直连优先与回退的 fetch 包装。依赖注入便于单测钉住四种分支：
 * 直连成功 / 直连网络失败回退 / 冷却期内不再试直连 / 用户取消不重试。
 */
export function createDirectFetchFallback(options: DirectFetchFallbackOptions) {
  const timeoutMs = options.timeoutMs ?? DIRECT_TRY_TIMEOUT_MS
  const cooldownMs = options.cooldownMs ?? DIRECT_RETRY_COOLDOWN_MS
  const now = options.now ?? Date.now
  let cooldownUntil = 0

  return async function fetchWithDirectFallback(
    url: string,
    init?: DirectFetchInit,
    fetchImpl: DirectFetchImpl = (input, requestInit) => fetch(input, requestInit),
  ): Promise<Response> {
    const directUrl = rewriteUrlToDirect(url, options.primaryBase, options.directBase)
    if (!directUrl || init?.signal?.aborted || now() < cooldownUntil) {
      return fetchImpl(url, init)
    }

    const controller = new AbortController()
    const parentSignal = init?.signal ?? null
    const onParentAbort = () => controller.abort()
    if (parentSignal) parentSignal.addEventListener('abort', onParentAbort, { once: true })
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetchImpl(directUrl, {
        ...init,
        headers: withDirectHostHeaders(init?.headers, url),
        signal: controller.signal,
      })
      cooldownUntil = 0
      return response
    } catch (err) {
      // 用户/上层超时主动取消：不是直连坏了，直接抛给调用方，不偷偷回退重放。
      if (parentSignal?.aborted) throw err
      cooldownUntil = now() + cooldownMs
      return fetchImpl(url, init)
    } finally {
      clearTimeout(timer)
      if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort)
    }
  }
}

export type DirectFetchFallback = (
  url: string,
  init?: DirectFetchInit,
  fetchImpl?: DirectFetchImpl,
) => Promise<Response>

let defaultDirectFetchFallback: DirectFetchFallback | null = null

/**
 * 默认实例延迟到首次调用时再读取 config：测试里常见只 mock 部分配置导出，
 * 模块加载期直接读 DIRECT_API_BASE_URL 会让无关单测在 import 阶段报错。
 */
export const fetchWithDirectFallback: DirectFetchFallback = (url, init, fetchImpl) => {
  if (!defaultDirectFetchFallback) {
    defaultDirectFetchFallback = createDirectFetchFallback({
      primaryBase: [API_BASE_URL, WEB_BASE_URL],
      directBase: DIRECT_WEB_BASE_URL,
    })
  }
  return defaultDirectFetchFallback(url, init, fetchImpl)
}

let directTransportsInstalled = false

/**
 * 在 initApi 启动时安装自定义 HTTP/流式 transport：把 api-client 默认 native fetch
 * 替换为直连优先包装。未配置直连基址（开发本机/测试）时完全不安装，行为零变化。
 */
export function installRnDirectTransports(): void {
  if (directTransportsInstalled || !DIRECT_WEB_BASE_URL) return
  directTransportsInstalled = true

  setTransport(async (url, init) => {
    const response = await fetchWithDirectFallback(url, {
      method: init.method,
      headers: init.headers,
      signal: init.signal ?? undefined,
      body: init.body as RequestInit['body'],
      credentials: init.credentials ?? 'include',
    } as DirectFetchInit)
    return {
      ok: response.ok,
      status: response.status,
      headers: response.headers,
      text: () => response.text(),
      json: () => response.json(),
      blob: () => response.blob(),
    }
  })

  setStreamTransport(async (url, init) => {
    const response = await fetchWithDirectFallback(url, {
      method: init.method,
      headers: init.headers,
      signal: init.signal,
      body: init.body ?? undefined,
      ...(init.credentials !== undefined ? { credentials: init.credentials } : {}),
    })
    const body = response.body
    return {
      ok: response.ok,
      status: response.status,
      headers: response.headers,
      text: () => response.text(),
      body: body
        ? {
            getReader: () => {
              const reader = body.getReader()
              return {
                read: async () => {
                  const chunk = await reader.read()
                  return { done: chunk.done, value: chunk.value }
                },
                cancel: () => reader.cancel(),
              }
            },
          }
        : null,
    }
  })
}
