#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 三端一致性基线 · RN Web 十旅程 × 三档审计
//
// 口径:
//  - RN 用 `expo export --platform web --dev` 的静态产物(生产导出会因 API base 守卫白屏);
//  - >=768 宽度注入样式解除 RN web 的 430px 预览壳,按真实视口渲染组件;
//  - 登录态用 localStorage 三键,形状必须与端内一致(见 README「存储形状」);
//  - WS / 401 / ERR_FAILED 归夹具噪声,单独计数,不计业务控制台错误。
//
// 用法:
//   IHUI_RN_BASE=http://127.0.0.1:8892 IHUI_RN_OUT=... node scripts/cross-end/audit-rn-journeys.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const base = (process.env.IHUI_RN_BASE || 'http://127.0.0.1:8892').replace(/\/$/, '')
const outputDir = process.env.IHUI_RN_OUT || path.join(ROOT, '.out', 'cross-end', 'rn')
const token = process.env.IHUI_RN_TOKEN || ''
const refreshToken = process.env.IHUI_RN_REFRESH_TOKEN || ''
const userJson = process.env.IHUI_RN_USER || ''

const journeys = [
  { id: 'login', route: '/login', auth: false, label: '登录' },
  { id: 'home', route: '/', auth: true, label: '首页/第三 Tab 社区' },
  { id: 'community', route: '/community', auth: true, label: '社区' },
  { id: 'plaza', route: '/plaza', auth: true, label: '广场' },
  {
    id: 'agent-detail',
    route: '/agents/8ce682b4-9d3b-4e3e-b3b5-24420cb58dff',
    auth: true,
    label: '智能体详情',
  },
  { id: 'chat', route: '/chat', auth: true, label: '聊天' },
  { id: 'payment', route: '/learn', auth: true, label: '学习中心' },
  { id: 'orders', route: '/orders', auth: true, label: '我的订单' },
  { id: 'profile', route: '/profile', auth: true, label: '个人中心' },
  { id: 'settings', route: '/settings', auth: true, label: '设置' },
]
const widths = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]

fs.mkdirSync(outputDir, { recursive: true })
const browser = await chromium.launch({ headless: true })
const records = []
for (const journey of journeys) {
  for (const size of widths) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: 1,
      isMobile: size.width < 768,
      hasTouch: size.width < 768,
    })
    await context.addInitScript(
      ({ auth, token, refreshToken, userJson, apiBase }) => {
        try {
          localStorage.setItem('ihui_privacy_policy_accepted', 'true')
          if (auth) {
            if (token) localStorage.setItem('ihui_token', token)
            if (refreshToken) localStorage.setItem('ihui_refresh_token', refreshToken)
            if (userJson)
              localStorage.setItem(
                'ihui-auth-user',
                JSON.stringify({ state: { user: JSON.parse(userJson) }, version: 1 }),
              )
          }
        } catch {}
        const originalFetch = window.fetch.bind(window)
        window.fetch = (input, init) => {
          try {
            const raw = typeof input === 'string' ? input : input && input.url
            if (raw) {
              const u = new URL(raw, location.href)
              const sameApiHost =
                u.origin === 'http://localhost:8802' ||
                u.origin === 'http://127.0.0.1:8802' ||
                u.hostname === 'api.aizhs.top' ||
                u.hostname === 'www.aizhs.top'
              if (sameApiHost && u.pathname.startsWith('/api/')) {
                return originalFetch(apiBase + u.pathname + u.search, init)
              }
            }
          } catch {}
          return originalFetch(input, init)
        }
      },
      { auth: journey.auth, token, refreshToken, userJson, apiBase: base },
    )
    const page = await context.newPage()
    const rawConsoleErrors = []
    const rawApiErrors = []
    page.on('console', (m) => {
      if (m.type() === 'error') rawConsoleErrors.push(m.text())
    })
    page.on('pageerror', (e) => rawConsoleErrors.push(`pageerror: ${e.message}`))
    page.on('response', (r) => {
      if (r.url().includes('/api/') && r.status() >= 400 && !r.url().includes('/api/ws/ticket'))
        rawApiErrors.push(`${r.status()} ${r.url()}`)
    })
    await page.goto(`${base}${journey.route}`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    if (size.width >= 768) {
      // RN web 预览壳(#root max-width:430)必须在宽档解除,否则 768/1440 拍到的是手机宽度居中卡
      await page.addStyleTag({
        content:
          'html,body{background:#fff !important;display:block !important;justify-content:flex-start !important;} #root{max-width:none !important;width:100% !important;height:100dvh !important;box-shadow:none !important;} body > div:has(> [aria-modal]),body > div:has(> div > [aria-modal]),body > div:has(> div > div > [aria-modal]){max-width:none !important;}',
      })
    }
    await page.waitForTimeout(7000)
    const out = path.join(outputDir, `${journey.id}-${size.width}.png`)
    await page.screenshot({ path: out, fullPage: true })
    const title = await page.title()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    const body = (await page.locator('#root').innerText()).replace(/\s+/g, ' ').slice(0, 220)
    const ignored = rawConsoleErrors.filter(
      (e) =>
        e.includes('/ws/ticket') ||
        e.includes('/ws/notifications') ||
        e.includes('ws/broadcast') ||
        e.includes('status of 401 (Unauthorized)') ||
        e.includes('WebSocket connection to') ||
        e.includes('Failed to load resource: net::ERR_FAILED'),
    )
    const businessErrors = rawConsoleErrors.filter((e) => !ignored.includes(e))
    records.push({
      journey: journey.id,
      label: journey.label,
      route: journey.route,
      width: size.width,
      height: size.height,
      url: page.url(),
      title,
      overflow,
      body,
      consoleErrors: businessErrors.slice(0, 8),
      apiErrors: [...new Set(rawApiErrors)].slice(0, 8),
      harnessNoise: ignored.length,
      screenshot: path.basename(out),
    })
    console.log(
      JSON.stringify({
        journey: journey.id,
        width: size.width,
        title,
        overflow,
        businessErrors: businessErrors.length,
      }),
    )
    await context.close()
  }
}
await browser.close()
fs.writeFileSync(
  path.join(outputDir, 'index.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      base,
      meta: {
        journeys: journeys.length,
        widths: widths.map((w) => w.width),
        total: records.length,
        authUser: userJson ? JSON.parse(userJson).username : null,
        webShell: '>=768 宽度下解除 RN web 430px 预览壳，按真实视口宽度渲染',
        homeJourneyNote:
          'RN `/` 是第三 Tab 社区首页(HomeMain→CommunityMainScreen)，不是 Web 的公开落地页，也不是小程序入口页',
      },
      summary: {
        total: records.length,
        overflow: records.filter((r) => r.overflow > 0).length,
        businessConsoleErrors: records.filter((r) => r.consoleErrors.length > 0).length,
        apiErrorRecords: records.filter((r) => r.apiErrors.length > 0).length,
      },
      records,
    },
    null,
    2,
  ),
)
console.log('DONE', records.length)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
