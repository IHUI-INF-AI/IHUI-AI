// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管秘书 · 汇报设置单元测试（2026-12-20 立）。
 * 锁死：默认全开、归一防脏、免打扰跨午夜、审批/保活紧急穿透、读写合并与读库失败回落。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({
  find: vi.fn(),
  upsert: vi.fn(),
}))

vi.mock('../../db/user-preferences-queries.js', () => ({
  USER_PREFERENCE_GROUPS: { masterReporting: 'master_reporting' },
  findUserPreferences: hoisted.find,
  upsertUserPreference: hoisted.upsert,
}))

import {
  clearMasterReportingCache,
  defaultMasterReportingPrefs,
  isMasterReportEnabled,
  isQuietHoursNow,
  normalizeMasterReporting,
  readMasterReportingPrefs,
  writeMasterReportingPrefs,
} from '../wechat-hub/master-reporting'

const USER = '11111111-1111-4111-8111-111111111111'
const at = (iso: string) => new Date(iso)

beforeEach(() => {
  hoisted.find.mockReset()
  hoisted.upsert.mockReset()
  hoisted.find.mockResolvedValue({ list: [], total: 0 })
  hoisted.upsert.mockResolvedValue(undefined)
  clearMasterReportingCache()
})

describe('normalizeMasterReporting', () => {
  it('无数据/脏数据回落默认 10 类全开、免打扰关闭、个人微信日报 21:00', () => {
    expect(normalizeMasterReporting(null)).toEqual(defaultMasterReportingPrefs())
    expect(normalizeMasterReporting('bad')).toEqual(defaultMasterReportingPrefs())
    expect(
      normalizeMasterReporting({
        categories: { dailyNews: false, unknown: false, approval: 'no' },
        quietHoursEnabled: 'yes',
        quietStart: '25:00',
        quietEnd: '8:00',
      }),
    ).toEqual({
      ...defaultMasterReportingPrefs(),
      categories: { ...defaultMasterReportingPrefs().categories, dailyNews: false },
    })
    const normalized = normalizeMasterReporting({ personalWechatTime: '19:30' })
    expect(normalized.personalWechatTime).toBe('19:30')
    expect(normalized.categories.wechatTransfer).toBe(true)
    expect(normalized.categories.wechatGroupDigest).toBe(true)
    expect(normalizeMasterReporting({ personalWechatTime: '99:99' }).personalWechatTime).toBe(
      '21:00',
    )
  })
})

describe('isQuietHoursNow', () => {
  const prefs = {
    quietHoursEnabled: true,
    quietStart: '22:00',
    quietEnd: '08:00',
  }

  it('跨午夜时段按东八区判定', () => {
    expect(isQuietHoursNow(prefs, at('2026-12-20T13:59:00Z'))).toBe(false) // 21:59 不静音
    expect(isQuietHoursNow(prefs, at('2026-12-20T14:00:00Z'))).toBe(true) // 22:00 静音
    expect(isQuietHoursNow(prefs, at('2026-12-20T15:30:00Z'))).toBe(true) // 23:30 静音
    expect(isQuietHoursNow(prefs, at('2026-12-20T23:30:00Z'))).toBe(true) // 次日 07:30
    expect(isQuietHoursNow(prefs, at('2026-12-21T00:00:00Z'))).toBe(false) // 08:00 解除
  })

  it('关闭、起止相同视为未设置', () => {
    expect(isQuietHoursNow({ ...prefs, quietHoursEnabled: false })).toBe(false)
    expect(isQuietHoursNow({ ...prefs, quietStart: '08:00', quietEnd: '08:00' })).toBe(false)
  })
})

describe('isMasterReportEnabled', () => {
  it('分类关闭后静音；免打扰时普通类静音，审批与保活仍送达', async () => {
    hoisted.find.mockResolvedValue({
      list: [
        {
          key: 'state',
          value: JSON.stringify({
            categories: { dailyNews: false },
            quietHoursEnabled: true,
            quietStart: '22:00',
            quietEnd: '08:00',
          }),
        },
      ],
      total: 1,
    })
    const quiet = at('2026-12-20T15:30:00Z') // 东八区 23:30
    expect(await isMasterReportEnabled(USER, 'dailyNews', quiet)).toBe(false)
    expect(await isMasterReportEnabled(USER, 'scheduled', quiet)).toBe(false)
    expect(await isMasterReportEnabled(USER, 'approval', quiet)).toBe(true)
    expect(await isMasterReportEnabled(USER, 'keepalive', quiet)).toBe(true)
    // 非免打扰时段，关闭的类仍然静音
    expect(await isMasterReportEnabled(USER, 'dailyNews', at('2026-12-20T02:00:00Z'))).toBe(false)
  })

  it('读库异常回落默认全开，不静音通知', async () => {
    hoisted.find.mockRejectedValue(new Error('db down'))
    expect(await readMasterReportingPrefs(USER)).toEqual(defaultMasterReportingPrefs())
    expect(await isMasterReportEnabled(USER, 'dailyNews')).toBe(true)
  })
})

describe('writeMasterReportingPrefs', () => {
  it('按补丁合并后写库并刷新缓存', async () => {
    hoisted.find.mockResolvedValue({
      list: [
        {
          key: 'state',
          value: JSON.stringify({
            categories: { approval: false },
            quietHoursEnabled: false,
            quietStart: '22:00',
            quietEnd: '08:00',
          }),
        },
      ],
      total: 1,
    })

    const saved = await writeMasterReportingPrefs(USER, {
      categories: { dailyNews: false, approval: true },
      quietHoursEnabled: true,
      quietEnd: '07:30',
      personalWechatTime: '20:15',
    })

    expect(saved.categories.dailyNews).toBe(false)
    expect(saved.categories.approval).toBe(true)
    expect(saved.categories.siteNotice).toBe(true)
    expect(saved.categories.wechatTransfer).toBe(true)
    expect(saved.categories.wechatGroupDigest).toBe(true)
    expect(saved.quietHoursEnabled).toBe(true)
    expect(saved.quietEnd).toBe('07:30')
    expect(saved.personalWechatTime).toBe('20:15')
    expect(hoisted.upsert).toHaveBeenCalledWith(
      USER,
      'master_reporting',
      'state',
      JSON.stringify(saved),
    )
    // 写后缓存直接生效
    hoisted.find.mockClear()
    expect(await readMasterReportingPrefs(USER)).toEqual(saved)
    expect(hoisted.find).not.toHaveBeenCalled()
  })
})
