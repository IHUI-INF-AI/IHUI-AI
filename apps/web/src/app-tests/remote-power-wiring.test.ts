import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 远程电源组件接线锁', () => {
  it('设备 Hook 统一走 api-client 电源端点，不再用 localStorage 缓存网卡地址', () => {
    const src = read('use-remote-host-devices.ts')
    expect(src).toContain('listRemoteDevices')
    expect(src).toContain('includeOffline: true')
    expect(src).toContain('createRemotePowerIntent')
    expect(src).toContain('executeRemotePower')
    expect(src).toContain('cancelRemotePower')
    expect(src).toContain('wakeRemoteDevice')
    expect(src).not.toMatch(/localStorage\.(getItem|setItem)\(/)
  })

  it('设备分区通过共享确认短语做二次确认，并接上执行/取消/唤醒回调', () => {
    const src = read('components/remote-device-sections.tsx')
    expect(src).toContain("remotePowerConfirmPhrase")
    expect(src).toContain('submitPower(confirm.deviceId, confirm.action, delayValue)')
    expect(src).toContain('cancelPower(d.deviceId, active.requestId)')
    expect(src).toContain('wakeDevice(')
    expect(src).toContain('powerMode')
    expect(src).not.toContain('WOL_CACHE_KEY')
  })

  it('管理员审计页走鉴权审计接口，展示中文业务动作/状态并支持筛选', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../app/(main)/admin/remote-power-audit/page.tsx'),
      'utf8',
    )
    expect(src).toContain('/api/admin/remote-power/audit')
    expect(src).toContain('REMOTE_POWER_AUDIT_ACTION_LABELS_ZH')
    expect(src).toContain('REMOTE_POWER_AUDIT_STATUSES')
    expect(src).toContain('REMOTE_POWER_ERROR_KEYS')
    expect(src).toContain('actionFilter')
    expect(src).toContain('statusFilter')
  })

  it('远程页向分区传入电源消息、忙碌态与执行/取消回调', () => {
    const src = read('page.tsx')
    for (const prop of ['powerMsg', 'powerBusyId', 'cancellingId', 'submitPower', 'cancelPower']) {
      expect(src).toContain(`${prop}=`)
    }
  })
})