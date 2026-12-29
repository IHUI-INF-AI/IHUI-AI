// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * WS 远程电源协议集成测试：真实 WebSocket 被控端/控制端 + Fastify wsRemote，
 * 验证 host_caps → power_cmd → power_ack → remote_device_power 广播与列表字段。
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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

import { wsRemote, listOnlineDevices } from '../ws-remote.js'
import { remotePowerManager } from '../../services/remote-power.js'

type Inbox = { next: () => Promise<Buffer | string> }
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

function open(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    inboxes.set(ws, makeInbox(ws))
    ws.once('open', () => resolve(ws))
    ws.once('error', reject)
  })
}

async function nextJson(ws: WebSocket, type?: string): Promise<Record<string, unknown>> {
  const inbox = inboxes.get(ws)!
  for (let i = 0; i < 10; i += 1) {
    const raw = await inbox.next()
    if (typeof raw !== 'string') continue
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!type || parsed.type === type) return parsed
  }
  throw new Error(`没有等到消息 ${type || ''}`)
}

describe('WS 远程电源协议 /ws/remote', () => {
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

  beforeEach(() => {
    remotePowerManager.resetForTests()
  })

  afterAll(async () => {
    remotePowerManager.resetForTests()
    await app.close()
  })

  it('host_caps 上报能力并驱动 power_cmd → ack → 控制端状态事件', async () => {
    const user = 'u-power-ws-1'
    const host = await open(`${base}?role=host&token=${user}&deviceId=d1`)
    expect((await nextJson(host, 'host_ready')).deviceId).toBe('d1')
    const viewer = await open(`${base}?role=viewer&token=${user}&deviceId=d1`)
    expect((await nextJson(viewer, 'paired')).hostOnline).toBe(true)
    await nextJson(host, 'viewer_joined')
    host.send(
      JSON.stringify({
        type: 'host_caps',
        version: 1,
        powerMode: 'simulate',
        actions: ['lock', 'shutdown', 'reboot'],
        cancellable: true,
        sleepAvailable: true,
        hibernationEnabled: false,
        sessionState: 'logged_in',
        wol: {
          supported: true,
          mac: 'AA:BB:CC:DD:EE:10',
          broadcast: '192.168.1.255',
          ipv4: '192.168.1.10',
          adapter: 'Ethernet',
          relayEligible: true,
          lanId: 'lan-ws-1',
        },
        probedAt: 1234,
      }),
    )

    // host_caps 处理后广播状态事件给 viewer
    const capsEvent = await nextJson(viewer, 'remote_device_power')
    expect(capsEvent.powerState).toBe('online')
    expect((capsEvent.powerCapabilities as { powerMode: string }).powerMode).toBe('simulate')

    const list = listOnlineDevices(user)
    expect(list).toHaveLength(1)
    expect(list[0]?.powerState).toBe('online')
    expect(list[0]?.powerCapabilities.actions).toEqual(['lock', 'shutdown', 'reboot'])
    expect(list[0]?.supportsWake).toBe(true)

    const intent = remotePowerManager.createIntent(user, 'd1', 'shutdown')
    const exec = remotePowerManager.executePower(user, 'd1', intent.intentId, 'shutdown', 15)
    const cmd = await nextJson(host, 'power_cmd')
    expect(cmd.requestId).toBe(exec.requestId)
    expect(cmd.action).toBe('shutdown')
    expect(cmd.delaySec).toBe(15)
    expect(typeof cmd.intentToken).toBe('string')

    host.send(JSON.stringify({ type: 'power_ack', requestId: exec.requestId, status: 'accepted' }))
    let countdown = await nextJson(viewer, 'remote_device_power')
    while (countdown.powerState !== 'power_countdown') countdown = await nextJson(viewer, 'remote_device_power')
    expect(countdown.powerState).toBe('power_countdown')

    host.send(JSON.stringify({ type: 'power_ack', requestId: exec.requestId, status: 'executing' }))
    let shutting = await nextJson(viewer, 'remote_device_power')
    while (shutting.powerState !== 'shutting_down') shutting = await nextJson(viewer, 'remote_device_power')
    expect(shutting.powerState).toBe('shutting_down')

    host.close()
    viewer.close()
    await new Promise((resolve) => setTimeout(resolve, 50))
  })

  it('Tauri 主机不上报 host_caps 时能力为空、被排除出 WOL 中继', async () => {
    const user = 'u-power-ws-2'
    const tauri = await open(`${base}?role=host&token=${user}&deviceId=tauri-uuid`)
    await nextJson(tauri, 'host_ready')
    const py = await open(`${base}?role=host&token=${user}&deviceId=py-host`)
    await nextJson(py, 'host_ready')
    py.send(
      JSON.stringify({
        type: 'host_caps',
        version: 1,
        powerMode: 'simulate',
        actions: ['shutdown'],
        cancellable: true,
        sleepAvailable: true,
        hibernationEnabled: false,
        sessionState: 'logged_in',
        wol: {
          supported: true,
          mac: 'AA:BB:CC:DD:EE:20',
          broadcast: '192.168.1.255',
          ipv4: '192.168.1.20',
          adapter: 'Ethernet',
          relayEligible: true,
          lanId: 'lan-ws-2',
        },
        probedAt: 2000,
      }),
    )
    // 等 py host_caps 被处理
    await new Promise((resolve) => setTimeout(resolve, 30))
    const list = listOnlineDevices(user)
    const tauriDevice = list.find((d) => d.deviceId === 'tauri-uuid')
    expect(tauriDevice?.powerCapabilities.powerMode).toBe('off')
    expect(tauriDevice?.powerCapabilities.actions).toEqual([])
    expect(tauriDevice?.powerCapabilities.wol.relayEligible).toBe(false)
    expect(tauriDevice?.supportsWake).toBe(false)
    const pyDevice = list.find((d) => d.deviceId === 'py-host')
    expect(pyDevice?.powerCapabilities.actions).toEqual(['shutdown'])
    expect(pyDevice?.powerCapabilities.wol.relayEligible).toBe(true)
    tauri.close()
    py.close()
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
})