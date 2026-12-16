// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { rnSpacing } from '@ihui/design-tokens'
import { HEADER_SIDE_INSET_PX, resolveHeaderSideInsets } from '../page-header-side-inset'

describe('resolveHeaderSideInsets', () => {
  it('未量到宽度时两侧都退回下限,避免首帧标题贴边', () => {
    expect(resolveHeaderSideInsets(0, 0)).toEqual({
      left: HEADER_SIDE_INSET_PX,
      right: HEADER_SIDE_INSET_PX,
    })
    expect(resolveHeaderSideInsets(Number.NaN, Number.NaN)).toEqual({
      left: HEADER_SIDE_INSET_PX,
      right: HEADER_SIDE_INSET_PX,
    })
  })

  it('返回键(~40dp)窄于下限,左侧仍取下限', () => {
    expect(resolveHeaderSideInsets(40, 0).left).toBe(HEADER_SIDE_INSET_PX)
  })

  it('右侧「图标 + 四字」按钮(实测约 118dp)把右侧避让顶到 118 + 一档间距', () => {
    // 真机实报:标题与「快速配置」只剩 3px ⇒ 旧写死 64 的根因就在这里
    expect(resolveHeaderSideInsets(40, 118).right).toBe(118 + rnSpacing.md)
    // 左侧不受右侧影响:按侧算,动作再宽也不会把左侧一起推大
    expect(resolveHeaderSideInsets(40, 118).left).toBe(HEADER_SIDE_INSET_PX)
  })

  it('左侧更宽时独立生效', () => {
    expect(resolveHeaderSideInsets(120, 60)).toEqual({
      left: 120 + rnSpacing.md,
      right: 60 + rnSpacing.md,
    })
  })

  it('两侧都宽时互不干扰,且结果对同一输入稳定(不会反复抖动)', () => {
    const once = resolveHeaderSideInsets(80, 90)
    expect(once).toEqual({ left: 80 + rnSpacing.md, right: 90 + rnSpacing.md })
    expect(resolveHeaderSideInsets(80, 90)).toEqual(once)
  })

  it('360dp 宽屏的边界场景:标题(102dp)在剩余宽度里仍放得下,不会被压成省略号', () => {
    const width = 360
    const titleWidth = 102
    const { left, right } = resolveHeaderSideInsets(40, 118)
    expect(width - left - right).toBeGreaterThanOrEqual(titleWidth)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
