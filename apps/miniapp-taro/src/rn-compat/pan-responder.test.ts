// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * PanResponder → 小程序真实触摸事件桥接回归(2026-12-27)。
 * 无限画布(AgentCanvasScreen)与节点拖拽(CanvasNodeCard)全靠 PanResponder:
 * 旧实现只返回 responder 原始 props,而小程序 View 不派发它们 ⇒ 画布无法平移/缩放/拖节点。
 * 这里用真实 Taro 触点形状驱动,钉住手势状态、多指保留、子节点阻止冒泡与外层隔离。
 */
import { describe, expect, it, vi } from 'vitest'

import { PanResponder } from './pan-responder'

type Touch = { pageX: number; pageY: number; clientX: number; clientY: number }
function touch(x: number, y: number): Touch {
  return { pageX: x, pageY: y, clientX: x, clientY: y }
}
function rawEvent(touches: Touch[], changed: Touch[] = touches) {
  return {
    touches,
    changedTouches: changed,
    stopPropagation: vi.fn(),
  }
}

describe('rn-compat PanResponder:触摸事件桥接', () => {
  it('单指按下→移动→抬起:派发 grant/move/release,gestureState 给出 dx/dy', () => {
    const onGrant = vi.fn()
    const onMove = vi.fn()
    const onRelease = vi.fn()
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: onGrant,
      onPanResponderMove: onMove,
      onPanResponderRelease: onRelease,
    })
    const h = responder.panHandlers

    const start = rawEvent([touch(100, 200)])
    h.onTouchStart(start)
    expect(start.stopPropagation).toHaveBeenCalledTimes(1)
    expect(onGrant).toHaveBeenCalledTimes(1)
    expect(onGrant.mock.calls[0]![0].nativeEvent.pageX).toBe(100)
    expect(onGrant.mock.calls[0]![0].nativeEvent.pageY).toBe(200)

    const move = rawEvent([touch(130, 180)])
    h.onTouchMove(move)
    expect(move.stopPropagation).toHaveBeenCalledTimes(1)
    expect(onMove.mock.calls[0]![1]).toMatchObject({ dx: 30, dy: -20, moveX: 130, moveY: 180 })

    const end = rawEvent([], [touch(130, 180)])
    h.onTouchEnd(end)
    expect(onRelease.mock.calls[0]![1]).toMatchObject({ dx: 30, dy: -20 })
    // 释放后才复位,下一次手势不会沿用旧位移
    h.onTouchStart(rawEvent([touch(0, 0)]))
    h.onTouchMove(rawEvent([touch(5, 6)]))
    expect(onMove.mock.calls[1]![1]).toMatchObject({ dx: 5, dy: 6 })
  })

  it('双指捏合保留全部触点;抬起一指仍按 move 继续,最后一指抬起才 release', () => {
    const onMove = vi.fn()
    const onRelease = vi.fn()
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: onMove,
      onPanResponderRelease: onRelease,
    })
    const h = responder.panHandlers
    h.onTouchStart(rawEvent([touch(100, 100)]))
    h.onTouchStart(rawEvent([touch(100, 100), touch(200, 100)]))
    const pinchMove = rawEvent([touch(80, 100), touch(220, 100)])
    h.onTouchMove(pinchMove)
    const pinchNative = onMove.mock.calls.at(-1)![0].nativeEvent
    expect(pinchNative.touches).toHaveLength(2)
    expect(pinchNative.touches[1]).toMatchObject({ pageX: 220, pageY: 100 })

    // 抬起第二指:e.touches 仍有一指 ⇒ 继续派发 move,不触发 release
    const lift = rawEvent([touch(120, 110)], [touch(220, 100)])
    h.onTouchEnd(lift)
    expect(onMove.mock.calls.at(-1)![0].nativeEvent.touches).toHaveLength(1)
    expect(onRelease).not.toHaveBeenCalled()

    h.onTouchEnd(rawEvent([], [touch(120, 110)]))
    expect(onRelease).toHaveBeenCalledTimes(1)
  })

  it('子节点命中后阻止冒泡:外层画布不会收到同一次触摸', () => {
    const childGrant = vi.fn()
    const parentGrant = vi.fn()
    const child = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: childGrant,
    })
    const parent = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: parentGrant,
    })
    // 模拟 Taro 冒泡:子 View 先处理,阻止冒泡后父 View 不执行
    const event = rawEvent([touch(50, 50)])
    child.panHandlers.onTouchStart(event)
    if (!event.stopPropagation.mock.calls.length) parent.panHandlers.onTouchStart(event)
    expect(childGrant).toHaveBeenCalledTimes(1)
    expect(parentGrant).not.toHaveBeenCalled()
  })

  it('拒绝接管时不调用 grant 也不吞掉冒泡;旧 Responder 原始键仍兼容', () => {
    const grant = vi.fn()
    const denied = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onPanResponderGrant: grant,
    })
    const start = rawEvent([touch(10, 10)])
    denied.panHandlers.onTouchStart(start)
    expect(grant).not.toHaveBeenCalled()
    expect(start.stopPropagation).not.toHaveBeenCalled()

    const legacyGrant = vi.fn()
    const legacy = PanResponder.create({
      onStartShouldSetResponder: () => true,
      onResponderGrant: legacyGrant,
      onResponderRelease: vi.fn(),
    } as never)
    legacy.panHandlers.onTouchStart(rawEvent([touch(1, 2)]))
    expect(legacyGrant).toHaveBeenCalledTimes(1)
    expect(typeof legacy.panHandlers.onTouchMove).toBe('function')
    expect(typeof legacy.panHandlers.onTouchEnd).toBe('function')
  })
})
