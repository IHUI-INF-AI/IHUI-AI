// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/** 右键菜单默认宽高估算（实际高度随菜单项数量变化，但定位时留出足够下边界）。 */
export const DOCK_CONTEXT_MENU_WIDTH = 224
export const DOCK_CONTEXT_MENU_HEIGHT = 320

/**
 * 把停靠页 CSS 像素坐标换算成主面板内的菜单位置，并夹在面板边界内。
 * 页面被原生子窗铺在宿位矩形上，按视口宽高与宿位矩形等比换算可兼容缩放与 DPI。
 */
export function computeDockContextMenuPosition(input: {
  pageX: number
  pageY: number
  pageWidth: number
  pageHeight: number
  hostLeft: number
  hostTop: number
  hostWidth: number
  hostHeight: number
  panelWidth: number
  panelHeight: number
  menuWidth?: number
  menuHeight?: number
}): { x: number; y: number } {
  const menuWidth = input.menuWidth ?? DOCK_CONTEXT_MENU_WIDTH
  const menuHeight = input.menuHeight ?? DOCK_CONTEXT_MENU_HEIGHT
  const pageWidth = input.pageWidth > 0 ? input.pageWidth : input.hostWidth
  const pageHeight = input.pageHeight > 0 ? input.pageHeight : input.hostHeight
  const relX =
    input.hostLeft +
    (pageWidth > 0 ? (Math.max(0, input.pageX) / pageWidth) * input.hostWidth : 0)
  const relY =
    input.hostTop +
    (pageHeight > 0 ? (Math.max(0, input.pageY) / pageHeight) * input.hostHeight : 0)
  const maxX = Math.max(4, input.panelWidth - menuWidth - 4)
  const maxY = Math.max(4, input.panelHeight - menuHeight - 4)
  return {
    x: Math.min(maxX, Math.max(4, relX)),
    y: Math.min(maxY, Math.max(4, relY)),
  }
}