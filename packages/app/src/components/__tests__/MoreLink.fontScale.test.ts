// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Q2-A3 200% 字号锁：系统字号放到 200% 时，手动缩放通道不得再被 1.4 上限截断。
 * 只量纯取值，不依赖 RN 布局；视觉裁切由后续真机 200% 巡检补。
 */
import { describe, expect, it } from 'vitest'
import { fontMultiplierFor } from '../MoreLink'

describe('MoreLink font scale', () => {
  it('200% 系统字号必须原样放大到 2.0', () => {
    expect(fontMultiplierFor(2)).toBe(2)
  })

  it('超过 200% 才封顶，防止极端字号撑破布局', () => {
    expect(fontMultiplierFor(3)).toBe(2)
  })

  it('1.0–2.0 之间按原倍率放大，不再压回 1.4', () => {
    expect(fontMultiplierFor(1.5)).toBe(1.5)
    expect(fontMultiplierFor(1.8)).toBe(1.8)
  })

  it('非法/非正倍率退回 1，不产生负字号或 NaN', () => {
    expect(fontMultiplierFor(1)).toBe(1)
    expect(fontMultiplierFor(0)).toBe(1)
    expect(fontMultiplierFor(Number.NaN)).toBe(1)
  })
})
