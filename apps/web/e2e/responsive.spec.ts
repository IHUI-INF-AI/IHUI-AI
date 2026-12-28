// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect } from '@playwright/test'

/**
 * 响应式设计测试。
 *
 * 覆盖:
 * - 移动端视口
 * - 平板视口
 * - 桌面视口
 * - 3 种视口下页面可访问且无 500
 */

// 3 种视口配置
const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 667 }, // iPhone SE
  { name: 'tablet', width: 768, height: 1024 }, // iPad
  { name: 'desktop', width: 1280, height: 800 }, // 桌面
] as const

test.describe('响应式设计 - 多视口', () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name} 视口(${vp.width}x${vp.height})首页可访问`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      const serverErrors: string[] = []
      page.on('response', (resp) => {
        if (resp.status() >= 500) serverErrors.push(`${resp.url()} ${resp.status()}`)
      })
      await page.goto('/')
      await page.waitForLoadState('domcontentloaded')
      // 仅检查 HTML 5xx;API 代理错误(/api/ai/*, AI 服务未启)允许
      const realErrors = serverErrors.filter(
        (e) =>
          !e.includes('favicon') &&
          !e.includes('/api/ai/') &&
          !e.includes('/api/llm/') &&
          !e.includes('/api/agents/') &&
          !e.includes('/api/tools/') &&
          !e.includes('/api/mcp/') &&
          !e.includes('/api/a2a/'),
      )
      expect(realErrors).toHaveLength(0)
      // 页面应渲染
      const body = page.locator('body')
      await expect(body).toBeVisible()
    })
  }

  test('移动端侧边栏收回/打开按钮可见且位于左侧侧边栏内(不再在顶栏)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/')
    await page.waitForLoadState('domcontentloaded')
    // 2026-12-27:收回/打开按钮归位左侧侧边栏头部(logo 下方)，顶栏不再有「菜单」汉堡
    const sidebarBtn = page.locator('aside#main-sidebar').getByLabel(/^(展开|Expand)$/i).first()
    await expect(sidebarBtn).toBeVisible({ timeout: 10000 })
    await expect(page.locator('[data-global-topbar] button[aria-label="菜单"]')).toHaveCount(0)
  })

  test('桌面端导航栏完整可见', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.waitForLoadState('domcontentloaded')
    const nav = page.locator('nav, [role="navigation"]').first()
    await expect(nav).toBeVisible({ timeout: 10000 })
  })

  test('平板视口页面布局不崩溃', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    const consoleErrors: string[] = []
    page.on('pageerror', (err) => consoleErrors.push(err.message))
    await page.goto('/community/plaza')
    await page.waitForLoadState('domcontentloaded')
    const realErrors = consoleErrors.filter(
      (e) => !e.includes('favicon') && !e.includes('React DevTools'),
    )
    expect(realErrors).toHaveLength(0)
  })

  test('移动端登录页可用', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/sso/login')
    // 直连 /sso/login(独立登录页),任意 input 即可
    await expect(page).toHaveURL(/\/sso\/login/)
    // 2026-08-26 修复:登录页首个 input 是隐藏的 file 输入(QR 扫码区),first() 取到不可见元素。
    // 改为断言存在可见的 input(邮箱/账号输入框)。
    await expect(page.locator('input:not([type="file"]):visible').first()).toBeVisible({
      timeout: 10000,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
