// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { NavChrome } from '../NavChrome'

/**
 * NavChrome overlay 顶栏四周遮罩回归锁(2026-12-18 李总「那怎么不透明呢 还有顶部标题栏
 * 上下左右也得是啊」→「现成的左侧侧边栏上下都有渐变遮罩啊」)。
 *
 * 历史:2026-12-16 挂过实底页头渐隐;2026-12-18 第 15 批改透明悬浮并移除;同日先恢复
 * 半透明柔光停点、再上 expo-blur 真模糊——都被李总否掉。终态:顶栏四周遮罩直接复用左侧
 * 侧边栏那套现成的边缘渐变(`BarHaloMask` + `EdgeFadeMask`,共享 bottom-fade-spec 的
 * EDGE_FADE_HEIGHT_PX / buildEdgeFadeStops):页底色实底托住顶栏整块 + 壳底往下 24px 渐隐。
 */
const SRC = readFileSync(join(import.meta.dirname, '..', 'NavChrome.tsx'), 'utf8')
const MOCK_HEADER_HEIGHT = 56

afterEach(cleanup)

describe('NavChrome overlay 顶栏四周遮罩(现成 EdgeFadeMask 24px 边缘渐变)', () => {
  it('overlay 档挂顶栏四周遮罩:高度 = 页头高 + 24px 渐隐,渐变为 100%→0 两停点', () => {
    const { container } = render(
      <NavChrome overlay colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    const halo = container.querySelector('[data-testid="nav-chrome-halo"]') as HTMLElement | null
    expect(halo, 'overlay 档顶栏四周遮罩缺失').not.toBeNull()
    expect(halo!.style.height).toBe(`${MOCK_HEADER_HEIGHT + EDGE_FADE_HEIGHT_PX}px`)
    expect(halo!.style.pointerEvents).toBe('none')
    // 2026-12-19 圆角修正:遮罩与顶栏同宽,左右各留 HEADER_INSET_PX,不再通栏铺满
    expect(halo!.style.left, '顶栏遮罩未按栏宽收边').toBe(halo!.style.right)
    expect(parseFloat(halo!.style.left), '顶栏遮罩左右留边丢了').toBeGreaterThan(0)

    // 上半:页底色实底托住顶栏整块(与栏同宽);下半:现成的 24px 边缘渐隐
    const plate = halo!.children[0] as HTMLElement
    expect(plate.style.height).toBe(`${MOCK_HEADER_HEIGHT}px`)
    expect(plate.style.backgroundColor).toBeTruthy()
    const fade = halo!.children[1] as HTMLElement
    expect(fade.style.height).toBe(`${EDGE_FADE_HEIGHT_PX}px`)

    const gradient = halo!.querySelector('linearGradient#ihuiEdgeFadeMask-top')
    expect(gradient, '顶栏遮罩渐变缺失').not.toBeNull()
    const stops = Array.from(gradient!.querySelectorAll('stop'))
    expect(stops).toHaveLength(2)
    expect(stops[0]!.getAttribute('stop-opacity')).toBe('1')
    expect(stops[1]!.getAttribute('stop-opacity')).toBe('0')

    expect(SRC).toMatch(/<HeaderSurface/)
    expect(SRC, 'NavChrome 未复用共享 BarHaloMask').toMatch(/<BarHaloMask[\s\S]*?anchor="top"/)
    expect(SRC, 'NavChrome 遮罩未按顶栏 inset 收边').toMatch(/sideInset=\{HEADER_INSET_PX\}/)
    expect(SRC, 'NavChrome 又挂回旧 BottomFadeMask').not.toMatch(/BottomFadeMask/)
    expect(SRC, 'NavChrome 又接回被否掉的模糊取样').not.toMatch(/blurTarget|BarHaloBlur/)
  })

  it('普通流内顶栏不挂遮罩(正文不穿过它),且不自铺不透明底色', () => {
    const { container } = render(
      <NavChrome colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    expect(container.querySelector('[data-testid="nav-chrome-halo"]')).toBeNull()
    expect(container.querySelector('linearGradient')).toBeNull()
    expect(SRC, 'NavChrome 又自铺页面底色').not.toMatch(/backgroundColor:\s*tokens\.surface\.bg/)
    expect(SRC).toMatch(/<HeaderSurface/)
  })
})