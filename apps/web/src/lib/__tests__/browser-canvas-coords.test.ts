// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { clientToBrowserDeviceCoords } from '../browser-canvas-coords'

describe('clientToBrowserDeviceCoords(CDP 浏览器画布坐标换算)', () => {
  const base = { left: 600, top: 80, width: 800, height: 600, deviceWidth: 800, deviceHeight: 600 }

  it('画布不在屏幕原点:鼠标视口坐标要减去画布左上角(原实现直接用 clientX 会整体右/下偏)', () => {
    expect(clientToBrowserDeviceCoords(600, 80, base)).toEqual({ x: 0, y: 0 })
    expect(clientToBrowserDeviceCoords(900, 380, base)).toEqual({ x: 300, y: 300 })
  })

  it('画布显示尺寸与内部分辨率不同:按比例换算', () => {
    const m = { ...base, width: 400, height: 300 }
    expect(clientToBrowserDeviceCoords(600 + 200, 80 + 150, m)).toEqual({ x: 400, y: 300 })
  })

  it('object-cover 居中裁剪:多出的上下/左右边缘要扣掉偏移', () => {
    // 设备 800x600(4:3) 放进 400x500(4:5) 容器 → scale=max(0.5, 0.8333)=0.8333,高度盖满、左右居中
    // 实际上下不裁:800*0.8333=666.7 > 400 → 左右各裁 (666.7-400)/2 = 133.3
    const m = { left: 0, top: 0, width: 400, height: 500, deviceWidth: 800, deviceHeight: 600 }
    const center = clientToBrowserDeviceCoords(200, 250, m)
    expect(center.x).toBeGreaterThanOrEqual(398)
    expect(center.x).toBeLessThanOrEqual(402)
    expect(center.y).toBeGreaterThanOrEqual(298)
    expect(center.y).toBeLessThanOrEqual(302)
  })

  it('越界钳制在设备坐标范围内', () => {
    expect(clientToBrowserDeviceCoords(-100, -100, base)).toEqual({ x: 0, y: 0 })
    expect(clientToBrowserDeviceCoords(99999, 99999, base)).toEqual({ x: 799, y: 599 })
  })
})
