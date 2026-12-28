// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebSocketClient, type WebSocketLike } from '../src/ws-client.js'

/**
 * 退避只在“稳定存活”后清零(2026-12-15 立)。
 *
 * 病灶:服务端接受握手后立刻关闭(实测 4005「单用户连接数超限」正是这样),
 * 而 onopen 当时会立刻把重连退避清零 ⇒ 重连永远是 1 秒一拍,每一拍都要换一次
 * WS 票 + 触发一轮未读/列表补拉,几分钟就把按用户限流桶打穿(页面表现为 429)。
 * 纪律:连上并稳定存活 `reconnectResetAfterMs` 才清零,否则按 1s→2s→4s 退避。
 */

interface FakeSocket extends WebSocketLike {
  closeCalls: number
  open(): void
  serverClose(): void
}

function makeSocket(): FakeSocket {
  const socket: FakeSocket = {
    readyState: 0,
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    closeCalls: 0,
    send() {},
    close() {
      socket.closeCalls += 1
      socket.readyState = 3
    },
    open() {
      socket.readyState = 1
      socket.onopen?.()
    },
    serverClose() {
      socket.readyState = 3
      socket.onclose?.()
    },
  }
  return socket
}

interface Harness {
  client: WebSocketClient<{ ok: boolean }>
  sockets: FakeSocket[]
}

function makeHarness(): Harness {
  const sockets: FakeSocket[] = []
  const client = new WebSocketClient<{ ok: boolean }>(
    {
      urlBuilder: (token) => `ws://test/notifications?token=${token}`,
      tokenProvider: () => 'access-token',
      ticketProvider: async () => 'ws-ticket',
      messageGuard: (data): data is { ok: boolean } => typeof data === 'object' && data !== null,
      reconnectResetAfterMs: 10_000,
      maxReconnectDelay: 30_000,
      webSocketFactory: () => {
        const socket = makeSocket()
        sockets.push(socket)
        return socket
      },
    },
    {},
  )
  return { client, sockets }
}

/** 让 connectInternal 的 ticket await 链跑完 */
const flush = () => vi.advanceTimersByTimeAsync(0)

afterEach(() => {
  vi.useRealTimers()
})

describe('WebSocketClient — 重连退避', () => {
  it('握手后立刻被关闭时按 1s→2s→4s 退避,不再死循环 1s', async () => {
    vi.useFakeTimers()
    const { client, sockets } = makeHarness()

    client.connect()
    await flush()
    expect(sockets).toHaveLength(1)

    sockets[0].open()
    sockets[0].serverClose()

    await vi.advanceTimersByTimeAsync(1000)
    expect(sockets).toHaveLength(2)
    sockets[1].open()
    sockets[1].serverClose()

    // 第二次退避必须 > 1s
    await vi.advanceTimersByTimeAsync(1500)
    expect(sockets).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(500)
    expect(sockets).toHaveLength(3)
    sockets[2].open()
    sockets[2].serverClose()

    // 第三次退避 4s
    await vi.advanceTimersByTimeAsync(3500)
    expect(sockets).toHaveLength(3)
    await vi.advanceTimersByTimeAsync(500)
    expect(sockets).toHaveLength(4)

    client.disconnect()
  })

  it('稳定存活超过重置窗口后断开,下一拍回到 1s 起步', async () => {
    vi.useFakeTimers()
    const { client, sockets } = makeHarness()

    client.connect()
    await flush()
    sockets[0].open()
    sockets[0].serverClose()
    await vi.advanceTimersByTimeAsync(1000)
    expect(sockets).toHaveLength(2)

    // 第二条连接活过 10s 稳定窗
    sockets[1].open()
    await vi.advanceTimersByTimeAsync(10_000)
    sockets[1].serverClose()

    await vi.advanceTimersByTimeAsync(1000)
    expect(sockets).toHaveLength(3)

    client.disconnect()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
