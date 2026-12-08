// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /start 八卡 → Agent 的登录态回归矩阵。
 *
 * 这里不碰真实账号/数据库：用一次性 auth_token cookie 骗过前端鉴权，
 * 再用 page.route 拦掉后端请求，只断言浏览器真正发出的 /api/ai/chat/stream 载荷。
 * 每张卡都必须同时满足三件事：
 * 1. 点击后进入 /chat，输入框带该卡配置的起始指令；
 * 2. 已选工具芯片包含该卡的 agentTool；
 * 3. 只读卡真的发出第一条 message + agentTools，写入卡只预填、绝不自动发送。
 */
import { test, expect, type Page } from '@playwright/test'

import { START_SERVICES } from '../src/config/start-services'

// 本机无 Playwright 自带 chromium 时可用系统 Edge 跑：
// PLAYWRIGHT_CHANNEL=msedge pnpm exec playwright test ...；CI 不设则走默认 chromium。
test.use({
  launchOptions: process.env.PLAYWRIGHT_CHANNEL
    ? { channel: process.env.PLAYWRIGHT_CHANNEL as 'msedge' }
    : {},
})

test.describe.configure({ mode: 'serial' })

type StreamCall = { url: string; body: Record<string, unknown> }

async function mockStartAgentBackend(page: Page, streams: StreamCall[]) {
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
}

for (const service of START_SERVICES) {
  test(`${service.title}卡：${service.agentAutoSend ? '自动执行' : '只预填'}并带 ${service.agentTool}`, async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:8801'
    const streams: StreamCall[] = []

    await page
      .context()
      .addCookies([
        {
          name: 'auth_token',
          value: 'e2e-mock-token',
          url: baseURL,
          httpOnly: false,
          sameSite: 'Lax',
        },
      ])
    await mockStartAgentBackend(page, streams)

    await page.goto(`${baseURL}/start`, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-testid^="start-agent-"]')).toHaveCount(
      START_SERVICES.filter((s) => s.agentTool).length,
    )

    // 等真正水合完成再点卡：SSR 出的按钮先可见，React onClick 还没挂上时
    // 首次真实点击会被吞掉。用命令栏示例按钮做探针，只有 React 处理了才回填输入框。
    const commandInput = page.locator('form[aria-label="用一句话开始"] input').first()
    await expect(async () => {
      await page.getByRole('button', { name: '看看上周发布数据' }).click({ timeout: 3_000 })
      await expect(commandInput).toHaveValue('看看上周发布数据', { timeout: 2_000 })
    }).toPass({ timeout: 15_000 })

    const agentButton = page.getByTestId(`start-agent-${service.id}`)
    await expect(agentButton).toHaveText(service.agentAutoSend ? 'AI 执行' : 'AI 预填')
    await expect(agentButton).toHaveAttribute(
      'title',
      service.agentAutoSend ? '点击后直接执行只读查询' : '点击后预填指令，确认再发送',
    )
    await agentButton.click()
    await expect(page).toHaveURL(/\/chat/)

    const input = page.locator('textarea').first()
    await expect(input).toBeVisible({ timeout: 15_000 })

    if (service.agentAutoSend) {
      await expect.poll(() => streams.length, { timeout: 15_000 }).toBeGreaterThan(0)
      const payload = streams[0]?.body as {
        messages?: Array<{ content?: string }>
        agentTools?: string[]
      }
      expect(payload.messages?.[0]?.content).toBe(service.agentPrompt)
      expect(payload.agentTools).toContain(service.agentTool)
      // 自动发送后输入框清空，指令应已经进入用户消息气泡，而不是只停在草稿里。
      await expect.poll(() => input.inputValue(), { timeout: 10_000 }).toBe('')
      await expect(page.getByText(service.agentPrompt, { exact: true }).first()).toBeVisible()
    } else {
      // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
      await page.waitForTimeout(2_500)
      expect(streams).toHaveLength(0)
      await expect(input).toHaveValue(service.agentPrompt)
    }

    await expect(page.getByText(service.agentTool as string).first()).toBeVisible()
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
