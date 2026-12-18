// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序 WS 直连优先 + 握手前失败自动回退 proxy 单测(2026-12-18)。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Handlers = {
  open?: () => void
  message?: (res: { data: unknown }) => void
  error?: (err: unknown) => void
  close?: () => void
}

const mocks = vi.hoisted(() => ({
  urls: [] as string[],
  tasks: [] as Array<{
    handlers: Handlers
    closed: number
    readyState: number
    onOpen: (cb: () => void) => void
    onMessage: (cb: (res: { data: unknown }) => void) => void
    onError: (cb: (err: unknown) => void) => void
    onClose: (cb: () => void) => void
    send: (opt: unknown) => void
    close: (opt: unknown) => void
  }>,
}))

vi.mock('@tarojs/taro', () => {
  const Taro = {
    ENV_TYPE: { WEB: 'WEB', WEAPP: 'WEAPP' },
    getEnv: () => 'WEAPP',
    connectSocket: (opts: { url: string }) => {
      mocks.urls.push(opts.url)
      const handlers: Handlers = {}
      const task = {
        handlers,
        closed: 0,
        readyState: 0,
        onOpen: (cb: () => void) => { handlers.open = cb },
        onMessage: (cb: (res: { data: unknown }) => void) => { handlers.message = cb },
        onError: (cb: (err: unknown) => void) => { handlers.error = cb },
        onClose: (cb: () => void) => { handlers.close = cb },
        send: () => {},
        close: () => { task.closed += 1 },
      }
      mocks.tasks.push(task)
      return Promise.resolve(task)
    },
  }
  return { default: Taro }
})

import {
  FAST_DIRECT_ORIGIN,
  markDirectAvailable,
  resetDirectRouteStateForTest,
} from '../direct-route'
import { taroWebSocketFactory, DIRECT_WS_HANDSHAKE_TIMEOUT_MS } from '../taro-websocket-adapter'

const flush = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
}

beforeEach(() => {
  mocks.urls.length = 0
  mocks.tasks.length = 0
  resetDirectRouteStateForTest()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('taroWebSocketFactory — 直连优先与回退', () => {
  it('直连握手成功:直接走 fast wss 入口且只建一条连接', async () => {
    markDirectAvailable()
    const adapter = taroWebSocketFactory('wss://www.aizhs.top/ws/notifications')
    const onopen = vi.fn()
    adapter.onopen = onopen
    await flush()
    expect(mocks.urls).toEqual(['wss://fast.aizhs.top:8443/ws/notifications'])
    mocks.tasks[0].handlers.open?.()
    expect(onopen).toHaveBeenCalledTimes(1)
    expect(adapter.readyState).toBe(1)
    vi.advanceTimersByTime(DIRECT_WS_HANDSHAKE_TIMEOUT_MS + 100)
    expect(mocks.urls).toHaveLength(1)
  })

  it('直连握手前失败:自动改连原 www 地址,成功后触发 onopen 且不再报错', async () => {
    markDirectAvailable()
    const adapter = taroWebSocketFactory('wss://www.aizhs.top/ws/notifications')
    const onopen = vi.fn()
    const onerror = vi.fn()
    adapter.onopen = onopen
    adapter.onerror = onerror
    await flush()
    expect(mocks.urls[0]).toBe('wss://fast.aizhs.top:8443/ws/notifications')
    mocks.tasks[0].handlers.error?.(new Error('handshake failed'))
    await flush()
    expect(mocks.urls).toEqual([
      'wss://fast.aizhs.top:8443/ws/notifications',
      'wss://www.aizhs.top/ws/notifications',
    ])
    expect(onerror).not.toHaveBeenCalled()
    mocks.tasks[1].handlers.open?.()
    expect(onopen).toHaveBeenCalledTimes(1)
    expect(adapter.readyState).toBe(1)
  })

  it('直连 2.5s 未打开:超时自动回退原 www 地址', async () => {
    markDirectAvailable()
    const adapter = taroWebSocketFactory('wss://www.aizhs.top/ws/notifications')
    await flush()
    expect(mocks.urls).toHaveLength(1)
    vi.advanceTimersByTime(DIRECT_WS_HANDSHAKE_TIMEOUT_MS + 50)
    await flush()
    expect(mocks.urls).toEqual([
      'wss://fast.aizhs.top:8443/ws/notifications',
      'wss://www.aizhs.top/ws/notifications',
    ])
    mocks.tasks[1].handlers.open?.()
    expect(adapter.readyState).toBe(1)
    expect(mocks.urls[0]).toBe('wss://fast.aizhs.top:8443/ws/notifications')
    expect(FAST_DIRECT_ORIGIN).toContain('fast.aizhs.top')
  })
})
