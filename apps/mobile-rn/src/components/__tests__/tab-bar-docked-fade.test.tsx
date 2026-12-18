// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 停靠态「边缘淡出」回归锁(2026-12-14)。
 *
 * 为什么要有这一套:2026-11-30 引入占位式停靠(docked)时,把整条 BottomFadeMask 摘掉了
 * —— 当时的理由是「内容已止于胶囊上沿,不再需要遮罩」,但那只解决了「内容被胶囊切住」,
 * 没解决「滚到视口底的内容被生生切断」,视觉上就少掉 Web 侧栏那层过渡。
 * 2026-12-14 李总点名后补回,本套件钉住三件事,任何一条不成立即说明又被摘了:
 *   ① docked 态必须渲染 edge 模式渐变(`ihuiEdgeFade-bottom`);
 *   ② 幅度 = 16dp 实底 + 其上 `EDGE_FADE_HEIGHT_PX` 渐隐(与 Web `ScrollEdgeFades`
 *      同一份 `@ihui/shared/ui/bottom-fade-spec`,改档只改 spec 一处),底边贴 root 顶、只向上溢出;
 *   ③ 悬浮态(不传 docked)仍走旧胶囊几何,不能被这条改动牵连。
 */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { I18nProvider } from '../../i18n'
import TabBar from '../TabBar'
import { TAB_BAR_DOCKED_GAP_PX, tabBarFloatGap, tabBarHeightFor } from '../TabBar.styles'

const renderTabBar = (docked: boolean) =>
  render(
    <I18nProvider>
      <TabBar activeTab="home" onChange={() => {}} docked={docked} />
    </I18nProvider>,
  )

describe('TabBar 停靠态边缘淡出', () => {
  it('docked 态渲染 edge 模式渐变:16dp 实底 + 共享档高度向上渐隐', () => {
    const { container } = renderTabBar(true)
    const gradient = container.querySelector('linearGradient#ihuiEdgeFade-bottom')
    expect(gradient, '停靠态渐变层缺失(又被摘掉了)').not.toBeNull()

    // 停点:底端实底 → 顶端透明(edge='bottom' 的两停点语义,与 Web 同一份 spec)
    const stops = Array.from(gradient!.querySelectorAll('stop'))
    expect(stops).toHaveLength(2)
    expect(stops[0]!.getAttribute('stop-opacity')).toBe('0')
    expect(stops[1]!.getAttribute('stop-opacity')).toBe('1')

    // 几何:定位层高取共享档,底边贴 root 顶(= 胶囊高 + 底距 + 16dp 实底),向上溢出内容区
    const svg = gradient!.closest('svg')!
    const maskDiv = svg.parentElement as HTMLElement
    const posDiv = maskDiv.parentElement as HTMLElement
    expect(posDiv.style.height).toBe(`${EDGE_FADE_HEIGHT_PX}px`)
    expect(posDiv.style.bottom).toBe(
      `${tabBarHeightFor() + tabBarFloatGap(0, true) + TAB_BAR_DOCKED_GAP_PX}px`,
    )
  })

  it('悬浮态仍走旧胶囊几何,不被停靠态渐变替代', () => {
    const { container } = renderTabBar(false)
    expect(container.querySelector('linearGradient#ihuiBottomFade')).not.toBeNull()
    expect(container.querySelector('linearGradient#ihuiEdgeFade-bottom')).toBeNull()
  })

  it('选中态只给当前 Tab 一枚纯色图标底托', () => {
    const { container } = renderTabBar(true)
    expect(container.querySelectorAll('[data-testid="tabbar-active-backdrop"]')).toHaveLength(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
