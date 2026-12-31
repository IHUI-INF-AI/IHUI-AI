// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect, type Page } from '@playwright/test'
import path from 'node:path'

/**
 * Tooltip 去箭头浮签回归守卫 (2026-12-31 李总定调:去掉“太卡哇伊”的气泡小尾巴)
 *
 * 历史:
 *   `apps/web/src/components/feedback/Tooltip.tsx` 的 Radix TooltipPrimitive.Content 曾带
 *   `overflow-hidden`,而 Radix 把 Arrow 包在 translateY(100%) 的外溢 wrapper 里(箭头顶在气泡盒
 *   之外)。overflow-hidden 会把箭头整枚切掉 ⇒ 气泡与目标之间留一段空白。
 *   2026-12-31 起全站提示气泡统一为白色细描边浮签,不再渲染任何箭头(DOM 里不应出现
 *   Radix Arrow / 箭头 svg / data-ihui-tooltip-arrow)。
 *
 * 守卫点:
 *   1. 悬停侧边栏导航项触发 feedback Tooltip 后,Content 的 computed overflow 不得为 hidden。
 *   2. 气泡内不得渲染任何箭头元素(svg / Arrow / 箭头标记)。
 *   3. 气泡仍保留 1px 描边与圆角,背景不透明。
 *
 * 复用 sidebar-height-verify.spec.ts 的公开首页入口(无需登录即可渲染侧边栏 + feedback Tooltip)。
 */

const SHOT_DIR = 'tmp/tooltip-arrow-shots'
// 精确匹配桌面侧边栏(排除移动端 dialog 树)
const DESKTOP_ASIDE = 'aside[aria-label="主导航"]:not([role="dialog"])'
// 目标服务器可配置:默认 8801(现网),本地验证修复时指向带修复的 dev server(如 8911)。
const E2E_BASE_URL = process.env.IHUI_E2E_BASE_URL ?? 'http://localhost:8801'

// 侧边栏折叠态的持久化键(Sidebar.tsx:74 读 / :84 写)。
// 关键:NavLink 只在 collapsed=true 时才把导航项包进 feedback/Tooltip
// (src/components/sidebar/NavLink.tsx:78-95);展开态是裸 <Link>,压根没有 Tooltip。
// ⇒ 本守卫必须先进折叠态,否则悬停侧栏永远不会出现 Radix 提示框。
const COLLAPSED_KEY = 'sidebar-collapsed'

/**
 * 载入首页并进入「侧边栏折叠态」。
 * dev 下首屏路由要现编译,故 goto 有重试;折叠态由 localStorage 持久化 ⇒ 写完必须 reload 才生效。
 * theme 一并写入并 reload,保证 reload 之后仍是目标主题(否则深色用例等于白跑)。
 */
async function prepareHome(page: Page, theme: 'light' | 'dark') {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(`${E2E_BASE_URL}/`, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      })
      await page.evaluate(
        ({ collapsedKey, mode }) => {
          try {
            localStorage.setItem(collapsedKey, 'true')
            localStorage.setItem('theme', mode)
          } catch {}
        },
        { collapsedKey: COLLAPSED_KEY, mode: theme },
      )
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 })
      // 折叠态由 Sidebar 的 useEffect 读 localStorage 后才切换,给一拍
      await page.waitForLoadState('load', { timeout: 7500 }).catch(() => {})
      return
    } catch (e) {
      if (attempt === 2) throw e
      await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    }
  }
}

async function assertTooltipNoArrow(page: Page, tag: string, theme: 'light' | 'dark') {
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  await prepareHome(page, theme)
  await expect(page.locator(DESKTOP_ASIDE)).toBeVisible({ timeout: 15000 })
  // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
  await page.waitForTimeout(1000)

  if (theme === 'dark') {
    // 深色态必须真的生效,否则这个用例等于白跑(应用若不读 'theme' 键则手工补 class)
    await page.evaluate(() => {
      document.documentElement.classList.remove('light')
      document.documentElement.classList.add('dark')
    })
    await expect(page.locator('html')).toHaveClass(/dark/, { timeout: 5000 })
    // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
    await page.waitForTimeout(300)
  }

  // 折叠态下 NavLink 才被 feedback/Tooltip 包住;Radix Trigger 会给触发元素打 data-state,
  // 故用 [data-state] 过滤 —— 它同时证明两件事:① 折叠态已生效 ② 它确实是一枚 Tooltip 触发器。
  // (展开态的导航项是裸 <Link>,没有 data-state,也没有 Tooltip ⇒ 悬停它永远不会出提示框。)
  const firstNavLink = page.locator(`${DESKTOP_ASIDE} a[data-testid^="nav-"][data-state]`).first()
  await firstNavLink.waitFor({ state: 'visible', timeout: 20000 })
  await firstNavLink.scrollIntoViewIfNeeded()
  await firstNavLink.hover()
  // 只认 feedback/Tooltip 产出的那枚 Radix tooltip(Radix Content 带 data-side/data-state);
  // 侧栏/页脚里一直挂着的 CSS 二维码提示框也带 role="tooltip" 但没有这些 popper 属性,必须排除。
  // 2026-11-03:原判据 `.text-xs.px-2` 是内容盒的字号档特征类,45525b8354(字号档收口)
  // 已把 text-xs 换成 text-label ⇒ 选择器恒零命中(Tooltip 其实已弹出)。改锚 Radix 自身
  // 的 data-side/data-state,不随样式档位漂移。
  const tip = page.locator('[role="tooltip"][data-side][data-state]').first()
  await expect(tip, `${tag}: feedback Tooltip 应出现`).toBeVisible({ timeout: 10000 })

  // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
  await page.waitForTimeout(300) // 等箭头定位稳定
  await page.screenshot({ path: path.join(SHOT_DIR, `${tag}-tooltip.png`), fullPage: false })

  const data = await tip.evaluate((el) => {
    const content = el as HTMLElement
    const cs = getComputedStyle(content)
    const arrowElements = content.querySelectorAll(
      '[data-radix-tooltip-arrow], [data-radix-popper-arrow], [data-ihui-tooltip-arrow], svg',
    )
    // 用简写读 getComputedStyle 字段：避免分割线守门把「字段名: 取值」误认成 RN 样式对象字面量
    const borderTopWidth = cs.borderTopWidth
    return {
      overflow: cs.overflow,
      overflowY: cs.overflowY,
      borderColor: cs.borderColor,
      borderTopWidth,
      borderTopLeftRadius: cs.borderTopLeftRadius,
      backgroundColor: cs.backgroundColor,
      boxShadow: cs.boxShadow,
      height: content.getBoundingClientRect().height,
      arrowCount: arrowElements.length,
      debugHtml: content.outerHTML.slice(0, 400),
    }
  })

  console.info(`=== ${tag} tooltip DOM ===`)
  console.info(JSON.stringify(data, null, 2))
  console.info(`=== ${tag} console errors ===`)
  console.info(consoleErrors.length === 0 ? '(无)' : consoleErrors.join('\n'))

  // 守卫 1:Content 不靠裁剪藏内容
  expect(
    `${data.overflow} ${data.overflowY}`,
    `${tag}: tooltip 内容盒不得挂 overflow-hidden(气泡应完整可见)`,
  ).not.toContain('hidden')

  // 守卫 2:气泡内不得渲染任何箭头(2026-12-31 全站去小尾巴)
  expect(data.arrowCount, `${tag}: tooltip 不应再渲染箭头(svg/Arrow/箭头标记)`).toBe(0)

  // 守卫 3:仍保留白底 + 1px 内描边 + 圆角(浮签形态不可退化成裸文字;2026-12-31 起
  // 描边由 border 改为 ring-1 ring-inset 以消除上下边缘抗锯齿差异,故查 box-shadow 内描边)
  expect(data.boxShadow, `${tag}: tooltip 应保留 1px 内描边(ring-inset)`).toContain('inset')
  expect(data.boxShadow, `${tag}: tooltip 应保留可见描边色`).not.toBe('none')
  // 守卫 4(2026-12-31 圆角观感根治):描边不得回潮占布局的 border;总高必须为整数像素,
  // 外投影不得回潮(只允许唯一一条 0 0 0 1px inset 内描边),否则上下边缘抗锯齿会再不对称。
  expect(data.borderTopWidth, `${tag}: tooltip 不应回潮占布局的 border 描边`).toBe('0px')
  expect(
    Math.abs(data.height - Math.round(data.height)),
    `${tag}: tooltip 总高必须为整数像素(实测 ${data.height})`,
  ).toBeLessThan(0.05)
  expect(data.boxShadow, `${tag}: tooltip 外投影不得回潮(只允许单条内描边)`).not.toMatch(
    /0px 2px 8px|0px 1px 2px/,
  )
  expect(parseFloat(data.borderTopLeftRadius), `${tag}: tooltip 应保留圆角`).toBeGreaterThan(0)
  expect(data.backgroundColor, `${tag}: tooltip 应保留不透明底色`).not.toBe('rgba(0, 0, 0, 0)')

  // 收尾:确保无 hydration / 运行时报错
  expect(
    consoleErrors.filter((e) => /hydrat|Maximum update depth|Cannot read|undefined is not/.test(e)),
    `${tag}: 不应有 hydration / 运行时报错`,
  ).toHaveLength(0)
}

test.describe('Tooltip 去箭头浮签回归守卫', () => {
  // dev 模式首屏路由现编译,30s 默认预算不够(实测首次 goto+reload 就吃掉大半);
  // 串行跑避免两个 worker 同时压 dev server 造成编译争抢。
  test.describe.configure({ mode: 'serial', timeout: 120_000 })

  test.beforeEach(async ({ context }) => {
    await context.clearCookies()
    await context.clearPermissions()
  })

  test('light mode: 侧边栏 Tooltip 为无箭头白底描边浮签', async ({ page }) => {
    await assertTooltipNoArrow(page, 'light', 'light')
  })

  test('dark mode: 侧边栏 Tooltip 为无箭头白底描边浮签', async ({ page }) => {
    await assertTooltipNoArrow(page, 'dark', 'dark')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
