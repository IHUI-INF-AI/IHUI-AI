// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用 UI 烟测：API 登录 -> 注入会话 Cookie -> 实机点击“我的应用/工作区/设置/公开页/广场”
// 用法：node scripts/gen-app-ui-smoke.mjs <webBase> <apiBase>
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const WEB = process.argv[2] ?? 'http://127.0.0.1:3005'
const API = process.argv[3] ?? 'http://127.0.0.1:8899'
const APP_ID = '1b1ed8e7-ffec-455b-965d-6cda7ad7db43'
const SHORT_CODE = 'zdb8ms'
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
const setCookies = login.headers.getSetCookie()
const cookies = setCookies.map((raw) => {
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
if (!cookies.some((c) => c.name === 'auth_token')) throw new Error('no auth_token cookie')

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  extraHTTPHeaders: { 'X-Tenant-Id': '17568535-5479-4a7e-9402-5fb0659a6a94' },
})
await context.addCookies(cookies)
const page = await context.newPage()
page.setDefaultNavigationTimeout(180000)
page.setDefaultTimeout(60000)
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })

const steps = []
async function step(name, fn) {
  try {
    await fn()
    steps.push({ name, ok: true })
  } catch (e) {
    steps.push({ name, ok: false, error: String(e?.message ?? e).slice(0, 300) })
    throw e
  }
}

await step('我的应用列表加载', async () => {
  await page.goto(`${WEB}/apps`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: '我的应用' }).waitFor({ timeout: 60000 })
  await page.getByText('周末亲子活动报名', { exact: true }).first().waitFor({ timeout: 20000 })
  await page.screenshot({ path: `${OUT}/gen-apps-list-admin.png`, fullPage: true })
})

await step('打开应用工作区', async () => {
  const card = page.locator('article', { hasText: '周末亲子活动报名' }).first()
  await card.getByRole('link', { name: '打开' }).click()
  await page.waitForURL(new RegExp(`/apps/${APP_ID}`), { timeout: 20000 })
  await page.waitForLoadState('domcontentloaded')
  await page.waitForFunction(
    (name) => document.body.innerText.includes(name),
    '周末亲子活动报名',
    { timeout: 60000 },
  )
  await page.screenshot({ path: `${OUT}/gen-app-workspace-admin.png`, fullPage: true })
})

await step('应用设置页', async () => {
  await page.goto(`${WEB}/apps/${APP_ID}/settings`, { waitUntil: 'domcontentloaded' })
  await page.getByText(/应用设置 ·/).first().waitFor({ timeout: 60000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/gen-app-settings-admin.png`, fullPage: true })
  const text = await page.locator('body').innerText()
  if (!/发布|数据|通知|版本/.test(text)) throw new Error('settings page content missing')
})

await step('应用分析标签', async () => {
  await page.getByRole('button', { name: '分析', exact: true }).click()
  await page.getByText('基础分析', { exact: true }).waitFor({ timeout: 30000 })
  await page.getByText('访问量', { exact: true }).waitFor({ timeout: 30000 })
  const text = await page.locator('body').innerText()
  if (!/转化率|提交记录|集合分布/.test(text)) throw new Error('analytics page content missing')
  await page.screenshot({ path: `${OUT}/gen-app-analytics-admin.png`, fullPage: true })
})

await step('公开分享页', async () => {
  await page.goto(`${WEB}/s/${SHORT_CODE}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    (name) => document.body.innerText.includes(name),
    '周末亲子活动报名',
    { timeout: 60000 },
  )
  await page.screenshot({ path: `${OUT}/gen-app-public-admin.png`, fullPage: true })
  const text = await page.locator('body').innerText()
  if (!text.includes('周末亲子活动报名')) throw new Error('public page missing app name')
})

await step('应用广场', async () => {
  await page.goto(`${WEB}/app-square`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => document.body.innerText.includes('周末亲子活动报名') || document.body.innerText.includes('0 个应用'),
    undefined,
    { timeout: 60000 },
  ).catch(() => {})
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${OUT}/gen-app-square-admin.png`, fullPage: true })
  const text = await page.locator('body').innerText()
  if (!text.includes('周末亲子活动报名')) throw new Error(`square missing listed app; body=${text.slice(0, 300)}`)
})

await browser.close()
const report = { web: WEB, api: API, steps, errors: errors.map((e) => e.replace(/token=[^&' ]+/g, 'token=<redacted>')).slice(0, 30) }
fs.writeFileSync(`${OUT}/gen-app-ui-smoke.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (steps.some((s) => !s.ok)) process.exit(2)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
