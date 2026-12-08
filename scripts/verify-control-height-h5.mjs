// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 控件高度 token 的 H5 实拍复验（2026-11-28）。
 *
 * 目的：证明提现页的「按钮偏高」不是靠单测断言，而是 H5 真实布局盒高 = control-height 表：
 *   - 主提交按钮 / 输入框 → touch 44
 *   - 银行卡 / 提现方式 chip → regular 36
 *   - 确认弹层「确认 / 取消」→ touch 44
 *
 * 跑法：先 `pnpm --filter @ihui/miniapp-taro build:h5`（产物 dist/），再：
 *   node scripts/verify-control-height-h5.mjs
 * 依赖：Playwright 从 apps/web 的 @playwright/test 解析；不需登录，API 全部在浏览器侧 mock。
 */
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(path.resolve('apps/web/package.json'))
const { chromium } = require('@playwright/test')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const h5Dir = path.join(root, 'apps', 'miniapp-taro', 'dist')
const shotDir = path.join(root, 'docs', 'engineering', 'assets', 'control-height-2026-11-28')
const port = Number(process.env.VERIFY_PORT || 4179)

if (!existsSync(path.join(h5Dir, 'index.html'))) {
  console.error(`[verify] 缺少 H5 产物：${h5Dir}/index.html；先跑 pnpm --filter @ihui/miniapp-taro build:h5`)
  process.exit(2)
}
mkdirSync(shotDir, { recursive: true })

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
}

const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0])
  const file = path.join(h5Dir, url === '/' ? 'index.html' : url)
  const pick = existsSync(file) && statSync(file).isFile() ? file : path.join(h5Dir, 'index.html')
  res.setHeader('Content-Type', MIME[path.extname(pick)] || 'application/octet-stream')
  createReadStream(pick).pipe(res)
})

await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${port}`

const bankCards = [
  { id: 'bc_h5_first', bankName: '招商银行', number: '**** **** **** 8888', holder: '李**', isDefault: true, readOnly: false },
  { id: 'bc_h5_second', bankName: '建设银行', number: '**** **** **** 6666', holder: '李**', isDefault: false, readOnly: false },
  { id: 'bc_h5_history', bankName: '历史银行', number: '**** **** **** 1234', holder: '李**', isDefault: false, readOnly: true },
]

const measurements = []
let withdrawBody = null

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'zh-CN',
  // H5 产物带 Service Worker 时，Playwright 的 page.route 不拦截 SW 发出的请求；显式禁掉。
  serviceWorkers: 'block',
})
const page = await context.newPage()

// 先注册兜底、后注册具体：Playwright 路由按注册逆序匹配（后注册先命中）。
// 用 context.route 而不是 page.route：页面里的 worker/兼容层发起的请求也要拦。
await context.route('**/api/**', (route) => {
  console.log(`[route:fallback] ${route.request().method()} ${route.request().url()}`)
  return route.fulfill({ json: { code: 0, message: 'ok', data: {} } })
})
await context.route('**/api/wallet/balance*', (route) => {
  console.log('[route] balance')
  return route.fulfill({ json: { code: 0, message: 'ok', data: { balance: 123456 } } })
})
await context.route('**/api/wallet/bank-cards*', (route) => {
  console.log('[route] bank-cards')
  return route.fulfill({ json: { code: 0, message: 'ok', data: bankCards } })
})
await context.route('**/api/wallet/withdraw*', async (route) => {
  console.log('[route] withdraw')
  if (route.request().method() === 'POST') withdrawBody = route.request().postDataJSON()
  await route.fulfill({ json: { code: 0, message: 'ok', data: { orderNo: 'wd_h5_token_1' } } })
})
page.on('request', (req) => {
  if (/wallet|bank-cards|balance|withdraw|\/api\//.test(req.url())) {
    console.log(`[req] ${req.method()} ${req.url()}`)
  }
})

const measure = async (label, locator) => {
  await locator.waitFor({ state: 'visible', timeout: 20000 })
  const chain = await locator.evaluate((node) => {
    const out = []
    let cur = node
    for (let i = 0; i < 6 && cur; i += 1) {
      const r = cur.getBoundingClientRect()
      out.push({ tag: cur.tagName, cls: String(cur.className || '').slice(0, 48), h: +r.height.toFixed(1), w: +r.width.toFixed(1) })
      cur = cur.parentElement
    }
    return out
  })
  // 取文本节点外第一层“控件盒子”：高度 >= 28 且宽度 > 60（排除纯文字行）。
  const box = chain.find((x) => x.h >= 28 && x.w > 60) || chain[0]
  measurements.push({ label, height: box.h, width: box.w, chain })
  console.log(`[measure] ${label}: ${box.h}px (w=${box.w})`)
  return box
}

const shot = async (name) => {
  const file = path.join(shotDir, name)
  await page.screenshot({ path: file })
  console.log(`[shot] ${file}`)
}

await page.goto(`${base}/#/pages/distribution/withdraw`, { waitUntil: 'domcontentloaded' })
await page.getByText('可提现金额(元)').waitFor({ timeout: 30000 })
await page.waitForTimeout(600)

await shot('withdraw-01-default.png')

// 主按钮 / 输入框 / 两张 chip
await measure('amount-input', page.locator('input').first())
await measure('submit-button', page.getByText('提交', { exact: true }).first())
await measure('bank-chip-default', page.getByText(/招商银行/).first())
await measure('bank-chip-second', page.getByText(/建设银行/).first())
await measure('method-chip-bank', page.getByText('银行卡', { exact: true }).first())

// readOnly 历史卡不应出现在选择列表
const historyVisible = await page.getByText(/历史银行/).count()
console.log(`[check] readOnly 历史卡出现次数=${historyVisible}（期望 0）`)

// 选第二张卡 + 输入金额 → 提交 → 确认弹层
await page.getByText(/建设银行/).first().click()
await page.locator('input').first().fill('20')
await page.getByText('提交', { exact: true }).first().click()
await page.getByText('确认', { exact: true }).first().waitFor({ timeout: 10000 })
await page.waitForTimeout(300)
await shot('withdraw-02-confirm.png')

await measure('confirm-button', page.getByText('确认', { exact: true }).first())
await measure('cancel-button', page.getByText('取消', { exact: true }).first())

await page.getByText('确认', { exact: true }).first().click()
await page.waitForTimeout(1200)
await shot('withdraw-03-success.png')

console.log('[request] withdraw body =', JSON.stringify(withdrawBody))
console.log('[result] measurements =', JSON.stringify(measurements.map((m) => ({ label: m.label, height: m.height }))))

const fails = []
if (measurements.find((m) => m.label === 'submit-button')?.height !== 44) fails.push('submit != 44')
if (measurements.find((m) => m.label === 'amount-input')?.height !== 44) fails.push('input != 44')
if (measurements.find((m) => m.label === 'confirm-button')?.height !== 44) fails.push('confirm != 44')
if (measurements.find((m) => m.label === 'cancel-button')?.height !== 44) fails.push('cancel != 44')
if (measurements.find((m) => m.label === 'bank-chip-default')?.height !== 36) fails.push('bank chip != 36')
if (measurements.find((m) => m.label === 'method-chip-bank')?.height !== 36) fails.push('method chip != 36')
if (historyVisible !== 0) fails.push('readOnly card visible')
if (!withdrawBody || withdrawBody.bankCardId !== 'bc_h5_second' || withdrawBody.amount !== 2000) {
  fails.push(`withdraw body mismatch: ${JSON.stringify(withdrawBody)}`)
}

await browser.close()
server.close()

if (fails.length) {
  console.error('[FAIL]', fails.join('; '))
  process.exit(1)
}
console.log('[PASS] 控件高度与提现选卡均符合 control-height token')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
