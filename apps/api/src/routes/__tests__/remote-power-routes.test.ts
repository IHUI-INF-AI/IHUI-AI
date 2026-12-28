// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.mock('../../plugins/auth.js', () => ({
  authenticate: async (request: { headers?: Record<string, unknown>; userId?: string }) => {
    const header = request.headers?.['x-test-user']
    request.userId = typeof header === 'string' && header ? header : 'u-route-owner'
  },
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async (
    request: { headers?: Record<string, unknown> },
    reply: { code: (n: number) => { send: (body: unknown) => unknown } },
  ) => {
    if (request.headers?.['x-test-admin'] !== '1') {
      return reply.code(403).send({ code: 403, errorCode: 'forbidden' })
    }
    return undefined
  },
}))

import { remoteDevicesRoutes } from '../remote-devices.js'
import { remotePowerManager, setRemotePowerTransport } from '../../services/remote-power.js'

const CAPS = {
  type: 'host_caps',
  version: 1,
  powerMode: 'simulate',
  actions: ['lock', 'sleep', 'shutdown', 'reboot'],
  cancellable: true,
  sleepAvailable: true,
  hibernationEnabled: false,
  sessionState: 'logged_in',
  wol: {
    supported: true,
    mac: 'AA:BB:CC:DD:EE:30',
    broadcast: '192.168.1.255',
    ipv4: '192.168.1.30',
    adapter: 'Ethernet',
    relayEligible: true,
    lanId: 'lan-route-1',
  },
  probedAt: 1000,
}

describe('远程电源 HTTP 接口', () => {
  let app: FastifyInstance
  const sent: Array<{ userId: string; deviceId: string; message: Record<string, unknown> }> = []
  const originalFlag = process.env.IHUI_REMOTE_POWER_SERVER

  beforeAll(async () => {
    app = Fastify()
    await app.register(remoteDevicesRoutes)
  })

  beforeEach(() => {
    sent.length = 0
    remotePowerManager.resetForTests()
    process.env.IHUI_REMOTE_POWER_SERVER = '1'
    setRemotePowerTransport({
      sendToHost(userId, deviceId, message) {
        sent.push({ userId, deviceId, message })
        return true
      },
      broadcastToViewers() {},
    })
    remotePowerManager.hostOnline('u-route-owner', 'd1', 'Owner PC', 'windows', 1000)
    remotePowerManager.handleHostMessage('u-route-owner', 'd1', CAPS)
  })

  afterEach(() => {
    remotePowerManager.resetForTests()
    if (originalFlag === undefined) delete process.env.IHUI_REMOTE_POWER_SERVER
    else process.env.IHUI_REMOTE_POWER_SERVER = originalFlag
  })

  afterAll(async () => {
    await app.close()
  })

  it('服务端开关默认关闭：电源接口与唤醒返回 409 power_disabled', async () => {
    delete process.env.IHUI_REMOTE_POWER_SERVER
    const intent = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power-intents',
      payload: { action: 'shutdown' },
    })
    expect(intent.statusCode).toBe(409)
    expect(intent.json().errorCode).toBe('power_disabled')
    const wake = await app.inject({ method: 'POST', url: '/remote/wake', payload: { deviceId: 'd1' } })
    expect(wake.statusCode).toBe(409)
    expect(wake.json().errorCode).toBe('power_disabled')
  })

  it('完整 intent → power → duplicate → cancel → 审计状态链路，且错误码可读', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power-intents',
      payload: { action: 'format_disk' },
    })
    expect(bad.statusCode).toBe(400)
    expect(bad.json().errorCode).toBe('invalid_request')

    const intentRes = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power-intents',
      payload: { action: 'shutdown' },
    })
    expect(intentRes.statusCode).toBe(200)
    const intent = intentRes.json().data as { intentId: string; confirmPhrase: string }
    expect(intent.confirmPhrase).toBe('确认关机')

    const wrongAction = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power',
      payload: { intentId: intent.intentId, action: 'reboot', delaySec: 15 },
    })
    expect(wrongAction.statusCode).toBe(409)
    expect(wrongAction.json().errorCode).toBe('intent_mismatch')

    const execRes = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power',
      payload: { intentId: intent.intentId, action: 'shutdown', delaySec: 999 },
    })
    expect(execRes.statusCode).toBe(202)
    const exec = execRes.json().data as { requestId: string; delaySec: number; state: string }
    expect(exec.delaySec).toBe(120)
    expect(exec.state).toBe('power_pending')
    expect(sent.filter((s) => s.message.type === 'power_cmd')).toHaveLength(1)

    const dupRes = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power',
      payload: { intentId: intent.intentId, action: 'shutdown', delaySec: 15 },
    })
    expect(dupRes.statusCode).toBe(202)
    expect(dupRes.json().data.requestId).toBe(exec.requestId)
    expect(dupRes.json().data.duplicate).toBe(true)
    expect(sent.filter((s) => s.message.type === 'power_cmd')).toHaveLength(1)

    remotePowerManager.handleHostMessage('u-route-owner', 'd1', {
      type: 'power_ack',
      requestId: exec.requestId,
      status: 'accepted',
    })
    const cancelRes = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power/cancel',
      payload: { requestId: exec.requestId },
    })
    expect(cancelRes.statusCode).toBe(202)
    expect(cancelRes.json().data.status).toBe('cancelling')
    remotePowerManager.handleHostMessage('u-route-owner', 'd1', {
      type: 'power_cancelled',
      requestId: exec.requestId,
    })
    const again = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power/cancel',
      payload: { requestId: exec.requestId },
    })
    expect(again.statusCode).toBe(409)
    expect(again.json().errorCode).toBe('no_active_request')
  })

  it('非本人设备返回 404，不泄露设备存在；设备离线返回 409', async () => {
    const other = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power-intents',
      headers: { 'x-test-user': 'u-route-other' },
      payload: { action: 'shutdown' },
    })
    expect(other.statusCode).toBe(404)
    expect(other.json().errorCode).toBe('device_not_found')

    remotePowerManager.hostOffline('u-route-owner', 'd1')
    const offline = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power-intents',
      payload: { action: 'shutdown' },
    })
    expect(offline.statusCode).toBe(409)
    expect(offline.json().errorCode).toBe('device_offline')
  })

  it('远程唤醒接口返回 requestId/via/expiresAt，无中继返回 409 no_relay', async () => {
    remotePowerManager.hostOffline('u-route-owner', 'd1')
    const noRelay = await app.inject({ method: 'POST', url: '/remote/wake', payload: { deviceId: 'd1' } })
    expect(noRelay.statusCode).toBe(409)
    expect(noRelay.json().errorCode).toBe('no_relay')

    remotePowerManager.hostOnline('u-route-owner', 'relay1', 'Relay PC', 'windows', 1000)
    remotePowerManager.handleHostMessage('u-route-owner', 'relay1', {
      ...CAPS,
      wol: { ...CAPS.wol, mac: 'AA:BB:CC:DD:EE:31' },
    })
    const ok = await app.inject({ method: 'POST', url: '/remote/wake', payload: { deviceId: 'd1' } })
    expect(ok.statusCode).toBe(200)
    const data = ok.json().data as { requestId: string; via: string; expiresAt: number; status: string }
    expect(data.requestId).toMatch(/^[0-9a-f]{32}$/)
    expect(data.via).toBe('Relay PC')
    expect(data.status).toBe('waking')
    expect(data.expiresAt).toBeGreaterThan(Date.now())
    expect(sent.some((s) => s.message.type === 'wol_send' && s.deviceId === 'relay1')).toBe(true)
  })

  it('GET /remote/devices?includeOffline=1 返回离线设备与电源字段', async () => {
    remotePowerManager.hostOffline('u-route-owner', 'd1')
    const res = await app.inject({ method: 'GET', url: '/remote/devices?includeOffline=1' })
    expect(res.statusCode).toBe(200)
    const list = res.json().data as Array<Record<string, unknown>>
    const d1 = list.find((d) => d.deviceId === 'd1')
    expect(d1).toBeTruthy()
    expect(d1?.online).toBe(false)
    expect(d1?.powerState).toBe('offline')
    expect(d1?.supportsWake).toBe(true)
    expect(d1?.wakeUnavailableReason).toBe('no_relay')
    expect((d1?.powerCapabilities as { actions: string[] }).actions).toContain('shutdown')
  })

  it('管理员可查询远程电源审计；非管理员 403，开关关闭 409，筛选按设备/动作生效', async () => {
    const intentRes = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power-intents',
      payload: { action: 'shutdown' },
    })
    const intent = intentRes.json().data as { intentId: string }
    const execRes = await app.inject({
      method: 'POST',
      url: '/remote/devices/d1/power',
      payload: { intentId: intent.intentId, action: 'shutdown', delaySec: 15 },
    })
    const exec = execRes.json().data as { requestId: string }

    const denied = await app.inject({ method: 'GET', url: '/admin/remote-power/audit' })
    expect(denied.statusCode).toBe(403)

    const res = await app.inject({
      method: 'GET',
      url: '/admin/remote-power/audit?deviceId=d1&action=shutdown&limit=10',
      headers: { 'x-test-admin': '1' },
    })
    expect(res.statusCode).toBe(200)
    const items = res.json().data.items as Array<Record<string, unknown>>
    expect(items.some((row) => row.requestId === exec.requestId && row.action === 'shutdown')).toBe(true)
    expect(JSON.stringify(res.json())).not.toContain('iVBOR')

    delete process.env.IHUI_REMOTE_POWER_SERVER
    const disabled = await app.inject({
      method: 'GET',
      url: '/admin/remote-power/audit',
      headers: { 'x-test-admin': '1' },
    })
    expect(disabled.statusCode).toBe(409)
    expect(disabled.json().errorCode).toBe('power_disabled')
  })
})