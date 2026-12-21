// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Taro 小程序 WebSocket 适配器。
 *
 * @ihui/api-client 的 `createNotificationClient` 默认走全局 `new WebSocket()`,
 * 但 Taro weapp 无全局 `WebSocket`,只有 `Taro.connectSocket`(返回 `Promise<SocketTask>`)。
 * 本适配器实现 `WebSocketLike` 接口,通过 `webSocketFactory` 依赖注入:
 *
 * ```ts
 * createNotificationClient(
 *   { baseUrl, tokenProvider },
 *   { onMessage },
 *   { webSocketFactory: taroWebSocketFactory },
 * )
 * ```
 *
 * `webSocketFactory(url)` 需同步返回 `WebSocketLike`,而 `Taro.connectSocket` 是异步的,
 * 故立即返回 adapter 对象,内部异步获取 SocketTask 并在就绪后触发 `onopen`。
 * task 未就绪时 `send` 直接 `onerror`(由客户端心跳/重连兜底,不缓存)。
 */
import { cancelTimer } from '@ihui/shared/utils/timer-slot'
import Taro from '@tarojs/taro'
import type { WebSocketLike } from '@ihui/api-client'
import { BASE_URL } from './api-config'
import {
  markDirectAvailable,
  markDirectUnavailable,
  rewriteWsUrlToDirect,
  shouldUseDirect,
} from './direct-route'

/** 直连 WS 握手超时(ms)—— 与 RN direct-ws 同档 */
export const DIRECT_WS_HANDSHAKE_TIMEOUT_MS = 2_500

/** 原始 Taro WebSocket 适配器(不做路由改写) */
function createRawTaroSocket(url: string): WebSocketLike {
  let task: Taro.SocketTask | null = null

  const adapter = {
    readyState: 0,
    onopen: null as (() => void) | null,
    onmessage: null as ((event: { data: unknown }) => void) | null,
    onclose: null as (() => void) | null,
    onerror: null as ((err: unknown) => void) | null,
    send(data: string) {
      if (!task) {
        adapter.onerror?.(new Error('WebSocket not ready'))
        return
      }
      task.send({ data, fail: (err: unknown) => adapter.onerror?.(err) })
    },
    close() {
      if (!task) return
      try {
        task.close({})
      } catch {
        // ignore
      }
    },
  }

  try {
    Promise.resolve(Taro.connectSocket({ url }))
      .then((t) => {
        task = t
        t.onOpen(() => {
          Object.assign(adapter, { readyState: 1 })
          adapter.onopen?.()
        })
        t.onMessage((res) => {
          adapter.onmessage?.({ data: res.data })
        })
        t.onError((err) => {
          Object.assign(adapter, { readyState: 3 })
          adapter.onerror?.(err)
        })
        t.onClose(() => {
          Object.assign(adapter, { readyState: 3 })
          adapter.onclose?.()
        })
      })
      .catch((err) => {
        Object.assign(adapter, { readyState: 3 })
        adapter.onerror?.(err)
      })
  } catch (err) {
    Object.assign(adapter, { readyState: 3 })
    adapter.onerror?.(err)
  }

  return adapter
}

/**
 * 直连优先 + 失败回退的 WebSocket 工厂。
 *
 * 已确认直连可达时先连 `wss://fast.aizhs.top:8443`;握手失败/超时(2.5s)则把
 * 同一逻辑连接无缝转投原 www 地址,并进入 60s 冷却(下次通知客户端重连走代理)。
 */
export function taroWebSocketFactory(url: string): WebSocketLike {
  const directUrl = shouldUseDirect(BASE_URL, Date.now(), true) ? rewriteWsUrlToDirect(url) : ''
  if (!directUrl || directUrl === url) return createRawTaroSocket(url)

  let current: WebSocketLike | null = null
  let opened = false
  let fellBack = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const clearTimer = (): void => {
    timer = cancelTimer(timer)
  }

  const adapter: WebSocketLike = {
    readyState: 0,
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    send(data: string) {
      if (!current) {
        adapter.onerror?.(new Error('WebSocket not ready'))
        return
      }
      current.send(data)
    },
    close() {
      clearTimer()
      try {
        current?.close()
      } catch {
        // ignore
      }
    },
  }

  const attach = (inner: WebSocketLike, isDirect: boolean): void => {
    current = inner
    inner.onopen = () => {
      if (current !== inner) return
      opened = true
      if (isDirect) {
        clearTimer()
        markDirectAvailable()
      }
      Object.assign(adapter, { readyState: 1 })
      adapter.onopen?.()
    }
    inner.onmessage = (event) => {
      if (current === inner) adapter.onmessage?.(event)
    }
    inner.onerror = (err) => {
      if (current !== inner) return
      if (isDirect && !opened) {
        tryFallback()
        return
      }
      Object.assign(adapter, { readyState: 3 })
      adapter.onerror?.(err)
    }
    inner.onclose = () => {
      if (current !== inner) return
      if (isDirect && !opened) {
        tryFallback()
        return
      }
      Object.assign(adapter, { readyState: 3 })
      adapter.onclose?.()
    }
  }

  const tryFallback = (): void => {
    if (fellBack) return
    fellBack = true
    clearTimer()
    try {
      current?.close()
    } catch {
      // ignore
    }
    markDirectUnavailable()
    attach(createRawTaroSocket(url), false)
  }

  attach(createRawTaroSocket(directUrl), true)
  timer = setTimeout(() => {
    if (!opened) tryFallback()
  }, DIRECT_WS_HANDSHAKE_TIMEOUT_MS)

  return adapter
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
