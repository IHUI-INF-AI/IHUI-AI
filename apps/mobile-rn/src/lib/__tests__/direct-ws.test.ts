// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { WebSocketLike } from '@ihui/api-client'
import {
  __resetNativeRemoteWsStateForTests,
  createDirectWebSocketFactory,
  reportNativeRemoteWsFailure,
  resolveDirectWsBase,
  resolveNativeRemoteWsBase,
  rewriteWsUrlToDirect,
} from '../direct-ws'
import { DIRECT_REMOTE_WS_BASE_URL } from '../config'

const PRIMARY = 'https://api.aizhs.top'
const DIRECT = 'https://fast.aizhs.top:8443'
const WS_PRIMARY = 'wss://api.aizhs.top/ws/notifications?token=t'
const WS_DIRECT = 'wss://fast.aizhs.top:8443/ws/notifications?token=t'

class FakeSocket implements WebSocketLike {
  readyState = 0
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: ((err: unknown) => void) | null = null
  sent: string[] = []
  closeCalls = 0

  constructor(readonly url: string) {}

  send(data: string): void {
    this.sent.push(data)
  }

  close(): void {
    this.closeCalls += 1
    this.readyState = 3
  }

  open(): void {
    this.readyState = 1
    this.onopen?.()
  }

  message(data: unknown): void {
    this.onmessage?.({ data })
  }

  fail(): void {
    this.readyState = 3
    this.onerror?.(new Error('network failed'))
    this.onclose?.()
  }
}

function makeHarness() {
  const sockets: FakeSocket[] = []
  let clock = 1_000
  const factory = createDirectWebSocketFactory({
    primaryBase: PRIMARY,
    directApiBase: DIRECT,
    timeoutMs: 20,
    cooldownMs: 60_000,
    now: () => clock,
    createSocket: (url) => {
      const socket = new FakeSocket(url)
      sockets.push(socket)
      return socket
    },
  })
  return {
    sockets,
    factory,
    advance(ms: number) {
      clock += ms
    },
  }
}

describe('国内 IPv6 直连优先 WebSocket', () => {
  it('只改写主 WS 基址同前缀的地址，其他域名与空配置不改写', () => {
    expect(rewriteWsUrlToDirect(WS_PRIMARY, PRIMARY, DIRECT)).toBe(WS_DIRECT)
    expect(rewriteWsUrlToDirect(WS_PRIMARY, PRIMARY, '')).toBeNull()
    expect(rewriteWsUrlToDirect('wss://other.aizhs.top/ws/x', PRIMARY, DIRECT)).toBeNull()
  })

  it('直连握手成功时只建一条直连连接，消息收发都走直连', () => {
    const { sockets, factory } = makeHarness()
    const events: string[] = []
    const ws = factory(WS_PRIMARY)
    ws.onopen = () => events.push('open')
    ws.onmessage = (event) => events.push(`message:${String(event.data)}`)
    ws.onerror = () => events.push('error')
    ws.onclose = () => events.push('close')

    expect(sockets.map((s) => s.url)).toEqual([WS_DIRECT])
    sockets[0]!.open()
    expect(ws.readyState).toBe(1)
    sockets[0]!.message('pong')
    ws.send('ping')
    expect(sockets[0]!.sent).toEqual(['ping'])
    expect(events).toEqual(['open', 'message:pong'])

    sockets[0]!.fail()
    expect(events).toEqual(['open', 'message:pong', 'error', 'close'])
    expect(sockets).toHaveLength(1)
  })

  it('直连握手前报错自动切隧道且不把中间失败报给上层；冷却期内直接走隧道', () => {
    const { sockets, factory, advance } = makeHarness()
    const events: string[] = []
    const ws = factory(WS_PRIMARY)
    ws.onopen = () => events.push('open')
    ws.onerror = () => events.push('error')
    ws.onclose = () => events.push('close')

    sockets[0]!.fail()
    expect(sockets.map((s) => s.url)).toEqual([WS_DIRECT, WS_PRIMARY])
    expect(sockets[0]!.closeCalls).toBeGreaterThanOrEqual(1)
    expect(events).toEqual([])

    sockets[1]!.open()
    sockets[1]!.message('pong')
    ws.send('hello')
    expect(sockets[1]!.sent).toEqual(['hello'])
    expect(events).toEqual(['open'])

    advance(1_000)
    factory(WS_PRIMARY)
    expect(sockets).toHaveLength(3)
    expect(sockets[2]!.url).toBe(WS_PRIMARY)

    advance(60_000)
    factory(WS_PRIMARY)
    expect(sockets).toHaveLength(4)
    expect(sockets[3]!.url).toBe(WS_DIRECT)
  })

  it('直连握手超时自动切隧道，并关闭卡住的直连 socket', async () => {
    const { sockets, factory } = makeHarness()
    const events: string[] = []
    const ws = factory(WS_PRIMARY)
    ws.onopen = () => events.push('open')
    expect(sockets[0]!.url).toBe(WS_DIRECT)

    await new Promise((resolve) => setTimeout(resolve, 40))
    expect(sockets.map((s) => s.url)).toEqual([WS_DIRECT, WS_PRIMARY])
    expect(sockets[0]!.closeCalls).toBeGreaterThanOrEqual(1)
    sockets[1]!.open()
    expect(events).toEqual(['open'])
  })

  it('直连建立后才断开时不再切隧道，按正常断线交给上层重连', () => {
    const { sockets, factory } = makeHarness()
    const events: string[] = []
    const ws = factory(WS_PRIMARY)
    ws.onopen = () => events.push('open')
    ws.onerror = () => events.push('error')
    ws.onclose = () => events.push('close')

    sockets[0]!.open()
    sockets[0]!.fail()
    expect(sockets).toHaveLength(1)
    expect(ws.readyState).toBe(3)
    expect(events).toEqual(['open', 'error', 'close'])
  })

  it('上层主动 close 后不再回退建隧道连接', () => {
    const { sockets, factory } = makeHarness()
    const events: string[] = []
    const ws = factory(WS_PRIMARY)
    ws.onopen = () => events.push('open')
    ws.onclose = () => events.push('close')
    ws.close()
    sockets[0]!.fail()
    expect(sockets).toHaveLength(1)
    expect(events).toEqual([])
  })

  it('原生远控直连健康时走 fast，直连不可用或未配置时回落稳定主基址', () => {
    expect(resolveDirectWsBase(PRIMARY, DIRECT, true)).toBe(DIRECT)
    expect(resolveDirectWsBase(PRIMARY, DIRECT, false)).toBe(PRIMARY)
    expect(resolveDirectWsBase(PRIMARY, '', true)).toBe(PRIMARY)
  })

  it('原生远控默认走公网 8443 直连入口，禁止再依赖外网不通的 8444 TCP', () => {
    expect(DIRECT_REMOTE_WS_BASE_URL).not.toContain(':8444')
    expect(DIRECT_REMOTE_WS_BASE_URL === '' || DIRECT_REMOTE_WS_BASE_URL === DIRECT).toBe(true)
  })

  it('原生远控直连时使用直达入口，直连不可用回落稳定主入口', () => {
    __resetNativeRemoteWsStateForTests()
    const dedicated = 'https://fast.aizhs.top:8443'
    expect(resolveNativeRemoteWsBase('https://www.aizhs.top', dedicated, true)).toBe(dedicated)
    expect(resolveNativeRemoteWsBase('https://www.aizhs.top', dedicated, false)).toBe(
      'https://www.aizhs.top',
    )
    expect(resolveNativeRemoteWsBase('https://www.aizhs.top', '', true)).toBe(
      'https://www.aizhs.top',
    )
  })

  it('原生远控直连建连失败后短时熔断回主入口，主入口失败不误伤直连', () => {
    __resetNativeRemoteWsStateForTests()
    const primary = 'https://www.aizhs.top'
    const direct = 'https://fast.aizhs.top:8443'
    expect(resolveNativeRemoteWsBase(primary, direct, true)).toBe(direct)
    reportNativeRemoteWsFailure(primary)
    expect(resolveNativeRemoteWsBase(primary, direct, true)).toBe(direct)
    reportNativeRemoteWsFailure(direct)
    expect(resolveNativeRemoteWsBase(primary, direct, true)).toBe(primary)
    __resetNativeRemoteWsStateForTests()
    expect(resolveNativeRemoteWsBase(primary, direct, true)).toBe(direct)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
