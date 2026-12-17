// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端「国内 IPv6 直连优先 + 原域名兜底」WebSocket 传输（2026-12-17 补）。
 *
 * 与 REST 的 direct-transport.ts 同一口径：WebSocket 也先连 fast.aizhs.top:8443，
 * 直连 5 秒没建立、或者握手前报错/关闭，就自动换回原隧道域名的同一条 WS 地址；
 * 直连成功后进入正常连接，后续断线由上层 WebSocketClient 的退避重连接管（重连仍会优先直连）。
 * 失败后 60 秒内不再尝试直连，避免无 IPv6 的设备每次建连都白等 5 秒。
 *
 * 换票请求改走 @ihui/api-client 的 fetchApi（它已由 installRnDirectTransports 接管，
 * 自动获得 REST 的直连优先 + 回退与 401 续期），因此 WS 建连前的换票也不会被隧道拖慢。
 */
import { fetchApi, type WebSocketLike } from '@ihui/api-client'
import { DIRECT_API_BASE_URL, WS_BASE_URL } from './config'
import {
  DIRECT_RETRY_COOLDOWN_MS,
  DIRECT_TRY_TIMEOUT_MS,
  hostHeaderForUrl,
  rewriteUrlToDirect,
} from './direct-transport'

function toWebSocketBase(base: string): string {
  if (typeof base !== 'string' || !base) return ''
  return base
    .replace(/^https:/i, 'wss:')
    .replace(/^http:/i, 'ws:')
    .replace(/\/+$/, '')
}

/** 把 http(s) 基址对应的 ws(s) URL 改写到直连域名；非主基址或空配置返回 null。 */
export function rewriteWsUrlToDirect(
  url: string,
  primaryBase: string,
  directApiBase: string,
): string | null {
  return rewriteUrlToDirect(url, toWebSocketBase(primaryBase), toWebSocketBase(directApiBase))
}

/** React Native 的 WebSocket 构造器支持第三参传入自定义握手头（Android OkHttp 透传）。 */
type RnWebSocketCtor = new (
  url: string,
  protocols?: string | string[] | null,
  options?: { headers?: Record<string, string> },
) => WebSocket

export type DirectWebSocketCreate = (
  url: string,
  options?: { headers?: Record<string, string> },
) => WebSocketLike

export interface DirectWebSocketOptions {
  primaryBase: string
  directApiBase: string
  timeoutMs?: number
  cooldownMs?: number
  now?: () => number
  /** 依赖注入点（单测用）；不传走全局 WebSocket。 */
  createSocket?: DirectWebSocketCreate
}

/**
 * 构造带直连优先与自动回退的 WebSocket 工厂。
 *
 * 返回值满足 WebSocketClient 的 webSocketFactory 契约：调用方拿到代理 socket 后照常挂
 * onopen/onmessage/onclose/onerror；直连失败时代理把底层 socket 换成隧道 socket，上层无感。
 */
export function createDirectWebSocketFactory(options: DirectWebSocketOptions) {
  const timeoutMs = options.timeoutMs ?? DIRECT_TRY_TIMEOUT_MS
  const cooldownMs = options.cooldownMs ?? DIRECT_RETRY_COOLDOWN_MS
  const now = options.now ?? Date.now
  const createSocket: DirectWebSocketCreate =
    options.createSocket ??
    ((url, socketOptions) => {
      const Ctor = WebSocket as unknown as RnWebSocketCtor
      return (socketOptions
        ? new Ctor(url, undefined, socketOptions)
        : new Ctor(url)) as unknown as WebSocketLike
    })
  let cooldownUntil = 0

  return function createDirectFallbackSocket(url: string): WebSocketLike {
    const directUrl = rewriteWsUrlToDirect(
      url,
      options.primaryBase,
      typeof options.directApiBase === 'string' ? options.directApiBase : '',
    )
    if (!directUrl || now() < cooldownUntil) return createSocket(url)

    let current: WebSocketLike | null = null
    let phase: 'direct' | 'primary' | 'closed' = 'direct'
    let opened = false
    let userClosed = false
    let timer: ReturnType<typeof setTimeout> | null = null

    const clearTimer = (): void => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    }

    const release = (socket: WebSocketLike | null): void => {
      if (!socket) return
      socket.onopen = null
      socket.onmessage = null
      socket.onclose = null
      socket.onerror = null
      try {
        socket.close()
      } catch {
        // 已关闭或宿主实现拒绝重复 close 时忽略
      }
    }

    const wrapper: WebSocketLike = {
      get readyState() {
        return current ? current.readyState : 3
      },
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
      send(data: string) {
        if (!current || phase === 'closed') return
        current.send(data)
      },
      close() {
        userClosed = true
        phase = 'closed'
        clearTimer()
        const socket = current
        current = null
        release(socket)
      },
    }

    const bind = (socket: WebSocketLike, boundPhase: 'direct' | 'primary'): void => {
      socket.onopen = () => {
        if (socket !== current || phase !== boundPhase) return
        opened = true
        clearTimer()
        // 只有直连真正建立才清冷却；切到隧道后的 onopen 不得把失败冷却清掉。
        if (boundPhase === 'direct') cooldownUntil = 0
        wrapper.onopen?.()
      }
      socket.onmessage = (event: { data: unknown }) => {
        if (socket !== current || phase !== boundPhase) return
        wrapper.onmessage?.(event)
      }
      socket.onerror = (err: unknown) => {
        if (socket !== current || phase !== boundPhase) return
        // 直连握手前就报错：静默切隧道，不把一次可自愈的失败报给上层。
        if (boundPhase === 'direct' && !opened) {
          fallbackToPrimary()
          return
        }
        wrapper.onerror?.(err)
      }
      socket.onclose = () => {
        if (socket !== current || phase !== boundPhase) return
        // 直连握手前关闭（含超时）同样视为直连不可用，切隧道重试。
        if (boundPhase === 'direct' && !opened) {
          fallbackToPrimary()
          return
        }
        phase = 'closed'
        clearTimer()
        wrapper.onclose?.()
      }
    }

    const fallbackToPrimary = (): void => {
      if (phase !== 'direct' || userClosed) return
      cooldownUntil = now() + cooldownMs
      clearTimer()
      const old = current
      current = null
      release(old)
      phase = 'primary'
      let primary: WebSocketLike
      try {
        primary = createSocket(url)
      } catch (err) {
        phase = 'closed'
        wrapper.onerror?.(err)
        wrapper.onclose?.()
        return
      }
      current = primary
      bind(primary, 'primary')
    }

    try {
      // 直连只换物理地址，握手 Host 保持原站主机名（WS 基址 api.aizhs.top），
      // 这样后端租户解析看到的是正式保留域，不会把 fast 当租户 slug。
      const directHost = hostHeaderForUrl(url)
      const direct = createSocket(
        directUrl,
        directHost ? { headers: { Host: directHost } } : undefined,
      )
      current = direct
      bind(direct, 'direct')
      timer = setTimeout(() => {
        if (phase === 'direct' && !opened && !userClosed) fallbackToPrimary()
      }, timeoutMs)
    } catch {
      // 直连构造器同步抛错：直接降级隧道域名（不占用直连冷却之外的调用栈）
      cooldownUntil = now() + cooldownMs
      phase = 'primary'
      current = createSocket(url)
      bind(current, 'primary')
    }

    return wrapper
  }
}

/** 用 REST 同一套直连优先传输换 WS 短期票（fetchApi 已带 401 续期与网络重试）。 */
export async function fetchRnWsTicket(): Promise<string | null> {
  try {
    const body = await fetchApi<{ wsToken?: string }>('/ws/ticket', { method: 'POST' })
    return body.success ? (body.data?.wsToken ?? null) : null
  } catch {
    return null
  }
}

let rnDirectWsFactory: ((url: string) => WebSocketLike) | null = null

function webSocketFactory(url: string): WebSocketLike {
  if (!rnDirectWsFactory) {
    rnDirectWsFactory = createDirectWebSocketFactory({
      primaryBase: WS_BASE_URL,
      directApiBase: typeof DIRECT_API_BASE_URL === 'string' ? DIRECT_API_BASE_URL : '',
    })
  }
  return rnDirectWsFactory(url)
}

/** RN 侧统一注入项：通知、广播、AI 操控桥、直播聊天共用同一组直连优先 WS 选项。 */
export const rnDirectWsOptions: {
  webSocketFactory: (url: string) => WebSocketLike
  ticketProvider: () => Promise<string | null>
} = {
  webSocketFactory,
  ticketProvider: fetchRnWsTicket,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
