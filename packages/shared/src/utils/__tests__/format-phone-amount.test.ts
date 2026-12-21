// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  formatAmount,
  formatPhone,
  formatPrice,
  formatPriceGrouped,
  formatZhihui,
  formatZhihuiSigned,
} from '../format'

describe('XUI-036 formatPhone:先归一化再脱敏', () => {
  it('+86 前缀不再整串透出', () => {
    expect(formatPhone('+8613812345678')).toBe('138****5678')
  })

  it('空格/短横线分隔写法同样脱敏', () => {
    expect(formatPhone('+86 138-1234-5678')).toBe('138****5678')
    expect(formatPhone('138 1234 5678')).toBe('138****5678')
  })

  it('纯 11 位仍按原口径(阴性对照)', () => {
    expect(formatPhone('13812345678')).toBe('138****5678')
  })

  it('非 11 位不误伤,保持原串', () => {
    expect(formatPhone('12345')).toBe('12345')
    expect(formatPhone('')).toBe('')
  })
})

describe('XUI-036 formatAmount:空串不是 0', () => {
  it('空串/空白 ⇒ fallback(不再显示 0.00)', () => {
    expect(formatAmount('')).toBe('—')
    expect(formatAmount('   ')).toBe('—')
  })

  it('undefined/null ⇒ fallback;数字 0 仍显示 0.00(阴性对照)', () => {
    expect(formatAmount(undefined)).toBe('—')
    expect(formatAmount(null)).toBe('—')
    expect(formatAmount(0)).toBe('0.00')
    expect(formatAmount('0')).toBe('0.00')
  })

  it('普通金额保持千分位两位小数', () => {
    expect(formatAmount(1234.5)).toBe('1,234.50')
  })
})

describe('formatPriceGrouped:分转元的千分位出口(守门 R15 补漏)', () => {
  it('整数分 ⇒ 元 + 千分位 + 两位小数', () => {
    expect(formatPriceGrouped(123456)).toBe('1,234.56')
    expect(formatPriceGrouped(1200)).toBe('12.00')
  })

  it('不足一元仍补两位小数(与 formatPrice 同口径)', () => {
    expect(formatPriceGrouped(5)).toBe('0.05')
    expect(formatPriceGrouped(0)).toBe('0.00')
  })

  it('非有限数不把 NaN/Infinity 甩给用户', () => {
    expect(formatPriceGrouped(Number.NaN)).toBe('0.00')
    expect(formatPriceGrouped(Number.POSITIVE_INFINITY)).toBe('0.00')
  })

  it('与 formatPrice 的区别只在千分位(阴性对照:不带逗号的档不能串味)', () => {
    expect(formatPrice(123456)).toBe('1234.56')
    expect(formatPriceGrouped(123456)).toBe('1,234.56')
    // 三位以内两者同形
    expect(formatPrice(9999)).toBe(formatPriceGrouped(9999))
  })
})

describe('formatZhihui:智汇值账内整数,展示不补小数', () => {
  it('余额/流水直接显示整数,不再带 .00', () => {
    expect(formatZhihui(500991)).toBe('500991')
    expect(formatZhihui(0)).toBe('0')
    expect(formatZhihui(98)).toBe('98')
    expect(formatZhihuiSigned(100)).toBe('+100')
    expect(formatZhihuiSigned(-2)).toBe('-2')
    expect(formatZhihuiSigned(0)).toBe('+0')
  })

  it('空值与非有限数回落 0,不把 NaN 甩给用户', () => {
    expect(formatZhihui(undefined)).toBe('0')
    expect(formatZhihui(null)).toBe('0')
    expect(formatZhihui(Number.NaN)).toBe('0')
    expect(formatZhihuiSigned(Number.POSITIVE_INFINITY)).toBe('+0')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
