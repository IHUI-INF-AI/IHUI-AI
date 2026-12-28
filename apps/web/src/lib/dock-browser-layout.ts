// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnRadius } from '@ihui/design-tokens'

export interface DockRect {
  x: number
  y: number
  width: number
  height: number
  radius?: number
}

/** [x, y, width, height]，CSS px，主 WebView2 视口坐标。 */
export type DockOccluderRect = [number, number, number, number]

/** 停靠宿主不可见的最小边长（CSS px）。 */
const MIN_DOCK_SIDE = 80
const MAX_RADIUS = rnRadius['2xl'] + rnRadius.lg
const DEFAULT_RADIUS = rnRadius.xl
const OCCLUDER_SAMPLE_FRACTIONS = [0, 0.25, 0.5, 0.75, 1] as const

const CLIPPING_OVERFLOW = new Set(['hidden', 'clip', 'scroll', 'auto'])
const DECLARATIVE_OVERLAY_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  // 此处 role=tooltip 等选择器只用于遮挡测量，不渲染任何提示气泡
  '[role=tooltip]',
  '[data-radix-popper-content-wrapper]',
].join(',')

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

function finite(value: number): value is number {
  return Number.isFinite(value)
}

function px(value: string | null | undefined): number {
  if (!value) return 0
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect()
  return {
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
  }
}

function intersectBox(a: Box, b: Box): Box {
  return {
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  }
}

function roundBox(rect: Box): DockRect | null {
  const left = Math.round(rect.left)
  const top = Math.round(rect.top)
  const right = Math.round(rect.right)
  const bottom = Math.round(rect.bottom)
  const width = right - left
  const height = bottom - top
  if (!finite(width) || !finite(height) || width < MIN_DOCK_SIDE || height < MIN_DOCK_SIDE) {
    return null
  }
  return { x: left, y: top, width, height }
}

/**
 * 量停靠宿主在**主 WebView2 视口坐标系**里的真实可见矩形。
 *
 * 唯一权威来源就是 `[data-ihui-dock-host]` 自己：
 * - 不再从父容器 p-2 反推内边距，也不再用 AI 面板/标签条的全局 DOM 去“猜”边界；
 * - 容器对齐由 `WebWorkPanel` 的停靠态布局 class 与 MainShell 工作区卡片保持同一套
 *   边距（左/右/底 8px + 圆角）保证；
 * - 这里只做浏览器本来就会做的裁剪：视口 + 所有会裁剪子元素的祖先（overflow 非 visible）。
 */
export function measureDockHostGeometry(
  host: HTMLElement,
  panel: HTMLElement | null,
  viewportWidth = window.innerWidth,
  viewportHeight = window.innerHeight,
): DockRect | null {
  if (!host.isConnected || (panel && !panel.isConnected)) return null
  if (typeof host.getClientRects === 'function' && host.getClientRects().length === 0) return null
  const hostStyle = getComputedStyle(host)
  if (hostStyle.display === 'none' || hostStyle.visibility === 'hidden') return null

  let visible: Box = intersectBox(boxOf(host), {
    left: 0,
    top: 0,
    right: viewportWidth,
    bottom: viewportHeight,
  })
  let node: HTMLElement | null = host.parentElement
  while (node && node !== document.documentElement && node !== document.body) {
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return null
    const box = boxOf(node)
    const clipX = CLIPPING_OVERFLOW.has(style.overflowX)
    const clipY = CLIPPING_OVERFLOW.has(style.overflowY)
    if (clipX || clipY) {
      visible = intersectBox(visible, {
        left: clipX ? box.left + px(style.borderLeftWidth) : Number.NEGATIVE_INFINITY,
        top: clipY ? box.top + px(style.borderTopWidth) : Number.NEGATIVE_INFINITY,
        right: clipX ? box.right - px(style.borderRightWidth) : Number.POSITIVE_INFINITY,
        bottom: clipY ? box.bottom - px(style.borderBottomWidth) : Number.POSITIVE_INFINITY,
      })
    }
    if (node === panel) break
    node = node.parentElement
  }

  const rounded = roundBox(visible)
  if (!rounded) return null
  const radiusSource = panel ?? host
  const panelStyle = getComputedStyle(radiusSource)
  const rawRadius = px(panelStyle.borderBottomLeftRadius)
  const radius = Number.isFinite(rawRadius) && rawRadius >= 0 && rawRadius <= MAX_RADIUS
    ? rawRadius
    : DEFAULT_RADIUS
  return { ...rounded, radius }
}

function isVisibleOverlay(el: Element): boolean {
  const style = getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false
  const r = el.getBoundingClientRect()
  return r.width >= 1 && r.height >= 1
}

/** 把弹层元素收束到“真正画在宿主之上的那一层”的矩形（不越过包含宿主的公共祖先）。 */
function occluderRectOf(top: Element, host: HTMLElement, panel: HTMLElement | null): Box | null {
  if (top === host || host.contains(top) || top.contains(host)) return null
  if (top === document.body || top === document.documentElement) return null
  let outer: Element = top
  let node: Element = top
  for (;;) {
    const parent = node.parentElement
    if (!parent || parent === document.body || parent === document.documentElement) break
    if (parent === host || parent.contains(host) || parent === panel || (panel && parent.contains(panel))) break
    outer = parent
    node = parent
  }
  if (outer === host || outer.contains(host)) return null
  const r = outer.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return null
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
}

function clampOccluderToHost(box: Box, host: Box): DockOccluderRect | null {
  const clipped = intersectBox(box, host)
  const left = Math.floor(clipped.left) - 1
  const top = Math.floor(clipped.top) - 1
  const right = Math.ceil(clipped.right) + 1
  const bottom = Math.ceil(clipped.bottom) + 1
  const x = Math.max(Math.floor(host.left), left)
  const y = Math.max(Math.floor(host.top), top)
  const r = Math.min(Math.ceil(host.right), right)
  const b = Math.min(Math.ceil(host.bottom), bottom)
  if (r - x < 1 || b - y < 1) return null
  return [x, y, r - x, b - y]
}

/**
 * 找出盖在停靠宿主之上、必须从原生子窗区域里挖掉的 HTML 浮层矩形。
 *
 * 原生 WebView2 是独立子窗，无法参与 DOM 的 z-index 排序；只要主界面有弹窗/菜单/
 * 浮动面板压在工作区上，就把这块矩形从宿主窗口区域里减掉（Rust 侧 RGN_DIFFERENCE），
 * 让主 WebView2 的 DOM 浮层正常显示，同时不把整页误隐藏。
 */
export function collectDockOccluders(
  host: HTMLElement,
  panel: HTMLElement | null,
  rect: Pick<DockRect, 'x' | 'y' | 'width' | 'height'>,
): DockOccluderRect[] {
  if (typeof document.elementsFromPoint !== 'function') return []
  const hostBox: Box = {
    left: rect.x,
    top: rect.y,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height,
  }
  const inset = Math.min(4, rect.width / 8, rect.height / 8)
  const left = hostBox.left + inset
  const right = hostBox.right - inset
  const top = hostBox.top + inset
  const bottom = hostBox.bottom - inset
  if (right - left < 2 || bottom - top < 2) return []

  const xs = Array.from(new Set(OCCLUDER_SAMPLE_FRACTIONS.map((f) => Math.round(left + (right - left) * f))))
  const ys = Array.from(new Set(OCCLUDER_SAMPLE_FRACTIONS.map((f) => Math.round(top + (bottom - top) * f))))
  const found = new Map<string, DockOccluderRect>()

  const add = (box: Box | null) => {
    if (!box) return
    const clamped = clampOccluderToHost(box, hostBox)
    if (!clamped) return
    found.set(clamped.join(','), clamped)
  }

  for (const y of ys) {
    for (const x of xs) {
      let stack: Element[] = []
      try {
        stack = Array.from(document.elementsFromPoint(x, y))
      } catch {
        continue
      }
      if (stack.length === 0) continue
      let hostIndex = -1
      for (let i = 0; i < stack.length; i += 1) {
        const el = stack[i]
        if (!el) continue
        if (el === host || host.contains(el)) {
          hostIndex = i
          break
        }
      }
      if (hostIndex === 0) continue
      const first = stack[0]
      if (!first) continue
      if (first === host || host.contains(first)) continue
      if (first === panel || (panel && first.contains(panel))) continue
      add(occluderRectOf(first, host, panel))
    }
  }

  if (panel) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(DECLARATIVE_OVERLAY_SELECTOR))) {
      if (host.contains(el) || panel.contains(el)) continue
      if (!isVisibleOverlay(el)) continue
      add(boxOf(el))
    }
  }

  return Array.from(found.values())
}

/** 生成停靠同步去重签名（矩形 + 圆角 + 遮挡矩形列表）。 */
export function dockLayoutSignature(rect: DockRect, occluders: DockOccluderRect[]): string {
  return [
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    rect.radius ?? 0,
    occluders.map((item) => item.join(',')).join(';'),
  ].join('|')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
