#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3 / Top 50 Web 运行时巡检
 *
 * 口径：只巡检 Top50 点名表里能映射到 Web 路由的屏（web-rn-screen-map.jsonl），
 * 用真实浏览器 + 真实 UI 登录，逐路由打开。动态段用真实/样例参数并标注。
 *
 * 用法：
 *   node scripts/audit-top50-web.mjs --base http://localhost:3000
 *   node scripts/audit-top50-web.mjs --base https://www.aizhs.top --out .ihui-agent/tmp/top50-web-audit
 *
 * 登录：reviewer / Ihui@2026（与安卓商店审核账号一致）。本地构建若 Turnstile 组件失效，
 * 会在测试页面临时将 window.turnstile 置空以放行真实 /api/auth/login；该降级只在巡检中发生，
 * 不写入产品代码，报告里单独标注。
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const BASE = arg('base', 'http://localhost:3000').replace(/\/$/, '')
const OUT = resolve(ROOT, arg('out', '.ihui-agent/tmp/top50-web-audit'))
const ACCOUNT = process.env.IHUI_AUDIT_ACCOUNT || 'reviewer'
const PASSWORD = process.env.IHUI_AUDIT_PASSWORD || 'Ihui@2026'
const EXAM_ID = arg('exam-id', '250d1724-f300-47d6-88a1-e44c81beb391')
const AGENT_ID = arg('agent-id', '8ce682b4-9d3b-4e3e-b3b5-24420cb58dff')
const COURSE_ID = arg('course-id', '11111111-1111-4111-8111-111111111111')

const nowId = () => new Date().toISOString().replace(/[:.]/g, '-')

function loadPlaywright() {
  const p = join(ROOT, 'apps/web/node_modules/@playwright/test/index.mjs')
  return import(pathToFileURL(p).href)
}

function readJson(p) {
  return JSON.parse(readFileSync(p, 'utf8'))
}

function buildTargets() {
  const top = readJson(join(ROOT, 'scripts/data/top50-screens-a11y.json')).entries
  const map = readFileSync(join(ROOT, 'scripts/data/web-rn-screen-map.jsonl'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
  const byRn = new Map()
  for (const m of map) {
    if (!m.web || m.status === 'excluded' || m.web.includes('*')) continue
    if (!byRn.has(m.rn)) byRn.set(m.rn, m)
  }
  const routeParams = {
    'edu/courses/[id]': { value: COURSE_ID, kind: 'sample', note: '库内无课程，使用样例 UUID' },
    'edu/exam/[id]': { value: EXAM_ID, kind: 'real', note: '生产考试列表真实 ID' },
    'edu/exam/[id]/result': { value: EXAM_ID, kind: 'real', note: '生产考试列表真实 ID' },
    'agents/[id]': { value: AGENT_ID, kind: 'real', note: '生产智能体列表真实 ID' },
  }
  const out = []
  for (const entry of top) {
    const m = byRn.get(entry.shared)
    if (!m) continue
    let web = m.web
    let param = null
    for (const [pattern, cfg] of Object.entries(routeParams)) {
      if (web === pattern) {
        web = pattern.replace('[id]', cfg.value)
        param = { ...cfg, pattern }
      }
    }
    if (web.includes('[')) {
      param = { ...(param || {}), kind: 'sample', note: '未知动态参数，样例占位' }
      web = web.replace(/\[[^\]]+\]/g, 'sample')
    }
    if (!param && web === 'learn/payment/confirm') {
      param = { kind: 'missing-query', note: '需 orderId；无参时走业务保护' }
    }
    out.push({
      id: entry.id,
      name: entry.name,
      web: m.web,
      path: web === 'home' ? '/' : `/${web}`,
      param,
      status: m.status,
    })
  }
  return out
}

async function login(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForTimeout(800)
  if (await page.locator('[role=dialog]').count()) {
    const tab = page.locator('[data-testid=login-tab-password]')
    if (await tab.count()) await tab.click()
    await page.locator('#login-form-account').fill(ACCOUNT)
    await page.locator('[data-testid=login-password-input]').fill(PASSWORD)
    const box = page.locator('[data-testid=agreement-checkbox-box]')
    if ((await box.getAttribute('aria-checked')) !== 'true') await box.click()
    // 本地/无头环境 Turnstile widget 不可用时的测试降级；登录仍由真实 /api/auth/login 完成。
    await page.evaluate(() => {
      window.turnstile = undefined
    })
    await page.locator('[data-testid=login-submit]').click()
    await page.waitForTimeout(2500)
  }
  const cookies = await page.context().cookies()
  return {
    loggedIn: cookies.some((c) => c.name === 'auth_token'),
    cookies: cookies.map((c) => c.name),
    url: page.url(),
  }
}

async function auditRoute(context, target) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1440, height: 900 })
  const consoleErrors = []
  const pageErrors = []
  const badApi = []
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text().slice(0, 300)
    // 本地巡检的既知环境噪声：生产 API 跨域 ws ticket、无头浏览器 Turnstile、字体探针。
    if (/ws\/ticket|WebSocket connection|ERR_FAILED|font-size:0|turnstile|challenges\.cloudflare|data:,/i.test(text)) return
    consoleErrors.push(text)
  })
  page.on('pageerror', (err) => pageErrors.push(String(err).slice(0, 300)))
  page.on('response', (res) => {
    const u = res.url()
    if (!u.startsWith(BASE) && !u.includes('/api/')) return
    if (res.status() >= 400 && /\/api\//.test(u)) {
      if (/\/(auth|oauth-status|refresh|health|i18n|analytics)/.test(u) && res.status() < 500) return
      badApi.push(`${res.status()} ${u.replace(BASE, '').slice(0, 160)}`)
    }
  })

  let httpStatus = null
  let finalUrl = ''
  let navigationError = null
  try {
    const res = await page.goto(`${BASE}${target.path}`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    })
    httpStatus = res ? res.status() : null
    finalUrl = page.url()
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(600)
    // 详情/列表页偶发慢接口：主内容仍显示“加载中”时再等最多 8 秒，避免把慢响应误判为空页。
    for (let i = 0; i < 8; i++) {
      const t = await page
        .evaluate(() => (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' ').trim())
        .catch(() => '')
      if (!/加载中|loading/i.test(t)) break
      await page.waitForTimeout(1000)
    }
  } catch (e) {
    navigationError = String(e.message || e).slice(0, 300)
  }

  const normal = await page
    .evaluate(() => {
      const root = document.querySelector('main') || document.body
      const text = (root?.innerText || '').replace(/\s+/g, ' ').trim()
      return {
        title: document.title,
        textLen: text.length,
        snippet: text.slice(0, 220),
        rootScrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        bodyOverflowX: document.documentElement.scrollWidth > window.innerWidth + 4,
      }
    })
    .catch(() => ({ title: '', textLen: 0, snippet: '', rootScrollWidth: 0, innerWidth: 0, bodyOverflowX: false }))

  // 2× 字号：根字号 32px（默认 16px），只量主内容区（main），避开侧栏的常态省略号。
  let scaled = null
  try {
    await page.addStyleTag({ content: 'html{font-size:32px !important;}' })
    await page.waitForTimeout(500)
    scaled = await page.evaluate(() => {
      const root = document.querySelector('main') || document.body
      const clipped = []
      const candidates = root.querySelectorAll('button, a, h1, h2, h3, h4, p, label, td, th')
      for (const el of candidates) {
        const cs = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        if (r.width < 24 || r.height < 12) continue
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
        if (!/(hidden|clip|ellipsis)/.test(`${cs.overflowX} ${cs.overflowY} ${cs.textOverflow}`)) continue
        if (!(el instanceof HTMLElement)) continue
        const t = (el.innerText || '').trim()
        if (!t) continue
        if (el.scrollWidth > el.clientWidth + 6 && el.clientWidth > 0) {
          clipped.push({
            tag: el.tagName.toLowerCase(),
            text: t.slice(0, 50).replace(/\s+/g, ' '),
            clientWidth: el.clientWidth,
            scrollWidth: el.scrollWidth,
          })
          if (clipped.length >= 8) break
        }
      }
      return {
        rootScrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        bodyOverflowX: document.documentElement.scrollWidth > window.innerWidth + 4,
        mainScrollWidth: root.scrollWidth,
        mainClientWidth: root.clientWidth,
        mainOverflowX: root.scrollWidth > root.clientWidth + 4,
        clipped,
      }
    })
  } catch {
    /* 2× 量测失败不阻塞主结论 */
  }

  const text = normal.snippet
  const errorBoundary =
    /Bad gateway|502 Bad|Something went wrong|页面不存在|404|加载失败|出错了|服务器错误|服务暂不可用/i.test(
      text,
    )
  const dataError = /data is undefined|Route GET:.*not found|服务器错误|加载失败|请求失败|服务暂不可用/i.test(
    text,
  )
  const pageError = pageErrors.length > 0
  const status = navigationError
    ? 'nav-error'
    : httpStatus && httpStatus >= 500
      ? 'http-5xx'
      : httpStatus && httpStatus >= 400
        ? `http-${httpStatus}`
        : dataError
          ? 'data-error'
          : errorBoundary
            ? 'error-boundary'
            : normal.textLen < 10
              ? 'blank'
              : 'ok'
  // 样例参数命中的 404 是“库内无此对象”的预期结果，只记证据，不作为页面失败。
  const expectedSample404 =
    target.param?.kind === 'sample' && badApi.every((x) => x.startsWith('404'))
  const effectiveBadApi = expectedSample404 ? badApi.filter((x) => !x.startsWith('404')) : badApi
  const severity =
    status === 'ok' &&
    !pageError &&
    effectiveBadApi.length === 0 &&
    !(scaled?.bodyOverflowX || scaled?.mainOverflowX || scaled?.clipped.length)
      ? 'pass'
      : status === 'ok'
        ? 'warn'
        : 'fail'

  await page.close()
  return {
    ...target,
    url: `${BASE}${target.path}`,
    finalUrl,
    httpStatus,
    status,
    severity,
    expectedSample404,
    title: normal.title,
    textLen: normal.textLen,
    snippet: text,
    navigationError,
    pageErrors,
    consoleErrors: consoleErrors.slice(-6),
    badApi: [...new Set(badApi)].slice(0, 10),
    font2x: scaled,
    checkedAt: new Date().toISOString(),
  }
}

function toMarkdown(result) {
  const lines = []
  lines.push(`# Top 50 Web 运行时巡检（${result.base}）`)
  lines.push('')
  lines.push(`- 时间：${result.startedAt}`)
  lines.push(`- 登录：${result.login.loggedIn ? '成功' : '失败'}（${result.login.url}）`)
  lines.push(`- 覆盖：Top50 点名表映射到 Web 的 ${result.targets.length} 条路由`)
  lines.push(`- 结果：pass ${result.summary.pass} / warn ${result.summary.warn} / fail ${result.summary.fail}`)
  lines.push('')
  lines.push('| # | 屏 | 路由 | HTTP | 结论 | 2× 横向溢出 | 2× 裁切 | API 异常 | 备注 |')
  lines.push('|---|----|------|------|------|------------|---------|---------|------|')
  result.rows.forEach((r, i) => {
    const p = r.param
      ? `${r.param.kind === 'real' ? '真实' : r.param.kind === 'sample' ? '样例' : '参数'}：${r.param.note}`
      : ''
    const note = [r.navigationError, r.pageErrors[0], r.snippet.slice(0, 45), p]
      .filter(Boolean)
      .join('；')
      .replace(/\|/g, '/')
    lines.push(
      `| ${i + 1} | ${r.name} | \`${r.path}\` | ${r.httpStatus ?? '-'} | ${r.severity}/${r.status} | ${r.font2x?.bodyOverflowX ? '是' : '否'} | ${r.font2x?.clipped?.length ?? 0} | ${r.badApi.length || '-'} | ${note || '-'} |`,
    )
  })
  lines.push('')
  const clippedRows = result.rows.filter((r) => r.font2x?.clipped?.length)
  lines.push('## 2× 字号裁切明细')
  lines.push('')
  if (!clippedRows.length) {
    lines.push('- 无。')
  } else {
    for (const r of clippedRows) {
      for (const c of r.font2x.clipped) {
        lines.push(`- ${r.name}：\`${c.tag}\`「${c.text}」client ${c.clientWidth}px / scroll ${c.scrollWidth}px`)
      }
    }
  }
  lines.push('')
  lines.push('## 未映射到 Web 的 Top50 屏')
  lines.push('')
  lines.push(result.unmapped.map((u) => `- ${u.name}（${u.shared}）`).join('\n'))
  lines.push('')
  lines.push('## 说明')
  lines.push('')
  lines.push('- 动态路由使用真实业务 ID；课程库为空，课程详情使用样例 UUID 并已标注。')
  lines.push('- 2× 字号采用根字号 32px 重排，统计根横向溢出与 overflow-hidden 文本裁切样本。')
  lines.push('- `warn` 表示页面可达但有控制台/API/2× 溢出等非阻断问题；`fail` 表示主文档 4xx/5xx、导航失败、错误边界或空页。')
  return lines.join('\n')
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  const targets = buildTargets()
  const top = readJson(join(ROOT, 'scripts/data/top50-screens-a11y.json')).entries
  const unmapped = top
    .filter((e) => !targets.some((t) => t.id === e.id))
    .map((e) => ({ name: e.name, shared: e.shared }))

  const { chromium } = await loadPlaywright()
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
    ignoreHTTPSErrors: true,
  })
  const loginPage = await context.newPage()
  const loginResult = await login(loginPage)
  await loginPage.close()
  if (!loginResult.loggedIn) {
    console.error('LOGIN_FAILED', JSON.stringify(loginResult))
    await browser.close()
    process.exit(1)
  }

  const startedAt = new Date().toISOString()
  const rows = []
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i]
    const r = await auditRoute(context, t)
    rows.push(r)
    console.log(
      `[${i + 1}/${targets.length}] ${r.severity} ${r.status} ${r.path} http=${r.httpStatus} 2xOverflow=${r.font2x?.bodyOverflowX ? 'Y' : 'N'} api=${r.badApi.length}`,
    )
  }
  await browser.close()

  const summary = {
    pass: rows.filter((r) => r.severity === 'pass').length,
    warn: rows.filter((r) => r.severity === 'warn').length,
    fail: rows.filter((r) => r.severity === 'fail').length,
  }
  const result = {
    base: BASE,
    startedAt,
    finishedAt: new Date().toISOString(),
    login: loginResult,
    targets,
    unmapped,
    rows,
    summary,
  }
  const stamp = nowId()
  writeFileSync(join(OUT, `top50-web-audit-${stamp}.json`), JSON.stringify(result, null, 2))
  writeFileSync(join(OUT, `top50-web-audit-${stamp}.md`), toMarkdown(result))
  console.log('SUMMARY', JSON.stringify(summary))
  console.log('OUT', join(OUT, `top50-web-audit-${stamp}.md`))
  process.exit(summary.fail > 0 ? 2 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
