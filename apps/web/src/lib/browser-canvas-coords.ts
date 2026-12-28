// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * CDP 浏览器画布坐标换算(2026-12-28 立)。
 *
 * 背景:内嵌 CDP 浏览器(cdp-browser-view)用 canvas 渲染后端 Chromium 推送的画面帧,
 * 鼠标事件要把「视口坐标 clientX/clientY」换算成后端 Chromium 的设备坐标再走 WS 回传。
 * 画布挂在停靠/悬浮工作面板里,左上角不在屏幕原点(左侧有导航/AI 面板、上方有标签栏),
 * 另一条路是以前直接把 clientX/clientY 原样当设备坐标 → 点哪都整体右/下偏一个画布原点。
 * 画布用 CSS object-cover 铺满容器:还要按内部分辨率等比缩放 + 居中裁剪偏移换算。
 */
export interface BrowserCanvasMetrics {
  left: number
  top: number
  width: number
  height: number
  /** 画布内部分辨率(后端 Chromium 视口宽高) */
  deviceWidth: number
  deviceHeight: number
}

export function clientToBrowserDeviceCoords(
  clientX: number,
  clientY: number,
  m: BrowserCanvasMetrics,
): { x: number; y: number } {
  const dw = m.deviceWidth > 0 ? m.deviceWidth : Math.round(m.width)
  const dh = m.deviceHeight > 0 ? m.deviceHeight : Math.round(m.height)
  if (m.width <= 0 || m.height <= 0 || dw <= 0 || dh <= 0) return { x: 0, y: 0 }
  // object-cover:等比放大到刚好盖满容器(取宽高缩放比的较大者),多出的部分居中裁掉
  const scale = Math.max(m.width / dw, m.height / dh)
  const offsetX = (m.width - dw * scale) / 2
  const offsetY = (m.height - dh * scale) / 2
  const x = Math.round((clientX - m.left - offsetX) / scale)
  const y = Math.round((clientY - m.top - offsetY) / scale)
  return {
    x: Math.min(Math.max(x, 0), dw - 1),
    y: Math.min(Math.max(y, 0), dh - 1),
  }
}
