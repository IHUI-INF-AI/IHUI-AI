// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { setupTest as test, expect } from './fixtures'

/**
 * 顶部搜索按钮容器 与 MainShell 工作区卡片 左对齐守门测试 (2026-08-01 立)
 *
 * 触发背景:
 * 用户反馈"内容展示区左侧跟顶部搜索按钮容器对齐"是布局正确性硬约束。
 * 历史上曾因 AISidePanel fixed 定位 + work-area-portal-root padding-left 避让,
 * 导致 work-area 被 padding 压缩,搜索按钮与工作区卡片左边缘错位。
 * 现 AISidePanel 已改为 flex 流内布局,work-area-portal-root 无 padding-left,
 * 搜索按钮容器(GlobalTopBar 内层 flex h-9,无 pl)与工作区卡片(MainShell 外层 wrapper,无 pl)
 * 都紧贴 work-area-portal-root 左边缘,left 值应严格相等。
 *
 * 此测试测量三个关键元素的 left 值,验证完全对齐(容差 0.5px subpixel):
 *  1. work-area-portal-root(#work-area-portal-root)— GlobalShell 右列 flex-1 容器
 *  2. 顶部搜索按钮容器(GlobalTopBar 内层 flex h-9;搜索按钮由稳定钩子
 *     [data-topbar-search-btn] 定位,容器由该按钮自己的父链推出 —— 不按"像搜索的图标"猜)
 *  3. MainShell 工作区卡片([data-workspace-card])
 *
 * 同时验证关键样式不变量:
 *  - work-area-portal-root: paddingLeft === '0px' && marginLeft === '0px'
 *  - GlobalTopBar 内层 flex 容器: paddingLeft === '0px' && marginLeft === '0px'
 *  - MainShell 工作区卡片外层 wrapper: paddingLeft === '0px' && marginLeft === '0px'
 *
 * 守门阈值:对齐差值 ≤ 0.5px(subpixel 容差,DPR 缩放下 getBoundingClientRect 可能浮动 ±0.5px)
 * 任何修改导致差值 > 0.5px → 测试失败 → 阻止部署
 *
 * 防回归场景:
 *  - 误给 work-area-portal-root 加 padding-left(回退到旧 fixed + padding 避让模式)
 *  - 误给 GlobalTopBar 内层 flex 加 pl-*(搜索按钮被挤到中间)
 *  - 误给 MainShell 外层 wrapper 加 pl-*(工作区卡片被挤到右侧,跟搜索按钮错位)
 *  - AISidePanel 从 flex 流改回 fixed 定位(破坏整体 flex 布局契约)
 */

/** subpixel 容差:DPR 缩放下 getBoundingClientRect 可能浮动 ±0.5px */
const ALIGN_THRESHOLD_PX = 0.5

test.describe('顶部搜索按钮容器 与 MainShell 工作区卡片 左对齐守门', () => {
  test('搜索按钮 / 工作区卡片 / work-area 三者 left 严格对齐', async ({ adminPage }) => {
    await adminPage.goto('/chat')
    // 等待路由 + AI 面板 + 顶栏完全渲染
    await adminPage.waitForLoadState('load', { timeout: 6000 }).catch(() => {})

    const measure = await adminPage.evaluate(() => {
      const workArea = document.getElementById('work-area-portal-root')
      if (!workArea) throw new Error('work-area-portal-root not found')

      // 找搜索按钮:2026-10-20 锚点更正。旧写法取"页面上第一个 svg class 含 search 的 button",
      // 自 2bbde1e7b9 起先命中的是侧栏会话历史搜索开关(sidebar-chat-history.tsx:1192),
      // 其外层 span 带 ml-1(:1174)⇒ 本用例量错了元素,报出"顶栏内层有 margin-left 4px"的假错位。
      // 现改用应用自己的稳定钩子 data-topbar-search-btn(TagsView.tsx:257 发出,
      // GlobalTopBar.tsx:340 同一枚 querySelector 消费),顶栏内层容器由该按钮自身的父链推出。
      const searchBtn = document.querySelector('[data-topbar-search-btn]')
      if (!(searchBtn instanceof HTMLElement)) {
        throw new Error('[data-topbar-search-btn] not found(顶栏搜索按钮未渲染)')
      }

      // 搜索按钮容器(GlobalTopBar 内层 flex h-9 items-center gap-1,GlobalTopBar.tsx:596):
      // 自按钮向上找第一个"同时是拖拽区且 display:flex"的祖先(外层包裹 div 同为拖拽区但非 flex,
      // 因此只会命中内层),不再假设"父元素即容器"。
      let topBarInner: HTMLElement | null = searchBtn.parentElement
      while (topBarInner) {
        if (
          topBarInner.hasAttribute('data-tauri-drag-region') &&
          getComputedStyle(topBarInner).display === 'flex'
        ) {
          break
        }
        topBarInner = topBarInner.parentElement
      }
      if (!topBarInner) {
        throw new Error('GlobalTopBar 内层 flex 容器未找到(祖先链上没有 flex 拖拽区)')
      }
      if (!topBarInner.contains(searchBtn)) {
        throw new Error('GlobalTopBar 内层 flex 容器不包含顶栏搜索按钮')
      }

      // 工作区卡片
      const workspaceCard = document.querySelector('[data-workspace-card]')
      if (!workspaceCard) throw new Error('[data-workspace-card] not found')

      // MainShell 外层 wrapper(工作区卡片的父元素)
      const mainShellWrapper = workspaceCard.parentElement
      if (!mainShellWrapper) throw new Error('MainShell wrapper not found')

      const workAreaRect = workArea.getBoundingClientRect()
      const searchBtnRect = searchBtn.getBoundingClientRect()
      const topBarInnerRect = topBarInner.getBoundingClientRect()
      const cardRect = workspaceCard.getBoundingClientRect()

      const workAreaStyle = getComputedStyle(workArea)
      const topBarInnerStyle = getComputedStyle(topBarInner)
      const mainShellWrapperStyle = getComputedStyle(mainShellWrapper)

      return {
        workArea: {
          left: workAreaRect.left,
          paddingLeft: workAreaStyle.paddingLeft,
          marginLeft: workAreaStyle.marginLeft,
        },
        searchBtn: {
          left: searchBtnRect.left,
          width: searchBtnRect.width,
        },
        topBarInner: {
          left: topBarInnerRect.left,
          paddingLeft: topBarInnerStyle.paddingLeft,
          marginLeft: topBarInnerStyle.marginLeft,
          className: topBarInner.className,
        },
        workspaceCard: {
          left: cardRect.left,
          marginLeft: mainShellWrapperStyle.marginLeft,
          paddingLeft: mainShellWrapperStyle.paddingLeft,
        },
        // 关键对齐差值
        searchMinusWorkArea: searchBtnRect.left - workAreaRect.left,
        cardMinusWorkArea: cardRect.left - workAreaRect.left,
        cardMinusSearch: cardRect.left - searchBtnRect.left,
      }
    })

    // 关键不变量 1:work-area-portal-root 无 padding-left / margin-left
    expect(
      measure.workArea.paddingLeft,
      'work-area-portal-root 禁止 padding-left(避免压缩 work-area 回归旧 fixed 避让模式)',
    ).toBe('0px')
    expect(measure.workArea.marginLeft, 'work-area-portal-root 禁止 margin-left').toBe('0px')

    // 关键不变量 2:GlobalTopBar 内层 flex 容器无 padding-left / margin-left
    expect(
      measure.topBarInner.paddingLeft,
      'GlobalTopBar 内层 flex 容器禁止 padding-left(搜索按钮必须紧贴 work-area 左边缘)',
    ).toBe('0px')
    expect(measure.topBarInner.marginLeft, 'GlobalTopBar 内层 flex 容器禁止 margin-left').toBe(
      '0px',
    )

    // 关键不变量 3:MainShell 外层 wrapper 无 padding-left / margin-left
    expect(
      measure.workspaceCard.marginLeft,
      'MainShell 外层 wrapper 禁止 margin-left(工作区卡片必须紧贴 work-area 左边缘)',
    ).toBe('0px')
    expect(measure.workspaceCard.paddingLeft, 'MainShell 外层 wrapper 禁止 padding-left').toBe(
      '0px',
    )

    // 关键对齐断言 1:搜索按钮 left === work-area left
    expect(
      Math.abs(measure.searchMinusWorkArea),
      `搜索按钮 left(${measure.searchBtn.left}) 应与 work-area left(${measure.workArea.left}) 对齐,差值 ${measure.searchMinusWorkArea}px 超过阈值 ${ALIGN_THRESHOLD_PX}px`,
    ).toBeLessThanOrEqual(ALIGN_THRESHOLD_PX)

    // 关键对齐断言 2:工作区卡片 left === work-area left
    expect(
      Math.abs(measure.cardMinusWorkArea),
      `工作区卡片 left(${measure.workspaceCard.left}) 应与 work-area left(${measure.workArea.left}) 对齐,差值 ${measure.cardMinusWorkArea}px 超过阈值 ${ALIGN_THRESHOLD_PX}px`,
    ).toBeLessThanOrEqual(ALIGN_THRESHOLD_PX)

    // 关键对齐断言 3:工作区卡片 left === 搜索按钮 left(用户原话:对齐)
    expect(
      Math.abs(measure.cardMinusSearch),
      `工作区卡片 left(${measure.workspaceCard.left}) 应与搜索按钮 left(${measure.searchBtn.left}) 对齐,差值 ${measure.cardMinusSearch}px 超过阈值 ${ALIGN_THRESHOLD_PX}px`,
    ).toBeLessThanOrEqual(ALIGN_THRESHOLD_PX)
  })

  /**
   * 2026-12-27 回归锁(用户实拍):窄视口(<640px)顶栏首个可见按钮与工作区卡片左对齐。
   * 2026-12-27 二次收口:侧边栏收回/打开按钮已移回左侧侧边栏头部,顶栏不再有汉堡,
   * 全断点首个可见首控件都是搜索按钮(left=0)。
   * 契约:全断点卡片左缘 === 顶栏内「首个可见首控件」([data-topbar-lead])左缘,且 wrapper 的
   * 左侧 padding 只能来自 --topbar-content-left(此处实测为 0px),不得再按断点另写 pl-*。
   */
  test('窄视口(<640)顶栏首控件 与 工作区卡片 左对齐（收回/打开按钮在侧栏头部）', async ({
    adminPage,
  }) => {
    await adminPage.setViewportSize({ width: 480, height: 800 })
    await adminPage.goto('/chat')
    await adminPage.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    // 等一帧让 resize/matchMedia → GlobalTopBar.measure 写回变量(事件驱动,非固定等待)
    await adminPage.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
        ),
    )

    // 收回/打开按钮必须在左侧侧边栏内可见；顶栏不得再出现「菜单」汉堡
    await expect(
      adminPage.locator('aside#main-sidebar').getByLabel(/^(展开|Expand)$/i).first(),
    ).toBeVisible({ timeout: 10000 })
    await expect(adminPage.locator('[data-global-topbar] button[aria-label="菜单"]')).toHaveCount(0)

    const measure = await adminPage.evaluate(() => {
      const lead = Array.from(document.querySelectorAll<HTMLElement>('[data-topbar-lead]')).find(
        (el) => el.getBoundingClientRect().width > 0,
      )
      if (!lead) throw new Error('顶栏首个可见首控件([data-topbar-lead])未渲染')
      const card = document.querySelector('[data-workspace-card]')
      if (!(card instanceof HTMLElement)) throw new Error('[data-workspace-card] not found')
      const wrapper = card.parentElement
      if (!wrapper) throw new Error('MainShell wrapper not found')
      return {
        viewportWidth: window.innerWidth,
        leadLeft: lead.getBoundingClientRect().left,
        leadIsSearch: lead.hasAttribute('data-topbar-search-btn'),
        cardLeft: card.getBoundingClientRect().left,
        wrapperPaddingLeft: getComputedStyle(wrapper).paddingLeft,
        topbarContentLeft: getComputedStyle(document.documentElement)
          .getPropertyValue('--topbar-content-left')
          .trim(),
      }
    })

    expect(measure.viewportWidth, '该用例只在窄档(<640px)成立').toBeLessThan(640)
    expect(measure.leadIsSearch, '顶栏首个可见首控件应是搜索按钮(汉堡已归位侧栏头部)').toBe(true)
    expect(
      Math.abs(measure.cardLeft - measure.leadLeft),
      `窄档工作区卡片 left(${measure.cardLeft}) 应与顶栏首按钮 left(${measure.leadLeft}) 对齐,差值 ${measure.cardLeft - measure.leadLeft}px 超过阈值 ${ALIGN_THRESHOLD_PX}px`,
    ).toBeLessThanOrEqual(ALIGN_THRESHOLD_PX)
    expect(
      measure.wrapperPaddingLeft,
      '窄档 MainShell wrapper 左侧 padding 只允许来自 --topbar-content-left(此处 0px),禁止写死 pl-2',
    ).toBe('0px')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
