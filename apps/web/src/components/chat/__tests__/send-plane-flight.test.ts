// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 纸飞机飞向用户气泡的曲线几何单测（纯函数，不依赖 DOM）。
import { describe, expect, it } from 'vitest'
import { buildSendPlaneCurve, sampleSendPlaneCurve } from '../send-plane-flight'

describe('send-plane-flight 几何', () => {
  it('从发送键中心出发，准确落点用户气泡中心并淡出', () => {
    const from = { x: 640, y: 900 }
    const to = { x: 360, y: 620 }
    const curve = buildSendPlaneCurve(from, to)
    const start = sampleSendPlaneCurve(curve, 0)
    const peak = sampleSendPlaneCurve(curve, 0.22)
    const apex = sampleSendPlaneCurve(curve, 0.4)
    const end = sampleSendPlaneCurve(curve, 1)

    expect(start.x).toBeCloseTo(from.x, 5)
    expect(start.y).toBeCloseTo(from.y, 5)
    expect(end.x).toBeCloseTo(to.x, 5)
    expect(end.y).toBeCloseTo(to.y, 5)
    expect(end.opacity).toBe(0)
    expect(end.scale).toBeLessThan(0.8)
    expect(peak.scale).toBeGreaterThan(1.1)
    expect(apex.y).toBeLessThan(Math.min(from.y, to.y))
  })

  it('气泡在左上方时弧线向右上外抛，不贴着直线滑行', () => {
    const from = { x: 640, y: 900 }
    const to = { x: 360, y: 620 }
    const curve = buildSendPlaneCurve(from, to)
    const lineMidX = (from.x + to.x) / 2
    expect(curve.control.x).toBeGreaterThan(lineMidX)
    expect(curve.control.y).toBeLessThan(Math.min(from.y, to.y))
  })

  it('气泡在右上方时弧线向左上外抛', () => {
    const from = { x: 360, y: 900 }
    const to = { x: 640, y: 620 }
    const curve = buildSendPlaneCurve(from, to)
    const lineMidX = (from.x + to.x) / 2
    expect(curve.control.x).toBeLessThan(lineMidX)
  })
})