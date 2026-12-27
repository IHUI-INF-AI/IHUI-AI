// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浮层水平对齐(2026-12-15 立)
 *
 * 用户定档:按钮触发的浮层默认在按钮正上方居中,只有靠近视口左右边缘时
 * 才由 clamp 自动平移。这里钉住默认 center,防止以后又把默认改回 end。
 */
import { beforeEach, describe, expect, it } from 'vitest'

import { computePortalPanelCoords } from '../portal-panel-position'

const trigger = { top: 100, bottom: 140, left: 400, right: 500, width: 100, height: 40 }
const panel = { width: 300, height: 200 }

describe('computePortalPanelCoords 水平对齐', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 960 })
  })

  it('不传 align 时默认把面板中心对准触发器中心', () => {
    const coords = computePortalPanelCoords(trigger, panel, { side: 'bottom' })
    expect(coords?.left).toBe(300)
  })

  it('显式 start 时左缘对齐', () => {
    const coords = computePortalPanelCoords(trigger, panel, { side: 'bottom', align: 'start' })
    expect(coords?.left).toBe(400)
  })

  it('显式 end 时右缘对齐', () => {
    const coords = computePortalPanelCoords(trigger, panel, { side: 'bottom', align: 'end' })
    expect(coords?.left).toBe(200)
  })

  it('靠近左边缘时 center 也会被 clamp 到安全边距', () => {
    const coords = computePortalPanelCoords({ ...trigger, left: 10, right: 110 }, panel, {
      side: 'bottom',
    })
    expect(coords?.left).toBe(8)
  })

  it('靠近右边缘时 center 也会被 clamp 到安全边距', () => {
    const coords = computePortalPanelCoords({ ...trigger, left: 1200, right: 1300 }, panel, {
      side: 'bottom',
    })
    expect(coords?.left).toBe(972)
  })

  it('下方空间不足时压进下方可用空间，不向上盖住触发按钮', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 667 })
    const triggerNearBottom = {
      top: 221,
      bottom: 253,
      left: 345,
      right: 476.6,
      width: 131.6,
      height: 32,
    }
    const coords = computePortalPanelCoords(triggerNearBottom, { width: 620, height: 421.2 }, {
      side: 'bottom',
      align: 'end',
      gap: 8,
    })
    expect(coords?.top).toBe(261)
    expect(coords?.maxHeight).toBe(398)
    expect((coords?.top ?? 0) + (coords?.maxHeight ?? 0)).toBeLessThanOrEqual(659)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
