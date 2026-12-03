// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect, type Page } from './fixtures'

/**
 * O37/O38 全站空态/错误态 AI 接力 —— 逐页验收(2026-12-03 立)
 *
 * 覆盖五个接入面:
 *  ① 登录回调失败页(/callback)—— 未登录:存档 + 登录续接入口;
 *  ② 搜索错误态(/search 请求失败)—— 未登录:页内诊断卡;
 *  ③ 搜索空态(/search 零结果)—— 「交给 AI」按钮;
 *  ④ 订单空态/错误态(/orders)—— 已登录:诊断端点真打隔离栈后端(不 mock);
 *  ⑤ 支付失败态(/learn/payment/confirm)—— 已登录:诊断端点真打;
 *  ⑥ 工作区上传错误(/workspace/[id])—— 已登录:上传失败 + 诊断卡。
 *
 * 口径:页面数据端点全部 route-mock(不依赖种子数据);唯一**真打**的是
 * POST /api/ai-assist/diagnose —— 它才是本票的后端交付物,必须被端到端量到
 * (LLM 不可达时后端回落规则表,source 两种取值都算通过,只锁 causeCode 可解析)。
 *
 * 截图落 .ihui-agent/tmp/o37-o38/screens/(本机验收证据,gitignored)。
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const SHOTS = path.join(ROOT, '.ihui-agent', 'tmp', 'o37-o38', 'screens')

// dev 档首跑时 next dev 要按需编译每个路由,30s 默认导航预算会被编译吃掉;
// 用例预算放宽到 3 分钟,并在 beforeAll 里先触发全部目标路由的编译。
test.describe.configure({ timeout: 180_000 })

test.beforeAll(async ({ request }) => {
  // 先打一遍目标路由(不带 route-mock),让 next dev 完成按需编译;
  // 编译产物落 .next-e2e-<port>,后续 goto 即热路径。失败(登录墙/404)不影响编译触发。
  test.setTimeout(600_000)
  const warmups = [
    '/callback?platform=wechat&code=WARMUP',
    '/search?q=warmup',
    '/orders',
    '/learn/payment/confirm?orderNo=WARMUP',
    '/workspace/warmup',
  ]
  for (const route of warmups) {
    await request.get(route, { timeout: 180_000 }).catch(() => {})
  }
})

async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true })
}

/** 业务包络 200:{code:0,message,data} —— fetchApi 解析为 success:true */
function ok(data: unknown) {
  return {
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 0, message: 'success', data }),
  }
}

/** 业务包络 200 + 非 0 code —— fetchApi 解析为 success:false(页面进错误态) */
function bizError(code: number, message: string) {
  return {
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code, message, data: null }),
  }
}

test.describe('O37/O38 · 未登录面(匿名诊断卡 + 续接存档)', () => {
  test('① 登录回调失败:失败视图 + 页内诊断卡(匿名态) + 登录续接入口', async ({ page }) => {
    // 真实回调链路(URL 参数解析 → 调后端换 token),只 mock 后端换 token 的结果,
    // 避免 e2e 真的外呼第三方 OAuth 服务(不稳定且出网)。
    await page.route('**/api/auth/wechat/callback*', (route) =>
      route.fulfill(bizError(400, 'E2E 模拟:授权码无效或已过期')),
    )

    await page.goto('/callback?platform=wechat&code=E2E_FAKE_CODE', { timeout: 120_000 })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })

    const card = page.locator('[data-testid="ai-diagnosis-card"]')
    await expect(card).toHaveAttribute('data-state', 'anonymous')
    // 匿名态必须给出「先登录」的可达出口,同时保留「交给 AI」预填
    await expect(card.locator('a[href="/login"]')).toBeVisible()
    await expect(card.locator('[data-testid="ai-assist-button"]')).toBeVisible()

    // 待续上下文必须已存档(键族前缀 ihui.ai-assist.*)——
    // 登录成功后由 AiAssistResumer 自动续接。精确键名属组件实现,此处只锁前缀,
    // 不在测试里复制第二份常量(§22c)。
    const pending = await page.evaluate(() =>
      Object.keys(sessionStorage).filter((k) => k.startsWith('ihui.ai-assist.')),
    )
    expect(pending.length).toBeGreaterThan(0)

    await shot(page, '01-oauth-callback-error-anonymous')
  })

  test('② 搜索错误态:页内诊断卡(匿名态)', async ({ page }) => {
    await page.route('**/api/search*', (route) => route.fulfill(bizError(500, 'E2E 模拟搜索失败')))

    await page.goto('/search?q=e2e-o37', { timeout: 120_000 })
    const card = page.locator('[data-testid="ai-diagnosis-card"]')
    await expect(card).toHaveAttribute('data-state', 'anonymous', { timeout: 20_000 })
    await expect(card.locator('a[href="/login"]')).toBeVisible()

    await shot(page, '02-search-error-anonymous')
  })

  test('③ 搜索空态:「交给 AI」按钮', async ({ page }) => {
    await page.route('**/api/search*', (route) =>
      route.fulfill(ok({ users: [], projects: [], files: [] })),
    )

    await page.goto('/search?q=e2e-o38-no-result', { timeout: 120_000 })
    const button = page.locator('[data-testid="ai-assist-button"]').first()
    await expect(button).toBeVisible({ timeout: 20_000 })

    await shot(page, '03-search-empty-assist-button')
  })
})

test.describe('O37 · 已登录面(诊断端点真打隔离栈后端)', () => {
  test('④ 订单错误态:诊断卡自动发起,后端返回可解析 causeCode', async ({ adminPage }) => {
    await adminPage.route('**/api/orders/me*', (route) =>
      route.fulfill(bizError(500, 'E2E 模拟订单加载失败')),
    )

    await adminPage.goto('/orders', { timeout: 120_000 })
    const card = adminPage.locator('[data-testid="ai-diagnosis-card"]')
    // 已登录 ⇒ 自动发起;后端 LLM 不可达时回落规则表,两条路都会到 ready
    await expect(card).toHaveAttribute('data-state', 'ready', { timeout: 30_000 })
    await expect(card.getByTestId('ai-diagnosis-cause')).not.toBeEmpty()
    await expect(card.getByTestId('ai-diagnosis-source')).not.toBeEmpty()

    await shot(adminPage, '04-orders-error-diagnosis-ready')
  })

  test('④b 订单空态:「交给 AI」按钮', async ({ adminPage }) => {
    await adminPage.route('**/api/orders/me*', (route) =>
      route.fulfill(ok({ list: [], total: 0, page: 1, pageSize: 10 })),
    )

    await adminPage.goto('/orders', { timeout: 120_000 })
    const button = adminPage.locator('[data-testid="ai-assist-button"]').first()
    await expect(button).toBeVisible({ timeout: 20_000 })

    await shot(adminPage, '04b-orders-empty-assist-button')
  })

  test('⑤ 支付失败态:诊断卡自动发起', async ({ adminPage }) => {
    await adminPage.route('**/api/orders/E2E-ORDER-1*', (route) =>
      route.fulfill(
        ok({
          orderNo: 'E2E-ORDER-1',
          type: 'course',
          targetTitle: 'E2E 测试课程',
          payAmount: 99,
          status: 'failed',
          payMethod: null,
          paidAt: null,
          createdAt: '2026-12-03T00:00:00.000Z',
        }),
      ),
    )

    await adminPage.goto('/learn/payment/confirm?orderNo=E2E-ORDER-1', { timeout: 120_000 })
    const card = adminPage.locator('[data-testid="ai-diagnosis-card"]')
    await expect(card).toHaveAttribute('data-state', 'ready', { timeout: 30_000 })
    await expect(card.getByTestId('ai-diagnosis-cause')).not.toBeEmpty()

    await shot(adminPage, '05-payment-failed-diagnosis-ready')
  })

  test('⑥ 工作区上传失败:错误文案 + 诊断卡自动发起', async ({ adminPage }) => {
    await adminPage.route('**/api/workspace/projects/e2e-proj/files*', (route) => {
      if (route.request().method() === 'POST') {
        return route.fulfill(bizError(500, 'E2E 模拟上传失败'))
      }
      return route.fulfill(ok({ files: [] }))
    })
    await adminPage.route('**/api/workspace/projects/e2e-proj', (route) =>
      route.fulfill(
        ok({
          project: {
            id: 'e2e-proj',
            name: 'E2E 项目',
            description: 'O37/O38 验收用',
            updatedAt: '2026-12-03T00:00:00.000Z',
          },
        }),
      ),
    )

    await adminPage.goto('/workspace/e2e-proj', { timeout: 120_000 })
    // 整页有多个 file input(右侧常驻 AI 面板也有附件口),必须用工作区上传区的专属锚点
    const input = adminPage.getByTestId('workspace-upload-input')
    await expect(input).toBeAttached({ timeout: 20_000 })
    await input.setInputFiles({
      name: 'e2e-o37.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('o37 upload failure probe'),
    })

    // 上传失败 ⇒ 错误文案出现,且诊断卡进入 ready(真打后端)
    await expect(adminPage.getByText('E2E 模拟上传失败').first()).toBeVisible({ timeout: 20_000 })
    const card = adminPage.locator('[data-testid="ai-diagnosis-card"]')
    await expect(card).toHaveAttribute('data-state', 'ready', { timeout: 30_000 })
    await expect(card.getByTestId('ai-diagnosis-cause')).not.toBeEmpty()

    await shot(adminPage, '06-workspace-upload-error-diagnosis-ready')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
