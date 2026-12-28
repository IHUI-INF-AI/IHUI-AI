import { describe, expect, it } from 'vitest'

import { isFutureTodoDateTime, suggestTodoDateTime } from '../meeting-minutes-todo'

// 2026-12-26 周六 10:30（本地时间）
const NOW = new Date(2026, 11, 26, 10, 30)

describe('meeting-minutes-todo', () => {
  it('明确日期按当天 09:00 预填，带时刻则保留时刻', () => {
    expect(suggestTodoDateTime('2026-12-31', NOW)).toBe('2026-12-31T09:00')
    expect(suggestTodoDateTime('2027年1月5日 15:30', NOW)).toBe('2027-01-05T15:30')
    expect(suggestTodoDateTime('12月31日', NOW)).toBe('2026-12-31T09:00')
    expect(suggestTodoDateTime('12月31日下午', NOW)).toBe('2026-12-31T18:00')
  })

  it('今天、明天、周几等相对截止时间按当前日期换算', () => {
    expect(suggestTodoDateTime('明天', NOW)).toBe('2026-12-27T09:00')
    expect(suggestTodoDateTime('后天', NOW)).toBe('2026-12-28T09:00')
    expect(suggestTodoDateTime('今晚', NOW)).toBe('2026-12-26T18:00')
    expect(suggestTodoDateTime('周四', NOW)).toBe('2026-12-31T09:00')
    expect(suggestTodoDateTime('月底', NOW)).toBe('2026-12-31T09:00')
  })

  it('未确定、无法识别或已经过去的时间回落到明天 09:00', () => {
    expect(suggestTodoDateTime('未确定', NOW)).toBe('2026-12-27T09:00')
    expect(suggestTodoDateTime('', NOW)).toBe('2026-12-27T09:00')
    expect(suggestTodoDateTime('回头再说', NOW)).toBe('2026-12-27T09:00')
    expect(suggestTodoDateTime('2026-12-20', NOW)).toBe('2026-12-27T09:00')
    // 今天 09:00 已经过去，不能预填一个建不出来的提醒
    expect(suggestTodoDateTime('今天', NOW)).toBe('2026-12-27T09:00')
  })

  it('确认前校验提醒时间必须在未来', () => {
    expect(isFutureTodoDateTime('2026-12-26T10:31', NOW.getTime())).toBe(true)
    expect(isFutureTodoDateTime('2026-12-26T10:30', NOW.getTime())).toBe(false)
    expect(isFutureTodoDateTime('', NOW.getTime())).toBe(false)
    expect(isFutureTodoDateTime('not-a-date', NOW.getTime())).toBe(false)
  })
})
