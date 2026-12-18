// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'

/**
 * 通知 WebSocket 单连接回归锁(2026-12-15 立)。
 *
 * 病灶:共享 hook 每个消费方各建一条 socket —— 总管页一次加载打 6~7 次
 * `/ws/ticket`,6 条连接各自补拉未读/列表,把按用户限流桶(600/min)几十秒撑爆。
 * 纪律:`(baseUrl, token)` 相同的消费者共享一条连接;最后一个消费者卸载后
 * 延迟 1s 再断(严格模式的双挂载不得制造第二次 connect / 第二次换票)。
 */
const h = vi.hoisted(() => ({
  createClient: vi.fn(),
  clients: [] as Array<{
    connect: ReturnType<typeof vi.fn>
    disconnect: ReturnType<typeof vi.fn>
    handlers: {
      onOpen?: () => void
      onClose?: () => void
      onMessage?: (message: unknown) => void
    }
  }>,
}))

vi.mock('@ihui/api-client', () => ({
  createNotificationClient: h.createClient,
}))

type HookModule = typeof import('@ihui/shared/notifications/use-notification-websocket')
let mod: HookModule

const CONFIG = {
  baseUrl: 'http://127.0.0.1:8802',
  tokenProvider: () => 'token-1',
}

beforeEach(async () => {
  // 模块级 sockets Map 必须每个用例归零,否则上个用例的连接会被复用
  vi.resetModules()
  h.clients.length = 0
  h.createClient.mockReset()
  h.createClient.mockImplementation(
    (
      _config: unknown,
      handlers: {
        onOpen?: () => void
        onClose?: () => void
        onMessage?: (message: unknown) => void
      },
    ) => {
      const client = {
        connect: vi.fn(),
        disconnect: vi.fn(),
        handlers,
      }
      h.clients.push(client)
      return client
    },
  )
  mod = await import('@ihui/shared/notifications/use-notification-websocket')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useNotificationWebSocket — 引用计数单连接', () => {
  it('同一 (baseUrl, token) 的多个消费者只建一条连接', () => {
    const a = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))
    const b = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))
    const c = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))

    expect(h.createClient).toHaveBeenCalledTimes(1)
    expect(h.clients).toHaveLength(1)
    expect(h.clients[0]?.connect).toHaveBeenCalledTimes(1)

    // 三个消费者都要拿到同一份状态
    expect(a.result.current.connected).toBe(false)
    expect(b.result.current.connected).toBe(false)
    expect(c.result.current.connected).toBe(false)
  })

  it('连接开合与消息广播到所有消费者', () => {
    const a = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))
    const b = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))

    act(() => {
      h.clients[0]?.handlers.onOpen?.()
    })
    expect(a.result.current.connected).toBe(true)
    expect(b.result.current.connected).toBe(true)

    act(() => {
      h.clients[0]?.handlers.onMessage?.({ id: 'n-1', type: 'system', title: '推进' })
    })
    expect(a.result.current.lastMessage).toMatchObject({ id: 'n-1' })
    expect(b.result.current.lastMessage).toMatchObject({ id: 'n-1' })

    act(() => {
      h.clients[0]?.handlers.onClose?.()
    })
    expect(a.result.current.connected).toBe(false)
    expect(b.result.current.connected).toBe(false)
  })

  it('全部卸载后延迟 1s 才断开,宽限期内重新挂载复用同一条连接', () => {
    vi.useFakeTimers()
    const a = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))
    const b = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))

    a.unmount()
    b.unmount()
    expect(h.clients[0]?.disconnect).not.toHaveBeenCalled()

    // 严格模式抖动:宽限期内又挂回来,不得新建连接
    const again = renderHook(() => mod.useNotificationWebSocket('token-1', CONFIG))
    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(h.createClient).toHaveBeenCalledTimes(1)
    expect(h.clients[0]?.connect).toHaveBeenCalledTimes(1)
    expect(h.clients[0]?.disconnect).not.toHaveBeenCalled()

    // 彻底卸载后才真断
    again.unmount()
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(h.clients[0]?.disconnect).toHaveBeenCalledTimes(1)
  })

  it('token 变化建新连接并释放旧连接', () => {
    vi.useFakeTimers()
    const { rerender } = renderHook(
      ({ token }: { token: string }) => mod.useNotificationWebSocket(token, CONFIG),
      { initialProps: { token: 'token-1' } },
    )
    expect(h.createClient).toHaveBeenCalledTimes(1)

    // 换票(登录续期/换号)后必须走新连接,旧连接进宽限期
    rerender({ token: 'token-2' })
    expect(h.createClient).toHaveBeenCalledTimes(2)

    act(() => {
      vi.advanceTimersByTime(1200)
    })
    expect(h.clients[0]?.disconnect).toHaveBeenCalledTimes(1)
    expect(h.clients[1]?.disconnect).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
