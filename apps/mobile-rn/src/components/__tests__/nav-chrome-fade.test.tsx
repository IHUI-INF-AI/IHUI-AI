// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import {
  BAR_HALO_MAX_OPACITY,
  BAR_HALO_MID_OPACITY,
  CAPSULE_FADE_HEIGHT_PX,
} from '@ihui/shared/ui/bottom-fade-spec'
import { NavChrome } from '../NavChrome'

/**
 * NavChrome overlay 顶栏四周透明柔光遮罩回归锁(2026-12-18 李总
 * 「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」)。
 *
 * 历史:2026-12-16 挂过实底页头渐隐;2026-12-18 第 15 批改透明悬浮并移除;
 * 同日按最新口径恢复为半透明柔光遮罩(页底色封顶 0.68),与底栏共用 `BarHaloMask`。
 */
const SRC = readFileSync(join(import.meta.dirname, '..', 'NavChrome.tsx'), 'utf8')
const MOCK_HEADER_HEIGHT = 56

afterEach(cleanup)

describe('NavChrome 透明悬浮顶栏四周柔光遮罩', () => {
  it('overlay 档挂顶栏四周柔光遮罩:五停点均为半透明、高度 = 页头高 + 90px', () => {
    const { container } = render(
      <NavChrome overlay colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    const halo = container.querySelector('[data-testid="nav-chrome-halo"]') as HTMLElement | null
    expect(halo, 'overlay 档顶栏四周柔光遮罩缺失').not.toBeNull()
    expect(halo!.style.height).toBe(`${MOCK_HEADER_HEIGHT + CAPSULE_FADE_HEIGHT_PX}px`)
    expect(halo!.style.pointerEvents).toBe('none')

    const gradient = container.querySelector('linearGradient#ihuiTopBarHalo')
    expect(gradient, '顶栏遮罩渐变缺失').not.toBeNull()
    const stops = Array.from(gradient!.querySelectorAll('stop'))
    expect(stops).toHaveLength(5)
    // 胶囊高度内保持封顶浓度,往下按镜像停点溶到 0,不允许再出现 1.0 实底
    expect(stops[0]!.getAttribute('stop-opacity')).toBe(String(BAR_HALO_MAX_OPACITY))
    expect(stops[2]!.getAttribute('stop-opacity')).toBe(String(BAR_HALO_MID_OPACITY))
    expect(stops[3]!.getAttribute('stop-opacity')).toBe('0')
    expect(stops[4]!.getAttribute('stop-opacity')).toBe('0')
    expect(stops.every((stop) => Number(stop.getAttribute('stop-opacity')) < 1)).toBe(true)

    expect(SRC).toMatch(/<HeaderSurface/)
    expect(SRC, 'NavChrome 未复用共享 BarHaloMask').toMatch(/<BarHaloMask[\s\S]*?anchor="top"/)
    expect(SRC, 'NavChrome 又挂回旧 BottomFadeMask').not.toMatch(/BottomFadeMask/)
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
