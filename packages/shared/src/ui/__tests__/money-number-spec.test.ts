// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  MONEY_NUMBER_SPEC,
  moneyNumberCanRollDigitByDigit,
  moneyNumberEaseOutCubic,
  moneyNumberFormatMoney,
  moneyNumberFormatMoneyCount,
  moneyNumberFormatPoints,
  moneyNumberFormatPointsCount,
  moneyNumberFormatYuan,
  moneyNumberFormatYuanCount,
  moneyNumberHighlightEnabled,
  moneyNumberRollSequence,
} from '../money-number-spec'

describe('money-number-spec (金额数字动效单一真相源)', () => {
  it('locks the approved plan A timings', () => {
    expect(MONEY_NUMBER_SPEC).toEqual({
      enterMs: 800,
      rollMs: 600,
      highlightInMs: 220,
      highlightOutMs: 380,
    })
  })

  it('allows gold highlight only for money semantics', () => {
    expect(moneyNumberHighlightEnabled('money')).toBe(true)
    expect(moneyNumberHighlightEnabled('neutral')).toBe(false)
  })

  it('eases monotonically from 0 to 1', () => {
    expect(moneyNumberEaseOutCubic(-1)).toBe(0)
    expect(moneyNumberEaseOutCubic(0)).toBe(0)
    expect(moneyNumberEaseOutCubic(0.5)).toBeGreaterThan(0.5)
    expect(moneyNumberEaseOutCubic(1)).toBe(1)
    expect(moneyNumberEaseOutCubic(2)).toBe(1)
  })

  it('rolls digits cyclically in the direction of the amount change', () => {
    expect(moneyNumberRollSequence(8, 2, 1)).toEqual([8, 9, 0, 1, 2])
    expect(moneyNumberRollSequence(0, 8, -1)).toEqual([0, 9, 8])
  })

  it('formats money/points identically across RN and Web', () => {
    expect(moneyNumberFormatMoney(123456)).toBe('¥1234.56')
    expect(moneyNumberFormatMoney(undefined)).toBe('—')
    expect(moneyNumberFormatMoney(1200, { currency: false })).toBe('12.00')
    expect(moneyNumberFormatMoneyCount(1234.6)).toBe('¥12.35')
    expect(moneyNumberFormatMoneyCount(1234.6, { currency: false })).toBe('12.35')
    expect(moneyNumberFormatPoints(520)).toBe('520')
    expect(moneyNumberFormatPoints(undefined, { empty: '-' })).toBe('-')
    expect(moneyNumberFormatPoints(520, { unit: '智汇值' })).toBe('520 智汇值')
    expect(moneyNumberFormatPointsCount(520, { unit: '智汇值' })).toBe('520 智汇值')
    expect(moneyNumberFormatYuan(1234.5)).toBe('1234.50')
    expect(moneyNumberFormatYuanCount(1234.56)).toBe('1234.56')
    expect(moneyNumberFormatYuan(Number.NaN)).toBe('—')
  })

  it('only allows digit-by-digit rolling for same-shaped strings', () => {
    expect(moneyNumberCanRollDigitByDigit('50.1万', '58.6万')).toBe(true)
    expect(moneyNumberCanRollDigitByDigit('9.9万', '10.0万')).toBe(false)
    expect(moneyNumberCanRollDigitByDigit('50.1万', '50.1')).toBe(false)
    expect(moneyNumberCanRollDigitByDigit('—', '50.1万')).toBe(false)
  })
})