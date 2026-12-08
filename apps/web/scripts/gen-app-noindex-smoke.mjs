// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 公开页 / 编辑态 noindex 冒烟：登录后读取 meta robots 与响应头 X-Robots-Tag
// 用法：node scripts/gen-app-noindex-smoke.mjs <webBase> <apiBase>
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const WEB = process.argv[2] ?? 'http://localhost:3005'
const API = process.argv[3] ?? 'http://127.0.0.1:8900'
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
  return { name: pair.slice(0, idx), value: pair.slice(idx + 1), url: WEB, httpOnly: !pair.startsWith('ihui_session_hint='), sameSite: 'Lax' }
})
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'X-Tenant-Id': '17568535-5479-4a7e-9402-5fb0659a6a94' } })
await context.addCookies(cookies)
const page = await context.newPage()
const results = []
for (const [name, path, expectText] of [
  ['公开分享页', '/s/zdb8ms', '周末亲子活动报名'],
  ['编辑态工作区', '/apps/1b1ed8e7-ffec-455b-965d-6cda7ad7db43', '周末亲子活动报名'],
  ['应用设置', '/apps/1b1ed8e7-ffec-455b-965d-6cda7ad7db43/settings', '应用设置'],
  ['我的应用', '/apps', '我的应用'],
]) {
  const resp = await page.goto(`${WEB}${path}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await page.waitForFunction((t) => document.body.innerText.includes(t), expectText, { timeout: 60000 }).catch(() => {})
  const meta = await page.locator('meta[name="robots"]').first().getAttribute('content').catch(() => null)
  const header = resp?.headers()['x-robots-tag'] ?? null
  const combined = `${meta ?? ''} ${header ?? ''}`.toLowerCase()
  const noindex = combined.includes('noindex')
  results.push({ name, path, status: resp?.status() ?? null, metaRobots: meta, xRobotsTag: header, noindex })
  if (!noindex) throw new Error(`${name} missing noindex: meta=${meta} header=${header}`)
}
await browser.close()
const report = { web: WEB, api: API, ok: true, results }
fs.writeFileSync('D:/IHUI-AI/.gen-app-noindex-smoke-20261129.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
