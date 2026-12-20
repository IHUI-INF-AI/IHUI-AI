// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import {
  chunkRecords,
  normalizeDeviceRecords,
  syncDeviceHealth,
  type DeviceHealthNative,
  type DeviceHealthRawData,
  type DeviceHealthStatus,
} from '../src/features/health/health-device-sync'
import type { HealthRecordInput, HealthRecordSource } from '@ihui/api-client'

const availableNoPerm: DeviceHealthStatus = {
  status: 'available',
  available: true,
  hasPermissions: false,
  grantedCount: 0,
  requiredCount: 8,
}

function makeNative(
  overrides: Partial<{
    status: DeviceHealthStatus
    permission: { granted: boolean; grantedCount?: number; requiredCount?: number }
    raw: DeviceHealthRawData
    permError: unknown
    readError: unknown
  }> = {},
): DeviceHealthNative {
  return {
    getStatus: vi.fn(async () => overrides.status ?? availableNoPerm),
    requestPermissions: vi.fn(async () => {
      if (overrides.permError) throw overrides.permError
      return overrides.permission ?? { granted: true, grantedCount: 8, requiredCount: 8 }
    }),
    readHealthData: vi.fn(async () => {
      if (overrides.readError) throw overrides.readError
      return overrides.raw ?? { records: [], warnings: [], windowDays: 14 }
    }),
  }
}

function okUpload(impl?: (source: string, records: HealthRecordInput[]) => Promise<unknown>) {
  return vi.fn(async (source: HealthRecordSource, records: HealthRecordInput[]) => {
    if (impl) return impl(source, records)
    return {
      success: true as const,
      data: { synced: records.length, received: records.length, rejected: [] },
    }
  }) as never
}

describe('health-device-sync', () => {
  it('清洗设备记录：丢弃非法项并按 externalId 去重保留最后一条', () => {
    const out = normalizeDeviceRecords([
      {
        metric: 'steps',
        value: 1000,
        measuredAt: '2026-12-19T04:00:00Z',
        externalId: 'hc:steps:2026-12-19',
        note: '旧的',
      },
      {
        metric: 'steps',
        value: 1200,
        measuredAt: '2026-12-19T05:00:00Z',
        externalId: 'hc:steps:2026-12-19',
        note: '新的',
      },
      { metric: 'not_a_metric', value: 1, measuredAt: '2026-12-19T05:00:00Z', externalId: 'x' },
      { metric: 'weight', value: Number.NaN, measuredAt: '2026-12-19T05:00:00Z', externalId: 'y' },
      { metric: 'weight', value: 70, measuredAt: 'bad-date', externalId: 'z' },
      { metric: 'weight', value: 70, measuredAt: '2026-12-19T05:00:00Z', externalId: '' },
      null,
    ])
    expect(out.dropped).toBe(5)
    expect(out.records).toHaveLength(1)
    expect(out.records[0]).toMatchObject({
      metric: 'steps',
      value: 1200,
      externalId: 'hc:steps:2026-12-19',
      source: 'health_connect',
      note: '新的',
    })
  })

  it('无原生模块时给出 module_unavailable', async () => {
    const res = await syncDeviceHealth(null)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.reason).toBe('module_unavailable')
  })

  it('设备需要更新 Health Connect 时透传 update_required', async () => {
    const native = makeNative({
      status: { status: 'update_required', available: false, hasPermissions: false },
    })
    const res = await syncDeviceHealth(native, { requestPermissions: true })
    expect(res).toMatchObject({ ok: false, reason: 'update_required' })
    expect(native.requestPermissions).not.toHaveBeenCalled()
  })

  it('静默同步未授权时不弹权限，返回 permission_required', async () => {
    const native = makeNative()
    const res = await syncDeviceHealth(native, { requestPermissions: false })
    expect(res).toMatchObject({ ok: false, reason: 'permission_required' })
    expect(native.requestPermissions).not.toHaveBeenCalled()
    expect(native.readHealthData).not.toHaveBeenCalled()
  })

  it('用户拒绝授权时返回 permission_denied', async () => {
    const native = makeNative({ permission: { granted: false, grantedCount: 0, requiredCount: 8 } })
    const res = await syncDeviceHealth(native, { requestPermissions: true })
    expect(res).toMatchObject({ ok: false, reason: 'permission_denied' })
    expect(native.readHealthData).not.toHaveBeenCalled()
  })

  it('授权后读取并上传，返回 synced 统计', async () => {
    const raw: DeviceHealthRawData = {
      records: [
        {
          metric: 'steps',
          value: 4321,
          measuredAt: '2026-12-19T15:59:59Z',
          externalId: 'hc:steps:2026-12-19',
          note: '步数',
        },
        {
          metric: 'heart_rate',
          value: 68,
          measuredAt: '2026-12-19T15:59:59Z',
          externalId: 'hc:heart_rate:2026-12-19',
        },
        {
          metric: 'sleep_hours',
          value: 7.5,
          measuredAt: '2026-12-19T00:30:00Z',
          externalId: 'hc:sleep:2026-12-19',
        },
      ],
      windowDays: 14,
      warnings: [],
    }
    const native = makeNative({ raw })
    const upload = okUpload()
    const res = await syncDeviceHealth(native, {
      requestPermissions: true,
      upload: upload as never,
    })
    expect(res).toMatchObject({
      ok: true,
      kind: 'synced',
      synced: 3,
      received: 3,
      rejected: 0,
      windowDays: 14,
    })
    expect(upload).toHaveBeenCalledTimes(1)
    const [source, records] = (
      upload as unknown as { mock: { calls: Array<[string, HealthRecordInput[]]> } }
    ).mock.calls[0]
    expect(source).toBe('health_connect')
    expect(records.map((r) => r.metric)).toEqual(['steps', 'heart_rate', 'sleep_hours'])
  })

  it('没有读到数据时返回 no_data 且不上传', async () => {
    const native = makeNative({
      status: {
        status: 'available',
        available: true,
        hasPermissions: true,
        grantedCount: 8,
        requiredCount: 8,
      },
      raw: { records: [], warnings: ['未授权读取步数'], windowDays: 14 },
    })
    const upload = okUpload()
    const res = await syncDeviceHealth(native, { upload: upload as never })
    expect(res).toMatchObject({ ok: true, kind: 'no_data', synced: 0 })
    expect(upload).not.toHaveBeenCalled()
  })

  it('超过 500 条自动分批上传并汇总 synced', async () => {
    const records = Array.from({ length: 501 }, (_, i) => ({
      metric: 'steps',
      value: i + 1,
      measuredAt: '2026-12-19T05:00:00Z',
      externalId: `hc:test:${i}`,
    }))
    const native = makeNative({
      status: {
        status: 'available',
        available: true,
        hasPermissions: true,
        grantedCount: 8,
        requiredCount: 8,
      },
      raw: { records, warnings: [], windowDays: 14 },
    })
    const upload = okUpload()
    const res = await syncDeviceHealth(native, { upload: upload as never })
    expect(chunkRecords(records).map((c) => c.length)).toEqual([500, 1])
    expect(upload).toHaveBeenCalledTimes(2)
    expect(res).toMatchObject({ ok: true, kind: 'synced', synced: 501, received: 501 })
  })

  it('上传接口失败时返回 upload_failed 并带上 reason', async () => {
    const native = makeNative({
      status: {
        status: 'available',
        available: true,
        hasPermissions: true,
        grantedCount: 8,
        requiredCount: 8,
      },
      raw: {
        records: [
          {
            metric: 'weight',
            value: 70,
            measuredAt: '2026-12-19T05:00:00Z',
            externalId: 'hc:weight:1',
          },
        ],
        warnings: [],
      },
    })
    const upload = vi.fn(async () => ({ success: false as const, error: '网络错误' })) as never
    const res = await syncDeviceHealth(native, { upload })
    expect(res).toMatchObject({
      ok: false,
      reason: 'upload_failed',
      message: '网络错误',
      synced: 0,
    })
  })

  it('原生读取报权限错误时归类为 permission_denied', async () => {
    const native = makeNative({
      status: {
        status: 'available',
        available: true,
        hasPermissions: true,
        grantedCount: 8,
        requiredCount: 8,
      },
      readError: Object.assign(new Error('E_PERMISSION_REQUIRED'), {
        code: 'E_PERMISSION_REQUIRED',
      }),
    })
    const res = await syncDeviceHealth(native)
    expect(res).toMatchObject({ ok: false, reason: 'permission_denied' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
