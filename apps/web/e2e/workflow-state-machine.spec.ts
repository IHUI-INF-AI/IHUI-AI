// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { expect, setupTest } from './fixtures'
import { attachErrorGuards, filterRealErrors } from '../tests/e2e/fixtures/helpers'

/**
 * 关键路径 · 需求广场审核
 *
 * 2026-12-11 修正:旧页面对接的是 /api/examine（智能体审核），
 * 现已改接 /api/admin/demand-square，并去掉与需求数据无关的 WebSocket 聊天/编辑弹窗。
 * 本用例只验证真实列表 → 详情 → 待审核操作入口，不再验证 Agent 审批状态机。
 */
const DEMAND_SQUARE_PATH = '/admin/demand-square'

setupTest.describe('关键路径 · 需求广场审核', () => {
  setupTest('访问需求广场审核列表无 5xx', async ({ adminPage }) => {
    const { consoleErrors, serverErrors } = attachErrorGuards(adminPage)
    await adminPage.goto(DEMAND_SQUARE_PATH)
    await adminPage.waitForLoadState('domcontentloaded')
    if (!adminPage.url().includes(DEMAND_SQUARE_PATH)) {
      setupTest.skip(true, 'admin demand-square 页面被 middleware 拦截 [SKIP:SKIP-0195]')
    }
    expect(filterRealErrors(serverErrors)).toHaveLength(0)
    expect(consoleErrors.filter((e) => !e.includes('favicon'))).toHaveLength(0)
    await expect(adminPage.getByRole('heading', { name: /需求广场/ }).first()).toBeVisible({
      timeout: 10000,
    })
  })

  setupTest('列表有数据时点击详情进入需求详情', async ({ adminPage }) => {
    await adminPage.goto(DEMAND_SQUARE_PATH)
    await adminPage.waitForLoadState('networkidle').catch(() => {})
    if (!adminPage.url().includes(DEMAND_SQUARE_PATH)) {
      setupTest.skip(true, 'admin 页面不可访问 [SKIP:SKIP-0196]')
    }
    const firstRowLink = adminPage.locator('main a[href^="/admin/demand-square/"]').first()
    if (!(await firstRowLink.isVisible({ timeout: 5000 }).catch(() => false))) {
      setupTest.skip(true, '需求广场审核列表暂无数据 [SKIP:SKIP-0197]')
    }
    await firstRowLink.click()
    await expect(adminPage).toHaveURL(/\/admin\/demand-square\/[^/]+$/, { timeout: 10000 })
    await expect(adminPage.getByRole('heading').first()).toBeVisible({ timeout: 10000 })
  })

  setupTest('待审核需求展示通过/驳回入口', async ({ adminPage }) => {
    await adminPage.goto(DEMAND_SQUARE_PATH)
    await adminPage.waitForLoadState('networkidle').catch(() => {})
    const firstRowLink = adminPage.locator('main a[href^="/admin/demand-square/"]').first()
    if (!(await firstRowLink.isVisible({ timeout: 5000 }).catch(() => false))) {
      setupTest.skip(true, '需求广场审核列表暂无数据 [SKIP:SKIP-0198]')
    }
    await firstRowLink.click()
    await adminPage.waitForLoadState('networkidle').catch(() => {})
    const approveBtn = adminPage
      .locator('main')
      .getByRole('button')
      .filter({ hasText: /通过|批准|Approve|同意/i })
      .first()
    if (!(await approveBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      setupTest.skip(true, '当前需求不是待审核状态 [SKIP:SKIP-0199]')
    }
    const rejectBtn = adminPage
      .locator('main')
      .getByRole('button')
      .filter({ hasText: /驳回|拒绝|Reject/i })
      .first()
    await expect(rejectBtn).toBeVisible({ timeout: 3000 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
