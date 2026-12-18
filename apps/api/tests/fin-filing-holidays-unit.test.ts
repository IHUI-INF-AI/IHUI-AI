// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  HOLIDAY_YEARS,
  addDays,
  holidayTableRegistered,
  isMakeupWorkday,
  isOffDay,
  isWorkday,
  postponeToWorkday,
  weekdayOf,
} from '../src/services/fin-accounting/filing-holidays.js'
import { dueDateOfPostponed } from '../src/services/fin-accounting/tax-period.js'

/**
 * 申报日历 · 节假日顺延单测(2026-12-08 立)。
 *
 * 判据全部来自国务院办公厅通知原文:
 *   2026 国办发明电〔2025〕7号;2027 国办发明电〔2026〕10号。
 * 只测纯函数,不连库。
 */

describe('节假日数据自检', () => {
  it('同一日期不能既放假又调休上班', () => {
    for (const spec of HOLIDAY_YEARS) {
      for (const [from, to] of spec.offRanges) {
        let cursor = from
        while (cursor <= to) {
          expect(isMakeupWorkday(cursor), `${cursor} 同时是放假日与调休上班日`).toBe(false)
          cursor = addDays(cursor, 1)
        }
      }
    }
  })

  it('放假日与调休日都能被识别', () => {
    expect(isOffDay('2026-02-15')).toBe(true)
    expect(isOffDay('2026-02-24')).toBe(false)
    expect(isMakeupWorkday('2026-02-14')).toBe(true)
    expect(isMakeupWorkday('2026-02-28')).toBe(true)
    expect(isMakeupWorkday('2026-02-15')).toBe(false)
  })

  it('2026/2027 已登记,2028 未登记', () => {
    expect(holidayTableRegistered(2026)).toBe(true)
    expect(holidayTableRegistered(2027)).toBe(true)
    expect(holidayTableRegistered(2028)).toBe(false)
  })
})

describe('isWorkday:工作日判定', () => {
  it('普通周三上班、普通周六休息', () => {
    expect(weekdayOf('2026-04-15')).toBe(3)
    expect(isWorkday('2026-04-15')).toBe(true)
    expect(weekdayOf('2026-08-15')).toBe(6)
    expect(isWorkday('2026-08-15')).toBe(false)
  })

  it('调休上班日即使是周末也算工作日', () => {
    expect(weekdayOf('2026-01-04')).toBe(0)
    expect(isWorkday('2026-01-04')).toBe(true)
    expect(weekdayOf('2026-02-14')).toBe(6)
    expect(isWorkday('2026-02-14')).toBe(true)
  })

  it('法定节假日即使落在工作日也休息', () => {
    // 2026-10-05 是周一,但属国庆假期
    expect(weekdayOf('2026-10-05')).toBe(1)
    expect(isWorkday('2026-10-05')).toBe(false)
  })
})

describe('postponeToWorkday:顺延', () => {
  it('本身是工作日不顺延', () => {
    const r = postponeToWorkday('2026-04-15')
    expect(r).toMatchObject({ date: '2026-04-15', shiftedDays: 0, reason: null })
  })

  it('周六顺延到周一', () => {
    const r = postponeToWorkday('2026-08-15')
    expect(r.date).toBe('2026-08-17')
    expect(r.shiftedDays).toBe(2)
    expect(r.reason).toBe('weekend')
  })

  it('春节假期(2/15-2/23)顺延到 2/24', () => {
    const r = postponeToWorkday('2026-02-15')
    expect(r.date).toBe('2026-02-24')
    expect(r.shiftedDays).toBe(9)
    expect(r.reason).toBe('holiday')
  })

  it('2027 春节 2/5-2/13,顺延日 2/14 是调休上班日,即止', () => {
    const r = postponeToWorkday('2027-02-05')
    expect(r.date).toBe('2027-02-14')
    expect(r.shiftedDays).toBe(9)
    expect(isMakeupWorkday('2027-02-14')).toBe(true)
  })

  it('国庆 10/1-10/7 顺延到 10/8', () => {
    const r = postponeToWorkday('2026-10-01')
    expect(r.date).toBe('2026-10-08')
    expect(r.reason).toBe('holiday')
  })

  it('未登记年度只按周末顺延,并如实标注', () => {
    const r = postponeToWorkday('2028-07-15')
    expect(r.date).toBe('2028-07-17')
    expect(r.shiftedDays).toBe(2)
    expect(r.holidayTableRegistered).toBe(false)
  })

  it('非法日期抛错而不是静默返回', () => {
    expect(() => postponeToWorkday('2026-02-30')).toThrow()
    expect(() => postponeToWorkday('2026-2-3')).toThrow()
  })
})

describe('dueDateOfPostponed:申报截止日', () => {
  it('2026-01 增值税月报:自然截止 2/15,顺延到 2/24', () => {
    const r = dueDateOfPostponed('2026-01', 15, 1)
    expect(r.nominal).toBe('2026-02-15')
    expect(r.date).toBe('2026-02-24')
    expect(r.shiftedDays).toBe(9)
    expect(r.holidayTableRegistered).toBe(true)
  })

  it('2026-06 月报:7/15 是工作日,不顺延', () => {
    const r = dueDateOfPostponed('2026-06', 15, 1)
    expect(r).toMatchObject({ nominal: '2026-07-15', date: '2026-07-15', shiftedDays: 0 })
  })

  it('季度 Q4 跨年后同样按工作日顺延', () => {
    const r = dueDateOfPostponed('2026-Q4', 15, 1)
    expect(r.nominal).toBe('2027-01-15')
    expect(r.date).toBe('2027-01-15')
  })

  it('年度汇算 5/31 落在周末时顺延', () => {
    // 2027-05-31 是周一;2025 年度汇算在 2026-05-31(周日)→ 6/1
    const r = dueDateOfPostponed('2025', 31, 5)
    expect(r.nominal).toBe('2026-05-31')
    expect(r.date).toBe('2026-06-01')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
