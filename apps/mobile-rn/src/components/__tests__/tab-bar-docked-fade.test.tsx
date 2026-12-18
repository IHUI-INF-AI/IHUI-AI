// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 透明悬浮回归锁(2026-12-18)。
 *
 * 李总「底部菜单栏区域的上下左右能不能变成透明的,让页面内容可以滚动到下面时也能看到,
 * 顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」。
 *
 * 本套件钉住:
 *   ① docked 与普通态一样是绝对悬浮的透明覆盖层(root/wrapper 无底色、无实底垫片、无占位高度);
 *   ② 任何态都不再渲染底部淡出渐变(BottomFadeMask 已从 TabBar 摘除);
 *   ③ 只有胶囊本身是实底并挂统一悬浮投影(FLOATING_BAR_ELEVATION,见 bar-surface.test.ts 同锁)。
 */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { I18nProvider } from '../../i18n'
import TabBar from '../TabBar'
import { tabBarFloatGap, tabBarHeightFor } from '../TabBar.styles'

const renderTabBar = (docked: boolean) =>
  render(
    <I18nProvider>
      <TabBar activeTab="home" onChange={() => {}} docked={docked} />
    </I18nProvider>,
  )

describe('TabBar 透明悬浮底栏', () => {
  it('docked 态也是透明绝对悬浮层:无渐变、无实底垫片、胶囊按底距定位', () => {
    const { container } = renderTabBar(true)
    const root = container.querySelector('[data-testid="tabbar-root"]') as HTMLElement | null
    const wrapper = container.querySelector('[data-testid="tabbar-wrapper"]') as HTMLElement | null
    const capsule = container.querySelector('[data-testid="tabbar-capsule"]') as HTMLElement | null
    expect(root).not.toBeNull()
    expect(wrapper).not.toBeNull()
    expect(capsule).not.toBeNull()

    // 根与定位层全透明、绝对定位覆盖在内容之上
    expect(root!.style.position).toBe('absolute')
    expect(root!.style.backgroundColor).toBe('')
    expect(wrapper!.style.position).toBe('absolute')
    expect(wrapper!.style.backgroundColor).toBe('')
    expect(wrapper!.style.bottom).toBe(`${tabBarFloatGap(0, true)}px`)
    // 透明定位层下只有一枚胶囊,不再有 16dp 实底空隙/手势区实底/圆角垫底
    expect(wrapper!.children).toHaveLength(1)
    expect(wrapper!.firstElementChild).toBe(capsule)
    expect(capsule!.style.height).toBe(`${tabBarHeightFor()}px`)

    // 不再有任何淡出渐变
    expect(container.querySelectorAll('linearGradient')).toHaveLength(0)
  })

  it('普通悬浮态与 docked 态同构:透明覆盖层 + 单枚胶囊 + 无渐变', () => {
    const { container } = renderTabBar(false)
    const root = container.querySelector('[data-testid="tabbar-root"]') as HTMLElement | null
    const wrapper = container.querySelector('[data-testid="tabbar-wrapper"]') as HTMLElement | null
    expect(root!.style.position).toBe('absolute')
    expect(root!.style.backgroundColor).toBe('')
    expect(wrapper!.style.bottom).toBe(`${tabBarFloatGap(0, false)}px`)
    expect(wrapper!.children).toHaveLength(1)
    expect(container.querySelector('[data-testid="tabbar-capsule"]')).not.toBeNull()
    expect(container.querySelectorAll('linearGradient')).toHaveLength(0)
  })

  it('选中态只给当前 Tab 一枚纯色图标底托', () => {
    const { container } = renderTabBar(true)
    expect(container.querySelectorAll('[data-testid="tabbar-active-backdrop"]')).toHaveLength(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
