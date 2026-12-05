// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /start 八卡 → Agent 的登录态自动发送回归。
 *
 * 这里不碰真实账号/数据库：用一次性 auth_token cookie 骗过前端鉴权，
 * 再用 page.route 拦掉后端请求，只断言浏览器真正发出的 /api/ai/chat/stream 载荷。
 * 判别点：点「发布数据」的 AI 代做后，请求 messages[0] 必须是卡片的起始指令，
 * agentTools 必须包含 get_publish_stats —— 这正是上一版只打开页面时缺失的那一步。
 */
import { test, expect } from '@playwright/test'

// 本机无 Playwright 自带 chromium 时可用系统 Edge 跑：
// PLAYWRIGHT_CHANNEL=msedge pnpm exec playwright test ...；CI 不设则走默认 chromium。
test.use({
  launchOptions: process.env.PLAYWRIGHT_CHANNEL
    ? { channel: process.env.PLAYWRIGHT_CHANNEL as 'msedge' }
    : {},
})

test('发布数据卡自动发出起始指令并携带 get_publish_stats', async ({ page }) => {
  test.setTimeout(60_000)
  const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:8801'
  const streams: Array<{ url: string; body: Record<string, unknown> }> = []

  await page.context().addCookies([
    { name: 'auth_token', value: 'e2e-mock-token', url: baseURL, httpOnly: false, sameSite: 'Lax' },
  ])

  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const url = req.url()
    if (url.includes('/api/auth/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          success: true,
          data: { user: { id: 'e2e-mock-user', nickname: 'E2E 验收', username: 'e2e_mock' } },
        }),
      })
    }
    if (url.includes('/api/auth/refresh')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          success: true,
          data: { accessToken: 'e2e-mock-token', refreshToken: 'e2e-mock-refresh' },
        }),
      })
    }
    if (/\/api\/chat\/conversations$/.test(url) && req.method() === 'POST') {
      const now = new Date().toISOString()
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          message: '',
          data: {
            conversation: {
              id: 'e2e-start-conv',
              userId: 'e2e-mock-user',
              title: 'E2E',
              model: 'auto',
              pinned: false,
              archivedAt: null,
              createdAt: now,
              updatedAt: now,
            },
          },
        }),
      })
    }
    if (url.includes('/api/ai/chat/stream')) {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>
      streams.push({ url, body })
      return route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: 'data: {"type":"done"}\n\n',
      })
    }
    if (url.includes('/api/chat') || url.includes('/api/agent')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          success: true,
          data: { conversation: { id: 'e2e-start-conv' } },
        }),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 0, success: true, data: {} }),
    })
  })

  await page.goto(`${baseURL}/start`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  const cards = page.locator('button:has-text("AI 代做")')
  await expect(cards).toHaveCount(8)
  await cards.nth(2).click()
  await expect(page).toHaveURL(/\/chat\?conversationId=/)

  await expect.poll(() => streams.length, { timeout: 15_000 }).toBeGreaterThan(0)
  const payload = streams[0]?.body as {
    messages?: Array<{ content?: string }>
    agentTools?: string[]
  }
  expect(payload.messages?.[0]?.content).toBe(
    '看看最近 30 天的发布数据，并告诉我哪里需要优化。',
  )
  expect(payload.agentTools).toContain('get_publish_stats')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
