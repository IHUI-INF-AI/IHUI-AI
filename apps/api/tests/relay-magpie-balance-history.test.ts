import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  addBalancePoint,
  balanceHistoryAccountKey,
  balanceHistoryFilePath,
  computeMagpieBalanceTrend,
  readMagpieBalanceTrends,
  recordMagpieBalanceHistory,
  type MagpieBalancePoint,
} from '../src/services/relay-magpie-balance-history.js'

const NOW = Date.parse('2026-12-22T00:00:00Z')
const DAY = 24 * 60 * 60 * 1000

function providerWithKeys(keys: Array<{ id?: string; name?: string; balance?: unknown }>) {
  return [{ id: 'acme', keyList: keys }]
}

function at(ms: number): string {
  return new Date(ms).toISOString().replace('.000Z', 'Z')
}

describe('relay-magpie-balance-history', () => {
  let dir = ''
  let prevDir: string | undefined

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'magpie-balance-history-test-'))
    prevDir = process.env.IHUI_MAGPIE_ADMIN_DIR
    process.env.IHUI_MAGPIE_ADMIN_DIR = dir
  })

  afterEach(() => {
    if (prevDir === undefined) delete process.env.IHUI_MAGPIE_ADMIN_DIR
    else process.env.IHUI_MAGPIE_ADMIN_DIR = prevDir
    rmSync(dir, { recursive: true, force: true })
  })

  it('按 Provider+Key 落盘余额点，只存时间与数值并跳过非数值余额', async () => {
    await recordMagpieBalanceHistory(
      providerWithKeys([
        { id: 'K1', name: '主力', balance: 12.34567 },
        { id: 'k2', name: 'bad', balance: Number.NaN },
        { id: 'k3', name: 'missing' },
      ]),
      NOW,
    )
    expect(balanceHistoryFilePath()).toBe(join(dir, 'balance-history.json'))
    expect(balanceHistoryAccountKey('acme', 'K1')).toBe('acme|key:k1')
    const file = JSON.parse(readFileSync(balanceHistoryFilePath(), 'utf8'))
    expect(file).toEqual({
      'acme|key:k1': [{ at: '2026-12-22T00:00:00Z', amount: 12.3457 }],
    })
  })

  it('采样：5 分钟内且下降时移动最后一点，同值折叠，充值与首次消费保留拐点', () => {
    const p1: MagpieBalancePoint = { at: at(NOW), amount: 100 }
    const p2: MagpieBalancePoint = { at: at(NOW + 60_000), amount: 99 }
    const p3: MagpieBalancePoint = { at: at(NOW + 120_000), amount: 98 }
    const afterFirst = addBalancePoint([p1], p2)
    expect(afterFirst).toHaveLength(2)
    const afterNearDrop = addBalancePoint(afterFirst, p3)
    expect(afterNearDrop).toHaveLength(2)
    expect(afterNearDrop[1]).toEqual(p3)

    const flat: MagpieBalancePoint[] = [
      { at: at(NOW), amount: 20 },
      { at: at(NOW + DAY), amount: 20 },
    ]
    const folded = addBalancePoint(flat, { at: at(NOW + 2 * DAY), amount: 20 })
    expect(folded).toHaveLength(2)
    expect(folded[1]!.at).toBe(at(NOW + 2 * DAY))

    const topped = addBalancePoint(
      [
        { at: at(NOW), amount: 20 },
        { at: at(NOW + DAY), amount: 18 },
      ],
      { at: at(NOW + 2 * DAY), amount: 50 },
    )
    expect(topped).toHaveLength(3)
    expect(topped[2]!.amount).toBe(50)

    expect(addBalancePoint([{ at: at(NOW), amount: 10 }], { at: at(NOW), amount: 9 })).toHaveLength(
      1,
    )
  })

  it('趋势拟合：线性下降给出每日消耗与耗尽时间，数据不足只回点不拟合', () => {
    const points: MagpieBalancePoint[] = [
      { at: at(NOW - 3 * DAY), amount: 30 },
      { at: at(NOW - 2 * DAY), amount: 27 },
      { at: at(NOW - 1 * DAY), amount: 24 },
      { at: at(NOW), amount: 21 },
    ]
    const trend = computeMagpieBalanceTrend(points, NOW)
    expect(trend).not.toBeNull()
    expect(trend!.points).toEqual(points)
    expect(trend!.fitFrom).toBe(at(NOW - 3 * DAY))
    expect(trend!.fitStart).toBe(30)
    expect(trend!.fitNow).toBe(21)
    expect(trend!.perDay).toBe(3)
    expect(trend!.runsOut).toBe(at(NOW + 7 * DAY))

    const twoPoints = computeMagpieBalanceTrend(points.slice(-2), NOW)
    expect(twoPoints?.points).toHaveLength(2)
    expect(twoPoints?.fitStart).toBeUndefined()
    expect(twoPoints?.runsOut).toBeUndefined()

    const oneShown = computeMagpieBalanceTrend(
      [
        { at: at(NOW - 20 * DAY), amount: 10 },
        { at: at(NOW - 15 * DAY), amount: 9 },
      ],
      NOW,
    )
    expect(oneShown).toBeNull()
  })

  it('充值后清空拟合，只按最后一次充值后的下降段估算', () => {
    const points: MagpieBalancePoint[] = [
      { at: at(NOW - 5 * DAY), amount: 10 },
      { at: at(NOW - 4 * DAY), amount: 9 },
      { at: at(NOW - 3 * DAY), amount: 8 },
      { at: at(NOW - 2 * DAY), amount: 20 },
      { at: at(NOW - 1 * DAY), amount: 19 },
      { at: at(NOW), amount: 18 },
    ]
    const trend = computeMagpieBalanceTrend(points, NOW)
    expect(trend).not.toBeNull()
    expect(trend!.points).toHaveLength(6)
    expect(trend!.fitFrom).toBe(at(NOW - 2 * DAY))
    expect(trend!.fitStart).toBe(20)
    expect(trend!.fitNow).toBe(18)
    expect(trend!.perDay).toBe(1)
    expect(trend!.runsOut).toBe(at(NOW + 18 * DAY))
  })

  it('损坏文件改名留证后重建，查询按 Provider/Key 返回趋势且不泄露其他 Key', async () => {
    writeFileSync(balanceHistoryFilePath(), '{broken json', 'utf8')
    await recordMagpieBalanceHistory(providerWithKeys([{ id: 'k1', balance: 8 }]), NOW - DAY)
    expect(readdirSync(dir).some((name) => name.startsWith('balance-history.json.corrupt-'))).toBe(
      true,
    )
    await recordMagpieBalanceHistory(providerWithKeys([{ id: 'k1', balance: 7 }]), NOW)
    const trends = await readMagpieBalanceTrends(providerWithKeys([{ id: 'k1', balance: 7 }]), NOW)
    expect(Array.from(trends.keys())).toEqual(['acme|k1'])
    expect(trends.get('acme|k1')?.points.map((p) => p.amount)).toEqual([8, 7])
    expect((await readMagpieBalanceTrends(providerWithKeys([{ id: 'k2' }]), NOW)).size).toBe(0)
  })

  it('超过 45 天的旧点被清理', async () => {
    const stale = { at: at(NOW - 46 * DAY), amount: 99 }
    const recent = { at: at(NOW - 1 * DAY), amount: 10 }
    writeFileSync(balanceHistoryFilePath(), JSON.stringify({ 'acme|key:k1': [stale, recent] }))
    await recordMagpieBalanceHistory(providerWithKeys([{ id: 'k1', balance: 9 }]), NOW)
    const file = JSON.parse(readFileSync(balanceHistoryFilePath(), 'utf8'))
    expect(file['acme|key:k1'].map((p: MagpieBalancePoint) => p.amount)).toEqual([10, 9])
  })
})
