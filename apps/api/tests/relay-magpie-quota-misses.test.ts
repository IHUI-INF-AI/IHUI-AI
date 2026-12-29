// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  queryMagpieQuotaHistory,
  recordMagpieQuotaHistory,
} from '../src/services/relay-magpie-quota-history.js'
import {
  QUOTA_MISS_MAX,
  QUOTA_MISS_WHY_RUNES,
  clipQuotaMissWhy,
  quotaMissesFilePath,
} from '../src/services/relay-magpie-quota-misses.js'
import { isoQuotaSeconds } from '../src/services/relay-magpie-quota-windows.js'

const T0 = Date.parse('2026-12-22T00:00:00Z')
const MIN = 60_000

function providerWith(account: Record<string, unknown>, user = 'a@x.com') {
  return [{ id: 'codex', accounts: [{ id: 'a1', name: user, ...account }] }]
}

describe('relay-magpie-quota-misses', () => {
  let dir = ''
  let prevDir: string | undefined

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'magpie-quota-misses-test-'))
    prevDir = process.env.IHUI_MAGPIE_ADMIN_DIR
    process.env.IHUI_MAGPIE_ADMIN_DIR = dir
  })

  afterEach(() => {
    if (prevDir === undefined) delete process.env.IHUI_MAGPIE_ADMIN_DIR
    else process.env.IHUI_MAGPIE_ADMIN_DIR = prevDir
    rmSync(dir, { recursive: true, force: true })
  })

  it('失败读取记录 why、裁剪超长原因、1 小时内续写并满 5 分钟落盘', async () => {
    await recordMagpieQuotaHistory(
      providerWith({ windows: [{ name: '5 hours', used: 10 }] }),
      T0 - 20 * MIN,
    )
    const longWhy = `HTTP 429 rate limited ${'x'.repeat(400)}`
    await recordMagpieQuotaHistory(providerWith({ windows: [], readError: longWhy }), T0)
    let file = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    expect(file['codex|a@x.com']).toHaveLength(1)
    const first = file['codex|a@x.com'][0]
    expect(first.from).toBe('2026-12-22T00:00:00Z')
    expect(first.to).toBe('2026-12-22T00:00:00Z')
    expect(Array.from(first.why as string)).toHaveLength(QUOTA_MISS_WHY_RUNES + 1)
    expect((first.why as string).endsWith('…')).toBe(true)
    expect(clipQuotaMissWhy('short')).toBe('short')

    await recordMagpieQuotaHistory(providerWith({ windows: [], readError: longWhy }), T0 + 2 * MIN)
    file = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    expect(file['codex|a@x.com'][0].to).toBe('2026-12-22T00:00:00Z')

    await recordMagpieQuotaHistory(providerWith({ windows: [], readError: longWhy }), T0 + 6 * MIN)
    file = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    expect(file['codex|a@x.com'][0].to).toBe('2026-12-22T00:06:00Z')

    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - MIN })
    expect(data[0]?.misses).toEqual([
      { from: '2026-12-22T00:00:00Z', to: '2026-12-22T00:06:00Z', why: first.why },
    ])
  })

  it('没有新读数超过 10 分钟记录 held，10 分钟内不写缺口', async () => {
    await recordMagpieQuotaHistory(providerWith({ windows: [{ name: '5 hours', used: 20 }] }), T0)
    await recordMagpieQuotaHistory(providerWith({ windows: [] }), T0 + 5 * MIN)
    expect(() => readFileSync(quotaMissesFilePath(), 'utf8')).toThrow()

    await recordMagpieQuotaHistory(providerWith({ windows: [] }), T0 + 11 * MIN)
    const file = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    expect(file['codex|a@x.com']).toEqual([
      { from: '2026-12-22T00:11:00Z', to: '2026-12-22T00:11:00Z', held: '2026-12-22T00:00:00Z' },
    ])
    const data = await queryMagpieQuotaHistory({ sinceMs: T0 - MIN })
    expect(data[0]?.misses?.[0]!.held).toBe('2026-12-22T00:00:00Z')
  })

  it('readDeferred 失败改记 asOf 的 held，健康状态 down 记平台原因', async () => {
    await recordMagpieQuotaHistory(providerWith({ windows: [{ name: '5 hours', used: 10 }] }), T0)
    await recordMagpieQuotaHistory(
      providerWith({
        windows: [],
        readError: '暂时延后读取',
        readDeferred: true,
        asOf: '2026-12-22T00:05:00Z',
      }),
      T0 + 6 * MIN,
    )
    await recordMagpieQuotaHistory(
      providerWith({ windows: [], healthStatus: 'down' }),
      T0 + 7 * MIN,
    )
    const file = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    expect(file['codex|a@x.com']).toEqual([
      { from: '2026-12-22T00:06:00Z', to: '2026-12-22T00:06:00Z', held: '2026-12-22T00:05:00Z' },
      { from: '2026-12-22T00:07:00Z', to: '2026-12-22T00:07:00Z', why: '账号健康状态：down' },
    ])
  })

  it('清理 45 天之外、单账号最多 400 段，并保留损坏文件留证', async () => {
    const list: Array<Record<string, string>> = []
    const expiredAt = isoQuotaSeconds(T0 - 50 * 24 * 60 * MIN)
    list.push({ from: expiredAt, to: expiredAt, why: 'expired' })
    for (let i = QUOTA_MISS_MAX + 4; i >= 0; i -= 1) {
      const at = isoQuotaSeconds(T0 - (i + 2) * 60 * MIN)
      list.push({ from: at, to: at, why: `old-${i}` })
    }
    writeFileSync(quotaMissesFilePath(), JSON.stringify({ 'codex|a@x.com': list }))
    await recordMagpieQuotaHistory(providerWith({ windows: [], readError: 'new failure' }), T0)
    const file = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    const entries = file['codex|a@x.com'] as Array<Record<string, string>>
    expect(entries).toHaveLength(QUOTA_MISS_MAX)
    expect(entries[entries.length - 1]?.why).toBe('new failure')
    expect(entries.some((m) => m.why === 'expired')).toBe(false)

    writeFileSync(quotaMissesFilePath(), '{bad json')
    await recordMagpieQuotaHistory(providerWith({ windows: [], error: 'boom' }), T0 + MIN)
    expect(readdirSync(dir).some((name) => name.startsWith('quota-misses.json.corrupt-'))).toBe(
      true,
    )
    const fresh = JSON.parse(readFileSync(quotaMissesFilePath(), 'utf8'))
    expect(fresh['codex|a@x.com'][0].why).toBe('boom')
  })

  it('查询只附带 since 之后的缺口段', async () => {
    await recordMagpieQuotaHistory(
      providerWith({ windows: [{ name: '5 hours', used: 10 }] }),
      T0 - 3 * 60 * MIN,
    )
    await recordMagpieQuotaHistory(
      providerWith({ windows: [], readError: 'old fail' }),
      T0 - 2 * 60 * MIN,
    )
    await recordMagpieQuotaHistory(
      providerWith({ windows: [], readError: 'new fail' }),
      T0 - 60 * MIN,
    )
    const recent = await queryMagpieQuotaHistory({ sinceMs: T0 - 90 * MIN })
    expect(recent[0]?.misses?.map((m) => m.why)).toEqual(['new fail'])
    const all = await queryMagpieQuotaHistory({ sinceMs: T0 - 4 * 60 * MIN })
    expect(all[0]?.misses?.map((m) => m.why)).toEqual(['old fail', 'new fail'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
