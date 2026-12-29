// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  QUOTA_HISTORY_KEPT_MS,
  queryMagpieQuotaHistory,
  quotaHistoryFilePath,
  quotaHistorySince,
  recordMagpieQuotaHistory,
} from '../src/services/relay-magpie-quota-history.js'

const T0 = Date.parse('2026-12-22T00:00:00Z')

function providerWith(windows: unknown[], user = 'a@x.com') {
  return [{ id: 'codex', accounts: [{ id: 'a1', name: user, windows }] }]
}

describe('relay-magpie-quota-history', () => {
  let dir = ''
  let prevDir: string | undefined

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'magpie-quota-history-test-'))
    prevDir = process.env.IHUI_MAGPIE_ADMIN_DIR
    process.env.IHUI_MAGPIE_ADMIN_DIR = dir
  })

  afterEach(() => {
    if (prevDir === undefined) delete process.env.IHUI_MAGPIE_ADMIN_DIR
    else process.env.IHUI_MAGPIE_ADMIN_DIR = prevDir
    rmSync(dir, { recursive: true, force: true })
  })

  it('落盘账号/窗口时间点：只存数字，5 小时窗口带 start/resetsAt，无重置窗口带 limit', async () => {
    await recordMagpieQuotaHistory(
      providerWith([
        { name: '5 hours', used: 20, resetsAt: '2030-01-01T05:00:00Z' },
        { name: 'Weekly', remaining: 40, limit: 1000 },
      ]),
      T0,
    )
    expect(quotaHistoryFilePath()).toBe(join(dir, 'quota-history.json'))
    const file = JSON.parse(readFileSync(quotaHistoryFilePath(), 'utf8'))
    expect(file['codex|a@x.com']['5 hours'][0]).toEqual({
      at: '2026-12-22T00:00:00Z',
      left: 80,
      resetsAt: '2030-01-01T05:00:00Z',
      start: '2030-01-01T00:00:00Z',
    })
    expect(file['codex|a@x.com']['Weekly'][0]).toEqual({
      at: '2026-12-22T00:00:00Z',
      left: 40,
      limit: 1000,
    })

    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - 60_000 })
    expect(data).toEqual([
      {
        provider: 'codex',
        user: 'a@x.com',
        lines: [
          {
            name: '5 hours',
            points: [file['codex|a@x.com']['5 hours'][0]],
          },
          {
            name: 'Weekly',
            points: [file['codex|a@x.com']['Weekly'][0]],
          },
        ],
      },
    ])
  })

  it('同周期 30 秒内覆盖、5 分钟内只保留首尾、连续同值移动最后点', async () => {
    const reset = '2030-01-01T05:00:00Z'
    const record = (offsetMin: number, used: number) =>
      recordMagpieQuotaHistory(
        providerWith([{ name: '5 hours', used, resetsAt: reset }]),
        T0 + offsetMin * 60_000,
      )
    await record(0, 20) // 80
    await record(0.25, 25) // 10 秒内覆盖 -> 75
    await record(3, 30) // 首点后 3 分钟：第二个点
    await record(4, 35) // 距首点 4 分钟：覆盖第二个点
    await record(6, 40) // 距首点 6 分钟：第三个点
    await record(11, 40) // 连续同值：移动最后点
    await record(16, 40) // 连续同值：继续移动最后点

    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - 60_000 })
    const points = data[0]!.lines[0]!.points
    expect(points.map((p) => [p.at, p.left])).toEqual([
      ['2026-12-22T00:00:15Z', 75],
      ['2026-12-22T00:04:00Z', 65],
      ['2026-12-22T00:06:00Z', 60],
      ['2026-12-22T00:16:00Z', 60],
    ])
  })

  it('重置时间跨周期时即使间隔很短也另起一点', async () => {
    await recordMagpieQuotaHistory(
      providerWith([{ name: '5 hours', used: 20, resetsAt: '2026-12-22T01:00:00Z' }]),
      T0,
    )
    await recordMagpieQuotaHistory(
      providerWith([{ name: '5 hours', used: 10, resetsAt: '2026-12-22T02:00:00Z' }]),
      T0 + 2 * 60_000,
    )
    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - 60_000 })
    expect(data[0]!.lines[0]!.points.map((p) => p.left)).toEqual([80, 90])
    expect(data[0]!.lines[0]!.points[1]!.start).toBe('2026-12-21T21:00:00Z')
  })

  it('查询按 provider/user 过滤，并带上范围起点前一个点；全部早于起点时保留最后一点', async () => {
    await recordMagpieQuotaHistory(
      providerWith([{ name: '5 hours', used: 10 }]),
      T0 - 100 * 60 * 60 * 1000,
    )
    await recordMagpieQuotaHistory(
      providerWith([{ name: '5 hours', used: 30 }]),
      T0 - 60 * 60 * 1000,
    )
    await recordMagpieQuotaHistory(providerWith([{ name: '5 hours', used: 50 }]), T0)
    const data = await queryMagpieQuotaHistory({
      sinceMs: T0 - 2 * 24 * 60 * 60 * 1000,
      provider: 'codex',
      user: 'A@X.COM',
    })
    expect(data).toHaveLength(1)
    expect(data[0]!.lines[0]!.points.map((p) => p.left)).toEqual([90, 70, 50])
    const narrow = await queryMagpieQuotaHistory({ sinceMs: T0 - 30 * 60 * 1000 })
    expect(narrow[0]!.lines[0]!.points.map((p) => p.left)).toEqual([70, 50])
    expect(await queryMagpieQuotaHistory({ sinceMs: T0 - 1_000, provider: 'other' })).toEqual([])

    await recordMagpieQuotaHistory(
      providerWith([{ name: '5 hours', used: 50 }]),
      T0 + 50 * 24 * 60 * 60 * 1000,
    )
    const oldOnly = await queryMagpieQuotaHistory({
      sinceMs: T0 + 50 * 24 * 60 * 60 * 1000 - 1_000,
    })
    expect(oldOnly[0]!.lines[0]!.points.map((p) => p.left)).toEqual([50])
  })

  it('超过 45 天的点自动清理；days 参数越界或非法回落 45 天', async () => {
    await recordMagpieQuotaHistory(providerWith([{ name: 'Weekly', used: 10 }]), T0)
    await recordMagpieQuotaHistory(
      providerWith([{ name: 'Weekly', used: 60 }]),
      T0 + 46 * 24 * 60 * 60 * 1000,
    )
    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - QUOTA_HISTORY_KEPT_MS })
    expect(data[0]!.lines[0]!.points.map((p) => p.left)).toEqual([40])
    expect(quotaHistorySince('2', T0)).toBe(T0 - 2 * 24 * 60 * 60 * 1000)
    expect(quotaHistorySince('0', T0)).toBe(T0 - QUOTA_HISTORY_KEPT_MS)
    expect(quotaHistorySince('999', T0)).toBe(T0 - QUOTA_HISTORY_KEPT_MS)
    expect(quotaHistorySince('abc', T0)).toBe(T0 - QUOTA_HISTORY_KEPT_MS)
  })

  it('损坏的历史文件先改名留证再按空历史重建', async () => {
    writeFileSync(quotaHistoryFilePath(), '{not json', 'utf8')
    await recordMagpieQuotaHistory(providerWith([{ name: 'Weekly', used: 20 }]), T0)
    const files = readdirSync(dir)
    expect(files.some((name) => name.startsWith('quota-history.json.corrupt-'))).toBe(true)
    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - 60_000 })
    expect(data[0]!.lines[0]!.points[0]!.left).toBe(80)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
