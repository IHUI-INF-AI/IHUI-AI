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
/** 启动预热探活超时：确认设备能否直达国内入口，避免首个请求盲目等 5s。 */
export const DIRECT_PROBE_TIMEOUT_MS = 2_000
export const DIRECT_RETRY_COOLDOWN_MS = 60_000
export const DIRECT_HEALTH_PATH = '/api/health'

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

const defaultFetchImpl: DirectFetchImpl = (input, requestInit) => fetch(input, requestInit)

/** 直连网关临时不可用（502/503/504）只对可安全重放的读请求回退，避免重复提交写操作。 */
const DIRECT_FALLBACK_GATEWAY_STATUSES = new Set([502, 503, 504])

function isSafeRetryMethod(method: string | undefined): boolean {
  const upper = (method ?? 'GET').toUpperCase()
  return upper === 'GET' || upper === 'HEAD' || upper === 'OPTIONS'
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

export type DirectFetchFallback = {
  (url: string, init?: DirectFetchInit, fetchImpl?: DirectFetchImpl): Promise<Response>
  /** 当前是否已确认国内直连可用（探活成功或最近一次直连成功，且不在失败冷却内）。 */
  isDirectReachable(): boolean
  /** 主动探活直连入口健康检查；成功标记可用，失败进入冷却，供启动预热调用。 */
  probe(fetchImpl?: DirectFetchImpl): Promise<boolean>
}

/**
 * 构造带直连优先与回退的 fetch 包装。依赖注入便于单测钉住分支：
 * 直连成功 / 直连网络失败回退 / 冷却期内不再试直连 / 用户取消不重试 /
 * 已确认可用后的慢接口不被 5s 误杀 / 安全读请求遇到网关 5xx 回退。
 *
 * 状态机说明：首次（尚未确认直连可用）尝试仍受 timeoutMs 限制，避免无 IPv6 设备
 * 长挂；一旦探活或任一请求成功确认直连可达，后续请求不再设 5s 响应超时（改由调用方
 * 自己的超时控制），这样 AI 生成/上传等慢接口不会因超过 5s 才回响应头就被误判为
 * “直连坏了”并触发 60s 全局降级。直连真断网（fetch 抛错）时仍立刻回退并进入冷却。
 */
export function createDirectFetchFallback(options: DirectFetchFallbackOptions): DirectFetchFallback {
  const timeoutMs = options.timeoutMs ?? DIRECT_TRY_TIMEOUT_MS
  const cooldownMs = options.cooldownMs ?? DIRECT_RETRY_COOLDOWN_MS
  const now = options.now ?? Date.now
  let cooldownUntil = 0
  let directReachable = false

  const markUnavailable = (): void => {
    directReachable = false
    cooldownUntil = now() + cooldownMs
  }

  const fetchWithDirectFallback = async (
    url: string,
    init?: DirectFetchInit,
    fetchImpl: DirectFetchImpl = defaultFetchImpl,
  ): Promise<Response> => {
    const directUrl = rewriteUrlToDirect(url, options.primaryBase, options.directBase)
    if (!directUrl || init?.signal?.aborted || now() < cooldownUntil) {
      return fetchImpl(url, init)
    }

    const directReady = directReachable
    const parentSignal = init?.signal ?? null
    let controller: AbortController | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let onParentAbort: (() => void) | null = null

    // 仅在尚未确认直连可用时套 timeoutMs 熔断；已确认可用后让调用方 signal 决定超时，
    // 避免正常慢接口（AI 生成等）超过 5s 出响应头也被掐断并触发全局冷却。
    if (!directReady) {
      controller = new AbortController()
      const currentController = controller
      onParentAbort = () => currentController.abort()
      if (parentSignal) parentSignal.addEventListener('abort', onParentAbort, { once: true })
      timer = setTimeout(() => currentController.abort(), timeoutMs)
    }

    try {
      const response = await fetchImpl(directUrl, {
        ...init,
        ...(controller ? { signal: controller.signal } : {}),
      })
      if (
        isSafeRetryMethod(init?.method) &&
        DIRECT_FALLBACK_GATEWAY_STATUSES.has(response.status)
      ) {
        try {
          await response.body?.cancel?.()
        } catch {
          // 响应体已不可取消时忽略，后面照常回退重试读请求
        }
        markUnavailable()
        return fetchImpl(url, init)
      }
      directReachable = true
      cooldownUntil = 0
      return response
    } catch (err) {
      // 用户/上层超时主动取消：不是直连坏了，直接抛给调用方，不偷偷回退重放。
      if (parentSignal?.aborted) throw err
      markUnavailable()
      return fetchImpl(url, init)
    } finally {
      if (timer) clearTimeout(timer)
      if (parentSignal && onParentAbort) {
        parentSignal.removeEventListener('abort', onParentAbort)
      }
    }
  }

  const instance = fetchWithDirectFallback as DirectFetchFallback
  instance.isDirectReachable = () => directReachable && now() >= cooldownUntil
  instance.probe = async (fetchImpl: DirectFetchImpl = defaultFetchImpl): Promise<boolean> => {
    const base = trimTrailingSlash(options.directBase)
    if (!base || now() < cooldownUntil) return false
    const controller = new AbortController()
    const probeTimeoutMs = Math.min(timeoutMs, DIRECT_PROBE_TIMEOUT_MS)
    const timer = setTimeout(() => controller.abort(), probeTimeoutMs)
    try {
      const response = await fetchImpl(`${base}${DIRECT_HEALTH_PATH}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      })
      try {
        await response.body?.cancel?.()
      } catch {
        // 探活只关心可达性，body 取消失败不影响结果
      }
      directReachable = true
      cooldownUntil = 0
      return true
    } catch {
      markUnavailable()
      return false
    } finally {
      clearTimeout(timer)
    }
  }
  return instance
}

let defaultDirectFetchFallback: DirectFetchFallback | null = null

function ensureDefaultDirectFetchFallback(): DirectFetchFallback {
  if (!defaultDirectFetchFallback) {
    defaultDirectFetchFallback = createDirectFetchFallback({
      primaryBase: [API_BASE_URL, WEB_BASE_URL],
      directBase: DIRECT_WEB_BASE_URL,
    })
  }
  return defaultDirectFetchFallback
}

/**
 * 默认实例延迟到首次调用时再读取 config：测试里常见只 mock 部分配置导出，
 * 模块加载期直接读 DIRECT_API_BASE_URL 会让无关单测在 import 阶段报错。
 */
export const fetchWithDirectFallback: DirectFetchFallback = ((url, init, fetchImpl) =>
  ensureDefaultDirectFetchFallback()(url, init, fetchImpl)) as DirectFetchFallback
fetchWithDirectFallback.isDirectReachable = () =>
  defaultDirectFetchFallback?.isDirectReachable() ?? false
fetchWithDirectFallback.probe = (fetchImpl) =>
  ensureDefaultDirectFetchFallback().probe(fetchImpl)

/** 当前直连是否已确认可达（供素材地址、语音转写等多腿复用同一健康状态）。 */
export function isDirectReachable(): boolean {
  return fetchWithDirectFallback.isDirectReachable()
}

/** 已确认直连可用时返回国内直连基址，否则回落主站基址（用于图片/音频等静态资源）。 */
export function directAssetBase(primaryBase: string): string {
  return fetchWithDirectFallback.isDirectReachable() && DIRECT_WEB_BASE_URL
    ? DIRECT_WEB_BASE_URL
    : primaryBase
}

/** 启动预热：异步探活直连入口，让首屏请求尽快进入“已确认可用”状态。 */
export function warmUpDirectReachability(): void {
  if (!DIRECT_WEB_BASE_URL) return
  void ensureDefaultDirectFetchFallback().probe()
}

let directTransportsInstalled = false

/**
 * 在 initApi 启动时安装自定义 HTTP/流式 transport：把 api-client 默认 native fetch
 * 替换为直连优先包装。未配置直连基址（开发本机/测试）时完全不安装，行为零变化。
 */
export function installRnDirectTransports(): void {
  if (directTransportsInstalled || !DIRECT_WEB_BASE_URL) return
  directTransportsInstalled = true
  warmUpDirectReachability()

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
