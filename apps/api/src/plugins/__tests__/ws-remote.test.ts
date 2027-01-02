// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程控制转发的真实连接测试：起一个最小 Fastify，挂上 wsRemote，
 * 用真 WebSocket 客户端验证"同账号双向转发、跨账号不可见"。
 *
 * 每个用例用独立账号（token 直接当 userId），避免共享房间互相干扰。
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import websocket from '@fastify/websocket'
import WebSocket from 'ws'
import type { AddressInfo } from 'node:net'

vi.mock('../ws-helpers.js', () => ({
  wsAuth: vi.fn(async (_socket: unknown, token: string | undefined) => {
    if (!token || !token.startsWith('u-')) return null
    return token
  }),
  wsUpgradeRequiresCredential: () => (_req: unknown, _reply: unknown, done: () => void) => done(),
  WS_CLOSE: {
    MISSING_TOKEN: 4001,
    RATE_LIMITED: 4002,
    INVALID_TOKEN: 4003,
    ACCOUNT_CANCELLED: 4004,
    TOO_MANY_CONNECTIONS: 4005,
  },
  WsUserConnectionLimiter: class {
    acquire() {
      return true
    }
    release() {}
    currentCount() {
      return 0
    }
  },
}))

import {
  decideViewerFrameForward,
  shouldRequestHostKeyframeForCongestion,
  viewerSendBufferLimits,
  wsRemote,
} from '../ws-remote.js'

/**
 * 收件箱必须在**构造 WebSocket 后立刻**挂上(2026-12-08):服务端握手首帧(host_ready/
 * paired)常在客户端 `open` 事件之后紧接着到达,而 `open()` 是 Promise,await 恢复要等
 * 微任务 —— 若等 open 之后再挂监听,首帧已经 emit 完而被丢掉(本机 Windows 实测 30s
 * 等不到首帧,重试还会把上一个连接按「同设备接管」踢掉)。这里在 open() 里先建箱挂监听,
 * collect() 复用它,首帧就有地方落。
 */
type Inbox = {
  next: () => Promise<Buffer | string>
}

const inboxes = new WeakMap<WebSocket, Inbox>()

function makeInbox(ws: WebSocket): Inbox {
  const queue: (Buffer | string)[] = []
  const waiters: ((value: Buffer | string) => void)[] = []
  ws.on('message', (data: Buffer, isBinary: boolean) => {
    const value = isBinary ? data : data.toString()
    const waiter = waiters.shift()
    if (waiter) waiter(value)
    else queue.push(value)
  })
  return {
    next: () =>
      queue.length > 0
        ? Promise.resolve(queue.shift() as Buffer | string)
        : new Promise((resolve) => waiters.push(resolve)),
  }
}

function collect(ws: WebSocket): Inbox {
  const existing = inboxes.get(ws)
  if (existing) return existing
  const created = makeInbox(ws)
  inboxes.set(ws, created)
  return created
}

function open(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    inboxes.set(ws, makeInbox(ws))
    ws.once('open', () => resolve(ws))
    ws.once('error', reject)
  })
}

describe('远程控制转发 /ws/remote', () => {
  let app: FastifyInstance
  let base = ''

  beforeAll(async () => {
    app = Fastify()
    await app.register(websocket)
    await app.register(wsRemote)
    await app.listen({ port: 0, host: '127.0.0.1' })
    const { port } = app.server.address() as AddressInfo
    base = `ws://127.0.0.1:${port}/ws/remote`
  })

  afterAll(async () => {
    await app.close()
  })

  it('同账号 host 与 viewer 双向转发', async () => {
    const host = await open(`${base}?role=host&token=u-1`)
    const hostInbox = collect(host)
    const ready = JSON.parse(String(await hostInbox.next()))
    expect(ready.type).toBe('host_ready')

    const viewer = await open(`${base}?role=viewer&token=u-1`)
    const viewerInbox = collect(viewer)
    const paired = JSON.parse(String(await viewerInbox.next()))
    expect(paired.type).toBe('paired')
    expect(paired.hostOnline).toBe(true)
    expect(paired.hasSystemCursor).toBe(true)

    const joined = JSON.parse(String(await hostInbox.next()))
    expect(joined.type).toBe('viewer_joined')

    viewer.send(JSON.stringify({ type: 'input', event: { type: 'mouse_move', x: 0.2, y: 0.8 } }))
    const input = JSON.parse(String(await hostInbox.next()))
    expect(input.type).toBe('input')
    expect(input.event.x).toBeCloseTo(0.2)

    const frame = Buffer.from([1, 0, 0, 0, 0, 0, 0, 0, 0, 0xaa, 0xbb])
    host.send(frame)
    const received = await viewerInbox.next()
    expect(Buffer.isBuffer(received)).toBe(true)
    expect((received as Buffer).equals(frame)).toBe(true)

    host.close()
    viewer.close()
  })

  it('无系统光标被控端向控制端声明 hasSystemCursor=false', async () => {
    const host = await open(
      `${base}?role=host&token=u-90&deviceId=d90&platform=android&systemCursor=0`,
    )
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-90&deviceId=d90`)
    const viewerInbox = collect(viewer)
    const paired = JSON.parse(String(await viewerInbox.next()))
    expect(paired.type).toBe('paired')
    expect(paired.hostOnline).toBe(true)
    expect(paired.hasSystemCursor).toBe(false)

    viewer.close()
    host.close()
  })

  it('跨账号不可见', async () => {
    const host = await open(`${base}?role=host&token=u-2`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const other = await open(`${base}?role=viewer&token=u-3`)
    const otherInbox = collect(other)
    const paired = JSON.parse(String(await otherInbox.next()))
    expect(paired.type).toBe('paired')
    expect(paired.hostOnline).toBe(false)

    host.send(Buffer.from([9, 9, 9]))
    const raced = await Promise.race([
      otherInbox.next().then(() => 'got'),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 200)),
    ])
    expect(raced).toBe('timeout')

    host.close()
    other.close()
  })

  it('host 离线会通知 viewer', async () => {
    const host = await open(`${base}?role=host&token=u-4`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-4`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await hostInbox.next() // viewer_joined

    host.close()
    const offline = JSON.parse(String(await viewerInbox.next()))
    expect(offline.type).toBe('host_offline')
    viewer.close()
  })

  it('连接码：被控端登记后未登录控制端凭码直连，码一次性', async () => {
    const host = await open(`${base}?role=host&token=u-5&deviceId=d5`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    host.send(JSON.stringify({ type: 'pair_code', code: 'AB23CD45' }))
    const ack = JSON.parse(String(await hostInbox.next()))
    expect(ack.type).toBe('pair_code_ack')
    expect(ack.ok).toBe(true)

    // 控制端不带任何登录 token，只带连接码；大小写不敏感
    const viewer = await open(`${base}?role=viewer&pair=ab23cd45`)
    const viewerInbox = collect(viewer)
    const paired = JSON.parse(String(await viewerInbox.next()))
    expect(paired.type).toBe('paired')
    expect(paired.hostOnline).toBe(true)
    expect(paired.deviceId).toBe('d5')

    const joined = JSON.parse(String(await hostInbox.next()))
    expect(joined.type).toBe('viewer_joined')

    host.send(JSON.stringify({ type: 'clipboard', text: 'hi' }))
    const relayed = JSON.parse(String(await viewerInbox.next()))
    expect(relayed.type).toBe('clipboard')
    expect(relayed.text).toBe('hi')

    // 同一枚码再连一次必须被拒（一次性消费）
    const replay = new WebSocket(`${base}?role=viewer&pair=AB23CD45`)
    const closeCode = await new Promise<number>((resolve) => {
      replay.on('close', (code: number) => resolve(code))
      replay.on('error', () => undefined)
    })
    expect(closeCode).toBe(4003)

    host.close()
    viewer.close()
  })

  it('连接码：格式不合法或不存在都拒绝', async () => {
    const host = await open(`${base}?role=host&token=u-6&deviceId=d6`)
    const hostInbox = collect(host)
    await hostInbox.next()
    host.send(JSON.stringify({ type: 'pair_code', code: 'bad' }))
    const ack = JSON.parse(String(await hostInbox.next()))
    expect(ack.type).toBe('pair_code_ack')
    expect(ack.ok).toBe(false)

    const ghost = new WebSocket(`${base}?role=viewer&pair=ZZZZ9999`)
    const closeCode = await new Promise<number>((resolve) => {
      ghost.on('close', (code: number) => resolve(code))
      ghost.on('error', () => undefined)
    })
    expect(closeCode).toBe(4003)
    host.close()
  })

  it('被控端重连接管后，原控制端的 start/input 仍能转发到新主机', async () => {
    const host1 = await open(`${base}?role=host&token=u-7&deviceId=d7`)
    const host1Inbox = collect(host1)
    await host1Inbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-7&deviceId=d7`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await host1Inbox.next() // viewer_joined

    const host2 = await open(`${base}?role=host&token=u-7&deviceId=d7`)
    const host2Inbox = collect(host2)
    const ready2 = JSON.parse(String(await host2Inbox.next()))
    expect(ready2.type).toBe('host_ready')
    const online = JSON.parse(String(await viewerInbox.next()))
    expect(online.type).toBe('host_online')
    const joined2 = JSON.parse(String(await host2Inbox.next()))
    expect(joined2.type).toBe('viewer_joined')

    viewer.send(JSON.stringify({ type: 'start', fps: 60 }))
    const start = JSON.parse(String(await host2Inbox.next()))
    expect(start.type).toBe('start')
    expect(start.fps).toBe(60)

    host2.close()
    viewer.close()
    host1.close()
  })

  it('p2pOnly 控制端只收信令/控制文本，平台服务器丢弃旧被控端发来的视频二进制帧', async () => {
    const host = await open(`${base}?role=host&token=u-22&deviceId=d23`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-22&deviceId=d23`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await hostInbox.next() // viewer_joined

    viewer.send(JSON.stringify({ type: 'start', fps: 60, transport: 'avcc', p2pOnly: true }))
    const start = JSON.parse(String(await hostInbox.next()))
    expect(start.type).toBe('start')
    expect(start.p2pOnly).toBe(true)

    // 音频同样不占平台带宽：p2pOnly 控制端请求开声时服务端直接拒绝，不下发给被控端。
    viewer.send(JSON.stringify({ type: 'audio_start' }))
    const audioRejected = JSON.parse(String(await viewerInbox.next()))
    expect(audioRejected.type).toBe('audio_error')
    const audioStartForwarded = await Promise.race([
      hostInbox.next().then(() => 'forwarded'),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 150)),
    ])
    expect(audioStartForwarded).toBe('timeout')

    const frame = Buffer.alloc(64)
    frame[0] = 0x01 // 关键帧二进制帧
    host.send(frame)
    // 旧被控端仍可能发音频 JSON，平台同样丢弃，只下发控制信令。
    host.send(JSON.stringify({ type: 'audio', data: 'AAAA' }))
    host.send(JSON.stringify({ type: 'host_ping', ts: 123 }))
    const first = await viewerInbox.next()
    expect(typeof first).toBe('string')
    expect(JSON.parse(String(first)).type).toBe('host_ping')
    const leaked = await Promise.race([
      viewerInbox.next().then((raw) => (Buffer.isBuffer(raw) ? 'binary' : 'text')),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 250)),
    ])
    expect(leaked).toBe('timeout')

    host.close()
    viewer.close()
  })

  it('被控端重连后自动向新主机补发控制端 start；控制端 stop 后不再补发', async () => {
    const host1 = await open(`${base}?role=host&token=u-17&deviceId=d17`)
    const host1Inbox = collect(host1)
    await host1Inbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-17&deviceId=d17`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await host1Inbox.next() // viewer_joined

    viewer.send(
      JSON.stringify({
        type: 'start',
        fps: 60,
        bitrateMbps: 8,
        transport: 'avcc',
        clientCursor: true,
      }),
    )
    const start1 = JSON.parse(String(await host1Inbox.next()))
    expect(start1.type).toBe('start')

    // 新主机接管：原控制端不会自己重发 start，服务端必须原样补发，否则双方互等冻结画面
    const host2 = await open(`${base}?role=host&token=u-17&deviceId=d17`)
    const host2Inbox = collect(host2)
    expect(JSON.parse(String(await host2Inbox.next())).type).toBe('host_ready')
    await viewerInbox.next() // host_online
    expect(JSON.parse(String(await host2Inbox.next())).type).toBe('viewer_joined')
    const replayed = JSON.parse(String(await host2Inbox.next()))
    expect(replayed.type).toBe('start')
    expect(replayed.fps).toBe(60)
    expect(replayed.bitrateMbps).toBe(8)
    expect(replayed.clientCursor).toBe(true)

    viewer.send(JSON.stringify({ type: 'stop' }))
    expect(JSON.parse(String(await host2Inbox.next())).type).toBe('stop')

    const host3 = await open(`${base}?role=host&token=u-17&deviceId=d17`)
    const host3Inbox = collect(host3)
    expect(JSON.parse(String(await host3Inbox.next())).type).toBe('host_ready')
    await viewerInbox.next() // host_online
    expect(JSON.parse(String(await host3Inbox.next())).type).toBe('viewer_joined')
    const raced = await Promise.race([
      host3Inbox.next().then(() => 'got'),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 200)),
    ])
    expect(raced).toBe('timeout')

    host3.close()
    host2.close()
    host1.close()
    viewer.close()
  })

  function laneFrame(frameId: number, payload: number, keyframe = true): Buffer {
    const head = Buffer.alloc(13)
    head[0] = keyframe ? 0x81 : 0x80 // 可选关键帧标记 + 多 lane 分片标记
    head.writeUInt32LE(frameId, 9)
    return Buffer.concat([head, Buffer.from([payload])])
  }

  async function nextHostMessageOfType(
    inbox: Inbox,
    type: string,
    timeoutMs = 1000,
  ): Promise<Record<string, unknown>> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw new Error(`宿主未在 ${timeoutMs}ms 内收到 ${type}`)
      const raw = await Promise.race([
        inbox.next(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`等待宿主消息 ${type} 超时`)), remaining),
        ),
      ])
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>
        if (msg.type === type) return msg
      } catch {
        // 非 JSON 消息继续跳过
      }
    }
  }

  it('多 lane 乱序帧按 frameId 重排，转给控制端前清掉分片标记', async () => {
    const host = await open(`${base}?role=host&token=u-9&deviceId=d9&lanes=3`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready
    const lane1 = await open(`${base}?role=host&token=u-9&deviceId=d9&lane=1&lanes=3`)
    await collect(lane1).next() // lane_ready

    const viewer = await open(`${base}?role=viewer&token=u-9&deviceId=d9`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await hostInbox.next() // viewer_joined

    lane1.send(laneFrame(2, 0xbb))
    host.send(laneFrame(1, 0xaa))
    const first = await viewerInbox.next()
    const second = await viewerInbox.next()
    expect(Buffer.isBuffer(first)).toBe(true)
    expect(Buffer.isBuffer(second)).toBe(true)
    expect((first as Buffer).readUInt8(0)).toBe(1)
    expect((first as Buffer).readUInt8(9)).toBe(0xaa)
    expect((second as Buffer).readUInt8(0)).toBe(1)
    expect((second as Buffer).readUInt8(9)).toBe(0xbb)

    lane1.close()
    host.close()
    viewer.close()
  })

  it('多 lane 缺帧后 160ms 级跳过并放行后续帧，不再冻屏约 1 秒', async () => {
    const host = await open(`${base}?role=host&token=u-10&deviceId=d10&lanes=3`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready
    const lane1 = await open(`${base}?role=host&token=u-10&deviceId=d10&lane=1&lanes=3`)
    await collect(lane1).next() // lane_ready

    const viewer = await open(`${base}?role=viewer&token=u-10&deviceId=d10`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await hostInbox.next() // viewer_joined

    const startedAt = Date.now()
    host.send(laneFrame(1, 0x01))
    const first = await viewerInbox.next()
    expect((first as Buffer).readUInt8(9)).toBe(0x01)
    lane1.send(laneFrame(3, 0x03, false)) // 故意丢帧 2，且 3 是 P 帧（缺参考链需要补关键帧）
    const third = await Promise.race([
      viewerInbox.next(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('缺帧后 1.5 秒仍未放行后续帧')), 1500),
      ),
    ])
    const elapsed = Date.now() - startedAt
    expect(Buffer.isBuffer(third)).toBe(true)
    expect((third as Buffer).readUInt8(9)).toBe(0x03)
    expect(elapsed).toBeLessThan(700)
    // 缺口跳过后后续 P 帧缺参考链，中继必须同时向被控端补要一帧 IDR 尽快恢复干净画面。
    const keyframeRequest = await nextHostMessageOfType(hostInbox, 'keyframe_req')
    expect(keyframeRequest.type).toBe('keyframe_req')

    lane1.close()
    host.close()
    viewer.close()
  })

  it('多控制端同看时，先离开的一方不会通知被控端停流', async () => {
    const host = await open(`${base}?role=host&token=u-8&deviceId=d8`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const viewer1 = await open(`${base}?role=viewer&token=u-8&deviceId=d8`)
    await collect(viewer1).next() // paired
    await hostInbox.next() // viewer_joined
    const viewer2 = await open(`${base}?role=viewer&token=u-8&deviceId=d8`)
    await collect(viewer2).next() // paired
    await hostInbox.next() // viewer_joined

    let arrivedAt = 0
    const nextHostMessage = hostInbox.next().then((m) => {
      arrivedAt = Date.now()
      return JSON.parse(String(m)).type
    })
    viewer1.close()
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(arrivedAt).toBe(0)

    viewer2.close()
    const type = await Promise.race([
      nextHostMessage,
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 2000)),
    ])
    expect(type).toBe('viewer_left')
    host.close()
  })

  it('AVCC 控制端发送缓冲持续超限超过防抖窗口才下发 viewer_congested，单次抖动不触发降档', async () => {
    const host = await open(`${base}?role=host&token=u-21&deviceId=d21`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-21&deviceId=d21`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await hostInbox.next() // viewer_joined

    viewer.send(JSON.stringify({ type: 'start', transport: 'avcc', bitrateMbps: 8, fps: 60 }))
    const start = JSON.parse(String(await hostInbox.next()))
    expect(start.type).toBe('start')

    viewer.pause()
    const frame = Buffer.alloc(64 * 1024)
    frame[0] = 0x00 // 单连接 AVCC P 帧（bit7=0 不走多 lane 重排；bit0=0 非关键帧）
    let sending = true
    const congrstionPump = (async () => {
      while (sending) {
        for (let i = 0; i < 6; i += 1) host.send(frame)
        await new Promise((resolve) => setTimeout(resolve, 60))
      }
    })()
    // 持续 2.2 秒保持超限：确认超过 1.2 秒防抖窗口后才下发一次降档通知。
    await new Promise((resolve) => setTimeout(resolve, 2200))
    sending = false
    await congrstionPump
    viewer.resume()

    let congested = false
    const deadline = Date.now() + 5000
    while (!congested && Date.now() < deadline) {
      const raw = await Promise.race([
        viewerInbox.next(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 500)),
      ])
      if (raw === null) break
      if (typeof raw !== 'string') continue
      try {
        if ((JSON.parse(raw) as { type?: string }).type === 'viewer_congested') congested = true
      } catch {
        // 忽略非 JSON 文本
      }
    }
    expect(congested).toBe(true)
    const keyframeRequest = await nextHostMessageOfType(hostInbox, 'keyframe_req')
    expect(keyframeRequest.type).toBe('keyframe_req')

    host.close()
    viewer.close()
  })

  it('AVCC 控制端单次瞬时缓冲超限不立即下发 viewer_congested', async () => {
    const host = await open(`${base}?role=host&token=u-21&deviceId=d22`)
    const hostInbox = collect(host)
    await hostInbox.next() // host_ready

    const viewer = await open(`${base}?role=viewer&token=u-21&deviceId=d22`)
    const viewerInbox = collect(viewer)
    await viewerInbox.next() // paired
    await hostInbox.next() // viewer_joined

    viewer.send(JSON.stringify({ type: 'start', transport: 'avcc', bitrateMbps: 8, fps: 60 }))
    await hostInbox.next() // start

    viewer.pause()
    const frame = Buffer.alloc(128 * 1024)
    frame[0] = 0x00
    // 只瞬时灌入约 3MB 后停下等缓冲排空：未持续到防抖窗口，不应下发降档通知。
    for (let i = 0; i < 24; i += 1) host.send(frame)
    await new Promise((resolve) => setTimeout(resolve, 500))
    viewer.resume()

    let congested = false
    const deadline = Date.now() + 1500
    while (!congested && Date.now() < deadline) {
      const raw = await Promise.race([
        viewerInbox.next(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 300)),
      ])
      if (raw === null) break
      if (typeof raw !== 'string') continue
      try {
        if ((JSON.parse(raw) as { type?: string }).type === 'viewer_congested') congested = true
      } catch {
        // 忽略非 JSON 文本
      }
    }
    expect(congested).toBe(false)

    host.close()
    viewer.close()
  })
})

describe('AVCC 背压按整段 GOP 跳帧（不破坏 H.264 参考链）', () => {
  it('正常与未超限时照常发送', () => {
    expect(
      decideViewerFrameForward({
        transport: 'avcc',
        keyframe: false,
        overLimit: false,
        congested: false,
      }),
    ).toEqual({ send: true, congested: false })
    expect(
      decideViewerFrameForward({
        transport: 'avcc',
        keyframe: true,
        overLimit: false,
        congested: false,
      }),
    ).toEqual({ send: true, congested: false })
  })

  it('超限后只跳过到下一个关键帧，缓冲未回落时关键帧也继续跳过', () => {
    expect(
      decideViewerFrameForward({
        transport: 'avcc',
        keyframe: false,
        overLimit: true,
        congested: false,
      }),
    ).toEqual({ send: false, congested: true })
    expect(
      decideViewerFrameForward({
        transport: 'avcc',
        keyframe: true,
        overLimit: true,
        congested: true,
      }),
    ).toEqual({ send: false, congested: true })
    expect(
      decideViewerFrameForward({
        transport: 'avcc',
        keyframe: false,
        overLimit: false,
        congested: true,
      }),
    ).toEqual({ send: false, congested: true })
    expect(
      decideViewerFrameForward({
        transport: 'avcc',
        keyframe: true,
        overLimit: false,
        congested: true,
      }),
    ).toEqual({ send: true, congested: false })
  })

  it('fMP4 控制端保持原有逐片行为，不被 AVCC 的关键帧状态机影响', () => {
    expect(
      decideViewerFrameForward({
        transport: 'fmp4',
        keyframe: false,
        overLimit: true,
        congested: false,
      }),
    ).toEqual({ send: false, congested: false })
    expect(
      decideViewerFrameForward({
        transport: 'fmp4',
        keyframe: false,
        overLimit: false,
        congested: false,
      }),
    ).toEqual({ send: true, congested: false })
  })

  it('AVCC 刚进入拥塞时主动向被控端索要关键帧，已拥塞或节流窗口内不重复要', () => {
    const base = {
      transport: 'avcc' as const,
      wasCongested: false,
      congested: true,
      bufferedBelowResume: false,
      lastRequestAt: 0,
      nowMs: 10_000,
    }
    expect(shouldRequestHostKeyframeForCongestion(base)).toBe(true)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, transport: 'fmp4' })).toBe(false)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, wasCongested: true })).toBe(false)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, congested: false })).toBe(false)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, lastRequestAt: 9_700 })).toBe(false)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, lastRequestAt: 9_500 })).toBe(true)
  })

  it('AVCC 仍拥塞但缓冲已回落到半水位以内时立即再要关键帧，抢在 4 秒周期前恢复', () => {
    const base = {
      transport: 'avcc' as const,
      wasCongested: true,
      congested: true,
      bufferedBelowResume: true,
      lastRequestAt: 9_000,
      nowMs: 10_000,
    }
    expect(shouldRequestHostKeyframeForCongestion(base)).toBe(true)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, bufferedBelowResume: false })).toBe(
      false,
    )
    expect(shouldRequestHostKeyframeForCongestion({ ...base, lastRequestAt: 9_800 })).toBe(false)
    expect(shouldRequestHostKeyframeForCongestion({ ...base, congested: false })).toBe(false)
  })
})

describe('控制端发送缓冲预算按码率自适应（低延迟优先：最多积压 200ms 画面）', () => {
  it('AVCC 8Mbps 只给 200ms 预算（200KB），恢复阈值取半水位', () => {
    expect(viewerSendBufferLimits('avcc', 8)).toEqual({ enter: 200_000, resume: 100_000 })
  })

  it('低码率抬高到 32KB 下限，高码率封顶 512KB', () => {
    expect(viewerSendBufferLimits('avcc', 1.2)).toEqual({ enter: 32 * 1024, resume: 16 * 1024 })
    expect(viewerSendBufferLimits('avcc', 0.6)).toEqual({ enter: 32 * 1024, resume: 16 * 1024 })
    expect(viewerSendBufferLimits('avcc', 0.1)).toEqual({ enter: 32 * 1024, resume: 16 * 1024 })
    expect(viewerSendBufferLimits('avcc', 15)).toEqual({ enter: 375_000, resume: 187_500 })
    expect(viewerSendBufferLimits('avcc', 30)).toEqual({
      enter: 512 * 1024,
      resume: 256 * 1024,
    })
  })

  it('缺省或非法码率按 5.5Mbps 处理，fMP4 保持固定 64KB 不变', () => {
    expect(viewerSendBufferLimits('avcc')).toEqual(viewerSendBufferLimits('avcc', 5.5))
    expect(viewerSendBufferLimits('avcc')).toEqual({ enter: 137_500, resume: 68_750 })
    expect(viewerSendBufferLimits('avcc', Number.NaN)).toEqual(viewerSendBufferLimits('avcc', 5.5))
    expect(viewerSendBufferLimits('fmp4', 8)).toEqual({ enter: 64 * 1024, resume: 64 * 1024 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
