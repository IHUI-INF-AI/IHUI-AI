// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'
// 宽度断言必须读几何档,不能写死 60 —— 否则改档(60→56/64)后这里假红,等于把档位又钉死一份。
// 与 page-indicator-geometry.spec.ts 同一先例(e2e 直连 design-tokens 源码,不进构建)。
import { GEOMETRY_PX } from '../../../packages/design-tokens/src/geometry.js'

/**
 * Sidebar 视觉守门测试。
 *
 * 防止以下回归:
 *   - logo 不渲染或 404(2026-07-17 恢复真实品牌 Logo,允许渐变/图形/嵌入位图)
 *   - collapse 按钮超出侧边栏右边界
 *   - resize 手柄与 border 出现两条线(对齐偏移)
 *   - resize 手柄 hover 时出现蓝色 3px 粗线(应为 1px 低对比细线)
 *   - resize 手柄 focus 时出现浅蓝背景块
 *
 * 2026-07-19:左上角 sidebar 仍是带文字的 ThemeLogo(完整品牌),与页面内其他位置(footer/edu/distribution/brand-icon)用的纯图标 logo.png 区分。
 * Logo 断言:img 存在 + src 指向 logo.svg/bailogo.svg(均带 cache-busting 版本号)+ HTTP 200 + 非空 SVG。
 */
test.describe('Sidebar 视觉守门', () => {
  // 2026-08-26:dev 环境偶发浏览器崩溃(Target page closed,单 worker 也出现),
  // 加 1 次重试兜底环境不稳定(非逻辑失败)
  test.describe.configure({ retries: 1 })
  test.beforeEach(async ({ authenticatedPage }) => {
    // 强制侧边栏展开,避免 localStorage 残留收起态导致 resize 手柄未渲染
    await authenticatedPage.addInitScript(() => {
      localStorage.setItem('sidebar-collapsed', 'false')
    })
    await authenticatedPage.goto('/')
    // 等侧边栏渲染完成
    await expect(authenticatedPage.locator('aside').first()).toBeVisible({ timeout: 15000 })
  })

  test('logo 渲染且资源可访问(真实品牌 Logo,允许渐变/图形)', async ({ authenticatedPage }) => {
    // ThemeLogo 渲染两个 img:浅色 dark:hidden + 深色 hidden dark:block
    const logoImgs = authenticatedPage.locator('aside img[alt="IHUI AI"]')
    const count = await logoImgs.count()
    expect(count).toBeGreaterThanOrEqual(1)

    // 检查 src 指向 logo 文件 + 带 cache-busting 版本号
    const firstSrc = await logoImgs.first().getAttribute('src')
    expect(firstSrc).toMatch(/\/images\/(logo|bailogo)\.svg\?v=/)

    // 拉取 SVG,确认 HTTP 200 + 非空 + 是合法 SVG(含 <svg 或 xmlns)
    const src = await logoImgs.first().evaluate((img) => (img as HTMLImageElement).src)
    const resp = await authenticatedPage.request.get(src)
    expect(resp.status()).toBe(200)
    // 2026-08-26 修复:logo.svg 为 UTF-16LE 编码字节 —— resp.text() 按 UTF-8 解码成乱码,
    // 正则匹配不到 <svg。改用 raw body,检测 BOM/NUL 后按 utf16le 解码(正确方式:
    // 先拿字节再解码;旧写法对"已解码乱码字符串"再 utf16le 编码是错的)。
    const raw = Buffer.from(await resp.body())
    expect(raw.length, 'SVG 不应为空').toBeGreaterThan(100)
    const isUtf16 = raw.includes(0x00) || (raw[0] === 0xff && raw[1] === 0xfe)
    const decoded = isUtf16 ? raw.toString('utf16le') : raw.toString('utf8')
    expect(decoded).toMatch(/<svg|xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  })

  test('collapse 按钮不超出 aside 右边界', async ({ authenticatedPage }) => {
    const aside = authenticatedPage.locator('aside').first()
    const asideBox = await aside.boundingBox()
    expect(asideBox).not.toBeNull()

    // 找 collapse 按钮。2026-08-29 修:图标已从 lucide PanelLeftClose/PanelLeftOpen 换成
    // 自定义 PanelLeftRounded(纯 svg,无 lucide 类名),原 svg.lucide-* 过滤器失配,
    // 导致本用例恒定 test.skip、守门失效。改用 getByLabel 正则定位
    // (nav:collapse/expand → 收起/展开,兼容英文 Collapse/Expand;
    //  aside 内无其他按钮的 aria-label 命中这两个词。
    //  注:不能用 CSS 属性正则 button[aria-label=/…/],该语法会 SyntaxError)
    const collapseBtn = authenticatedPage
      .locator('aside#main-sidebar')
      .getByLabel(/^(收起|展开|Collapse|Expand)$/i)
      .first()

    // 如果侧边栏是收起态,按钮可能是 open 图标;展开态是 close 图标
    const btnVisible = await collapseBtn.isVisible().catch(() => false)
    if (!btnVisible) {
      // 移动端可能隐藏,跳过
      test.skip(true, 'collapse 按钮不可见(可能移动端视图) [SKIP:SKIP-0237]')
      return
    }

    const btnBox = await collapseBtn.boundingBox()
    expect(btnBox).not.toBeNull()

    // 按钮右边缘必须 ≤ aside 右边缘(允许 1px 误差,因 border)
    const asideRight = asideBox!.x + asideBox!.width
    const btnRight = btnBox!.x + btnBox!.width
    expect(btnRight).toBeLessThanOrEqual(asideRight + 1)

    // 按钮右边缘到 aside 右边缘至少有 6px 间隙
    // 2026-08-26 修复:组件折叠态 padding 为 pl-[9px] pr-2(8px,曾为 pr-5=20px),
    // 原断言 ≥15 过时 —— 折叠态实际右间隙 8px(px-2)
    const gap = asideRight - btnRight
    expect(gap).toBeGreaterThanOrEqual(6)
  })

  test('resize 手柄存在且默认无背景色(透明)', async ({ authenticatedPage }) => {
    const handle = authenticatedPage.locator('aside .cursor-col-resize').first()
    await expect(handle).toBeVisible()

    // 默认状态:内层 1px 细线背景透明
    const innerLine = handle.locator('div').first()
    const bg = await innerLine.evaluate((el) => getComputedStyle(el).backgroundColor)
    // 透明 = rgba(0, 0, 0, 0) 或 rgb(0 0 0 / 0)
    expect(bg).toMatch(/rgba?\(0,\s*0,\s*0,\s*0\)|rgba?\(0\s+0\s+0\s+\/\s*0\)/)

    // 确认没有 bg-primary(蓝色 #3b82f6 / rgb(59, 130, 246))
    expect(bg).not.toMatch(/59,\s*130,\s*246|59\s+130\s+246/)
  })

  test('resize 手柄 hover 时显示低对比细线(非蓝色粗线)', async ({ authenticatedPage }) => {
    const handle = authenticatedPage.locator('aside .cursor-col-resize').first()
    const innerLine = handle.locator('div').first()

    // hover 手柄
    await handle.hover()

    // 等 CSS 过渡完成(transition-opacity duration-200)
    // WAIT-POLICY:TIMING-0022 等 CSS 过渡完成(transition-opacity duration-200)
    await authenticatedPage.waitForTimeout(300)

    // 2026-08-26 修复:细线背景是 linear-gradient(走 backgroundImage),backgroundColor
    // 恒为透明 —— 原断言"backgroundColor 非透明"恒失败(即使 opacity:1 已生效)。
    // 改为断言 opacity:1(显现) + backgroundImage 含 linear-gradient + 非蓝色实心。
    const line = await innerLine.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { opacity: cs.opacity, bgImage: cs.backgroundImage, bg: cs.backgroundColor }
    })
    expect(line.opacity, `hover 后细线应显现(opacity=1),实际 ${line.opacity}`).toBe('1')
    expect(line.bgImage, '细线应为渐变而非实心').toContain('linear-gradient')
    // hover 态细线不应是 bg-primary 蓝色实心(渐变中蓝仅中心亮点,整体低对比)
    expect(line.bg).not.toMatch(/59,\s*130,\s*246|59\s+130\s+246/)
  })

  test('resize 手柄 focus 时不出现浅蓝背景块', async ({ authenticatedPage }) => {
    const handle = authenticatedPage.locator('aside .cursor-col-resize').first()

    // 键盘 Tab 聚焦手柄
    await handle.focus()

    // 等 focus-visible 样式应用
    // WAIT-POLICY:TIMING-0021 等 focus-visible 样式应用
    await authenticatedPage.waitForTimeout(100)

    // 检查手柄容器自身的 background-color(不是内层细线)
    const bg = await handle.evaluate((el) => getComputedStyle(el).backgroundColor)
    // 不应该有 bg-primary/10(蓝色 10% 透明 = rgba(59, 130, 246, 0.1))
    expect(bg).not.toMatch(/59,\s*130,\s*246|59\s+130\s+246/)
  })

  test('resize 手柄与 aside border 右边缘对齐(无两条线)', async ({ authenticatedPage }) => {
    const aside = authenticatedPage.locator('aside').first()
    const handle = authenticatedPage.locator('aside .cursor-col-resize').first()
    const innerLine = handle.locator('div').first()

    const asideBox = await aside.boundingBox()
    const lineBox = await innerLine.boundingBox()

    expect(asideBox).not.toBeNull()
    expect(lineBox).not.toBeNull()

    // 内层细线右边缘应与 aside 右边缘对齐(允许 2px 误差,因 right-[-1px] 叠在 border 上)
    const asideRight = asideBox!.x + asideBox!.width
    const lineRight = lineBox!.x + lineBox!.width
    expect(Math.abs(asideRight - lineRight)).toBeLessThanOrEqual(2)

    // 内层细线宽度应是 1px(w-px),不是 3px(旧的 hover:w-[3px])
    expect(lineBox!.width).toBeLessThanOrEqual(2)
  })

  test('语言切换子菜单弹出后完整可见不被裁剪 + 语言徽章渲染', async ({ authenticatedPage }) => {
    // 2026-09-21 迁移:语言切换从底部工具栏 Flag 图标按钮改为用户行下拉菜单的"语言"子菜单。
    // 2026-09-21 二次修(根治 1/4 偶发失败):
    //   ① Radix Sub 只在指针位于 SubTrigger **或** SubContent 内时保持展开;指针停在主菜单
    //      行上不动时,任何一次重排(菜单从 153px 量到 160px 的沉降)都会让命中目标改变,
    //      触发 pointerleave → 300ms 后子菜单自行关闭,而主菜单仍开着(失败快照实证)。
    //      故 hover 展开后必须再把指针移进子菜单第一项 —— 这也是真实用户的鼠标路径。
    //   ② locator.boundingBox() 只等 attached 不等 visible(见 trace 的 waitForSelector
    //      state:"attached"),所以"逐次 round trip 量首项/末项"必然存在两次读取之间菜单
    //      已关闭 → 返回 null 的竞态。改为在页面内一次性原子读取全部几何量。
    // 1. 点击侧边栏底部用户行 trigger(头像+昵称整行)打开用户菜单
    const userRow = authenticatedPage.locator('aside .group\\/row').first()
    await expect(userRow).toBeVisible()
    await userRow.click()

    // 2. hover "语言"项展开子菜单(Radix SubTrigger 靠 pointerenter 展开)
    const langTrigger = authenticatedPage.getByRole('menuitem', { name: '语言' }).first()
    await expect(langTrigger).toBeVisible({ timeout: 3000 })
    await langTrigger.hover()

    const langItems = authenticatedPage.locator('[role="menuitem"]:has(span[data-lang-code])')
    await expect(langItems).toHaveCount(5, { timeout: 5000 })
    // 首末两项都确认可见,再进入"指针驻留在子菜单内"的稳定态
    await expect(langItems.first()).toBeVisible()
    await expect(langItems.last()).toBeVisible()
    await langItems.first().hover()

    // 3. 一次性原子读取:徽章尺寸 / 首末项位置 / 子菜单容器宽度(同一帧内取全,无竞态)
    const geo = await authenticatedPage.evaluate(() => {
      const rect = (el: Element) => {
        const b = el.getBoundingClientRect()
        return { x: b.x, y: b.y, w: b.width, h: b.height }
      }
      const items = Array.from(document.querySelectorAll('[role="menuitem"]')).filter((el) =>
        el.querySelector('span[data-lang-code]'),
      )
      const sub = items[0]?.closest('[role="menu"]')
      const badge = items[0]?.querySelector('span[data-lang-code]')
      // noUncheckedIndexedAccess:索引访问返回 T|undefined,三元判断与第二次索引是两次独立访问,
      // 不产生跨访问收窄(TS2345)——先取局部变量再判空,窄化才生效
      const lastItem = items[items.length - 1]
      return {
        count: items.length,
        badge: badge ? rect(badge) : null,
        first: items[0] ? rect(items[0]) : null,
        last: lastItem ? rect(lastItem) : null,
        sub: sub ? rect(sub) : null,
        viewportHeight: window.innerHeight,
      }
    })
    expect(geo.count, '测量时子菜单必须仍展开(5 项在位)').toBe(5)

    // 4. 语言项徽章 span 有实际尺寸(h-5 w-7 → 20×28)
    expect(geo.badge, '首个语言项的徽章必须可见').not.toBeNull()
    expect(geo.badge!.w).toBeGreaterThan(0)
    expect(geo.badge!.h).toBeGreaterThan(0)

    // 5. 子菜单完整在视口内(不被裁剪)
    expect(geo.first).not.toBeNull()
    expect(geo.first!.y, '语言项 y 坐标应 >= 0(不被顶部裁剪)').toBeGreaterThanOrEqual(0)
    expect(geo.first!.x, '语言项 x 坐标应 >= 0(不被左侧裁剪)').toBeGreaterThanOrEqual(0)
    expect(geo.last).not.toBeNull()
    expect(
      geo.last!.y + geo.last!.h,
      `最后一项底部应 <= 视口高度(不被底部裁剪),实际 ${geo.last!.y + geo.last!.h} vs ${geo.viewportHeight}`,
    ).toBeLessThanOrEqual(geo.viewportHeight)

    // 6. 子菜单容器宽度符合 min-w-[10rem](Radix SubContent,160px 边框内 ≥158px),
    //    不被 aside 宽度限制(子菜单渲染在 Portal,天然不受 aside overflow 影响)
    expect(geo.sub).not.toBeNull()
    expect(
      geo.sub!.w,
      `语言子菜单宽度应 ≥158px(min-w-[10rem]),实际 ${geo.sub!.w}`,
    ).toBeGreaterThanOrEqual(158)

    // 7. 收尾:关闭菜单
    await authenticatedPage.keyboard.press('Escape')
  })
})

/**
 * Sidebar 折叠态尺寸守门测试 (2026-07-19 立)
 *
 * 防止以下回归:
 *   - 折叠态下 NavLink / ExpandableNavItem 父级宽度未统一为 36×36 正方形
 *   - 部分导航项漏改导致折叠态背景容器尺寸不一致(原 bug:43×36 非正方形拉伸)
 *
 * 守门依据:sidebar.tsx 中 NAV_ITEM_COLLAPSED_CLASS = 'w-9 mx-auto justify-center' (36×36)
 * 与新建任务按钮 h-9 w-9 (36×36) 严格统一,所有主导航项背景容器在折叠态下必须是 36×36 正方形。
 */
test.describe('Sidebar 折叠态尺寸守门', () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    // 强制侧边栏折叠
    await authenticatedPage.addInitScript(() => {
      localStorage.setItem('sidebar-collapsed', 'true')
    })
    await authenticatedPage.goto('/')
    await expect(authenticatedPage.locator('aside').first()).toBeVisible({ timeout: 15000 })
    // 等 React hydration + 折叠态样式应用
    // WAIT-POLICY:TIMING-0020 等 React hydration + 折叠态样式应用
    await authenticatedPage.waitForTimeout(500)
  })

  test('折叠态 aside 宽度等于几何档 sidebarCollapsedWidth', async ({ authenticatedPage }) => {
    const aside = authenticatedPage.locator('aside').first()
    const box = await aside.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width, `折叠态 aside 宽度应为 ${GEOMETRY_PX.sidebarCollapsedWidth}px(几何档)`).toBe(
      GEOMETRY_PX.sidebarCollapsedWidth,
    )
  })

  test('折叠态导航项背景容器统一为 36×36 正方形', async ({ authenticatedPage }) => {
    // 收集所有主导航项:
    // - 新建任务按钮 (button.bg-foreground)
    // - NavLink / ExpandableNavItem 父级 (a[href^="/"] 或 button[aria-label])
    // 排除:collapse 按钮(PanelLeftClose/Open)、关闭按钮(X)、底部工具栏按钮(国旗/下载/铃铛/主题)、用户头像
    const navItems = await authenticatedPage.evaluate(() => {
      const aside = document.querySelector('aside')
      if (!aside) return { error: 'no aside' }
      const nav = aside.querySelector('nav')
      if (!nav) return { error: 'no nav' }

      // 排除图标列表(底部工具栏 + 头像 + collapse 按钮等非主导航项)
      const excludeLabels = ['关闭', '收起', '展开', '菜单']

      const items: Array<{
        tag: string
        href: string
        ariaLabel: string
        width: number
        height: number
        isSquare: boolean
        classes: string
      }> = []

      // 新建任务按钮:侧边栏唯一带 aria-pressed 的 button
      const newChatBtn = nav.querySelector('button[aria-pressed]')
      if (newChatBtn) {
        const rect = newChatBtn.getBoundingClientRect()
        items.push({
          tag: 'button',
          href: '',
          ariaLabel: newChatBtn.getAttribute('aria-label') || 'newChat',
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          isSquare: Math.abs(rect.width - rect.height) < 1,
          classes: newChatBtn.className,
        })
      }

      // 所有 nav 内 a[href^="/"] (NavLink 折叠态是 a,ExpandableNavItem 父级折叠态是 button)
      // 折叠态:NavLink 渲染为 <a>,ExpandableNavItem 父级渲染为 <button>
      const candidates = Array.from(
        nav.querySelectorAll('a[href^="/"], button[aria-label]'),
      ) as Array<HTMLElement>

      for (const el of candidates) {
        // 去重:新建任务按钮已在上方 newChatBtn 单独收集(折叠态它也有 aria-label),
        // 避免同一按钮重复计入 count 与断言
        if (el === newChatBtn) continue
        const ariaLabel = el.getAttribute('aria-label') || ''
        // 排除底部工具栏(语言/下载/消息/主题/设置)和用户头像
        if (excludeLabels.some((l) => ariaLabel.includes(l))) continue
        // 排除历史底部工具栏按钮(2026-09-21 已迁入用户菜单,保留过滤防御:
        // 防止导航区 ExpandableNavItem 的"站内消息"等含相同词的 aria-label 项被误计入)
        if (ariaLabel.includes('语言') || ariaLabel.includes('Language')) continue
        if (ariaLabel.includes('下载') || ariaLabel.includes('Download')) continue
        if (ariaLabel.includes('消息') || ariaLabel.includes('Messages')) continue
        if (
          ariaLabel.includes('深色') ||
          ariaLabel.includes('浅色') ||
          ariaLabel.includes('Dark') ||
          ariaLabel.includes('Light')
        )
          continue

        const rect = el.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) continue

        items.push({
          tag: el.tagName,
          href: el.getAttribute('href') || '',
          ariaLabel,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          isSquare: Math.abs(rect.width - rect.height) < 1,
          classes: el.className,
        })
      }

      return { items, count: items.length }
    })

    expect(navItems, `应能读取导航项: ${JSON.stringify(navItems)}`).not.toHaveProperty('error')
    const data = navItems as {
      items: Array<{
        width: number
        height: number
        isSquare: boolean
        ariaLabel: string
        href: string
        classes: string
      }>
      count: number
    }

    // 至少应有 10 个主导航项(home/chatHistory/models/agents/aiWorld/workspace/dashboard/learn 等)
    expect(data.count, `主导航项数量应 >= 10,实际 ${data.count}`).toBeGreaterThanOrEqual(10)

    // 所有项的宽高都应是 36(±1px 误差),且 isSquare=true
    const failures: string[] = []
    for (const item of data.items) {
      if (Math.abs(item.width - 36) > 1 || Math.abs(item.height - 36) > 1 || !item.isSquare) {
        failures.push(
          `${item.ariaLabel || item.href || '未命名'}: ${item.width}×${item.height} isSquare=${item.isSquare} classes="${item.classes}"`,
        )
      }
    }

    expect(
      failures,
      `以下导航项未通过 36×36 正方形守门:\n${failures.join('\n')}\n\n` +
        `所有项:\n${data.items.map((i) => `  - ${i.ariaLabel || i.href}: ${i.width}×${i.height}`).join('\n')}`,
    ).toHaveLength(0)
  })

  test('折叠态全部可见按钮 centerX 极差 ≤0.25px 且等于 aside 中轴', async ({
    authenticatedPage,
  }) => {
    // 2026-12-30 生产事故:折叠态 nav 用非对称 pl-[9px]/pr-2[8px](补一条已不存在的 aside 右边框),
    // 导航列中心落在 30.5px、头尾在 30px —— 150% 缩放取整后肉眼就是「有的居中、有的偏左」。
    // 修复后折叠态 nav 统一 px-2,全栏按钮中心都应等于 aside 中轴(60/2 = 30px)。
    const geom = await authenticatedPage.evaluate(() => {
      const aside = document.querySelector('aside#main-sidebar') || document.querySelector('aside')
      if (!aside) return { error: 'no aside' }
      const ar = aside.getBoundingClientRect()
      const nav = aside.querySelector('nav')
      const navStyle = nav ? getComputedStyle(nav) : null
      const items: Array<{ label: string; center: number }> = []
      for (const el of Array.from(aside.querySelectorAll('a, button'))) {
        const r = el.getBoundingClientRect()
        if (r.width <= 0 || r.height <= 0) continue
        const label =
          el.getAttribute('aria-label') || (el.textContent ?? '').trim().slice(0, 24) || el.tagName
        items.push({ label, center: r.x + r.width / 2 })
      }
      return {
        asideCenter: ar.x + ar.width / 2,
        navPaddingLeft: navStyle?.paddingLeft ?? null,
        navPaddingRight: navStyle?.paddingRight ?? null,
        items,
      }
    })

    expect(geom, `应能读取折叠态几何: ${JSON.stringify(geom)}`).not.toHaveProperty('error')
    const d = geom as Exclude<typeof geom, { error: string }>

    // 折叠态 nav 左右内边距必须对称(同 8px = px-2),杜绝半像素偏移源
    expect(d.navPaddingLeft, `折叠态 nav padding-left 应为 8px,实际 ${d.navPaddingLeft}`).toBe(
      '8px',
    )
    expect(d.navPaddingRight, `折叠态 nav padding-right 应为 8px,实际 ${d.navPaddingRight}`).toBe(
      '8px',
    )
    expect(
      d.items.length,
      `折叠态可见按钮数应 >= 10,实际 ${d.items.length}`,
    ).toBeGreaterThanOrEqual(10)

    const drift = d.items
      .filter((i) => Math.abs(i.center - d.asideCenter) > 0.25)
      .map((i) => `${i.label}: center=${i.center}(aside=${d.asideCenter})`)
    expect(drift, `以下折叠态按钮中心偏离 aside 中轴 >0.25px:\n${drift.join('\n')}`).toHaveLength(0)

    const centers = d.items.map((i) => i.center)
    const spread = Math.max(...centers) - Math.min(...centers)
    expect(spread, `折叠态按钮 centerX 极差应 ≤0.25px,实际 ${spread}px`).toBeLessThanOrEqual(0.25)
  })
})

/**
 * Sidebar 底部 SidebarUserRow 居中 + 间距守门测试 (2026-07-20 立)
 *
 * 防止以下回归(均来自历史事故):
 *   - Radix DropdownMenu.Trigger asChild 透传 button 时,lineHeight: 24px 导致 button 实际 42.66px,
 *     撑出 row 36px 边界,头像视觉"漂浮"(commit e6478b46 修复)
 *   - group/row 子容器无 padding,hover bg 紧贴 button 左 + span 右,文字"贴上按钮右侧"
 *   - gap-1.5(6px) 太小,5 字昵称(系统管理员)视觉上紧贴 button
 *   - 2026-09-07 布局变更:row(button)由 inline-flex 内容宽 → flex w-full 与导航项(NavLink w-full)同宽,
 *     父容器 px-1.5 → px-2 与导航区对齐,justify-center 让内容在行内居中(用户反馈"底部按钮比导航项宽")
 *
 * 守门依据:SidebarUserRow.tsx
 *   - 父容器:`px-2 py-2 bg-background`(2026-10-21 机主定档:纯色底,不做透明/玻璃效果)
 *   - 子容器 `group/row`:`flex h-9 w-full items-center justify-center gap-2 rounded-md px-2.5`
 *   - button:`flex h-9 w-9 shrink-0 items-center justify-center rounded-md`
 *   - span:`min-w-0 truncate text-sm font-medium text-foreground/70`
 *
 * 关键断言:
 *   - rowH === 36(h-9)+ btnH === 36 && btnW === 36(h-9 w-9)
 *   - btnMidY === rowMidY === spanMidY(三中心对齐,diff ≤ 0.5px)
 *   - 左右 padding 对称:button.left - row.left === row.right - span.right(差 ≤ 0.5px)
 *   - gap === 8px:span.left - button.right = 8 ± 0.5px
 *
 * 通过 mock user 注入 localStorage `ihui-auth`(zustand persist 格式)模拟已登录态,
 * 不依赖 api + 数据库,可独立运行。
 */
test.describe('Sidebar 底部 SidebarUserRow 居中 + 间距守门', () => {
  // mock 已登录态 user(zustand persist 标准格式 {state, version})
  const mockAuthState = {
    state: {
      token: 'mock-token-e2e',
      refreshToken: null,
      expiresIn: null,
      isAuthenticated: true,
      user: {
        id: '1',
        nickname: '系统管理员',
        avatar: null,
        phone: '13800138000',
        roleId: 1,
      },
    },
    version: 0,
  }

  test.beforeEach(async ({ authenticatedPage }) => {
    // 注入 mock auth + 强制 sidebar 展开态
    await authenticatedPage.addInitScript((auth) => {
      localStorage.setItem('ihui-auth', JSON.stringify(auth))
      localStorage.setItem('sidebar-collapsed', 'false')
    }, mockAuthState)
    await authenticatedPage.goto('/')
    await expect(authenticatedPage.locator('aside').first()).toBeVisible({ timeout: 15000 })
    // 等 React hydration + useMounted() 返回 true 后 SidebarUserRow 才渲染
    // WAIT-POLICY:TIMING-0019 等 React hydration + useMounted() 返回 true 后 SidebarUserRow 才渲染
    await authenticatedPage.waitForTimeout(800)
  })

  // 提取核心几何断言,light/dark 共用
  async function assertUserRowGeometry(page: Page, mode: 'light' | 'dark') {
    const data = await page.evaluate((evalMode) => {
      const aside = document.querySelector('aside')
      if (!aside) return { error: 'no aside' }

      // group/row 是 SidebarUserRow 的按钮容器 —— 2026-08-26 修复:组件重构后
      // .group/row 类直接加在 <button> 上(row 即 button, h-9=36px),内层直接子元素为
      // [Avatar 容器 span(28px), 昵称 span] —— 旧模型"row 容器 + button 子元素"已失效。
      const row = aside.querySelector('.group\\/row') as HTMLElement | null
      if (!row) return { error: 'no group/row found, SidebarUserRow 未渲染(可能未登录态)' }

      // btn 概念 = row 本身(即 button);gap/对齐用内部两个 span(Avatar + 昵称)
      const btn = row
      const rowSpans = Array.from(row.children).filter((el) => el.tagName === 'SPAN')
      const avatarSpan = (rowSpans[0] as HTMLElement | null) ?? null
      const span = (rowSpans[1] as HTMLSpanElement | null) ?? null
      if (!avatarSpan || !span) return { error: 'no button or span in row' }

      const parent = row.parentElement // px-2 py-2 bg-background
      if (!parent) return { error: 'no parent' }

      const rowRect = row.getBoundingClientRect()
      const btnRect = rowRect // btn 即 row
      const avatarRect = avatarSpan.getBoundingClientRect()
      const spanRect = span.getBoundingClientRect()
      const parentRect = parent.getBoundingClientRect()

      // 计算 4 个关键指标(对齐以 Avatar span 与昵称 span 计,与 row 中心对比)
      const avatarMidY = avatarRect.y + avatarRect.height / 2
      const rowMidY = rowRect.y + rowRect.height / 2
      const spanMidY = spanRect.y + spanRect.height / 2

      // 左右 padding 对称(Avatar 距 row 左边 vs 昵称距 row 右边)
      const leftPadding = avatarRect.x - rowRect.x
      const rightPadding = rowRect.x + rowRect.width - (spanRect.x + spanRect.width)

      // Avatar span 与昵称 span 之间的 gap(button flex gap-2 → 8px)
      const gapBetween = spanRect.x - (avatarRect.x + avatarRect.width)

      // row(button)自身的上下填充(Avatar span 相对 row)
      const btnOverRowTop = avatarRect.y - rowRect.y
      const btnOverRowBottom = rowRect.y + rowRect.height - (avatarRect.y + avatarRect.height)

      // 父容器内 row 居中(左右空白对称)
      const leftSpaceParent = rowRect.x - parentRect.x
      const rightSpaceParent = parentRect.x + parentRect.width - (rowRect.x + rowRect.width)

      return {
        mode: evalMode,
        rowH: rowRect.height,
        rowW: rowRect.width,
        btnH: btnRect.height,
        btnW: btnRect.width,
        spanText: span.textContent,
        spanW: spanRect.width,
        spanTruncated: span.scrollWidth > span.offsetWidth + 1,
        avatarMidY,
        rowMidY,
        spanMidY,
        midYDiffBtnRow: Math.abs(avatarMidY - rowMidY),
        midYDiffSpanRow: Math.abs(spanMidY - rowMidY),
        midYDiffBtnSpan: Math.abs(avatarMidY - spanMidY),
        leftPadding,
        rightPadding,
        paddingSymmetryDiff: Math.abs(leftPadding - rightPadding),
        gapBetween,
        gapExpected: 8,
        btnOverRowTop,
        btnOverRowBottom,
        parentContentW: parentRect.width,
        leftSpaceParent,
        rightSpaceParent,
        parentSymmetryDiff: Math.abs(leftSpaceParent - rightSpaceParent),
        rowClass: row.className,
        btnClass: btn.className,
      }
    }, mode)

    return data
  }

  test('已登录态 light mode:rowH=36 + btnH=36 + 三中心对齐 + 左右 padding 对称 + gap=8px', async ({
    authenticatedPage,
  }) => {
    // 强制 light mode(移除 .dark class)
    await authenticatedPage.evaluate(() => {
      document.documentElement.classList.remove('dark')
    })
    // WAIT-POLICY:TIMING-0018 UI 过渡/水合落定窗口,无公开可观察信号
    await authenticatedPage.waitForTimeout(300)

    // 2026-08-26 修复:等待 SidebarUserRow 渲染(登录态恢复/首屏时序,否则 evaluate 查到
    // "no group/row found" —— light 测试先于 dark 跑,常撞上登录未就绪窗口)
    await authenticatedPage
      .locator('aside .group\\/row')
      .first()
      .waitFor({ state: 'visible', timeout: 10000 })

    const data = await assertUserRowGeometry(authenticatedPage, 'light')
    expect(data, `应能读取 SidebarUserRow DOM 数据: ${JSON.stringify(data)}`).not.toHaveProperty(
      'error',
    )

    const d = data as Exclude<typeof data, { error: string }>
    expect(d.mode).toBe('light')

    // 1. rowH === 36(h-9)
    expect(d.rowH, `rowH 应为 36 (h-9),实际 ${d.rowH}`).toBeCloseTo(36, 0)

    // 2. btnH === 36(h-9);btnW 为整行按钮宽(2026-08-26 修复:组件重构后 .group/row
    // 类在 button 本身,row 即按钮、宽随内容,不再是旧 36×36 独立 button → 只断言高度)
    expect(d.btnH, `btnH 应为 36 (h-9),实际 ${d.btnH}`).toBeCloseTo(36, 0)
    expect(d.btnW, `btnW 应为整行宽 ≥ 80(非 36 独立按钮),实际 ${d.btnW}`).toBeGreaterThan(80)

    // 3. 三中心对齐(diff ≤ 0.5px)
    expect(
      d.midYDiffBtnRow,
      `btnMidY vs rowMidY 偏差应 ≤ 0.5px,实际 ${d.midYDiffBtnRow}`,
    ).toBeLessThanOrEqual(0.5)
    expect(
      d.midYDiffSpanRow,
      `spanMidY vs rowMidY 偏差应 ≤ 0.5px,实际 ${d.midYDiffSpanRow}`,
    ).toBeLessThanOrEqual(0.5)
    expect(
      d.midYDiffBtnSpan,
      `btnMidY vs spanMidY 偏差应 ≤ 0.5px,实际 ${d.midYDiffBtnSpan}`,
    ).toBeLessThanOrEqual(0.5)

    // 4. button 不超出 row 边界(diff ≤ 0.5px)
    expect(
      d.btnOverRowTop,
      `btn 超出 row 顶部应 ≤ 0.5px,实际 ${d.btnOverRowTop}`,
    ).toBeGreaterThanOrEqual(-0.5)
    expect(
      d.btnOverRowBottom,
      `btn 超出 row 底部应 ≤ 0.5px,实际 ${d.btnOverRowBottom}`,
    ).toBeGreaterThanOrEqual(-0.5)

    // 5. 左右 padding 对称(2026-09-07:w-full + justify-center 后 padding 随可用宽度变化,
    //    不再是固定值;下限 = px-2.5(10px),且左右对称差 ≤ 0.5px)
    expect(
      d.leftPadding,
      `leftPadding 应 ≥ 10px (px-2.5),实际 ${d.leftPadding}`,
    ).toBeGreaterThanOrEqual(10)
    expect(
      d.rightPadding,
      `rightPadding 应 ≥ 10px (px-2.5),实际 ${d.rightPadding}`,
    ).toBeGreaterThanOrEqual(10)
    expect(
      d.paddingSymmetryDiff,
      `左右 padding 对称性 diff 应 ≤ 0.5px,实际 ${d.paddingSymmetryDiff}`,
    ).toBeLessThanOrEqual(0.5)

    // 6. gap-2 = 8px(button 跟 span 之间)
    expect(d.gapBetween, `gapBetween 应 ≈ 8px (gap-2),实际 ${d.gapBetween}`).toBeCloseTo(8, 0)

    // 7. 父容器 flex justify-center 居中(左右空白对称,差 ≤ 1px)
    expect(
      d.parentSymmetryDiff,
      `父容器左右空白对称 diff 应 ≤ 1px,实际 ${d.parentSymmetryDiff}`,
    ).toBeLessThanOrEqual(1)

    // 8. span 不应被 truncate(昵称在 sidebar 内应完整显示)
    // 2026-08-26 修复:断言昵称原硬编码 admin"系统管理员",但本 spec 用 authenticatedPage
    // (TEST_USER,昵称 "Test User")→ 改为不依赖具体昵称,仅验证非空 + 未截断。
    expect(d.spanTruncated, `span 不应被 truncate(昵称应完整显示)`).toBe(false)
    expect(d.spanText, `span 昵称不应为空`).toBeTruthy()
  })

  test('已登录态 dark mode:同 light mode 几何一致', async ({ authenticatedPage }) => {
    // 强制 dark mode
    await authenticatedPage.evaluate(() => {
      document.documentElement.classList.add('dark')
    })
    // WAIT-POLICY:TIMING-0017 UI 过渡/水合落定窗口,无公开可观察信号
    await authenticatedPage.waitForTimeout(300)

    const data = await assertUserRowGeometry(authenticatedPage, 'dark')
    expect(data, `应能读取 SidebarUserRow DOM 数据: ${JSON.stringify(data)}`).not.toHaveProperty(
      'error',
    )

    const d = data as Exclude<typeof data, { error: string }>
    expect(d.mode).toBe('dark')

    // dark mode 几何断言与 light mode 一致
    expect(d.rowH, `dark: rowH 应为 36,实际 ${d.rowH}`).toBeCloseTo(36, 0)
    expect(d.btnH, `dark: btnH 应为 36,实际 ${d.btnH}`).toBeCloseTo(36, 0)
    expect(d.btnW, `dark: btnW 应为整行宽 ≥ 80,实际 ${d.btnW}`).toBeGreaterThan(80)
    expect(
      d.midYDiffBtnRow,
      `dark: btnMidY vs rowMidY 偏差应 ≤ 0.5px,实际 ${d.midYDiffBtnRow}`,
    ).toBeLessThanOrEqual(0.5)
    expect(
      d.midYDiffSpanRow,
      `dark: spanMidY vs rowMidY 偏差应 ≤ 0.5px,实际 ${d.midYDiffSpanRow}`,
    ).toBeLessThanOrEqual(0.5)
    expect(
      d.paddingSymmetryDiff,
      `dark: 左右 padding 对称 diff 应 ≤ 0.5px,实际 ${d.paddingSymmetryDiff}`,
    ).toBeLessThanOrEqual(0.5)
    expect(d.gapBetween, `dark: gapBetween 应 ≈ 8px,实际 ${d.gapBetween}`).toBeCloseTo(8, 0)
    expect(
      d.parentSymmetryDiff,
      `dark: 父容器左右空白对称 diff 应 ≤ 1px,实际 ${d.parentSymmetryDiff}`,
    ).toBeLessThanOrEqual(1)
  })

  test('已登录态 hover row 时背景覆盖 button+span+padding(不溢出 row 边界)', async ({
    authenticatedPage,
  }) => {
    // hover SidebarUserRow
    const row = authenticatedPage.locator('aside .group\\/row').first()
    await expect(row).toBeVisible()
    await row.hover()
    // WAIT-POLICY:TIMING-0016 UI 过渡/水合落定窗口,无公开可观察信号
    await authenticatedPage.waitForTimeout(300) // transition-colors duration

    // 读 hover 状态下 row 的 background-color
    const hoverData = await authenticatedPage.evaluate(() => {
      const row = document.querySelector('aside .group\\/row') as HTMLElement | null
      if (!row) return { error: 'no row' }
      const bg = getComputedStyle(row).backgroundColor
      const rowRect = row.getBoundingClientRect()
      // 2026-08-26 修复:组件重构后 .group/row 即 button(row 内无 button 子元素),
      // 用内层 Avatar span(第一 span)计算 padding 语义
      const avatar = Array.from(row.children).find(
        (el) => el.tagName === 'SPAN',
      ) as HTMLElement | null
      const avatarRect = avatar?.getBoundingClientRect()
      return {
        bg,
        rowW: rowRect.width,
        rowH: rowRect.height,
        btnInsideRowLeft: avatarRect ? avatarRect.x - rowRect.x : null,
        btnInsideRowRight: avatarRect
          ? rowRect.x + rowRect.width - (avatarRect.x + avatarRect.width)
          : null,
      }
    })

    expect(hoverData, `hover 数据应可读: ${JSON.stringify(hoverData)}`).not.toHaveProperty('error')
    const hd = hoverData as Exclude<typeof hoverData, { error: string }>

    // hover 背景应非透明(说明 hover:bg-sidebar-item-hover-bg 已应用)
    expect(hd.bg, `hover bg 应非透明,实际 ${hd.bg}`).not.toMatch(
      /rgba?\(0,\s*0,\s*0,\s*0\)|rgba?\(0\s+0\s+0\s+\/\s+0\)/,
    )

    // avatar 应在 row 内部,不贴边(2026-09-07:px-6 → px-2.5,w-full + justify-center 下
    // padding 随可用宽度变化,断言下限 10px 即可)
    expect(
      hd.btnInsideRowLeft,
      `hover 时 avatar 左侧应 ≥ 10px (px-2.5),实际 ${hd.btnInsideRowLeft}`,
    ).toBeGreaterThanOrEqual(10)
    expect(
      hd.btnInsideRowRight,
      `hover 时 avatar 右侧应 > 10px(右侧还有 span + gap + padding),实际 ${hd.btnInsideRowRight}`,
    ).toBeGreaterThan(10)
  })
})

/**
 * Sidebar 折叠/展开布局方向守门测试 (2026-09-09 立,2026-09-21 迁移适配)
 *
 * 防护近期折叠态布局修复的回归:
 *   - 折叠态(60px 条)底部用户行完整落在 aside 界内(原底部工具栏 5 按钮已迁入
 *     用户行下拉菜单,footer 只剩 SidebarUserRow,不再存在横排挤压重叠问题)
 *   - 折叠态 header 拉出按钮不得与 footer 用户行重叠(SSR 展开 HTML 被 CSS 压进
 *     60px 条时,长 logo 与折叠按钮曾重叠)
 *   - 桌面展开态用户行常驻渲染(头像容器 span + 昵称 span)
 *   - 移动抽屉恒展开布局(2026-09-09 修复折叠偏好泄漏:桌面折叠过的用户
 *     打开手机抽屉不应看到折叠态图标条)
 *
 * 定位说明:用户行 aria-label 走 i18n(随语言变),故用结构选择器 .group\/row;
 * 移动抽屉触发按钮 = 左侧侧边栏头部（logo 下方）的收回/打开按钮（aria-label 展开/Expand）。
 */
test.describe('Sidebar 折叠/展开布局方向守门', () => {
  test.describe.configure({ retries: 1 })
  // 2026-09-14:移动视口用例全量 2 workers 负载下 30s 默认 timeout 不够
  // (实测 failed + teardown 连锁超时;单跑恒过,纯预算问题)。
  test.describe.configure({ timeout: 90_000 })

  test('平板视口(640-1023px)折叠态:用户行完整落在 60px aside 界内', async ({
    authenticatedPage,
  }) => {
    // 平板区间:不注入 localStorage 偏好,验证的是"视口强制折叠"本身
    await authenticatedPage.setViewportSize({ width: 900, height: 800 })
    await authenticatedPage.addInitScript(() => {
      localStorage.removeItem('sidebar-collapsed')
    })
    await authenticatedPage.goto('/')
    await expect(authenticatedPage.locator('aside').first()).toBeVisible({ timeout: 15000 })
    // 等 React hydration + isTabletViewport layout effect 切折叠态
    // WAIT-POLICY:TIMING-0015 等 React hydration + isTabletViewport layout effect 切折叠态
    await authenticatedPage.waitForTimeout(500)

    const data = await authenticatedPage.evaluate(() => {
      const aside = document.querySelector('aside')
      const row = aside?.querySelector('.group\\/row')
      if (!aside || !row) return { error: 'no aside or .group/row' }
      const asideRect = aside.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      return {
        asideWidth: Math.round(asideRect.width),
        asideX: asideRect.x,
        asideRight: asideRect.x + asideRect.width,
        row: { x: r.x, y: r.y, w: r.width, h: r.height },
      }
    })

    expect(data, `应能读取折叠态几何: ${JSON.stringify(data)}`).not.toHaveProperty('error')
    const d = data as Exclude<typeof data, { error: string }>

    // 1. 平板区间视口强制折叠:aside = 几何档 sidebarCollapsedWidth
    expect(
      d.asideWidth,
      `平板视口 aside 应为 ${GEOMETRY_PX.sidebarCollapsedWidth}px,实际 ${d.asideWidth}`,
    ).toBe(GEOMETRY_PX.sidebarCollapsedWidth)

    // 2. 用户行完整落在 aside 横向边界内(允许 1px border 误差)
    expect(
      d.row.x,
      `用户行左边界(${d.row.x})应 ≥ aside 左边界(${d.asideX - 1})`,
    ).toBeGreaterThanOrEqual(d.asideX - 1)
    expect(
      d.row.x + d.row.w,
      `用户行右边界(${d.row.x + d.row.w})应 ≤ aside 右边界(${d.asideRight}+1)`,
    ).toBeLessThanOrEqual(d.asideRight + 1)

    // 3. 用户行高度 36px(h-9,与导航项一致)
    expect(d.row.h, `用户行高度应为 36(h-9),实际 ${d.row.h}`).toBe(36)
  })

  test('平板视口折叠态:header 拉出按钮与用户行无重叠', async ({ authenticatedPage }) => {
    await authenticatedPage.setViewportSize({ width: 900, height: 800 })
    await authenticatedPage.goto('/')
    await expect(authenticatedPage.locator('aside').first()).toBeVisible({ timeout: 15000 })
    // WAIT-POLICY:TIMING-0014 UI 过渡/水合落定窗口,无公开可观察信号
    await authenticatedPage.waitForTimeout(500)

    // header 拉出(展开)按钮:aria-label 正则,与现有 collapse 按钮测试同源
    // (2026-08-29 修:自定义 PanelLeftRounded 无 lucide 类名,只能走 getByLabel)
    const expandBtn = authenticatedPage
      .locator('aside#main-sidebar')
      .getByLabel(/^(收起|展开|Collapse|Expand)$/i)
      .first()
    await expect(expandBtn).toBeVisible()
    const expandBox = await expandBtn.boundingBox()
    expect(expandBox).not.toBeNull()

    // 与 footer 用户行断言零相交(矩形面积 = 0)
    const rowBox = await authenticatedPage.evaluate(() => {
      const row = document.querySelector('aside .group\\/row')
      if (!row) return null
      const r = row.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    })
    expect(rowBox, '应能读取用户行几何').not.toBeNull()

    const eb = expandBox!
    const f = rowBox!
    const overlapX = Math.min(eb.x + eb.width, f.x + f.w) - Math.max(eb.x, f.x)
    const overlapY = Math.min(eb.y + eb.height, f.y + f.h) - Math.max(eb.y, f.y)
    const overlapArea = Math.max(0, overlapX) * Math.max(0, overlapY)
    expect(overlapArea, `拉出按钮与用户行相交面积应为 0,实际 ${overlapArea}px²`).toBe(0)
  })

  test('桌面视口(≥1024px)展开态:用户行常驻渲染(头像 + 昵称)', async ({ authenticatedPage }) => {
    await authenticatedPage.setViewportSize({ width: 1280, height: 800 })
    await authenticatedPage.addInitScript(() => {
      localStorage.setItem('sidebar-collapsed', 'false')
    })
    await authenticatedPage.goto('/')
    await expect(authenticatedPage.locator('aside').first()).toBeVisible({ timeout: 15000 })
    // WAIT-POLICY:TIMING-0013 UI 过渡/水合落定窗口,无公开可观察信号
    await authenticatedPage.waitForTimeout(500)

    const data = await authenticatedPage.evaluate(() => {
      const row = document.querySelector('aside .group\\/row')
      if (!row) return { error: 'no .group/row' }
      const r = row.getBoundingClientRect()
      const spans = Array.from(row.querySelectorAll(':scope > span')).map((s) => {
        const sr = s.getBoundingClientRect()
        return { w: Math.round(sr.width), h: Math.round(sr.height), text: s.textContent ?? '' }
      })
      return { h: r.height, spanCount: spans.length, spans }
    })

    expect(data, '应能读取展开态用户行').not.toHaveProperty('error')
    const d = data as Exclude<typeof data, { error: string }>

    // 展开态用户行高 36(h-9),含 2 个直接子 span(头像容器 + 昵称)
    expect(d.h, `用户行高度应为 36(h-9),实际 ${d.h}`).toBe(36)
    expect(d.spanCount, `应含 2 个直接子 span(头像容器+昵称),实际 ${d.spanCount}`).toBe(2)
    // 头像容器 28×28(h-7 w-7)
    expect(d.spans[0]!.w, `头像 span 宽应为 28,实际 ${d.spans[0]!.w}`).toBe(28)
    expect(d.spans[0]!.h, `头像 span 高应为 28,实际 ${d.spans[0]!.h}`).toBe(28)
    // 昵称 span 有文字(已登录态渲染昵称)
    expect(d.spans[1]!.text.length, '昵称 span 应有文字').toBeGreaterThan(0)
  })

  test('移动视口(<640px):折叠偏好 true 时抽屉用户行仍恒展开', async ({ authenticatedPage }) => {
    await authenticatedPage.setViewportSize({ width: 375, height: 667 })
    // 注入桌面折叠偏好(2026-09-09 修复的泄漏场景:旧实现会把它传给抽屉)
    await authenticatedPage.addInitScript(() => {
      localStorage.setItem('sidebar-collapsed', 'true')
    })
    await authenticatedPage.goto('/')

    // 2026-09-14 修复:移动视口下 AI 工作区面板默认全屏(fixed inset-0 z-sticky)盖住
    // 侧栏头部,侧栏收回/打开按钮虽可见但 click 永远等不到 pointer events(与
    // dialog-position-regression 移动端同根因)—— 按真实用户路径先关面板再点侧栏拉出按钮。
    // 注意 goto 后面板水合渲染需要时间,isVisible 即时检查会误判跳过(实测单跑即挂),
    // 必须 waitFor 轮询;面板缺席(≤8s 未出现)则视为已关闭,继续原流程。
    // 2026-11-04 信息架构重构:header 的可见「关闭」收进溢出菜单
    // (`[data-testid="ai-panel-close"]`,Radix DropdownMenu.Item ⇒ role=menuitem)。
    // 面板缺席(≤8s 溢出菜单未出现)则视为已关闭,继续原流程。
    const overflowTrigger = authenticatedPage
      .locator('[data-testid="ai-panel-overflow-trigger"]')
      .first()
    const panelShown = await overflowTrigger
      .waitFor({ state: 'visible', timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    if (panelShown) {
      await overflowTrigger.click()
      await authenticatedPage.locator('[data-testid="ai-panel-close"]').click()
      // WAIT-POLICY:TIMING-0012 UI 过渡/水合落定窗口,无公开可观察信号
      await authenticatedPage.waitForTimeout(500)
    }

    // 收回/打开按钮唯一归属 = 左侧侧边栏头部（60px 图标条内 logo 下方）——
    // 2026-12-27 二次收口后顶栏不再有汉堡；移动视口点击侧栏头部按钮打开抽屉。
    const menuBtn = authenticatedPage
      .locator('aside#main-sidebar')
      .getByLabel(/^(展开|Expand)$/i)
      .first()
    await expect(menuBtn).toBeVisible({ timeout: 15000 })
    await menuBtn.click()

    // 抽屉是带 role="dialog" 的 aside
    const drawer = authenticatedPage.locator('aside[role="dialog"]')
    await expect(drawer).toBeVisible({ timeout: 10000 })
    // WAIT-POLICY:TIMING-0011 UI 过渡/水合落定窗口,无公开可观察信号
    await authenticatedPage.waitForTimeout(300)
    // 2026-12-27 提示气泡错位回归锁：点击「展开」打开抽屉后，触发按钮被抽屉盖住，
    // 「展开」提示气泡必须已被收起/不渲染，禁止悬浮压在抽屉第一行内容上。
    expect(
      await authenticatedPage.locator('[role="tooltip"]', { hasText: /^(展开|Expand)$/ }).count(),
      '抽屉打开后不得残留悬空的「展开」提示气泡',
    ).toBe(0)

    // 抽屉内用户行必须存在且恒展开布局(collapsed={false}),不受桌面折叠偏好影响:
    // 2 个直接子 span(头像容器 + 昵称)且昵称可见(宽 > 0)
    const drawerRow = await authenticatedPage.evaluate(() => {
      const drawer = document.querySelector('aside[role="dialog"]')
      const row = drawer?.querySelector('.group\\/row')
      if (!row) return null
      const spans = Array.from(row.querySelectorAll(':scope > span'))
      const nameSpan = spans[spans.length - 1]
      return {
        spanCount: spans.length,
        nameVisible: !!nameSpan && nameSpan.getBoundingClientRect().width > 0,
      }
    })
    expect(drawerRow, '抽屉内用户行(.group/row)应存在').not.toBeNull()
    expect(drawerRow!.spanCount, '抽屉用户行应恒展开(2 个直接子 span)').toBe(2)
    expect(drawerRow!.nameVisible, '抽屉用户行昵称 span 应可见(宽 > 0)').toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
