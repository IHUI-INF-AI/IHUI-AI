// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { GestureResponderEvent, GestureState } from './index'

/**
 * RN 手势 Responder 族(2026-12-27 真正派发):小程序没有 MoveResponder 协商链,
 * 但 Taro View 原生支持 touchstart/touchmove/touchend/touchcancel。
 * 这里把 PanResponder 的配置桥接到真实触摸事件:补出 RN 形状的 nativeEvent.touches
 * 与 gestureState(dx/dy/moveX/moveY),供无限画布平移/双指缩放/节点拖拽使用。
 *
 * 边界(如实点名):
 * - 不做 RN 多 responder 抢占仲裁;子节点命中 onStartShouldSetPanResponder 时调用
 *   stopPropagation,避免外层画布同时拿到这次触摸;
 * - onPanResponderTerminationRequest 不参与仲裁(小程序无终止协商入口);
 * - 仍兼容旧 Responder 原始键(onStartShouldSetResponder / onResponderGrant 等),
 *   已有共享屏按旧键写法照常可编译。
 */
interface PanResponderConfig {
  onStartShouldSetPanResponder?: (e: GestureResponderEvent, g: GestureState) => boolean
  onStartShouldSetPanResponderCapture?: (e: GestureResponderEvent, g: GestureState) => boolean
  onMoveShouldSetPanResponder?: (e: GestureResponderEvent, g: GestureState) => boolean
  onMoveShouldSetPanResponderCapture?: (e: GestureResponderEvent, g: GestureState) => boolean
  onPanResponderTerminationRequest?: (e: GestureResponderEvent, g: GestureState) => boolean
  onPanResponderGrant?: (e: GestureResponderEvent, g: GestureState) => void
  onPanResponderMove?: (e: GestureResponderEvent, g: GestureState) => void
  onPanResponderRelease?: (e: GestureResponderEvent, g: GestureState) => void
  onPanResponderTerminate?: (e: GestureResponderEvent, g: GestureState) => void
}
type CompatTouchLike = {
  pageX?: number
  pageY?: number
  clientX?: number
  clientY?: number
  x?: number
  y?: number
}
type CompatTouchEventLike = {
  touches?: CompatTouchLike[]
  changedTouches?: CompatTouchLike[]
  nativeEvent?: { touches?: CompatTouchLike[]; changedTouches?: CompatTouchLike[] }
  stopPropagation?: () => void
}
function compatAxis(touch: CompatTouchLike | undefined, axis: 'x' | 'y'): number {
  if (!touch) return 0
  const page = axis === 'x' ? touch.pageX : touch.pageY
  const client = axis === 'x' ? touch.clientX : touch.clientY
  const local = axis === 'x' ? touch.x : touch.y
  return Number(page ?? client ?? local ?? 0)
}
function compatTouchesOf(e: CompatTouchEventLike): CompatTouchLike[] {
  const raw = e.touches ?? e.nativeEvent?.touches ?? []
  if (raw.length > 0) return raw
  const changed = e.changedTouches ?? e.nativeEvent?.changedTouches ?? []
  return changed.length > 0 ? changed : []
}
function compatEventOf(
  e: CompatTouchEventLike,
  touches: CompatTouchLike[],
  fallback: CompatTouchLike | undefined,
): GestureResponderEvent {
  const primary = touches[0] ?? fallback
  return {
    nativeEvent: {
      touches,
      changedTouches: e.changedTouches ?? e.nativeEvent?.changedTouches ?? touches,
      pageX: compatAxis(primary, 'x'),
      pageY: compatAxis(primary, 'y'),
      locationX: 0,
      locationY: 0,
      identifier: 0,
      timestamp: Date.now(),
    },
  } as unknown as GestureResponderEvent
}
export const PanResponder = {
  create: (config: PanResponderConfig) => {
    // 兼容旧 Responder 原始键:部分共享屏曾按 View 的旧名写回调,现在一并接住。
    const legacy = config as PanResponderConfig & {
      onStartShouldSetResponder?: () => boolean
      onResponderGrant?: (e: GestureResponderEvent) => void
      onResponderMove?: (e: GestureResponderEvent) => void
      onResponderRelease?: (e: GestureResponderEvent) => void
    }
    const shouldStart = config.onStartShouldSetPanResponder ?? legacy.onStartShouldSetResponder
    const grantCb = config.onPanResponderGrant ?? legacy.onResponderGrant
    const moveCb = config.onPanResponderMove ?? legacy.onResponderMove
    const releaseCb = config.onPanResponderRelease ?? legacy.onResponderRelease
    let active = false
    let x0 = 0
    let y0 = 0
    let g: GestureState = { x0: 0, y0: 0, dx: 0, dy: 0, moveX: 0, moveY: 0 }
    const reset = () => {
      active = false
      // 每次手势换新对象:回调若保留 gestureState,不会被下一轮手势重置成 0。
      g = { x0: 0, y0: 0, dx: 0, dy: 0, moveX: 0, moveY: 0 }
    }
    return {
      get panHandlers() {
        return {
          onTouchStart: (touchEvent: GestureResponderEvent | CompatTouchEventLike) => {
            const raw = touchEvent as CompatTouchEventLike
            const touches = compatTouchesOf(raw)
            const primary = touches[0]
            const event = compatEventOf(raw, touches, primary)
            reset()
            g.x0 = x0 = compatAxis(primary, 'x')
            g.y0 = y0 = compatAxis(primary, 'y')
            g.moveX = x0
            g.moveY = y0
            if (shouldStart && shouldStart(event, g) === false) return
            active = true
            raw.stopPropagation?.()
            grantCb?.(event, g)
          },
          onTouchMove: (touchEvent: GestureResponderEvent | CompatTouchEventLike) => {
            const raw = touchEvent as CompatTouchEventLike
            if (!active) return
            const touches = compatTouchesOf(raw)
            const primary = touches[0]
            const event = compatEventOf(raw, touches, primary)
            g.dx = compatAxis(primary, 'x') - x0
            g.dy = compatAxis(primary, 'y') - y0
            g.moveX = compatAxis(primary, 'x')
            g.moveY = compatAxis(primary, 'y')
            raw.stopPropagation?.()
            moveCb?.(event, g)
          },
          onTouchEnd: (touchEvent: GestureResponderEvent | CompatTouchEventLike) => {
            const raw = touchEvent as CompatTouchEventLike
            if (!active) return
            // 双指捏合抬起一指时仍有手指留在屏上:按剩余触点继续派发 move,不提前 release。
            const remaining = (raw.touches ?? raw.nativeEvent?.touches ?? []) as CompatTouchLike[]
            if (remaining.length > 0) {
              const primary = remaining[0]
              const event = compatEventOf(raw, remaining, primary)
              g.dx = compatAxis(primary, 'x') - x0
              g.dy = compatAxis(primary, 'y') - y0
              g.moveX = compatAxis(primary, 'x')
              g.moveY = compatAxis(primary, 'y')
              raw.stopPropagation?.()
              moveCb?.(event, g)
              return
            }
            const changed =
              raw.changedTouches ?? raw.nativeEvent?.changedTouches ?? compatTouchesOf(raw)
            const primary = changed[0] ?? compatTouchesOf(raw)[0]
            const event = compatEventOf(raw, compatTouchesOf(raw), primary)
            g.dx = compatAxis(primary, 'x') - x0
            g.dy = compatAxis(primary, 'y') - y0
            g.moveX = compatAxis(primary, 'x')
            g.moveY = compatAxis(primary, 'y')
            raw.stopPropagation?.()
            releaseCb?.(event, g)
            reset()
          },
          onTouchCancel: (touchEvent: GestureResponderEvent | CompatTouchEventLike) => {
            const raw = touchEvent as CompatTouchEventLike
            if (!active) return
            const event = compatEventOf(raw, compatTouchesOf(raw), undefined)
            raw.stopPropagation?.()
            config.onPanResponderTerminate?.(event, g)
            reset()
          },
        }
      },
    }
  },
}
