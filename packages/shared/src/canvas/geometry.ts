// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CanvasNode, CanvasPoint, CanvasRect, CanvasViewport } from './types'
import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM } from './constants'

/** 世界坐标 → 屏幕坐标(与 ReactFlow / RN 变换同口径) */
export function worldToScreen(world: CanvasPoint, viewport: CanvasViewport): CanvasPoint {
  return {
    x: world.x * viewport.zoom + viewport.x,
    y: world.y * viewport.zoom + viewport.y,
  }
}

/** 屏幕坐标 → 世界坐标 */
export function screenToWorld(screen: CanvasPoint, viewport: CanvasViewport): CanvasPoint {
  return {
    x: (screen.x - viewport.x) / viewport.zoom,
    y: (screen.y - viewport.y) / viewport.zoom,
  }
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1
  return Math.min(CANVAS_MAX_ZOOM, Math.max(CANVAS_MIN_ZOOM, zoom))
}

/** 所有节点的世界包围盒;空画布返回 null */
export function boundsOfNodes(nodes: readonly CanvasNode[]): CanvasRect | null {
  if (nodes.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of nodes) {
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x + node.width)
    maxY = Math.max(maxY, node.y + node.height)
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }
}

/** 计算把所有节点装进视口的 viewport(含 padding) */
export function computeFitViewport(
  nodes: readonly CanvasNode[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 64,
): CanvasViewport {
  const bounds = boundsOfNodes(nodes)
  if (!bounds || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, zoom: 1 }
  }
  const usableW = Math.max(40, viewportWidth - padding * 2)
  const usableH = Math.max(40, viewportHeight - padding * 2)
  const zoom = clampZoom(Math.min(usableW / bounds.width, usableH / bounds.height, 1))
  const x = (viewportWidth - bounds.width * zoom) / 2 - bounds.x * zoom
  const y = (viewportHeight - bounds.height * zoom) / 2 - bounds.y * zoom
  return { x, y, zoom }
}

/** 双指捏合后的视口:保持起始捏合中心对应的世界点仍落在当前中心处 */
export function viewportForPinch(
  startViewport: CanvasViewport,
  startCenter: CanvasPoint,
  currentCenter: CanvasPoint,
  scaleFactor: number,
): CanvasViewport {
  const zoom = clampZoom(startViewport.zoom * scaleFactor)
  const worldPoint = screenToWorld(startCenter, startViewport)
  return {
    zoom,
    x: currentCenter.x - worldPoint.x * zoom,
    y: currentCenter.y - worldPoint.y * zoom,
  }
}

/** 两触点中心与距离(缩放/平移共用,无触点退化为 0) */
export function touchMetrics(touches: ReadonlyArray<{ pageX: number; pageY: number }>): {
  center: CanvasPoint
  distance: number
} {
  if (touches.length === 0) return { center: { x: 0, y: 0 }, distance: 0 }
  if (touches.length === 1) {
    const t = touches[0]!
    return { center: { x: t.pageX, y: t.pageY }, distance: 0 }
  }
  const a = touches[0]!
  const b = touches[1]!
  const dx = b.pageX - a.pageX
  const dy = b.pageY - a.pageY
  return {
    center: { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 },
    distance: Math.hypot(dx, dy),
  }
}

/** 节点右缘输出锚点(屏幕坐标) */
export function nodeOutputPoint(node: CanvasNode, viewport: CanvasViewport): CanvasPoint {
  return worldToScreen({ x: node.x + node.width, y: node.y + node.height / 2 }, viewport)
}

/** 节点左缘输入锚点(屏幕坐标) */
export function nodeInputPoint(node: CanvasNode, viewport: CanvasViewport): CanvasPoint {
  return worldToScreen({ x: node.x, y: node.y + node.height / 2 }, viewport)
}

/** 水平贝塞尔连线路径(节点之间端点) */
export function bezierEdgePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  scale = 1,
): string {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1
  const dx = Math.max(48 * s, Math.abs(x2 - x1) * 0.5)
  const c1x = x1 + dx
  const c2x = x2 - dx
  return `M ${round(x1)} ${round(y1)} C ${round(c1x)} ${round(y1)}, ${round(c2x)} ${round(y2)}, ${round(x2)} ${round(y2)}`
}

/** 连线末端箭头(与贝塞尔曲线末端水平切线对齐,Web/RN 共用;scale 供按目标坐标系等比缩放) */
export function canvasEdgeArrowPath(
  x: number,
  y: number,
  incomingSide: 'left' | 'right' = 'left',
  scale = 1,
): string {
  const dir = incomingSide === 'right' ? 1 : -1
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1
  return `M ${round(x + dir * 8 * s)} ${round(y - 4.5 * s)} L ${round(x + dir * 1.5 * s)} ${round(y)} L ${round(x + dir * 8 * s)} ${round(y + 4.5 * s)}`
}

function round(n: number): number {
  return Math.round(n * 10) / 10
}

/** 以某个世界点为中心落一个新节点(保证落点就是新节点中心,用于双击/点击添加) */
export function centerOnWorldPoint(point: CanvasPoint, width: number, height: number): CanvasPoint {
  return { x: point.x - width / 2, y: point.y - height / 2 }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
