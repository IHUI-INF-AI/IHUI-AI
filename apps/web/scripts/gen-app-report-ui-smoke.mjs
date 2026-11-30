// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 广场举报审核台 UI 实机验收：登录 -> 打开待处置列表 -> 驳回一条重复举报 -> 已处置列表核对
// 用法：node scripts/gen-app-report-ui-smoke.mjs <webBase> <apiBase>
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const WEB = process.argv[2] ?? 'http://127.0.0.1:3005'
const API = process.argv[3] ?? 'http://127.0.0.1:8900'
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

await step('举报审核台加载', async () => {
  await page.goto(`${WEB}/admin/gen-apps/reports`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: '应用广场举报' }).waitFor({ timeout: 180000 })
  await page.getByText('周末亲子活动报名', { exact: true }).first().waitFor({ timeout: 60000 })
  await page.screenshot({ path: `${OUT}/gen-app-reports-pending.png`, fullPage: true })
})

await step('驳回重复举报并二次确认', async () => {
  const row = page.locator('tr', { hasText: '疑似重复活动' }).first()
  if ((await row.count()) === 0) return
  await row.getByRole('button', { name: '驳回' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor({ timeout: 15000 })
  await dialog.getByRole('button', { name: '驳回举报' }).click()
  await page.getByText('已驳回举报').waitFor({ timeout: 30000 })
})

await step('已处置列表核对', async () => {
  await page.getByRole('button', { name: '已处置' }).click()
  await page.getByText('已驳回', { exact: true }).first().waitFor({ timeout: 30000 })
  await page.screenshot({ path: `${OUT}/gen-app-reports-resolved.png`, fullPage: true })
})

await browser.close()
const report = { web: WEB, api: API, steps, errors: errors.map((e) => e.replace(/token=[^&' ]+/g, 'token=<redacted>')).slice(0, 30) }
fs.writeFileSync(`${OUT}/gen-app-report-ui-smoke.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (steps.some((s) => !s.ok)) process.exit(2)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
