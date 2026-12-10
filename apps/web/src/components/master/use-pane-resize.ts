// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 驾驶舱三栏的宽度记忆（2026-12-11）。
 *
 * 为什么补：三栏写死 400 / 弹性 / 320，14 寸上对话区刚好，27 寸上中间智能体库被拉得过宽、
 * 右边动态仍只有 320。让「对话 | 智能体库 | 动态」两侧可拖，宽度记在本地，
 * 下次进页面还是您调好的样子。
 *
 * 两件必须守住的事：
 * 1. 中间栏是弹性区，两侧拖宽会直接吃掉它 —— 拖到极限时「我的智能体」会被压成一条竖字。
 *    所以上限不是写死的 560/420，而是按容器实宽算：容器宽 - 另一侧 - 中间保底(300) - 间隙。
 * 2. 窗口从 27 寸缩到 14 寸时，存下的宽会撑爆三栏；用 ResizeObserver 跟着容器收一次，
 *    越界的宽度自动回落到能放下的值。
 */
import * as React from 'react'

const STORAGE_KEY = 'ihui.master.pane-widths.v1'
/** 中间栏（智能体库）的可读下限；低于它标题会一个字一行。 */
const INNER_MIN = 300
/** 两条手柄 + 四个 flex gap 的实际占位：不留够，中间栏会被悄悄吃掉 30px。 */
const GUTTER = 56

export const PANE_LIMITS = {
  left: { min: 320, max: 560, fallback: 400 },
  right: { min: 260, max: 420, fallback: 320 },
} as const

export type PaneSide = keyof typeof PANE_LIMITS

export interface PaneWidths {
  left: number
  right: number
}

function clampWidth(side: PaneSide, value: number): number {
  const { min, max } = PANE_LIMITS[side]
  return Math.min(max, Math.max(min, Math.round(value)))
}

/** 在「容器实宽 - 另一侧 - 中间保底」之内收敛；容器宽未知时不额外限制。 */
function fitWidth(side: PaneSide, value: number, other: number, total: number): number {
  const clamped = clampWidth(side, value)
  if (!total) return clamped
  const { min, max } = PANE_LIMITS[side]
  const upper = Math.max(min, Math.min(max, total - other - INNER_MIN - GUTTER))
  return Math.min(upper, Math.max(min, clamped))
}

/**
 * 2026-12-11 补单侧模式：总管对话收进全局面板后，这一页只剩「智能体库 | 动态」两栏，
 * 左侧不再有可拖的栏。若仍把 left 当作占位参与收口，右栏上限会白少 400px。
 * `sides` 声明哪几侧真的可拖，未声明的一侧不占宽度、也不参与拟合。
 */
export function usePaneResize<T extends HTMLElement>(
  hostRef?: React.RefObject<T | null>,
  options?: { sides?: PaneSide[] },
) {
  const sides = options?.sides ?? (['left', 'right'] as PaneSide[])
  const isActive = (side: PaneSide) => sides.includes(side)
  const otherOf = (side: PaneSide, widths: PaneWidths): number => {
    const other: PaneSide = side === 'left' ? 'right' : 'left'
    return isActive(other) ? widths[other] : 0
  }
  const fitAll = (widths: PaneWidths, total: number): PaneWidths => {
    if (!total) return widths
    let next = widths
    if (isActive('left')) {
      next = { ...next, left: fitWidth('left', next.left, otherOf('left', next), total) }
    }
    if (isActive('right')) {
      next = { ...next, right: fitWidth('right', next.right, otherOf('right', next), total) }
    }
    return next.left === widths.left && next.right === widths.right ? widths : next
  }

  const [widths, setWidths] = React.useState<PaneWidths>({
    left: PANE_LIMITS.left.fallback,
    right: PANE_LIMITS.right.fallback,
  })
  const widthsRef = React.useRef(widths)
  const dragRef = React.useRef<{ side: PaneSide; startX: number; start: number } | null>(null)

  React.useEffect(() => {
    widthsRef.current = widths
  }, [widths])

  const total = () => hostRef?.current?.clientWidth ?? 0

  /** state 与 ref 一起改：拖完立刻松手时 endDrag 读 ref，晚一帧就会存少 16px。 */
  const apply = React.useCallback((next: PaneWidths) => {
    widthsRef.current = next
    setWidths(next)
  }, [])

  // 首屏从本地读回；坏 JSON、越界值、隐私模式一律按默认宽度，绝不让它拖垮驾驶舱。
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<Record<PaneSide, unknown>>
      const current = widthsRef.current
      apply({
        left: typeof parsed.left === 'number' ? clampWidth('left', parsed.left) : current.left,
        right: typeof parsed.right === 'number' ? clampWidth('right', parsed.right) : current.right,
      })
    } catch {
      // 读不到就用默认值
    }
  }, [apply])

  // 容器变窄（窗口缩小、全局面板展开）时跟着收，避免中间栏被压没。
  React.useEffect(() => {
    const el = hostRef?.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const size = el.clientWidth
      if (!size) return
      const next = fitAll(widthsRef.current, size)
      if (next !== widthsRef.current) apply(next)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hostRef, apply])

  const persist = React.useCallback((next: PaneWidths) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // 隐私模式写不进去：本次会话仍然生效，只是下次不记得
    }
  }, [])

  /** 拖拽：左栏跟着指针右移变宽；右栏在右侧，指针左移才是变宽，方向取反。 */
  const beginDrag = React.useCallback(
    (side: PaneSide) => (event: React.PointerEvent<HTMLElement>) => {
      event.preventDefault()
      dragRef.current = {
        side,
        startX: event.clientX,
        start: side === 'left' ? widthsRef.current.left : widthsRef.current.right,
      }
      event.currentTarget.setPointerCapture?.(event.pointerId)
    },
    [],
  )

  const onPointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current
      if (!drag) return
      const delta = event.clientX - drag.startX
      const raw = drag.side === 'left' ? drag.start + delta : drag.start - delta
      const current = widthsRef.current
      const value = fitWidth(drag.side, raw, otherOf(drag.side, current), total())
      if (value === current[drag.side]) return
      apply({ ...current, [drag.side]: value })
    },
    [apply],
  )

  /** 松手才写存储：拖动过程中每帧写 localStorage 会卡手。 */
  const endDrag = React.useCallback(() => {
    if (!dragRef.current) return
    dragRef.current = null
    persist(widthsRef.current)
  }, [persist])

  const reset = React.useCallback(() => {
    const base: PaneWidths = {
      left: PANE_LIMITS.left.fallback,
      right: PANE_LIMITS.right.fallback,
    }
    apply(fitAll(base, total()))
    // 存的是「回到默认」这个意图：换到更大的屏幕时仍是 400/320，而不是当前容器挤出来的值。
    persist(base)
  }, [apply, persist])

  /** 键盘：方向键一次 16px，焦点在手柄上也能调，不必用鼠标。 */
  const nudge = React.useCallback(
    (side: PaneSide, step: number) => {
      const current = widthsRef.current
      const value = fitWidth(side, current[side] + step, otherOf(side, current), total())
      if (value === current[side]) return
      const next: PaneWidths = { ...current, [side]: value }
      apply(next)
      persist(next)
    },
    [apply, persist],
  )

  return { widths, beginDrag, onPointerMove, endDrag, reset, nudge }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
