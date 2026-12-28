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
import * as fadeSpec from '../bottom-fade-spec'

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

  it('顶/底栏四周遮罩复用现成边缘渐变:只认 buildEdgeFadeStops(100%→0 / 0→100),不再产柔光停点', () => {
    // 2026-12-18 李总「现成的左侧侧边栏上下都有渐变遮罩啊」:顶/底栏遮罩与侧边栏同一份停点。
    // 顶栏:边缘(页头底边)实底 → 内侧透明;底栏:内侧透明 → 胶囊顶沿实底。
    expect(buildEdgeFadeStops('top')).toEqual([
      { offsetPct: 0, opacity: 1 },
      { offsetPct: 100, opacity: 0 },
    ])
    expect(buildEdgeFadeStops('bottom')).toEqual([
      { offsetPct: 0, opacity: 0 },
      { offsetPct: 100, opacity: 1 },
    ])
    // 共享表只保留 2026-12-19 李总定档的底栏胶囊透明区真背景模糊半径；柔光/其它模糊参数不得回潮
    expect(
      Object.keys(fadeSpec).filter(
        (k) => /HALO|BLUR|Soft/i.test(k) && k !== 'BOTTOM_BAR_BLUR_RADIUS_DP',
      ),
    ).toEqual([])
    expect(fadeSpec.BOTTOM_BAR_BLUR_RADIUS_DP).toBe(6)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
