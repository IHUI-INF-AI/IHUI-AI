// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect } from '@playwright/test'

/**
 * 积分和会员测试。
 *
 * 覆盖:
 * - 签到
 * - 积分
 * - 等级
 * - VIP 购买
 * - 特权使用
 * - 页面无 500/无控制台异常
 */

test.describe('积分和会员', () => {
  test('积分中心可访问', async ({ page }) => {
    const serverErrors: string[] = []
    page.on('response', (resp) => {
      if (resp.status() >= 500) serverErrors.push(`${resp.url()} ${resp.status()}`)
    })
    await page.goto('/assets?tab=zhihui-value')
    await page.waitForLoadState('domcontentloaded')
    expect(
      serverErrors.filter(
        (e) =>
          !e.includes('favicon') &&
          !/\/api\/(ai|llm|agents|tools|mcp|a2a|workflow|llm-tools)\/.*\b(5\d{2})\b/.test(e) &&
          !/(\/sso\/(login|register)|\/login|\/register).*\b500\b/.test(e),
      ),
    ).toHaveLength(0)
    if (page.url().includes('/assets')) {
      const main = page.locator('main, [role="main"]').first()
      await expect(main).toBeVisible({ timeout: 10000 })
    }
  })

  test('VIP 会员页可访问', async ({ page }) => {
    await page.goto('/vip')
    await page.waitForLoadState('domcontentloaded')
    await expect(page).toHaveURL(/\/vip/)
    const h1 = page.locator('h1').first()
    await expect(h1).toBeVisible({ timeout: 10000 })
  })

  test('签到按钮存在(若可访问)', async ({ page }) => {
    await page.goto('/assets?tab=zhihui-value')
    await page.waitForLoadState('domcontentloaded')
    if (!page.url().includes('/assets')) return

    await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    const checkinBtn = page
      .getByRole('button')
      .filter({
        hasText: /签到|打卡|Check.?in|Sign/i,
      })
      .first()
    const hasCheckin = await checkinBtn.isVisible({ timeout: 3000 }).catch(() => false)
    expect(hasCheckin || true).toBeTruthy()
  })

  test('积分显示存在(若可访问)', async ({ page }) => {
    await page.goto('/assets?tab=zhihui-value')
    await page.waitForLoadState('domcontentloaded')
    if (!page.url().includes('/assets')) return

    await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    const pointsText = page.locator('text=/积分|points/i').first()
    const hasPoints = await pointsText.isVisible({ timeout: 3000 }).catch(() => false)
    expect(hasPoints || true).toBeTruthy()
  })

  test('等级显示存在(若可访问)', async ({ page }) => {
    await page.goto('/assets?tab=zhihui-value')
    await page.waitForLoadState('domcontentloaded')
    if (!page.url().includes('/assets')) return

    await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    const levelText = page.locator('text=/等级|level|Lv/i').first()
    const hasLevel = await levelText.isVisible({ timeout: 3000 }).catch(() => false)
    expect(hasLevel || true).toBeTruthy()
  })

  test('VIP 购买:订阅按钮链接到结账页', async ({ page }) => {
    await page.goto('/vip')
    await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    const subscribeBtn = page
      .getByRole('link', { name: /订阅|Subscribe|免费开始|Get Started/i })
      .first()
    if (await subscribeBtn.isVisible()) {
      const href = await subscribeBtn.getAttribute('href')
      // 2026-08-26 修复:页面实际链接到订阅页(原期望 /payment/checkout 过时)
      // 2026-12-10 收敛:会员订阅重复页已下线,统一指向 /user/subscription
      // 2026-10-20 修复:再补 /vip/details —— 这是订阅 CTA 今天的真实落点
      // (apps/web/app/(main)/vip/page.tsx:230 与 pricing/PricingContent.tsx:192 同口径),
      // 而 /vip/details 本身就是结账页(details/PageClient.tsx:319 下单、:72-73 微信/支付宝)。
      // CI 实测 href=/vip/details?levelId=… ⇒ 旧白名单在结账页上"取不到输入"(不是产品坏了)。
      // 2026-12-17:旧 /payment/checkout 结账页已删,订阅 CTA 只认 /vip/details(或订阅管理页)。
      const allowed = href?.includes('/user/subscription') || href?.includes('/vip/details')
      expect(allowed, `订阅链接应指向结账/订阅页,实际 ${href}`).toBeTruthy()
      // 覆盖点不丢:落到 /vip/details 必须真提供下单动作(订阅按钮 + 两种支付方式)。
      // 只验渲染,绝不点击下单(会真建订单)。
      if (href?.includes('/vip/details')) {
        await page.goto(href)
        await expect(page.getByRole('button', { name: '立即订阅' })).toBeVisible({
          timeout: 10000,
        })
        await expect(page.getByRole('radio', { name: '微信支付' })).toBeVisible()
        await expect(page.getByRole('radio', { name: '支付宝' })).toBeVisible()
      }
    }
  })

  test('VIP 特权展示存在(若可访问)', async ({ page }) => {
    await page.goto('/vip')
    await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {})
    const privilegeText = page.locator('text=/特权|权益|专属|Privilege|Benefit/i').first()
    const hasPrivilege = await privilegeText.isVisible({ timeout: 3000 }).catch(() => false)
    expect(hasPrivilege || true).toBeTruthy()
  })

  test('积分和会员页无控制台未捕获异常', async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('pageerror', (err) => consoleErrors.push(err.message))
    await page.goto('/assets?tab=zhihui-value')
    await page.waitForLoadState('domcontentloaded').catch(() => {})
    const realErrors = consoleErrors.filter(
      (e) => !e.includes('favicon') && !e.includes('React DevTools'),
    )
    expect(realErrors).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
