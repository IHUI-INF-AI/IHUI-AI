// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  MagpieWarmupError,
  magpieWarmupFilePath,
  normalizeWarmupSettings,
  readMagpieWarmupSettings,
  runMagpieDailyWarmup,
  updateMagpieWarmupSettings,
  utcDayKey,
  warmupDecision,
} from '../src/services/relay-magpie-daily-warmup.js'

const dir = mkdtempSync(join(tmpdir(), 'ihui-warmup-test-'))
afterAll(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('Magpie Daily warm-up', () => {
  it('默认设置安全关闭，默认路径可由环境变量覆盖，损坏文件回落默认', () => {
    expect(magpieWarmupFilePath({ RELAY_MAGPIE_WARMUP_FILE: ' D:/x/w.json ' })).toBe('D:/x/w.json')
    expect(magpieWarmupFilePath({} as NodeJS.ProcessEnv)).toMatch(/warmup\.json$/)
    expect(normalizeWarmupSettings(undefined)).toEqual({
      enabled: false,
      hourUtc: 3,
      minuteUtc: 0,
      lastRunDay: null,
      lastResult: null,
    })
    expect(
      normalizeWarmupSettings({ enabled: true, hourUtc: 99, minuteUtc: -5, lastRunDay: 'bad' }),
    ).toMatchObject({ enabled: true, hourUtc: 23, minuteUtc: 0, lastRunDay: null })
    const broken = join(dir, 'broken.json')
    writeFileSync(broken, '{not json', 'utf8')
    expect(readMagpieWarmupSettings(broken).enabled).toBe(false)
    expect(readMagpieWarmupSettings(join(dir, 'missing.json')).hourUtc).toBe(3)
  })

  it('到点判据：关闭/未到点/已执行/到点四种结果', () => {
    const base = { enabled: true, hourUtc: 3, minuteUtc: 30, lastRunDay: null, lastResult: null }
    const now = (iso: string) => new Date(iso)
    expect(warmupDecision({ ...base, enabled: false }, now('2026-12-22T04:00:00Z'))).toEqual({
      due: false,
      day: '2026-12-22',
      reason: 'disabled',
    })
    expect(warmupDecision(base, now('2026-12-22T03:29:59Z'))).toEqual({
      due: false,
      day: '2026-12-22',
      reason: 'before_scheduled_time',
    })
    expect(warmupDecision(base, now('2026-12-22T03:30:00Z'))).toEqual({
      due: true,
      day: '2026-12-22',
      reason: 'due',
    })
    expect(
      warmupDecision({ ...base, lastRunDay: '2026-12-22' }, now('2026-12-22T23:59:00Z')),
    ).toEqual({ due: false, day: '2026-12-22', reason: 'already_ran_today' })
    expect(
      warmupDecision({ ...base, lastRunDay: '2026-12-21' }, now('2026-12-22T00:00:00Z')),
    ).toEqual({ due: false, day: '2026-12-22', reason: 'before_scheduled_time' })
    expect(utcDayKey(now('2026-12-22T23:59:59Z'))).toBe('2026-12-22')
  })

  it('管理端写入严格校验：类型/范围错误显式 400，合法修改持久化并保留上次结果', () => {
    const file = join(dir, 'settings.json')
    expect(() => updateMagpieWarmupSettings({ enabled: 'yes' }, file)).toThrow(MagpieWarmupError)
    expect(() => updateMagpieWarmupSettings({ hourUtc: 24 }, file)).toThrow(/hourUtc/)
    expect(() => updateMagpieWarmupSettings({ hourUtc: 1.5 }, file)).toThrow(/hourUtc/)
    expect(() => updateMagpieWarmupSettings({ minuteUtc: 60 }, file)).toThrow(/minuteUtc/)
    expect(readMagpieWarmupSettings(file).enabled).toBe(false)

    const updated = updateMagpieWarmupSettings({ enabled: true, hourUtc: 4, minuteUtc: 15 }, file)
    expect(updated).toEqual({
      enabled: true,
      hourUtc: 4,
      minuteUtc: 15,
      lastRunDay: null,
      lastResult: null,
    })
    expect(readMagpieWarmupSettings(file)).toEqual(updated)
  })

  it('执行器：未到点跳过不写状态；到点执行并记录计数；失败记录 failed；force 无视开关与时间', async () => {
    const file = join(dir, 'run.json')
    let calls = 0
    const sweep = async () => {
      calls += 1
      return {
        refreshed: 2,
        refreshFailed: 1,
        keepalive: 3,
        healthChecked: 4,
        healthFailed: 0,
        healthRecovered: 1,
      }
    }
    const before = await runMagpieDailyWarmup({
      file,
      now: new Date('2026-12-22T02:00:00Z'),
      sweep,
    })
    expect(before.ran).toBe(false)
    expect(before.reason).toBe('disabled')
    expect(calls).toBe(0)

    updateMagpieWarmupSettings({ enabled: true, hourUtc: 3, minuteUtc: 0 }, file)
    const early = await runMagpieDailyWarmup({
      file,
      now: new Date('2026-12-22T02:59:00Z'),
      sweep,
    })
    expect(early.ran).toBe(false)
    expect(early.reason).toBe('before_scheduled_time')

    const due = await runMagpieDailyWarmup({
      file,
      now: new Date('2026-12-22T03:00:00Z'),
      sweep,
    })
    expect(due.ran).toBe(true)
    expect(due.result).toMatchObject({
      day: '2026-12-22',
      status: 'ok',
      refreshed: 2,
      refreshFailed: 1,
      keepalive: 3,
      healthChecked: 4,
      healthRecovered: 1,
      skipped: false,
    })
    expect(calls).toBe(1)
    expect(readMagpieWarmupSettings(file).lastRunDay).toBe('2026-12-22')
    expect(readMagpieWarmupSettings(file).lastResult?.status).toBe('ok')

    const again = await runMagpieDailyWarmup({
      file,
      now: new Date('2026-12-22T05:00:00Z'),
      sweep,
    })
    expect(again.ran).toBe(false)
    expect(again.reason).toBe('already_ran_today')
    expect(calls).toBe(1)

    const forcedFail = await runMagpieDailyWarmup({
      file,
      force: true,
      now: new Date('2026-12-22T05:01:00Z'),
      sweep: async () => {
        throw new Error('LOCK_TIMEOUT: 锁被占用')
      },
    })
    expect(forcedFail.ran).toBe(true)
    expect(forcedFail.result).toMatchObject({
      status: 'failed',
      refreshed: 0,
      error: 'LOCK_TIMEOUT: 锁被占用',
    })
    expect(readMagpieWarmupSettings(file).lastResult?.status).toBe('failed')
  })

  it('执行器：当天跳过场景（已跑过）不重复调用巡检', async () => {
    const file = join(dir, 'skip.json')
    updateMagpieWarmupSettings({ enabled: true, hourUtc: 0, minuteUtc: 0 }, file)
    let calls = 0
    const first = await runMagpieDailyWarmup({
      file,
      now: new Date('2026-12-22T10:00:00Z'),
      sweep: async () => {
        calls += 1
        return { skipped: true }
      },
    })
    expect(first.ran).toBe(true)
    expect(first.result?.skipped).toBe(true)
    const second = await runMagpieDailyWarmup({
      file,
      now: new Date('2026-12-22T11:00:00Z'),
      sweep: async () => {
        calls += 1
        return { skipped: true }
      },
    })
    expect(second.ran).toBe(false)
    expect(calls).toBe(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
