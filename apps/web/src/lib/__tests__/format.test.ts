// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  createCurrencyFormatter,
  createNumberFormatter,
  formatBytes,
  formatDate,
  formatDateTime,
  formatDateTimeFields,
  formatDateTimeLocalInput,
  formatDateTimeWithSeconds,
  formatClockTime,
  formatDurationMinute,
  formatMonthDayDash,
  formatMonthDayTimeDash,
  formatMonthDayTime,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPercentValue,
  formatRelativeTime,
} from '../format'

describe('formatNumber', () => {
  it('空值与非法值统一占位', () => {
    expect(formatNumber(null)).toBe('—')
    expect(formatNumber(undefined)).toBe('—')
    expect(formatNumber('')).toBe('—')
    expect(formatNumber('abc')).toBe('—')
    expect(formatNumber(Number.NaN)).toBe('—')
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—')
  })

  it('支持自定义空值占位', () => {
    expect(formatNumber(null, { empty: '-' })).toBe('-')
  })

  it('默认最多两位小数并带千分位', () => {
    expect(formatNumber(1234.5)).toBe('1,234.5')
    expect(formatNumber(1234.567)).toBe('1,234.57')
    expect(formatNumber(0)).toBe('0')
  })
})

describe('formatMoney', () => {
  it('默认人民币两位小数', () => {
    expect(formatMoney(1234.5)).toContain('1,234.50')
  })

  it('可关闭千分位复刻旧写法', () => {
    expect(formatMoney(1234.5, { group: false })).toBe('¥1234.50')
  })

  it('空值占位', () => {
    expect(formatMoney(null)).toBe('—')
  })
})

describe('createCurrencyFormatter', () => {
  it('默认按人民币格式化金额，输出与 formatMoney 一致', () => {
    const fmt = createCurrencyFormatter()
    expect(fmt.format(1234.5)).toBe(formatMoney(1234.5))
  })

  it('支持传入语言与币种', () => {
    const fmt = createCurrencyFormatter('en-US', 'USD')
    expect(fmt.format(12.5)).toBe('$12.50')
  })
})

describe('formatPercent', () => {
  it('比例转百分比', () => {
    expect(formatPercent(0.1234)).toBe('12.3%')
  })

  it('已是百分数时按 percent 输入', () => {
    expect(formatPercent(95.23, { input: 'percent', digits: 2 })).toBe('95.23%')
  })

  it('formatPercentValue 直接补百分号', () => {
    expect(formatPercentValue(95.23)).toBe('95.23%')
    expect(formatPercentValue(95.2, { digits: 1 })).toBe('95.2%')
    expect(formatPercentValue(null)).toBe('—')
  })
})

describe('formatBytes', () => {
  it('按 1024 进位并保留一位小数', () => {
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1024 * 1024)).toBe('1 MB')
    expect(formatBytes(0)).toBe('0 B')
  })

  it('可关闭数字与单位间的空格', () => {
    expect(formatBytes(1536, { space: false })).toBe('1.5KB')
  })

  it('空值占位', () => {
    expect(formatBytes(null)).toBe('—')
    expect(formatBytes(-1)).toBe('—')
  })
})

describe('formatDate / formatDateTime', () => {
  it('输出可读日期', () => {
    expect(formatDate('2026-12-11')).toContain('2026')
  })

  it('非法日期返回占位', () => {
    expect(formatDateTime('not-a-date')).toBe('—')
    expect(formatDate(null)).toBe('—')
  })
})

describe('formatRelativeTime', () => {
  it('按分钟/天输出相对时间', () => {
    const now = new Date('2026-12-11T12:00:00+08:00')
    expect(formatRelativeTime(new Date('2026-12-11T11:57:00+08:00'), { now })).toContain('3')
    expect(formatRelativeTime(new Date('2026-12-13T12:00:00+08:00'), { now })).toBe('后天')
  })
})

describe('formatDurationMinute', () => {
  it('按毫秒/秒/分钟三档输出', () => {
    expect(formatDurationMinute(850)).toBe('850ms')
    expect(formatDurationMinute(1500)).toBe('1.5s')
    expect(formatDurationMinute(90_000)).toBe('1.5min')
  })
})

describe('formatDateTimeFields / formatMonthDayTime', () => {
  const stamp = '2026-12-19T12:36:00Z'

  it('按字段输出并透传时区与小时制', () => {
    expect(
      formatDateTimeFields(
        stamp,
        { hour: '2-digit', minute: '2-digit', second: '2-digit' },
        { timeZone: 'Asia/Shanghai', hour12: false },
      ),
    ).toBe('20:36:00')
    expect(formatMonthDayTime(stamp, { timeZone: 'Asia/Shanghai' })).toBe('12/19 20:36')
  })

  it('非法日期返回调用方指定占位', () => {
    expect(formatMonthDayTime('not-a-date')).toBe('')
    expect(formatMonthDayTime(null, { empty: '-' })).toBe('-')
    expect(formatDateTimeFields('bad', { year: 'numeric' }, { empty: '原值' })).toBe('原值')
  })

  it('locale 传 null 时沿用运行环境默认语言', () => {
    const fields = { hour: '2-digit', minute: '2-digit' } as const
    expect(formatDateTimeFields(stamp, fields, { locale: null })).toBe(
      new Intl.DateTimeFormat(undefined, fields).format(new Date(stamp)),
    )
    const date = new Date(stamp)
    expect(formatDateTime(date, { dateStyle: 'short', timeStyle: 'short', locale: null })).toBe(
      new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(date),
    )
  })

  it('datetime-local 本地值补齐两位，空值或非法日期返回空串', () => {
    const local = new Date(2026, 0, 2, 3, 4, 5)
    expect(formatDateTimeLocalInput(local)).toBe('2026-01-02T03:04')
    expect(formatDateTimeLocalInput(null)).toBe('')
    expect(formatDateTimeLocalInput('not-a-date')).toBe('')
  })

  it('完整日期时间输出到秒，非法日期返回空串', () => {
    expect(
      formatDateTimeWithSeconds('2026-12-19T12:36:05Z', {
        timeZone: 'Asia/Shanghai',
        locale: 'zh-CN',
      }),
    ).toBe('2026/12/19 20:36:05')
    expect(formatDateTimeWithSeconds('not-a-date')).toBe('')
  })

  it('横线日期与复用时钟格式输出两位数字，非法日期返回空串', () => {
    const local = new Date(2026, 0, 2, 3, 4, 5)
    expect(formatMonthDayDash(local)).toBe('01-02')
    expect(formatMonthDayTimeDash(local)).toBe('01-02 03:04')
    expect(formatClockTime(local)).toBe('03:04')
    expect(formatMonthDayDash('not-a-date')).toBe('')
    expect(formatMonthDayTimeDash('not-a-date')).toBe('')
    expect(formatClockTime('not-a-date')).toBe('')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('createNumberFormatter', () => {
  it('保留原生最多三位小数与千分位行为', () => {
    expect(createNumberFormatter('zh-CN').format(1234.5678)).toBe('1,234.568')
    expect(createNumberFormatter('zh-CN').format(12)).toBe('12')
  })

  it('透传自定义选项与空语言', () => {
    expect(createNumberFormatter('zh-CN', { maximumFractionDigits: 1 }).format(12.34)).toBe('12.3')
    expect(createNumberFormatter(null, { style: 'percent' }).format(0.5)).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.5),
    )
  })
})
