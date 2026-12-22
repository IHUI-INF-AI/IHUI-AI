// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 透明悬浮底栏 + 四周遮罩回归锁(2026-12-18)。
 *
 * 李总「底部菜单栏区域的上下左右能不能变成透明的,让页面内容可以滚动到下面时也能看到,
 * 顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」→「底部菜单栏上下左右的模糊遮罩为啥
 * 给我弄没了」→「那怎么不透明呢」→「现成的左侧侧边栏上下都有渐变遮罩啊」。
 * 终态:保留透明悬浮与统一投影,胶囊上方渐隐带直接复用左侧侧边栏那套现成的边缘渐变
 * (共享 bottom-fade-spec / buildEdgeFadeStops):只有一条 24px 高渐变带,底边贴胶囊顶沿,
 * 由透明渐浓到页底色;胶囊下方与四周保持全透明,滚动内容可透出(不再铺页底色实底挡内容)。
 *
 * 本套件钉住:
 *   ① docked 与普通态一样是绝对悬浮的透明覆盖层(root/wrapper 无底色、无实底垫片、无占位高度);
 *   ② 两种态都渲染 24px 边缘渐变带,渐变为 0→1 两停点,底边距 = 胶囊顶沿,层级在胶囊之下,
 *      且遮罩内只有渐变一层、没有任何实底铺块;
 *   ③ 只有胶囊本身是实底并挂统一悬浮投影(FLOATING_BAR_ELEVATION,见 bar-surface.test.ts 同锁)。
 */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { I18nProvider } from '../../i18n'
import TabBar from '../TabBar'
import { TAB_BAR_RADIUS, tabBarFloatGap, tabBarHeightFor } from '../TabBar.styles'

const renderTabBar = (docked: boolean) =>
  render(
    <I18nProvider>
      <TabBar activeTab="home" onChange={() => {}} docked={docked} />
    </I18nProvider>,
  )

describe('TabBar 透明悬浮底栏与四周遮罩(现成 EdgeFadeMask 24px 边缘渐变)', () => {
  it('docked 态:透明绝对悬浮层 + 胶囊四周边缘渐变遮罩,无实底垫片', () => {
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

    // 胶囊上方渐隐带在胶囊之下(先渲染遮罩,后渲染 wrapper):走现成 EdgeFadeMask 两停点
    const gradient = container.querySelector('linearGradient#ihuiEdgeFadeMask-bottom')
    expect(gradient, '底部渐隐带缺失').not.toBeNull()
    expect(container.querySelector('linearGradient#ihuiEdgeFade-bottom')).toBeNull()
    const stops = Array.from(gradient!.querySelectorAll('stop'))
    expect(stops).toHaveLength(2)
    expect(stops[0]!.getAttribute('stop-opacity')).toBe('0')
    expect(stops[1]!.getAttribute('stop-opacity')).toBe('1')

    const offset = tabBarHeightFor() + tabBarFloatGap(0, true)
    const svg = gradient!.closest('svg')!
    const fadeView = svg.parentElement as HTMLElement
    expect(fadeView.style.height).toBe(`${EDGE_FADE_HEIGHT_PX}px`)
    const maskView = fadeView.parentElement as HTMLElement
    // 24px 渐隐带 + 圆角高度同色托底(包住胶囊顶角圆角缺口);底边从胶囊顶沿下移一个圆角
    expect(maskView.style.height).toBe(`${EDGE_FADE_HEIGHT_PX + TAB_BAR_RADIUS}px`)
    expect(maskView.style.bottom).toBe(`${offset - TAB_BAR_RADIUS}px`)
    expect(maskView.style.backgroundColor).toBe('')
    expect(maskView.children).toHaveLength(2)
    expect(maskView.firstElementChild).toBe(fadeView)
    expect((maskView.lastElementChild as HTMLElement).style.height).toBe(`${TAB_BAR_RADIUS}px`)
    expect(fadeView.style.backgroundColor).toBe('')
    expect(maskView.style.pointerEvents).toBe('none')
    expect(root!.firstElementChild).toBe(maskView)
    expect(root!.lastElementChild).toBe(wrapper)
  })

  it('普通悬浮态与 docked 态同构:透明覆盖层 + 单枚胶囊 + 同一枚上方渐隐带', () => {
    const { container } = renderTabBar(false)
    const root = container.querySelector('[data-testid="tabbar-root"]') as HTMLElement | null
    const wrapper = container.querySelector('[data-testid="tabbar-wrapper"]') as HTMLElement | null
    expect(root!.style.position).toBe('absolute')
    expect(root!.style.backgroundColor).toBe('')
    expect(wrapper!.style.bottom).toBe(`${tabBarFloatGap(0, false)}px`)
    expect(wrapper!.children).toHaveLength(1)
    expect(container.querySelector('[data-testid="tabbar-capsule"]')).not.toBeNull()

    const gradient = container.querySelector('linearGradient#ihuiEdgeFadeMask-bottom')
    expect(gradient, '悬浮态底部渐隐带缺失').not.toBeNull()
    const svg = gradient!.closest('svg')!
    const maskView = svg.parentElement!.parentElement as HTMLElement
    expect(maskView.style.height).toBe(`${EDGE_FADE_HEIGHT_PX + TAB_BAR_RADIUS}px`)
    expect(maskView.style.bottom).toBe(
      `${tabBarHeightFor() + tabBarFloatGap(0, false) - TAB_BAR_RADIUS}px`,
    )
    expect(maskView.style.backgroundColor).toBe('')
    expect(root!.firstElementChild).toBe(maskView)
    expect(root!.lastElementChild).toBe(wrapper)
  })

  it('选中态只给当前 Tab 一枚纯色图标底托', () => {
    const { container } = renderTabBar(true)
    expect(container.querySelectorAll('[data-testid="tabbar-active-backdrop"]')).toHaveLength(1)
  })
})