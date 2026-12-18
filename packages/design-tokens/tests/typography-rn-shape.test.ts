// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `rnType` 的形状锁(2026-11-28 H5 实拍回归)。
 *
 * 事故:旧 `rnType = TYPE_STEPS` 把内部表键 `{ size, lineHeight, weight }` 原样 spread 进
 * RN Text style,H5 内联样式落成 `size:14px`(非法 CSS),浏览器整条丢弃 ⇒ 全屏文字退回
 * 根字号 20.8px,字号层级全平。此文件锁住三件事:
 *   1. 可 spread 的键必须只有 fontSize / lineHeight / fontWeight;
 *   2. `.size` 只读别名仍可读(大量屏按 `rnType.body.size` 取值,不能断);
 *   3. `.size` 不可枚举,不会再混进 spread。
 */
import { describe, expect, it } from 'vitest'

import { GLYPH_BOX_SIZES, TYPE_STEPS, rnType, rnTypeFor } from '../src/index'

describe('rnType 形状', () => {
  it('每档 spread 后只剩三个 RN style 键', () => {
    for (const [step, value] of Object.entries(TYPE_STEPS)) {
      const spread = { ...rnType[step as keyof typeof rnType] }
      expect(Object.keys(spread).sort()).toEqual(['fontSize', 'fontWeight', 'lineHeight'])
      expect(spread).toEqual({
        fontSize: value.size,
        lineHeight: value.lineHeight,
        fontWeight: value.weight,
      })
    }
  })

  it('.size 只读别名仍可读且不参与 spread', () => {
    expect(rnType.body.size).toBe(14)
    expect(rnType.title.size).toBe(16)
    expect(Object.keys(rnType.body)).not.toContain('size')
    expect(Object.keys(rnType.body)).not.toContain('weight')
  })

  it('rnTypeFor 同样只产出 RN style 键', () => {
    const spread = { ...rnTypeFor.pageTitle }
    expect(spread).toEqual({ fontSize: 24, lineHeight: 32, fontWeight: 700 })
  })

  it('字形盒档位是独立表,数值固定且全部为正整数', () => {
    expect(GLYPH_BOX_SIZES).toEqual({
      xs: 22,
      sm: 26,
      md: 32,
      lg: 36,
      xl: 40,
      '2xl': 48,
      '3xl': 56,
      '4xl': 60,
      hero: 64,
      decorSm: 120,
      decorLg: 160,
    })
    for (const size of Object.values(GLYPH_BOX_SIZES)) {
      expect(Number.isInteger(size)).toBe(true)
      expect(size).toBeGreaterThan(0)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
