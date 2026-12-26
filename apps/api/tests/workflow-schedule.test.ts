import { describe, expect, it } from 'vitest'
import {
  describeScheduleConfig,
  isScheduleDue,
  parseScheduleConfig,
} from '../src/services/workflow-schedule.js'

describe('workflow schedule config', () => {
  it('固定间隔：首次立即到点，之后按间隔判重', () => {
    const now = new Date(2026, 11, 26, 10, 0, 0)
    expect(isScheduleDue({ intervalMinutes: 30 }, now, null)).toBe(true)
    expect(isScheduleDue({ intervalMinutes: 30 }, now, new Date(now.getTime() - 10 * 60_000))).toBe(
      false,
    )
    expect(isScheduleDue({ everyMinutes: 5 }, now, new Date(now.getTime() - 6 * 60_000))).toBe(true)
    expect(parseScheduleConfig({ minutes: 0 })).toBeNull()
  })

  it('五段 cron：按工作日九点命中，同一分钟不重复触发', () => {
    const mondayNine = new Date(2026, 11, 28, 9, 0, 30)
    expect(isScheduleDue({ cron: '0 9 * * 1-5' }, mondayNine, null)).toBe(true)
    expect(isScheduleDue({ cron: '0 9 * * 1-5' }, new Date(2026, 11, 28, 9, 1, 0), null)).toBe(
      false,
    )
    expect(
      isScheduleDue({ cron: '0 9 * * 1-5' }, mondayNine, new Date(2026, 11, 28, 9, 0, 5)),
    ).toBe(false)
    expect(isScheduleDue({ cron: '0 9 * * 1-5' }, new Date(2026, 11, 27, 9, 0, 0), null)).toBe(
      false,
    )
    expect(isScheduleDue({ cron: '*/15 * * * *' }, new Date(2026, 11, 28, 9, 45, 0), null)).toBe(
      true,
    )
    expect(isScheduleDue({ cron: '0 9 1 * 1' }, new Date(2026, 11, 28, 9, 0, 0), null)).toBe(true)
  })

  it('每日/每周定点：支持 hour/minute/time 与 dayOfWeek', () => {
    const nine = new Date(2026, 11, 28, 9, 0, 0)
    const nineFive = new Date(2026, 11, 28, 9, 5, 0)
    expect(isScheduleDue({ hour: 9, minute: 0 }, nine, null)).toBe(true)
    expect(isScheduleDue({ hour: 9, minute: 0 }, nine, new Date(2026, 11, 28, 9, 0, 1))).toBe(false)
    expect(isScheduleDue({ time: '09:05' }, nineFive, null)).toBe(true)
    const monday = new Date(2026, 11, 28, 9, 0, 0)
    expect(isScheduleDue({ hour: 9, minute: 0, dayOfWeek: 1 }, monday, null)).toBe(true)
    expect(isScheduleDue({ hour: 9, minute: 0, dayOfWeek: 2 }, monday, null)).toBe(false)
  })

  it('单次时间点：到点前不触发，到点后只触发一次', () => {
    const at = new Date(2026, 11, 31, 10, 0, 0)
    expect(isScheduleDue({ at: at.toISOString() }, new Date(at.getTime() - 60_000), null)).toBe(
      false,
    )
    expect(isScheduleDue({ at: at.toISOString() }, at, null)).toBe(true)
    expect(isScheduleDue({ at: at.toISOString() }, new Date(at.getTime() + 60_000), at)).toBe(false)
  })

  it('未配置或非法规则一律不触发，避免空配置每个周期重复执行', () => {
    const now = new Date(2026, 11, 28, 9, 0, 0)
    expect(isScheduleDue({}, now, null)).toBe(false)
    expect(isScheduleDue(null, now, null)).toBe(false)
    expect(isScheduleDue({ cron: 'bad cron' }, now, null)).toBe(false)
    expect(isScheduleDue({ hour: 25 }, now, null)).toBe(false)
    expect(isScheduleDue({ at: 'not-a-date' }, now, null)).toBe(false)
    expect(describeScheduleConfig({ intervalMinutes: 15 })).toContain('15')
  })
})
