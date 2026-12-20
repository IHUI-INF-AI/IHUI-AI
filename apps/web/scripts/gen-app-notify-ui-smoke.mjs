// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 通知设置 UI 实机验收：启用邮件/IM -> 填写目标 -> 保存 -> 刷新回读
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import { createSmokeSteps } from './lib/smoke-steps.mjs'

const WEB = process.argv[2] ?? 'http://127.0.0.1:3005'
const API = process.argv[3] ?? 'http://127.0.0.1:8900'
const APP = '1b1ed8e7-ffec-455b-965d-6cda7ad7db43'
const TENANT = '17568535-5479-4a7e-9402-5fb0659a6a94'
const OUT = 'D:/IHUI-AI/apps/web/.gen-ui-preview'
fs.mkdirSync(OUT, { recursive: true })

const password = process.env.E2E_ADMIN_PASSWORD
if (!password) throw new Error('E2E_ADMIN_PASSWORD is required')
const login = await fetch(`${API}/api/auth/login/username`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password }),
})
if (!login.ok) throw new Error(`login failed: ${login.status}`)
const loginData = await login.json()
const token = loginData.data?.accessToken ?? loginData.data?.token
if (!token) throw new Error('no access token')
// 测试前先关闭，保证“启用”是幂等的
for (const channel of ['email', 'im']) {
  await fetch(`${API}/api/gen-apps/${APP}/notify-configs`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      'X-Tenant-Id': TENANT,
    },
    body: JSON.stringify({ role: 'owner', channel, enabled: false, config: {} }),
  })
}
const cookies = login.headers.getSetCookie().map((raw) => {
  const pair = raw.split(';')[0]
  const idx = pair.indexOf('=')
  return {
    name: pair.slice(0, idx),
    value: pair.slice(idx + 1),
    url: WEB,
    httpOnly: !pair.startsWith('ihui_session_hint='),
    sameSite: 'Lax',
  }
})

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  extraHTTPHeaders: { 'X-Tenant-Id': TENANT },
})
await context.addCookies(cookies)
const page = await context.newPage()
page.setDefaultNavigationTimeout(180000)
page.setDefaultTimeout(60000)
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`)
})

const { steps, step } = createSmokeSteps()
async function openNotify() {
  await page.getByRole('button', { name: '通知', exact: true }).click()
  await page.getByRole('heading', { name: '通知规则' }).waitFor({ timeout: 60000 })
}

await step('设置页通知标签加载', async () => {
  await page.goto(`${WEB}/apps/${APP}/settings`, { waitUntil: 'domcontentloaded' })
  await page
    .getByText(/应用设置 ·/)
    .first()
    .waitFor({ timeout: 180000 })
  await openNotify()
})

await step('启用创建者邮件并保存目标', async () => {
  let owner = page.locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
  await owner.getByRole('button', { name: '邮件', exact: true }).click()
  await page.waitForTimeout(1200)
  if (
    !(await page
      .getByRole('heading', { name: '通知规则' })
      .isVisible()
      .catch(() => false))
  )
    await openNotify()
  owner = page.locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
  await owner.getByText('邮件投递目标').waitFor({ timeout: 30000 })
  await owner.getByPlaceholder(/接收邮箱/).fill('notify-test@example.com')
  await owner.getByRole('button', { name: '保存' }).click()
  await page.waitForTimeout(1200)
})

await step('保存后仍停留在通知标签', async () => {
  await page.getByRole('heading', { name: '通知规则' }).waitFor({ timeout: 30000 })
  const owner = page.locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
  await owner.getByText('邮件投递目标').waitFor({ timeout: 30000 })
})

await step('启用创建者 IM 并保存 Webhook', async () => {
  if (
    !(await page
      .getByRole('heading', { name: '通知规则' })
      .isVisible()
      .catch(() => false))
  )
    await openNotify()
  const owner = page.locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
  await owner.getByRole('button', { name: 'IM', exact: true }).click()
  await page.waitForTimeout(1200)
  if (
    !(await page
      .getByRole('heading', { name: '通知规则' })
      .isVisible()
      .catch(() => false))
  )
    await openNotify()
  const owner2 = page.locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
  await owner2.getByText('IM 机器人').waitFor({ timeout: 30000 })
  await owner2.getByPlaceholder(/机器人 Webhook/).fill('https://example.com/gen-app-webhook')
  await owner2
    .locator('div.rounded-lg.border.border-slate-200.bg-slate-50', { hasText: 'IM 机器人' })
    .getByRole('button', { name: '保存' })
    .click()
  await page.waitForTimeout(1200)
  if (
    !(await page
      .getByRole('heading', { name: '通知规则' })
      .isVisible()
      .catch(() => false))
  )
    await openNotify()
  const ownerBlock = page
    .locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
    .last()
  await ownerBlock.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/gen-app-notify-settings.png`, fullPage: true })
})

await step('刷新后回读配置', async () => {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page
    .getByText(/应用设置 ·/)
    .first()
    .waitFor({ timeout: 60000 })
  await openNotify()
  const owner = page.locator('div.rounded-xl.border.border-slate-200.p-3', { hasText: '创建者' })
  const email = owner.getByPlaceholder(/接收邮箱/)
  const webhook = owner.getByPlaceholder(/机器人 Webhook/)
  await email.waitFor({ timeout: 30000 })
  await webhook.waitFor({ timeout: 30000 })
  if ((await email.inputValue()) !== 'notify-test@example.com')
    throw new Error(`email persisted mismatch: ${await email.inputValue()}`)
  if ((await webhook.inputValue()) !== 'https://example.com/gen-app-webhook')
    throw new Error(`webhook persisted mismatch: ${await webhook.inputValue()}`)
})

// 验收结束把两个渠道关掉，避免测试邮箱/示例 webhook 留在启用态
for (const channel of ['email', 'im']) {
  await fetch(`${API}/api/gen-apps/${APP}/notify-configs`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      'X-Tenant-Id': TENANT,
    },
    body: JSON.stringify({
      role: 'owner',
      channel,
      enabled: false,
      config:
        channel === 'email'
          ? { to: 'notify-test@example.com' }
          : { provider: 'feishu', url: 'https://example.com/gen-app-webhook' },
    }),
  })
}

await browser.close()
const report = {
  web: WEB,
  api: API,
  steps,
  errors: errors.map((e) => e.replace(/token=[^&' ]+/g, 'token=<redacted>')).slice(0, 30),
}
fs.writeFileSync(`${OUT}/gen-app-notify-ui-smoke.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (steps.some((s) => !s.ok)) process.exit(2)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
