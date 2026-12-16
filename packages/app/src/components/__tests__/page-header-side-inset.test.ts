// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  HEADER_SIDE_INSET_PX,
  resolveHeaderSideInsets,
  type HeaderSideGeometry,
} from '../page-header-side-inset'

/**
 * 页头左右避让的几何用例(2026-12-16 真机实测后重写)。
 *
 * 事件经过:先把「左右各写死 64」改成「按两侧动作实测**宽度** + 12dp」,真机上标题确实
 * 从贴字变成有明显空隙(v453);但随后用 uiautomator 读真实坐标发现模型服务商页
 * **标题右缘 462px、胶囊左缘 454px,仍压字 4dp**。原因是避让只用了动作自身的宽度,
 * 漏掉动作距内容区右缘的那 17dp 外层间距(屏宽 720px / 360dp,密度 2x):
 * 按 100+12=112dp 避让,标题右缘落到 231dp,胶囊实际从 227dp 开始。
 *
 * 结论:能用的量不是"动作有多宽",而是"动作的左缘在哪"。故函数改为吃几何对象,
 * 用 `内容区宽 - 动作左缘 x + 一档间距` 反推右避让。下面用例把这两笔账都钉住。
 */
function box(x: number, width: number) {
  return { x, width }
}

function geometry(partial: Partial<HeaderSideGeometry>): HeaderSideGeometry {
  return { rowWidth: 0, leading: null, trailing: null, ...partial }
}

describe('页头标题列左右避让', () => {
  it('首帧还没量到时,两侧都退回下限,避免跳位', () => {
    expect(resolveHeaderSideInsets(geometry({}))).toEqual({
      left: HEADER_SIDE_INSET_PX,
      right: HEADER_SIDE_INSET_PX,
    })
  })

  it('返回键窄于下限时左侧仍取下限,右侧不受影响', () => {
    const insets = resolveHeaderSideInsets(geometry({ leading: box(0, 40) }))
    expect(insets.left).toBe(HEADER_SIDE_INSET_PX)
    expect(insets.right).toBe(HEADER_SIDE_INSET_PX)
  })

  it('返回键更宽时(返回 + 图标 120dp)左侧独立生效', () => {
    const insets = resolveHeaderSideInsets(geometry({ leading: box(0, 120) }))
    expect(insets.left).toBe(132)
    expect(insets.right).toBe(HEADER_SIDE_INSET_PX)
  })

  it('右侧胶囊按左缘坐标反推避让,把外层间距算进去(真机 360dp 屏 / 328dp 内容区)', () => {
    // 胶囊自身 100dp,距内容区右缘 17dp ⇒ 左缘 x = 328 - 100 - 17 = 211
    const insets = resolveHeaderSideInsets(geometry({ rowWidth: 328, trailing: box(211, 100) }))
    expect(insets.right).toBe(328 - 211 + 12) // 129
    // 反证:只按宽度算(旧实现)会得到 112,比实际需要的少 17dp —— 真机上就是压字 4dp 那笔账
    expect(insets.right).toBeGreaterThan(100 + 12)
  })

  it('两侧都宽时互不干扰,且同输入重复计算稳定', () => {
    const g = geometry({ rowWidth: 328, leading: box(0, 120), trailing: box(200, 128) })
    const first = resolveHeaderSideInsets(g)
    const second = resolveHeaderSideInsets(g)
    expect(first).toEqual(second)
    expect(first.left).toBe(132)
    expect(first.right).toBe(140)
    // 两侧都算完仍给标题留出可用宽度(328-132-140=56),不是负数
    expect(g.rowWidth - first.left - first.right).toBeGreaterThan(0)
  })

  it('布局没量到/宽度非法的一侧退回下限,不把 NaN 传进样式', () => {
    const insets = resolveHeaderSideInsets(
      geometry({ rowWidth: 0, leading: box(0, 0), trailing: box(Number.NaN, 100) }),
    )
    expect(insets.left).toBe(HEADER_SIDE_INSET_PX)
    expect(insets.right).toBe(HEADER_SIDE_INSET_PX)
  })
})
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
