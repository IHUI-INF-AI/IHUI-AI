import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  flushMagpieStats,
  isMagpieStatsEnvDisabled,
  magpieStatsFilePath,
  readMagpieStatsSettings,
  readMagpieStatsSnapshot,
  recordMagpieLocalUsage,
  resetMagpieStatsCacheForTest,
  updateMagpieStatsSettings,
} from '../src/services/relay-magpie-stats.js'

describe('Magpie Counting users 本机匿名统计', () => {
  let root: string
  let file: string

  beforeEach(() => {
    resetMagpieStatsCacheForTest()
    root = mkdtempSync(path.join(tmpdir(), 'ihui-magpie-stats-'))
    file = path.join(root, 'stats.json')
  })

  afterEach(() => {
    resetMagpieStatsCacheForTest()
    rmSync(root, { recursive: true, force: true })
  })

  it('默认关闭不外发不计数，开启后生成 installId 并只写匿名聚合', () => {
    const env = {} as NodeJS.ProcessEnv
    expect(readMagpieStatsSettings(file, env)).toMatchObject({
      countMe: false,
      shareUsage: true,
      disabledByEnv: false,
    })
    expect(recordMagpieLocalUsage({ providerCode: 'p', model: 'm' }, file, env)).toBe(false)
    expect(existsSync(file)).toBe(false)

    const updated = updateMagpieStatsSettings({ countMe: true }, file)
    expect(updated.countMe).toBe(true)
    expect(existsSync(file)).toBe(true)
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    expect(String(saved.installId).length).toBeGreaterThanOrEqual(8)
    expect(saved).not.toHaveProperty('providers')

    const now = new Date('2026-12-23T08:00:00.000Z')
    expect(
      recordMagpieLocalUsage(
        { providerCode: 'acme', model: 'gpt-5', route: 'responses' },
        file,
        env,
        now,
      ),
    ).toBe(true)
    expect(
      recordMagpieLocalUsage(
        { providerCode: 'acme', model: 'gpt-5', route: 'responses' },
        file,
        env,
        now,
      ),
    ).toBe(true)
    expect(
      recordMagpieLocalUsage(
        { providerCode: 'beta', model: 'claude', route: 'chat' },
        file,
        env,
        now,
      ),
    ).toBe(true)
    flushMagpieStats()

    const snapshot = readMagpieStatsSnapshot(file, env, now)
    expect(snapshot.days).toEqual([
      {
        day: '2026-12-23',
        calls: 3,
        providers: { acme: 2, beta: 1 },
        models: { 'gpt-5': 2, claude: 1 },
        routes: { responses: 2, chat: 1 },
      },
    ])
    const raw = readFileSync(file, 'utf8')
    expect(raw).not.toContain('prompt')
    expect(raw).not.toContain('apiKey')
  })

  it('shareUsage=false 只累计次数，不写供应商/模型/路由名', () => {
    updateMagpieStatsSettings({ countMe: true, shareUsage: false }, file)
    const env = {} as NodeJS.ProcessEnv
    const now = new Date('2026-12-23T09:00:00.000Z')
    recordMagpieLocalUsage({ providerCode: 'secret-p', model: 'm', route: 'r' }, file, env, now)
    flushMagpieStats()
    const snapshot = readMagpieStatsSnapshot(file, env, now)
    expect(snapshot.days).toEqual([{ day: '2026-12-23', calls: 1 }])
    const raw = readFileSync(file, 'utf8')
    expect(raw).not.toContain('secret-p')
  })

  it('DO_NOT_TRACK / MAGPIE_NO_STATS 无条件关闭统计，且不破坏已存设置', () => {
    expect(isMagpieStatsEnvDisabled({ DO_NOT_TRACK: '1' })).toBe(true)
    expect(isMagpieStatsEnvDisabled({ MAGPIE_NO_STATS: 'true' })).toBe(true)
    expect(isMagpieStatsEnvDisabled({})).toBe(false)

    updateMagpieStatsSettings({ countMe: true }, file)
    const env = { DO_NOT_TRACK: '1' } as NodeJS.ProcessEnv
    expect(readMagpieStatsSettings(file, env).disabledByEnv).toBe(true)
    expect(recordMagpieLocalUsage({ providerCode: 'p', model: 'm' }, file, env)).toBe(false)
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    expect(saved.countMe).toBe(true)
    expect(saved.days).toEqual({})
  })

  it('非法设置抛错，旧文件损坏/超期天数安全归一，环境变量可覆盖路径', () => {
    expect(() => updateMagpieStatsSettings({ countMe: 'yes' }, file)).toThrow('布尔值')
    expect(() => updateMagpieStatsSettings({ shareUsage: 1 }, file)).toThrow('布尔值')

    writeFileSync(
      file,
      JSON.stringify({
        countMe: true,
        shareUsage: true,
        installId: 'install-id-123456',
        days: {
          '2020-01-01': { calls: 10, providers: { old: 10 } },
          '2026-12-23': { calls: '2', providers: { p: '1', bad: -1 } },
        },
      }),
    )
    resetMagpieStatsCacheForTest()
    const snapshot = readMagpieStatsSnapshot(
      file,
      {} as NodeJS.ProcessEnv,
      new Date('2026-12-23T10:00:00.000Z'),
    )
    expect(snapshot.days).toEqual([{ day: '2026-12-23', calls: 2, providers: { p: 1 } }])
    expect(magpieStatsFilePath({ RELAY_MAGPIE_STATS_FILE: file })).toBe(file)
  })
})
