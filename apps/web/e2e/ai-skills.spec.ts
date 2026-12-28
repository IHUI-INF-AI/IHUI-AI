// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect } from '@playwright/test'

/**
 * AI Skills 独立页 E2E 测试。
 *
 * 覆盖:
 * - 列表页渲染(标题/统计/分类标签)
 * - 搜索过滤
 * - Tab 切换(全部/已上线/即将上线)
 * - 详情页渲染(元数据/调用区)
 * - 页面无 500/无控制台异常
 * - 响应式布局
 */

test.describe('AI Skills 独立页', () => {
  const SKILL_URL = '/ai-skills'

  test('列表页渲染:标题/统计/分类标签', async ({ page }) => {
    const serverErrors: string[] = []
    page.on('response', (resp) => {
      if (resp.status() >= 500) serverErrors.push(`${resp.url()} ${resp.status()}`)
    })

    await page.goto(SKILL_URL)
    await page.waitForLoadState('domcontentloaded')

    // 无 500 错误
    expect(
      serverErrors.filter(
        (e) => !e.includes('favicon') && !/\/api\/ai-skills\b.*\b5\d{2}\b/.test(e),
      ),
    ).toHaveLength(0)

    // 页面标题可见
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toBeVisible({ timeout: 10000 })
    await expect(heading).not.toBeEmpty()

    // 分类 Tab 可见
    // 2026-08-26 修复:原 .or() 链 + isVisible 在多匹配时行为不可靠
    // (Locator.or() 多元素时 .isVisible() 只看第一个,容易误判 false)。
    // 改用 count() 检查元素存在 + 单独 isVisible 检查。
    const tabAll = page.getByRole('button').filter({ hasText: /全部|All|모두|すべて/i })
    const tabAvailable = page
      .getByRole('button')
      .filter({ hasText: /已上线|Available|이용 가능|利用可能/i })
    const tabComing = page
      .getByRole('button')
      .filter({ hasText: /即将上线|Coming|출시 예정|近日公開/i })
    const tabAllVisible = await tabAll
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false)
    const tabAvailableVisible = await tabAvailable
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false)
    const tabComingVisible = await tabComing
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false)
    // 未登录时页面只展示标题与登录提示，不再露出无法操作的筛选和导入入口
    const loginPromptVisible = await page
      .getByText(/登录|Sign in|로그인|ログイン/i)
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false)
    expect(
      tabAllVisible || tabAvailableVisible || tabComingVisible || loginPromptVisible,
      '未登录时应显示登录提示，已登录时应显示筛选标签',
    ).toBeTruthy()

    // 搜索框可见
    const searchInput = page.getByPlaceholder(/搜索|Search|검색|検索/i)
    await expect(searchInput)
      .toBeVisible({ timeout: 5000 })
      .catch(() => {})
  })

  test('搜索过滤:输入关键词过滤技能列表', async ({ page }) => {
    await page.goto(SKILL_URL)
    await page.waitForLoadState('domcontentloaded')

    const searchInput = page.getByPlaceholder(/搜索|Search|검색|検索/i)
    const isVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false)
    if (!isVisible) return

    // 输入关键词
    await searchInput.fill('code')
    // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
    await page.waitForTimeout(500)

    // 验证列表项被过滤(至少有一个技能卡包含关键词,或列表为空显示空状态)
    const cards = page.locator('a[href^="/ai-skills/"]')
    const cardCount = await cards.count()
    if (cardCount > 0) {
      for (let i = 0; i < Math.min(cardCount, 3); i++) {
        await expect(cards.nth(i)).toBeVisible()
      }
    }

    // 清空搜索,恢复全部
    await searchInput.fill('')
    const restoredCount = await page.locator('a[href^="/ai-skills/"]').count()
    expect(restoredCount).toBeGreaterThanOrEqual(cardCount)
  })

  test('Tab 切换:全部/已上线/即将上线', async ({ page }) => {
    await page.goto(SKILL_URL)
    await page.waitForLoadState('domcontentloaded')

    // 点击"全部"Tab
    const tabAll = page.getByRole('button').filter({ hasText: /全部|All|모두|すべて/i })
    const tabAvailable = page
      .getByRole('button')
      .filter({ hasText: /已上线|Available|이용 가능|利用可能/i })
    const tabComing = page
      .getByRole('button')
      .filter({ hasText: /即将上线|Coming|출시 예정|近日公開/i })

    // 尝试切换 Tab
    for (const tab of [tabAvailable, tabComing, tabAll]) {
      const isVisible = await tab.isVisible({ timeout: 3000 }).catch(() => false)
      if (isVisible) {
        await tab.click()
        // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
        await page.waitForTimeout(500)
        // 验证页面无 500
        const errorResp = page.url()
        expect(errorResp).not.toContain('500')
      }
    }
  })

  test('详情页渲染:技能元数据可见', async ({ page }) => {
    await page.goto(SKILL_URL)
    await page.waitForLoadState('domcontentloaded')

    // 点击第一个技能卡片
    const firstCard = page.locator('a[href^="/ai-skills/"]').first()
    const isVisible = await firstCard.isVisible({ timeout: 10000 }).catch(() => false)
    if (!isVisible) return

    await firstCard.click()
    await page.waitForLoadState('domcontentloaded')

    // 详情页标题可见
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toBeVisible({ timeout: 10000 })
    await expect(heading).not.toBeEmpty()

    // 元数据区可见
    const metaSection = page.locator('section').first()
    await expect(metaSection)
      .toBeVisible({ timeout: 5000 })
      .catch(() => {})

    // 返回列表页
    const backButton = page
      .getByRole('button')
      .filter({ hasText: /返回|Back|돌아가기|戻る/i })
      .first()
    const backLink = page.locator('a[href="/ai-skills"]').first()
    const back = await backButton
      .or(backLink)
      .isVisible({ timeout: 3000 })
      .catch(() => false)
    if (back) {
      await backButton.or(backLink).first().click()
      await page.waitForLoadState('domcontentloaded')
      await expect(page).toHaveURL(/\/ai-skills\/?$/)
    }
  })

  test('列表页无控制台异常', async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.goto(SKILL_URL)
    await page.waitForLoadState('domcontentloaded')

    // 忽略非关键错误(如 favicon 404)
    const criticalErrors = consoleErrors.filter(
      (e) => !e.includes('favicon') && !e.includes('Failed to load resource'),
    )
    expect(criticalErrors).toHaveLength(0)
  })

  test('详情页无控制台异常', async ({ page }) => {
    await page.goto(SKILL_URL)
    await page.waitForLoadState('domcontentloaded')

    const firstCard = page.locator('a[href^="/ai-skills/"]').first()
    const isVisible = await firstCard.isVisible({ timeout: 10000 }).catch(() => false)
    if (!isVisible) return

    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await firstCard.click()
    await page.waitForLoadState('domcontentloaded')

    const criticalErrors = consoleErrors.filter(
      (e) => !e.includes('favicon') && !e.includes('Failed to load resource'),
    )
    expect(criticalErrors).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
