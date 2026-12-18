// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { HEADER_HEIGHT_PX, HEADER_INSET_PX } from '@ihui/rn-app'
import { NavChrome } from '../NavChrome'

/**
 * 悬浮顶栏底边渐隐回归锁(2026-12-16,李总「顶部标题栏容器底边下方怎么没有跟底部
 * 菜单栏顶部一样的模糊遮罩」)。
 *
 * 钉住三件事:
 *   ① overlay 档必须渲染与底栏停靠态同一枚 BottomFadeMask(edge='top');
 *   ② 几何:渐隐顶边贴顶栏壳底(HEADER_HEIGHT_PX),左右反向抵消 wrap 留白成通栏,
 *      高度取共享档 EDGE_FADE_HEIGHT_PX;
 *   ③ 普通流内顶栏不渲染(正文不从它底边下穿过,不该压住首行内容)。
 */
afterEach(cleanup)

describe('NavChrome 悬浮顶栏底边渐隐', () => {
  it('overlay 档在顶栏壳底边下方挂同档渐隐:贴壳高、通栏宽、顶实底向下透明', () => {
    const { container } = render(
      <NavChrome overlay colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    const fade = container.querySelector('[data-testid="nav-chrome-fade"]') as HTMLElement | null
    expect(fade, '悬浮顶栏底边渐隐层缺失(又被摘掉了)').not.toBeNull()
    expect(fade!.style.top).toBe(`${HEADER_HEIGHT_PX}px`)
    expect(fade!.style.height).toBe(`${EDGE_FADE_HEIGHT_PX}px`)
    // wrap 左右各让 HEADER_INSET_PX;反向抵消后遮罩通栏,与底栏遮罩同宽
    expect(fade!.style.left).toBe(`-${HEADER_INSET_PX}px`)
    expect(fade!.style.right).toBe(`-${HEADER_INSET_PX}px`)

    const gradient = fade!.querySelector('linearGradient#ihuiEdgeFade-top')
    expect(gradient, '悬浮顶栏渐隐渐变层缺失').not.toBeNull()
    const stops = Array.from(gradient!.querySelectorAll('stop'))
    expect(stops).toHaveLength(2)
    // 顶边(offset 0)100% 页底色实底 → 底边(offset 100)透明,与底栏停靠态同一份 spec
    expect(stops[0]!.getAttribute('stop-opacity')).toBe('1')
    expect(stops[1]!.getAttribute('stop-opacity')).toBe('0')
    expect(stops[0]!.getAttribute('stop-color')).not.toBe('')
  })

  it('普通流内顶栏不挂渐隐:正文不从顶栏底边下穿过', () => {
    const { container } = render(
      <NavChrome colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    expect(container.querySelector('[data-testid="nav-chrome-fade"]')).toBeNull()
  })
})
