// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { NavChrome } from '../NavChrome'

/**
 * NavChrome 透明悬浮顶栏回归锁(2026-12-18 李总「顶部标题栏跟底部菜单栏要做项目统一
 * 的悬浮起来的效果」)。
 *
 * 历史:2026-12-16 这里锁的是 overlay 档底边渐隐遮罩;2026-12-18 起顶栏与底栏统一为
 * 透明悬浮 —— 外围不铺页面底色、不挂任何渐变遮罩,层次只由 HeaderSurface 的统一悬浮
 * 投影给出(投影/裁剪分层在 PageHeader.tsx,bar-surface.test.ts 同锁)。
 */
const SRC = readFileSync(join(import.meta.dirname, '..', 'NavChrome.tsx'), 'utf8')

afterEach(cleanup)

describe('NavChrome 透明悬浮顶栏', () => {
  it('overlay 档不挂任何渐隐遮罩,只走共享 HeaderSurface(统一投影壳)', () => {
    const { container } = render(
      <NavChrome overlay colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    expect(container.querySelector('[data-testid="nav-chrome-fade"]')).toBeNull()
    expect(container.querySelector('linearGradient')).toBeNull()
    // 共享顶栏壳统一投影/裁剪分层在 PageHeader.tsx,由 bar-surface.test.ts 逐条钉住;
    // 这里锁 NavChrome 本身不挂任何淡出遮罩、不自画底色、只走 HeaderSurface。
    expect(SRC).toMatch(/<HeaderSurface/)
    expect(SRC).not.toMatch(/BottomFadeMask|nav-chrome-fade/)
  })

  it('普通流内顶栏同样无渐隐,且源码不再引用淡出遮罩/页面底色', () => {
    const { container } = render(
      <NavChrome colorScheme="light">
        <span>标题</span>
      </NavChrome>,
    )
    expect(container.querySelector('[data-testid="nav-chrome-fade"]')).toBeNull()
    expect(container.querySelector('linearGradient')).toBeNull()
    expect(SRC, 'NavChrome 又挂回底部淡出遮罩').not.toMatch(/BottomFadeMask|EDGE_FADE_HEIGHT_PX/)
    expect(SRC, 'NavChrome 又自铺页面底色').not.toMatch(/tokens\.surface\.bg/)
    expect(SRC).toMatch(/<HeaderSurface/)
  })
})
