// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  EDGE_FADE_HEIGHT_PX,
  CAPSULE_FADE_HEIGHT_PX,
  CAPSULE_FADE_CLEAR_UNTIL,
  CAPSULE_FADE_MID_AT,
  CAPSULE_FADE_MID_OPACITY,
  buildEdgeFadeStops,
  buildCapsuleFadeStops,
} from '../bottom-fade-spec'

describe('bottom-fade-spec(移动双端 BottomFadeMask 的几何单一源)', () => {
  it('常量与抽取前逐值相同(视觉零变化的前提)', () => {
    expect(EDGE_FADE_HEIGHT_PX).toBe(24)
    expect(CAPSULE_FADE_HEIGHT_PX).toBe(90)
    expect(CAPSULE_FADE_CLEAR_UNTIL).toBe(0.22)
    expect(CAPSULE_FADE_MID_AT).toBe(0.55)
    expect(CAPSULE_FADE_MID_OPACITY).toBe(0.7)
  })

  it('边缘渐变:bottom 是「内侧透明 → 边缘实底」,top 反向', () => {
    expect(buildEdgeFadeStops('bottom')).toEqual([
      { offsetPct: 0, opacity: 0 },
      { offsetPct: 100, opacity: 1 },
    ])
    expect(buildEdgeFadeStops('top')).toEqual([
      { offsetPct: 0, opacity: 1 },
      { offsetPct: 100, opacity: 0 },
    ])
  })

  it('胶囊形态五停点:按总高折算百分比,与抽取前 stop(px)=px/total*100 逐值相同', () => {
    const stops = buildCapsuleFadeStops(90, 30) // total = 120
    expect(stops).toHaveLength(5)
    // 0% 透明
    expect(stops[0]).toEqual({ offsetPct: 0, opacity: 0 })
    // 22% 处仍完全透明
    expect(stops[1]).toEqual({
      offsetPct: Number((((90 * 0.22) / 120) * 100).toFixed(4)),
      opacity: 0,
    })
    // 55% 处 0.7
    expect(stops[2]!.offsetPct).toBeCloseTo(41.25, 4)
    expect(stops[2]!.opacity).toBe(0.7)
    // 渐变段底边(胶囊顶沿)实底
    expect(stops[3]!.offsetPct).toBe(75)
    expect(stops[3]!.opacity).toBe(1)
    // 一路铺到屏幕底仍实底
    expect(stops[4]).toEqual({ offsetPct: 100, opacity: 1 })
  })

  it('总高为 0 时产出单停点,不产生 NaN', () => {
    const stops = buildCapsuleFadeStops(0, 0)
    expect(stops).toHaveLength(1)
    expect(stops[0]).toEqual({ offsetPct: 0, opacity: 0 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
