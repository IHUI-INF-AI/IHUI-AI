#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 三端一致性基线 · 小程序 Taro H5 十旅程 × 三档审计
//
// 口径:
//  - 这是 Taro H5 验证壳,不是微信运行时;分包页必须补 display:block 才能截图;
//  - 存储形状是 `{ data: ... }` 包裹,裸值会被 getStorageSync 判空;
//  - 768/1440 是 H5 WebView 布局,不等于微信平板;
//  - WS / 401 / 404 静态资源归夹具噪声,单独计数。
//
// 用法:
//   IHUI_H5_BASE=http://127.0.0.1:8900 IHUI_H5_OUT=... node scripts/cross-end/audit-h5-journeys.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const base = (process.env.IHUI_H5_BASE || 'http://127.0.0.1:8900').replace(/\/$/, '')
const outputDir = process.env.IHUI_H5_OUT || path.join(ROOT, '.out', 'cross-end', 'miniapp')
const token = process.env.IHUI_H5_TOKEN || ''
const refreshToken = process.env.IHUI_H5_REFRESH_TOKEN || ''
const userJson = process.env.IHUI_H5_USER || ''
const agentId = process.env.IHUI_H5_AGENT_ID || '8ce682b4-9d3b-4e3e-b3b5-24420cb58dff'
const buildDir = process.env.IHUI_H5_BUILD_DIR || 'apps/miniapp-taro/.tmp-h5'

const journeys = [
  { id: 'login', route: '/pages/user/index', auth: false, label: '登录（我的页游客态）' },
  { id: 'home', route: '/pages/index/index', auth: true, label: '入口页（AI 助手，非第三 Tab）' },
  { id: 'community', route: '/pages/community/index', auth: true, label: '社区（第三 Tab）' },
  { id: 'plaza', route: '/pages/plaza/index/index', auth: true, label: '广场' },
  { id: 'agent-detail', route: `/pkg-ai/ai/agent-detail?id=${agentId}`, auth: true, label: '智能体详情' },
  { id: 'chat', route: '/pkg-ai/ai/chat', auth: true, label: '聊天' },
  { id: 'payment', route: '/pkg-learn/learn/index', auth: true, label: '学习中心' },
  { id: 'orders', route: '/pkg-user/user/orders', auth: true, label: '我的订单' },
  { id: 'profile', route: '/pages/user/index', auth: true, label: '个人中心' },
  { id: 'settings', route: '/pkg-user/user/settings', auth: true, label: '设置' },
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
          if (auth) {
            if (token) localStorage.setItem('ihui_token', JSON.stringify({ data: token }))
            if (refreshToken)
              localStorage.setItem('ihui_refresh_token', JSON.stringify({ data: refreshToken }))
            if (userJson)
              localStorage.setItem(
                'ihui-user-info',
                JSON.stringify({ data: JSON.parse(userJson) }),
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
                u.hostname === 'api.aizhs.top' ||
                u.hostname === 'www.aizhs.top' ||
                u.hostname === 'localhost' ||
                u.hostname === '127.0.0.1'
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
    const rawErrors = []
    const apiErrors = []
    page.on('console', (m) => {
      if (m.type() === 'error') rawErrors.push(m.text())
    })
    page.on('pageerror', (e) => rawErrors.push(`pageerror: ${e.message}`))
    page.on('response', (r) => {
      const u = r.url()
      if (!u.includes('/api/') || r.status() < 400) return
      if (u.includes('/api/ws/ticket') || u.includes('/api/auth/refresh')) return
      if (!journey.auth && r.status() === 401) return
      apiErrors.push(`${r.status()} ${u}`)
    })
    await page.goto(`${base}/#${journey.route}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    })
    await page.waitForTimeout(6000)
    // H5 壳把 taro_navigation_page 隐藏了;只在截图上下文补显示,不改小程序产物
    await page.addStyleTag({
      content:
        '.taro_page.taro_navigation_page.taro_page_show{display:block!important} .taro_page{height:100%!important}',
    })
    await page.waitForTimeout(4000)
    const out = path.join(outputDir, `${journey.id}-${size.width}.png`)
    await page.screenshot({ path: out, fullPage: true })
    const title = await page.title()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 220)
    const ignored = rawErrors.filter(
      (e) =>
        e.includes('setTabBarStyle:fail') ||
        e.includes('pageerror: Object') ||
        e.includes('status of 401 (Unauthorized)') ||
        e.includes('WebSocket connection to') ||
        e.includes('/ws/ticket') ||
        e.includes('/ws/broadcast') ||
        e.includes('/ws/notifications') ||
        e.includes('Failed to load resource: net::ERR_FAILED') ||
        e.includes('status of 404 (Not Found)'),
    )
    const businessErrors = rawErrors.filter((e) => !ignored.includes(e))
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
      apiErrors: [...new Set(apiErrors)].slice(0, 12),
      consoleErrors: businessErrors.slice(0, 8),
      harnessNoise: ignored.length,
      screenshot: path.basename(out),
    })
    console.log(
      JSON.stringify({
        journey: journey.id,
        width: size.width,
        title,
        overflow,
        apiErrors: new Set(apiErrors).size,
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
        buildDir,
        subpackageFix: 'H5 预览壳对 taro_navigation_page 补 display:block（仅截图壳，不改小程序产物）',
        homeJourneyNote:
          '小程序 `/pages/index/index` 是入口页（AI 助手），第三 Tab 是 `/pages/community/index`；两者不能互换',
      },
      summary: {
        total: records.length,
        overflow: records.filter((r) => r.overflow > 0).length,
        apiErrorRecords: records.filter((r) => r.apiErrors.length > 0).length,
        businessConsoleErrors: records.filter((r) => r.consoleErrors.length > 0).length,
      },
      records,
    },
    null,
    2,
  ),
)
console.log('DONE', records.length)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
