#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Batch 3 核心旅程三档截图基线
 *
 * 口径：真实浏览器 + 真实登录，十个核心旅程在 390 / 768 / 1440 三档逐页截图，
 * 同时记录 HTTP 状态、标题、横向溢出、控制台错误与 5xx API。只做只读页面打开，
 * 不点击任何写操作。截图必须来自本次运行的页面，不复用旧图。
 *
 * 用法：
 *   node scripts/audit-core-journeys.mjs --base http://localhost:8877 \
 *     --out "C:\Users\Administrator\Doubao\chats\2026-12-03\new-chat-20\三端基线截图"
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadWorkspacePlaywright } from './lib/script-utils.mjs'
import { namedFlagLookup } from './lib/flag-value.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const arg = namedFlagLookup(args)
const BASE = arg('base', 'http://localhost:8877').replace(/\/$/, '')
const OUT = resolve(arg('out', join(ROOT, '.ihui-agent/tmp/core-journeys')))
const ACCOUNT = process.env.IHUI_AUDIT_ACCOUNT || 'reviewer'
const PASSWORD = process.env.IHUI_AUDIT_PASSWORD || 'Ihui@2026'
const ACCESS_TOKEN = process.env.IHUI_AUDIT_ACCESS_TOKEN || ''
const REFRESH_TOKEN = process.env.IHUI_AUDIT_REFRESH_TOKEN || ''
const AGENT_ID = arg('agent-id', '8ce682b4-9d3b-4e3e-b3b5-24420cb58dff')

const VIEWPORTS = [
  { key: '390', width: 390, height: 844, label: '手机' },
  { key: '768', width: 768, height: 1024, label: '平板' },
  { key: '1440', width: 1440, height: 900, label: '桌面' },
]

const JOURNEYS = [
  { key: 'login', path: '/login', name: '登录', auth: false },
  { key: 'home', path: '/', name: '首页', auth: true },
  { key: 'community', path: '/community', name: '社区', auth: true },
  { key: 'plaza', path: '/plaza', name: '广场', auth: true },
  { key: 'agent-detail', path: `/agents/${AGENT_ID}`, name: '智能体详情', auth: true },
  { key: 'chat', path: '/chat', name: '聊天', auth: true },
  { key: 'payment', path: '/learn', name: '学习中心', auth: true },
  { key: 'orders', path: '/orders', name: '订单', auth: true },
  { key: 'profile', path: '/user/profile', name: '我的', auth: true },
  { key: 'settings', path: '/settings/preferences', name: '设置', auth: true },
]

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function renderHtml(meta, records) {
  const rows = meta.journeys
    .map((journey) => {
      const cells = meta.viewports
        .map((vp) => {
          const r = records.find((x) => x.journey === journey.key && x.viewport === vp.key)
          if (!r) return '<td class="empty">未采集</td>'
          const issues = []
          if (r.status && r.status >= 400) issues.push(`HTTP ${r.status}`)
          if (r.navError) issues.push('导航失败')
          if (r.overflowX) issues.push('横向溢出')
          if (r.consoleErrors.length) issues.push(`控制台 ${r.consoleErrors.length}`)
          if (r.unexpectedMissing.length) issues.push(`缺资源 ${r.unexpectedMissing.length}`)
          if (r.apiErrors.length) issues.push(`API 5xx ${r.apiErrors.length}`)
          if (r.api404.length) issues.push(`API 404 ${r.api404.length}`)
          return `<td>
  <a href="${esc(r.screenshot)}" target="_blank"><img src="${esc(r.screenshot)}" alt="${esc(journey.name)} ${esc(vp.key)}" loading="lazy"></a>
  <div class="meta"><b>${esc(vp.key)}px</b> · HTTP ${esc(r.status)}${issues.length ? ` · <span class="warn">${esc(issues.join(' · '))}</span>` : ' · <span class="ok">通过</span>'}</div>
</td>`
        })
        .join('')
      return `<tr><th><div>${esc(journey.name)}</div><code>${esc(journey.path)}</code></th>${cells}</tr>`
    })
    .join('\n')
  return `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>IHUI 核心旅程三档截图基线</title>
<style>
@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2');font-weight:300;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2');font-weight:500;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2');font-weight:600 800;font-display:swap}
body{margin:0;padding:24px;font:14px/1.5 'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;background:#f6f7f9;color:#111827}
h1{font-size:22px;margin:0 0 6px}p{margin:6px 0;color:#4b5563}
.summary{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0 20px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px 14px;min-width:110px}
.card b{display:block;font-size:20px}
table{border-collapse:separate;border-spacing:12px;width:100%;table-layout:fixed}
th{width:150px;text-align:left;vertical-align:top;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px}
th code{font-size:11px;color:#6b7280;word-break:break-all}
td{vertical-align:top;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:8px}
td img{width:100%;height:auto;display:block;border-radius:6px;border:1px solid #f3f4f6}
.meta{font-size:12px;color:#4b5563;margin-top:6px}.ok{color:#047857}.warn{color:#b45309}.empty{color:#9ca3af}
.note{background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:10px 12px;border-radius:8px;margin:8px 0 18px}
@media(max-width:760px){table,tbody,tr,td,th{display:block;width:auto}th{margin-bottom:10px}td{margin-bottom:12px}}
</style>
<body>
<h1>IHUI 核心旅程三档截图基线</h1>
<p>生成时间：${esc(meta.generatedAt)} · 真实构建：${esc(meta.base)} · 账号：${esc(meta.account)}</p>
<div class="summary">
  <div class="card"><b>${meta.summary.total}</b>张截图</div>
  <div class="card"><b>${meta.summary.ok}</b>页通过</div>
  <div class="card"><b>${meta.summary.overflow}</b>横向溢出</div>
  <div class="card"><b>${meta.summary.consoleErrors}</b>控制台异常</div>
  <div class="card"><b>${meta.summary.apiErrors}</b>API 5xx</div>
  <div class="card"><b>${(meta.summary.api404 || []).length}</b>API 404</div>
</div>
<div class="note">本地基线未挂载生产外挂的 <code>public/images/xiaofang-assets/</code> 吉祥物位图，相关 404 单独记为 externalAsset404，不计入页面缺陷；生产站点由 CDN/外挂目录提供。</div>
<table><tbody>
${rows}
</tbody></table>
</body></html>`
}




async function login(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForTimeout(1500)
  // 新装首屏的协议确认层；同意后才进入登录方式面板。
  const agree = page.getByText('同意并继续', { exact: true })
  if (await agree.count()) await agree.first().click()
  await page.waitForTimeout(600)
  const tab = page.locator('[data-testid=login-tab-password]')
  if (await tab.count()) await tab.first().click()
  await page.waitForTimeout(500)
  if (await page.locator('#login-form-account').count()) {
    await page.locator('#login-form-account').fill(ACCOUNT)
    await page.locator('[data-testid=login-password-input]').fill(PASSWORD)
    const box = page.locator('[data-testid=agreement-checkbox-box]')
    if (await box.count() && (await box.getAttribute('aria-checked')) !== 'true') await box.click()
    // 本地/无头环境 Turnstile widget 不可用时的测试降级；登录仍由真实 /api/auth/login 完成。
    await page.evaluate(() => {
      window.turnstile = undefined
    })
    await page.locator('[data-testid=login-submit]').click()
    await page.waitForTimeout(3000)
  }
  const cookies = await page.context().cookies()
  return {
    loggedIn: cookies.some((c) => c.name === 'auth_token'),
    cookies: cookies.map((c) => c.name),
    url: page.url(),
  }
}

async function capture(page, journey, viewport) {
  const consoleErrors = []
  const pageErrors = []
  const apiErrors = []
  const api404 = []
  const missingResources = []
  const onConsole = (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text().slice(0, 240)
    // 404 资源只记 URL，不把浏览器通用文案重复计入控制台错误。
    if (/Failed to load resource.*404/i.test(text)) return
    if (/ws\/ticket|WebSocket connection|ERR_FAILED|font-size:0|turnstile|challenges\.cloudflare|data:,/i.test(text)) return
    consoleErrors.push(text)
  }
  const onPageError = (err) => pageErrors.push(String(err).slice(0, 240))
  const onResponse = (res) => {
    const u = res.url()
    const local = u.replace(BASE, '').slice(0, 200)
    if (res.status() === 404) {
      if (/^\/api\//.test(local)) api404.push(local)
      else missingResources.push(local)
    }
    if (res.status() >= 500 && /\/api\//.test(u)) apiErrors.push(`${res.status()} ${local.slice(0, 160)}`)
  }
  page.on('console', onConsole)
  page.on('pageerror', onPageError)
  page.on('response', onResponse)
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
  let status = null
  let finalUrl = ''
  let navError = null
  try {
    const res = await page.goto(`${BASE}${journey.path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    status = res?.status() ?? null
    await page.waitForTimeout(3000)
    // 非聊天旅程拍页面本体：先收起可能从上一旅程带过来的全屏/浮层 AI 面板，
    // 否则 390/768 会把“订单/学习/我的/设置”拍成聊天页，基线会失真。
    if (journey.key !== 'chat') {
      const closeButton = page.getByTestId('ai-panel-close-button')
      if ((await closeButton.count()) > 0 && (await closeButton.first().isVisible().catch(() => false))) {
        await closeButton.first().click({ timeout: 5000 }).catch(() => undefined)
        await page.waitForTimeout(800)
      }
    }
    // /chat 本身复用工作区首页，AI 面板由全局 docked 组件承载；首屏 CTA 点击后才展开真实对话输入区。
    if (journey.key === 'chat' && (await page.locator('textarea').count()) === 0) {
      const cta = page.getByText('立即体验', { exact: true })
      if (await cta.count()) {
        await cta.first().click()
        await page.waitForTimeout(1500)
      }
    }
    finalUrl = page.url()
  } catch (e) {
    navError = String(e).slice(0, 240)
  }
  const snapshot = await page.evaluate(() => {
    const de = document.documentElement
    const h1 = document.querySelector('h1')?.textContent?.trim() || ''
    return {
      title: document.title,
      h1: h1.slice(0, 120),
      innerWidth: window.innerWidth,
      scrollWidth: de.scrollWidth,
      bodyWidth: document.body.getBoundingClientRect().width,
      overflowX: de.scrollWidth > window.innerWidth + 1,
    }
  }).catch(() => ({ title: '', h1: '', innerWidth: viewport.width, scrollWidth: 0, bodyWidth: 0, overflowX: false }))
  const fileName = `${journey.key}-${viewport.key}.png`
  let screenshot = null
  try {
    screenshot = join(OUT, fileName)
    await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled', timeout: 30000 })
  } catch {
    screenshot = null
  }
  page.off('console', onConsole)
  page.off('pageerror', onPageError)
  page.off('response', onResponse)
  const externalAsset404 = missingResources.filter((u) => u.startsWith('/images/xiaofang-assets/'))
  const unexpectedMissing = missingResources.filter((u) => !u.startsWith('/images/xiaofang-assets/'))
  return {
    journey: journey.key,
    name: journey.name,
    path: journey.path,
    viewport: viewport.key,
    label: viewport.label,
    status,
    finalUrl,
    navError,
    ...snapshot,
    screenshot: screenshot ? fileName : null,
    consoleErrors,
    pageErrors,
    apiErrors,
    api404,
    missingResources,
    externalAsset404,
    unexpectedMissing,
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  const { chromium } = await loadWorkspacePlaywright(ROOT)
  const browser = await chromium.launch({ headless: true })
  const records = []
  const meta = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    out: OUT,
    viewports: VIEWPORTS,
    journeys: JOURNEYS,
    account: ACCOUNT,
  }

  // 登录页必须在未登录上下文里拍，否则会被重定向。
  const anon = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const anonPage = await anon.newPage()
  for (const vp of VIEWPORTS) records.push(await capture(anonPage, JOURNEYS[0], vp))
  await anon.close()

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  if (ACCESS_TOKEN) {
    await context.addCookies([
      { name: 'auth_token', value: ACCESS_TOKEN, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
      { name: 'refresh_token', value: REFRESH_TOKEN, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
    ])
    meta.login = { loggedIn: true, cookies: ['auth_token', 'refresh_token'], url: `${BASE}/` }
  } else {
    meta.login = await login(page)
  }
  // storageState 同时带 cookie 与 localStorage:只拷 cookie 时前端登录态未水合,
  // 每个受保护旅程都会先打一轮注定 401 的会话探测,既污染控制台口径也拍不到个性化区块。
  const authState = await context.storageState()
  await context.close()
  for (const journey of JOURNEYS.filter((j) => j.auth)) {
    for (const vp of VIEWPORTS) {
      // 每个旅程独立上下文：除了避免上一旅程遗留的全屏 AI 面板盖住页面，
      // 也隔离 localStorage 里的聊天展开状态，保证 390/768 拍到的就是该路径本身。
      const journeyContext = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        storageState: authState,
      })
      const journeyPage = await journeyContext.newPage()
      records.push(await capture(journeyPage, journey, vp))
      await journeyContext.close()
    }
  }
  await context.close()
  await browser.close()

  const summary = {
    total: records.length,
    ok: records.filter((r) => r.status && r.status < 400 && !r.navError).length,
    overflow: records.filter((r) => r.overflowX).length,
    consoleErrors: records.filter((r) => r.consoleErrors.length).length,
    apiErrors: records.filter((r) => r.apiErrors.length).length,
    api404: [...new Set(records.flatMap((r) => r.api404))],
    externalAsset404: records.filter((r) => r.externalAsset404.length).length,
    unexpectedMissing: [...new Set(records.flatMap((r) => r.unexpectedMissing))],
  }
  meta.summary = summary
  // 三端 index.json 统一结构:generatedAt / base / meta(不含 summary) / summary / records
  const { summary: _summaryForIndex, ...indexMeta } = meta
  writeFileSync(
    join(OUT, 'index.json'),
    JSON.stringify(
      { generatedAt: meta.generatedAt, base: meta.base, meta: indexMeta, summary, records },
      null,
      2,
    ),
  )
  writeFileSync(join(OUT, 'index.html'), renderHtml(meta, records))
  console.info(JSON.stringify(summary, null, 2))
  if (!meta.login.loggedIn) {
    console.error('[audit-core-journeys] 登录未拿到 auth_token，登录后旅程不可信')
    process.exitCode = 2
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
