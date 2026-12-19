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
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { TAB_BAR_RADIUS, tabBarFloatGap, tabBarHeightFor, tabBarStyleSheet } from '../TabBar.styles'
import { TAB_BAR_ACCENTS, tabBarAccentFor } from '../tab-bar-accent'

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
    // 卡片底边实体厚度:同圆角底座下移 2dp 包住下圆角,外轮廓描边罩住卡面+厚度并集
    const thicknessBase = container.querySelector(
      '[data-testid="tabbar-thickness-base"]',
    ) as HTMLElement | null
    expect(thicknessBase).not.toBeNull()
    expect(thicknessBase!.style.position).toBe('absolute')
    expect(thicknessBase!.style.top).toBe('2px')
    expect(thicknessBase!.style.bottom).toBe('0px')
    expect(thicknessBase!.style.left).toBe('0px')
    expect(thicknessBase!.style.right).toBe('0px')
    expect(thicknessBase!.style.borderRadius).toBe('12px')
    const outline = container.querySelector('[data-testid="tabbar-outline"]') as HTMLElement | null
    expect(outline).not.toBeNull()
    expect(outline!.style.position).toBe('absolute')
    expect(outline!.style.borderWidth).toBe('1px')
    expect(outline!.style.borderRadius).toBe('12px')
    expect(container.querySelector('[data-testid="tabbar-thickness-edge"]')).toBeNull()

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
    // 渐隐带本体仍是 24px;外盒再向下多接一段胶囊圆角高的同色实底(底边=胶囊顶沿-圆角),
    // 盖住胶囊顶角圆角外的两个缺口;渐隐带本身仍止于胶囊顶沿。
    expect(maskView.style.height).toBe(`${EDGE_FADE_HEIGHT_PX + TAB_BAR_RADIUS}px`)
    expect(maskView.style.bottom).toBe(`${offset - TAB_BAR_RADIUS}px`)
    expect(maskView.style.backgroundColor).toBe('')
    expect(maskView.children).toHaveLength(2)
    expect(maskView.firstElementChild).toBe(fadeView)
    const cornerFill = maskView.lastElementChild as HTMLElement
    expect(cornerFill.style.height).toBe(`${TAB_BAR_RADIUS}px`)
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

  it('选中态底托保持干净白卡面(随主题适配)且全栏只渲染一枚,供切换 Tab 时平滑滑动', () => {
    const { container } = renderTabBar(true)
    const backdrops = container.querySelectorAll('[data-testid="tabbar-active-backdrop"]')
    expect(backdrops).toHaveLength(1)
    const style = (backdrops[0] as HTMLElement).style
    // 整项铺满、上下内缩 4dp,left/width 交给滑动动画控制(不再静态写死)
    expect(style.position).toBe('absolute')
    expect(style.height).toBe('')
    expect(style.top).toBe('4px')
    expect(style.bottom).toBe('4px')
    // 底色固定 tk.surface.card(亮纯白/暗深底),不再压灰发脏、也不随 Tab 染彩
    const card = tokens.surface.card
    const cssCard = card.startsWith('#')
      ? `rgb(${parseInt(card.slice(1, 3), 16)}, ${parseInt(card.slice(3, 5), 16)}, ${parseInt(card.slice(5, 7), 16)})`
      : card
    expect(style.backgroundColor).toBe(cssCard)
    // 底托内凹质感:底托面保持干净白卡面(不压灰发脏),凹槽做成有纵深又不脏的按键倒角——
    // 1dp 实边内圈 + 1dp 上缘实唇 + 6dp/10dp 主内影 + 左侧壁轻遮蔽 + 下缘亮唇
    expect(tabBarStyleSheet.itemBackdrop.backgroundColor).toBe(tokens.surface.card)
    const insetShadows = tabBarStyleSheet.itemBackdrop.boxShadow
    expect(Array.isArray(insetShadows)).toBe(true)
    const shadowList = insetShadows as readonly {
      inset?: boolean
      offsetX?: number
      offsetY?: number
      blurRadius?: number
      spreadDistance?: number
      color?: string
    }[]
    expect(shadowList.length).toBe(5)
    expect(shadowList.every((s) => s.inset === true)).toBe(true)
    const crispRing = shadowList.find((s) => (s.spreadDistance ?? 0) === 1)
    const topLip = shadowList.find((s) => s.offsetY === 1)
    const topShade = shadowList.find((s) => s.offsetY === 6)
    const leftShade = shadowList.find((s) => s.offsetX === 2)
    const bottomLip = shadowList.find((s) => s.offsetY === -2)
    expect(crispRing?.blurRadius).toBe(0)
    expect((crispRing?.color ?? '').startsWith('rgba(0,0,0')).toBe(true)
    expect(topLip?.blurRadius).toBe(0)
    expect(topShade?.blurRadius).toBe(10)
    expect(leftShade?.blurRadius).toBe(5)
    expect(bottomLip?.blurRadius).toBe(3)
    expect((bottomLip?.color ?? '').startsWith('rgba(255,255,255')).toBe(true)
    // 三色无外圈轻立体色阶齐全:天蓝 / 浅紫 / 牙黄,亮暗双档都有实心渐变与底缘色
    for (const tone of ['sky', 'lavender', 'butter'] as const) {
      for (const mode of ['light', 'dark'] as const) {
        const a = TAB_BAR_ACCENTS[mode][tone]
        expect(a.fillFrom).toMatch(/^#[0-9a-f]{6}$/i)
        expect(a.fillMid).toMatch(/^#[0-9a-f]{6}$/i)
        expect(a.fillTo).toMatch(/^#[0-9a-f]{6}$/i)
        expect(a.edge).toMatch(/^#[0-9a-f]{6}$/i)
        expect(a.highlight).toMatch(/^#[0-9a-f]{6}$/i)
        expect(a.fillFrom).not.toBe(a.fillTo)
        expect(a.edgeOpacity).toBeGreaterThan(0)
        expect(a.highlightOpacity).toBeGreaterThan(0)
      }
    }
  })

  it('五枚 Tab 图标全走项目统一的 lucide 圆角线稿,选中态为无外圈描边的实心渐变 + 同色系浅色内雕线 + 底缘,不加粗', () => {
    const { container } = renderTabBar(true)
    const icons = Array.from(container.querySelectorAll('svg')).filter(
      (s) => s.getAttribute('viewBox') === '0 0 24 24',
    )
    // 选中项是「底部厚度边 + 实心主图标 + 同色系浅色内雕线」三层,其余四枚各一层 → 共 7 个 lucide 图标
    expect(icons).toHaveLength(7)
    // 全项目 lucide 线稿语言:圆头圆角,不引入第二套图标字族
    for (const icon of icons) {
      expect(icon.getAttribute('stroke-linecap')).toBe('round')
      expect(icon.getAttribute('stroke-linejoin')).toBe('round')
    }
    const dark = currentRnTheme() === 'dark'
    const homeAccent = tabBarAccentFor('lavender', dark)
    const active3d = container.querySelector('[data-testid="tabbar-active-icon-3d"]') as HTMLElement
    expect(active3d).not.toBeNull()
    const activeIcons = Array.from(active3d.querySelectorAll('svg')).filter(
      (s) => s.getAttribute('viewBox') === '0 0 24 24',
    )
    expect(activeIcons).toHaveLength(3)
    const depthIcon = activeIcons[0]!
    const mainIcon = activeIcons[1]!
    const highlightIcon = activeIcons[2]!
    // 底部厚度边:深一档同色系描边 + 低透明度,只露底缘不做重影
    expect(depthIcon.getAttribute('stroke')).toBe(homeAccent.edge)
    expect(depthIcon.getAttribute('stroke-opacity')).toBe(String(homeAccent.edgeOpacity))
    expect(depthIcon.getAttribute('fill')).toBe(homeAccent.fillTo)
    expect(depthIcon.getAttribute('stroke-width')).toBe('1.9')
    // 主图标:实心渐变填充,描边也用同一条渐变 —— 不画一圈对比色外框
    expect(mainIcon.getAttribute('stroke')).toBe(`url(#${homeAccent.fillGradientId})`)
    expect(mainIcon.getAttribute('fill')).toBe(`url(#${homeAccent.fillGradientId})`)
    expect(mainIcon.getAttribute('stroke-width')).toBe('1.9')
    const gradients = Array.from(active3d.querySelectorAll('linearGradient'))
    expect(gradients).toHaveLength(1)
    expect(gradients[0]!.getAttribute('id')).toBe(homeAccent.fillGradientId)
    const expectedStops = [homeAccent.fillFrom, homeAccent.fillMid, homeAccent.fillTo]
    expect(
      Array.from(gradients[0]!.querySelectorAll('stop')).map((s) => s.getAttribute('stop-color')),
    ).toEqual(expectedStops)
    // 内部浅色雕线:更细的同色系极浅色半透明线,勾回 lucide 原有细节(不用纯白)
    expect(highlightIcon.getAttribute('stroke')).toBe(homeAccent.highlight)
    expect(highlightIcon.getAttribute('stroke-opacity')).toBe(String(homeAccent.highlightOpacity))
    expect(highlightIcon.getAttribute('stroke-width')).toBe('1.05')
    expect(highlightIcon.getAttribute('fill')).toBe('none')
    // 其余四枚维持中性灰线稿、原笔重 1.9
    const inactiveIcons = icons.filter((icon) => !active3d.contains(icon))
    expect(inactiveIcons).toHaveLength(4)
    for (const icon of inactiveIcons) {
      expect(icon.getAttribute('stroke')).toBe(tokens.text.secondary)
      expect(icon.getAttribute('fill')).toBe('none')
      expect(icon.getAttribute('stroke-width')).toBe('1.9')
    }
  })
})
