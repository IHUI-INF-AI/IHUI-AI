// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RemotePowerError, RemotePowerManager, type RemotePowerTransport } from '../remote-power.js'
import type { PersistenceAdapter, AuditRow } from '../remote-power-persistence.js'
import type { RemotePowerAction } from '@ihui/shared/constants/remote-power'

interface SentMessage {
  userId: string
  deviceId: string
  message: Record<string, unknown>
}

function makeTransport(): RemotePowerTransport & { sent: SentMessage[]; broadcasts: Array<{ userId: string; deviceId: string; message: Record<string, unknown> }> } {
  const sent: SentMessage[] = []
  const broadcasts: Array<{ userId: string; deviceId: string; message: Record<string, unknown> }> = []
  return {
    sent,
    broadcasts,
    sendToHost(userId, deviceId, message) {
      sent.push({ userId, deviceId, message })
      return true
    },
    broadcastToViewers(userId, deviceId, message) {
      broadcasts.push({ userId, deviceId, message })
    },
  }
}

function makeAudit(): PersistenceAdapter & { rows: AuditRow[]; updates: Array<{ requestId: string; patch: Record<string, unknown> }> } {
  const rows: AuditRow[] = []
  const updates: Array<{ requestId: string; patch: Record<string, unknown> }> = []
  return {
    enabled: true,
    rows,
    updates,
    async loadHosts() {
      return []
    },
    async upsertHost() {},
    async insertAudit(row) {
      rows.push(row)
    },
    async updateAudit(requestId, patch) {
      updates.push({ requestId, patch })
    },
  }
}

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
    mac: 'AA:BB:CC:DD:EE:01',
    broadcast: '192.168.1.255',
    ipv4: '192.168.1.10',
    adapter: 'Ethernet',
    relayEligible: true,
    lanId: 'lan-hash-1',
  },
  probedAt: 1000,
}

function onlineHost(manager: RemotePowerManager, userId: string, deviceId: string, caps: Record<string, unknown> = CAPS, lanId?: string): void {
  manager.hostOnline(userId, deviceId, `PC-${deviceId}`, 'windows', 1000)
  const payload = lanId === undefined ? caps : { ...caps, wol: { ...(caps.wol as Record<string, unknown>), lanId } }
  manager.handleHostMessage(userId, deviceId, payload)
}

function expectCode(fn: () => unknown, status: number, code: string): void {
  try {
    fn()
    throw new Error('expected RemotePowerError')
  } catch (err) {
    expect(err).toBeInstanceOf(RemotePowerError)
    const e = err as RemotePowerError
    expect(e.status).toBe(status)
    expect(e.code).toBe(code)
  }
}

let now = 1_700_000_000_000

describe('RemotePowerManager 状态机与接口契约', () => {
  let transport: ReturnType<typeof makeTransport>
  let audit: ReturnType<typeof makeAudit>
  let manager: RemotePowerManager

  beforeEach(() => {
    now = 1_700_000_000_000
    transport = makeTransport()
    audit = makeAudit()
    manager = new RemotePowerManager({ now: () => now, transport, persistence: audit })
  })

  afterEach(() => {
    vi.useRealTimers()
    manager.resetForTests()
  })

  it('intent 绑定 userId+deviceId+action，单次使用、60 秒过期', () => {
    onlineHost(manager, 'u1', 'd1')
    const intent = manager.createIntent('u1', 'd1', 'shutdown')
    expect(intent.intentId).toMatch(/^[0-9a-f]{32}$/)
    expect(intent.confirmPhrase).toBe('确认关机')
    expect(intent.expiresAt - now).toBe(60_000)

    expectCode(() => manager.executePower('u2', 'd1', intent.intentId, 'shutdown', 15), 404, 'device_not_found')
    expectCode(() => manager.executePower('u1', 'd2', intent.intentId, 'shutdown', 15), 404, 'device_not_found')
    expectCode(() => manager.executePower('u1', 'd1', intent.intentId, 'reboot', 15), 409, 'intent_mismatch')
    expectCode(() => manager.executePower('u1', 'd1', 'forged-token', 'shutdown', 15), 409, 'intent_invalid')

    now += 60_001
    expectCode(() => manager.executePower('u1', 'd1', intent.intentId, 'shutdown', 15), 409, 'intent_expired')
  })

  it('动作白名单/电源关闭/设备离线/休眠未启用分别返回明确错误', () => {
    onlineHost(manager, 'u1', 'd1')
    expectCode(() => manager.createIntent('u1', 'd1', 'format_disk'), 400, 'invalid_request')
    expectCode(() => manager.createIntent('u1', 'd1', 'hibernate'), 409, 'hibernate_not_enabled')
    manager.handleHostMessage('u1', 'd1', { ...CAPS, powerMode: 'off', actions: [] })
    expectCode(() => manager.createIntent('u1', 'd1', 'shutdown'), 409, 'power_disabled')
    manager.handleHostMessage('u1', 'd1', { ...CAPS, powerMode: 'simulate', actions: ['shutdown'] })
    manager.hostOffline('u1', 'd1')
    expectCode(() => manager.createIntent('u1', 'd1', 'shutdown'), 409, 'device_offline')
  })

  it('延时钳制 5–120 秒，lock 即时；重复提交幂等且只下发一次', () => {
    onlineHost(manager, 'u1', 'd1')
    const intent = manager.createIntent('u1', 'd1', 'shutdown')
    const result = manager.executePower('u1', 'd1', intent.intentId, 'shutdown', 1)
    expect(result.delaySec).toBe(5)
    expect(result.state).toBe('power_pending')
    const cmds = transport.sent.filter((s) => s.message.type === 'power_cmd')
    expect(cmds).toHaveLength(1)
    expect(cmds[0]?.message.requestId).toBe(result.requestId)
    expect(cmds[0]?.message.delaySec).toBe(5)
    expect(typeof cmds[0]?.message.intentToken).toBe('string')

    const dup = manager.executePower('u1', 'd1', intent.intentId, 'shutdown', 1)
    expect(dup.duplicate).toBe(true)
    expect(dup.requestId).toBe(result.requestId)
    expect(transport.sent.filter((s) => s.message.type === 'power_cmd')).toHaveLength(1)
    expectCode(() => manager.createIntent('u1', 'd1', 'reboot'), 409, 'device_busy')
  })

  it('被控端确认→倒计时→执行→重新上线核销，状态由服务端事件驱动', () => {
    onlineHost(manager, 'u1', 'd1')
    const intent = manager.createIntent('u1', 'd1', 'reboot')
    const exec = manager.executePower('u1', 'd1', intent.intentId, 'reboot', 20)
    expect(exec.delaySec).toBe(20)
    manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: exec.requestId, status: 'accepted' })
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('power_countdown')
    manager.handleHostMessage('u1', 'd1', { type: 'power_countdown', requestId: exec.requestId, remainingSec: 18 })
    expect(manager.getDeviceFields('u1', 'd1')?.activePowerRequest?.cancellable).toBe(true)
    manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: exec.requestId, status: 'executing' })
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('rebooting')
    expect(manager.getDeviceFields('u1', 'd1')?.activePowerRequest?.cancellable).toBe(false)
    manager.hostOffline('u1', 'd1')
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('rebooting')
    manager.hostOnline('u1', 'd1', 'PC-d1', 'windows', 2000)
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('online')
    expect(manager.getDeviceFields('u1', 'd1')?.activePowerRequest).toBeNull()
    expect(audit.rows.some((r) => r.requestId === exec.requestId)).toBe(true)
    expect(audit.updates.some((u) => u.requestId === exec.requestId && u.patch.status === 'succeeded')).toBe(true)
  })

  it('倒计时取消有效；进入执行阶段后返回 too_late；无请求返回 no_active_request', () => {
    onlineHost(manager, 'u1', 'd1')
    expectCode(() => manager.cancelPower('u1', 'd1', 'nope'), 409, 'no_active_request')
    const intent = manager.createIntent('u1', 'd1', 'shutdown')
    const exec = manager.executePower('u1', 'd1', intent.intentId, 'shutdown', 15)
    manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: exec.requestId, status: 'accepted' })
    const cancel = manager.cancelPower('u1', 'd1', exec.requestId)
    expect(cancel.status).toBe('cancelling')
    expect(transport.sent.some((s) => s.message.type === 'power_cancel' && s.message.requestId === exec.requestId)).toBe(true)
    manager.handleHostMessage('u1', 'd1', { type: 'power_cancelled', requestId: exec.requestId })
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('online')
    expect(manager.getDeviceFields('u1', 'd1')?.activePowerRequest).toBeNull()
    expect(audit.updates.some((u) => u.requestId === exec.requestId && u.patch.status === 'cancelled')).toBe(true)

    now += 31_000
    const intent2 = manager.createIntent('u1', 'd1', 'shutdown')
    const exec2 = manager.executePower('u1', 'd1', intent2.intentId, 'shutdown', 15)
    manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: exec2.requestId, status: 'executing' })
    expectCode(() => manager.cancelPower('u1', 'd1', exec2.requestId), 409, 'too_late')
  })

  it('同设备 30 秒冷却与每分钟限流', () => {
    onlineHost(manager, 'u1', 'd1')
    const first = manager.createIntent('u1', 'd1', 'lock')
    const exec = manager.executePower('u1', 'd1', first.intentId, 'lock', 15)
    expect(exec.delaySec).toBe(0)
    manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: exec.requestId, status: 'executing' })
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('online')
    const second = manager.createIntent('u1', 'd1', 'lock')
    expectCode(() => manager.executePower('u1', 'd1', second.intentId, 'lock', 0), 429, 'cooldown_active')
    // 每分钟 intent 创建限流（同一设备 30 秒冷却独立生效）
    for (let i = 0; i < 10; i += 1) manager.createIntent('u1', 'd1', 'lock')
    expectCode(() => manager.createIntent('u1', 'd1', 'lock'), 429, 'rate_limited')
  })

  it('睡眠不支持与执行失败返回业务错误码', () => {
    onlineHost(manager, 'u1', 'd1', { ...CAPS, actions: ['shutdown'], sleepAvailable: false })
    expectCode(() => manager.createIntent('u1', 'd1', 'sleep'), 409, 'unsupported_action')
    const it = manager.createIntent('u1', 'd1', 'shutdown')
    const res = manager.executePower('u1', 'd1', it.intentId, 'shutdown', 15)
    manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: res.requestId, status: 'rejected', errorCode: 'privilege_required' })
    expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe('online')
    expect(manager.getDeviceFields('u1', 'd1')?.lastPowerErrorCode).toBe('privilege_required')
  })

  it('WOL 只选同 LAN 且支持中继的 Python 主机，排除不同 LAN 与无 caps 的 Tauri 主机', () => {
    onlineHost(manager, 'u1', 'target', CAPS, 'lan-hash-1')
    manager.hostOffline('u1', 'target')
    // 不同 LAN 中继
    onlineHost(manager, 'u1', 'relay-other-lan', CAPS, 'lan-hash-2')
    // Tauri 无 host_caps（仅在线无能力）
    manager.hostOnline('u1', 'tauri-host', 'Tauri', 'windows', 1000)
    let result = manager.requestWake('u1', 'target')
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('no_relay')

    onlineHost(manager, 'u1', 'relay-same-lan', { ...CAPS, wol: { ...CAPS.wol, mac: 'AA:BB:CC:DD:EE:02' } }, 'lan-hash-1')
    result = manager.requestWake('u1', 'target')
    expect(result.ok).toBe(true)
    expect(result.relayDeviceId).toBe('relay-same-lan')
    expect(result.status).toBe('waking')
    const wolCmd = transport.sent.find((s) => s.message.type === 'wol_send')
    expect(wolCmd?.deviceId).toBe('relay-same-lan')
    expect(wolCmd?.message.requestId).toBe(result.requestId)
    expect(wolCmd?.message.mac).toBe('AA:BB:CC:DD:EE:01')
    expect(manager.getDeviceFields('u1', 'target')?.powerState).toBe('waking')
    expect(manager.getDeviceFields('u1', 'target')?.wakeRelayAvailable).toBe(true)

    // 中继回执 requestId 必须匹配，伪造回执忽略
    manager.handleHostMessage('u1', 'relay-other-lan', { type: 'wol_ack', requestId: result.requestId, ok: true, sentInterfaces: ['Ethernet'] })
    manager.handleHostMessage('u1', 'relay-same-lan', { type: 'wol_ack', requestId: result.requestId, ok: true, sentInterfaces: ['Ethernet'] })
    // 目标重新上线后自动核销
    onlineHost(manager, 'u1', 'target', CAPS, 'lan-hash-1')
    expect(manager.getDeviceFields('u1', 'target')?.powerState).toBe('online')
    expect(audit.updates.some((u) => u.requestId === result.requestId && u.patch.status === 'wake_succeeded')).toBe(true)
  })

  it('WOL 中继回执失败重试最多 3 次，超时明确指向 target_timeout', () => {
    vi.useFakeTimers()
    const fakeNow = 1_700_000_000_000
    now = fakeNow
    let current = fakeNow
    manager = new RemotePowerManager({ now: () => current, transport, persistence: audit })
    onlineHost(manager, 'u1', 'target', CAPS, 'lan-hash-1')
    manager.hostOffline('u1', 'target')
    onlineHost(manager, 'u1', 'relay', { ...CAPS, wol: { ...CAPS.wol, mac: 'AA:BB:CC:DD:EE:02' } }, 'lan-hash-1')
    const result = manager.requestWake('u1', 'target')
    expect(result.ok).toBe(true)
    const requestId = result.requestId
    // 前两次 ack false，第三次 ok
    manager.handleHostMessage('u1', 'relay', { type: 'wol_ack', requestId, ok: false })
    current += 1500
    vi.advanceTimersByTime(1500)
    manager.handleHostMessage('u1', 'relay', { type: 'wol_ack', requestId, ok: false })
    current += 1500
    vi.advanceTimersByTime(1500)
    manager.handleHostMessage('u1', 'relay', { type: 'wol_ack', requestId, ok: true, sentInterfaces: ['Ethernet'] })
    expect(transport.sent.filter((s) => s.message.type === 'wol_send')).toHaveLength(3)
    // 目标 90 秒仍未上线 -> wake_failed/target_timeout
    current += 90_001
    vi.advanceTimersByTime(90_001)
    const fields = manager.getDeviceFields('u1', 'target')
    expect(fields?.powerState).toBe('wake_failed')
    expect(fields?.lastPowerErrorCode).toBe('target_timeout')
    expect(audit.updates.some((u) => u.requestId === requestId && u.patch.status === 'wake_failed')).toBe(true)
  })

  it('非本人设备不可见；无中继/不支持 WOL 返回明确原因', () => {
    onlineHost(manager, 'u1', 'target', CAPS, 'lan-hash-1')
    manager.hostOffline('u1', 'target')
    expect(manager.requestWake('u2', 'target').reason).toBe('device_not_found')
    expect(manager.requestWake('u1', 'target').reason).toBe('no_relay')
    onlineHost(manager, 'u1', 'old-host', { ...CAPS, powerMode: 'off', actions: [], wol: { ...CAPS.wol, supported: false, relayEligible: false } })
    manager.hostOffline('u1', 'old-host')
    expect(manager.requestWake('u1', 'old-host').reason).toBe('wol_not_supported')
  })
})

describe('RemotePowerManager 操作动作映射', () => {
  it('lock/sleep/shutdown/reboot 执行后状态分别正确', () => {
    const transport = makeTransport()
    const manager = new RemotePowerManager({ now: () => now, transport, persistence: makeAudit() })
    onlineHost(manager, 'u1', 'd1')
    const cases: Array<{ action: RemotePowerAction; delay: number; expected: string }> = [
      { action: 'lock', delay: 15, expected: 'online' },
      { action: 'sleep', delay: 15, expected: 'sleeping' },
      { action: 'shutdown', delay: 15, expected: 'shutting_down' },
      { action: 'reboot', delay: 15, expected: 'rebooting' },
    ]
    for (const item of cases) {
      now += 31_000
      const intent = manager.createIntent('u1', 'd1', item.action)
      const exec = manager.executePower('u1', 'd1', intent.intentId, item.action, item.delay)
      manager.handleHostMessage('u1', 'd1', { type: 'power_ack', requestId: exec.requestId, status: 'executing' })
      expect(manager.getDeviceFields('u1', 'd1')?.powerState).toBe(item.expected)
      if (item.expected !== 'online') manager.hostOnline('u1', 'd1', 'PC-d1', 'windows', now)
    }
    manager.resetForTests()
  })
})