// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 豆包网页内签到（2026-12-08）：不启动、不读取、不修改豆包桌面客户端。
// 用独立无头 Chromium 打开 www.doubao.com，注入号池 cookie，调用页面自己的
// incentiveTaskUgCampaignApiService（页面请求层会补 msToken / 前端签名）。
// 输出单行 JSON，供 apps/ai-service 的网页写腿解析。
//
// 用法：
//   node scripts/doubao-web-checkin.mjs --cookie-file <path> --chrome <chrome.exe> \
//     --scene pc_incentive_task_mvp_v3 [--timeout-ms 120000] [--proxy http://...]
//
// 退出码恒为 0；成功/失败只看 stdout 最后一行 JSON 的 code 字段。

import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const argv = process.argv.slice(2)
const argOf = (flag, dflt) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt
}

const cookieFile = argOf('--cookie-file')
const chrome = argOf('--chrome')
const scene = argOf('--scene', 'pc_incentive_task_mvp_v3')
const timeoutMs = Number(argOf('--timeout-ms', '120000'))
const proxy = argOf('--proxy', '')

const log = (...args) => console.error('[doubao-web]', ...args)
const emit = (obj) => console.log(JSON.stringify(obj))

if (!cookieFile) {
  emit({ code: null, message: 'usage: --cookie-file <path>', ok: false })
  process.exit(0)
}

function readCookies(path) {
  const raw = readFileSync(path, 'utf8').trim()
  return raw.split('; ').map((part) => {
    const i = part.indexOf('=')
    if (i <= 0) return null
    return { name: part.slice(0, i), value: part.slice(i + 1) }
  }).filter(Boolean)
}

const cookies = readCookies(cookieFile)
if (!cookies.length) {
  emit({ code: null, message: 'cookie 文件为空', ok: false })
  process.exit(0)
}

const PAGE_URL = 'https://www.doubao.com/pc/agent-explore'
const HOME_URL = 'https://www.doubao.com/chat/'

const browser = await chromium.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ['--disable-blink-features=AutomationControlled', '--no-first-run'],
  proxy: proxy ? { server: proxy } : undefined,
})

let failed = false
try {
  const context = await browser.newContext({
    locale: 'zh-CN',
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(timeoutMs)

  // 先用首页拿同源上下文，再用页面内 document.cookie 注入号池 cookie。
  // 不用 context.addCookies：豆包沙箱会在该调用静默退出。
  await page.goto(HOME_URL, { waitUntil: 'domcontentloaded', timeout: timeoutMs })
  for (const c of cookies) {
    await page.evaluate(({ name, value }) => {
      document.cookie = `${name}=${value}; domain=.doubao.com; path=/; secure; SameSite=Lax`
    }, c)
  }

  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded', timeout: timeoutMs })
  await page.waitForTimeout(3500)
  const title = await page.title()
  const body = await page.locator('body').innerText().catch(() => '')
  log('page', title, body.slice(0, 80).replace(/\s+/g, ' '))

  const result = await page.evaluate(async ({ scene }) => {
    const key = Object.keys(window).find((k) => /rspackChunk|webpackChunk/i.test(k))
    if (!key) return { code: null, message: 'no chunk global', ok: false }
    let req = null
    try {
      window[key].push([['webleg' + Date.now()], {}, (r) => { req = r }])
    } catch {
      return { code: null, message: 'chunk push failed', ok: false }
    }
    if (!req) return { code: null, message: 'no require', ok: false }

    // 前端模块 id 每次发版会变，不能写死；按源码里的 initApiService("ugCampaign") 定位。
    const ids = Object.keys(req.m || {})
    const candidates = ids.filter((id) => {
      try {
        return /initApiService\s*\)?\s*\(\s*['"]ugCampaign['"]/.test(String(req.m[id]))
      } catch {
        return false
      }
    })
    let api = null
    for (const id of candidates) {
      try {
        const mod = req(id)
        const obj = mod && (mod.incentiveTaskUgCampaignApiService || mod.a || mod.default || mod)
        if (obj && typeof obj.DailyCheckIn === 'function') {
          api = obj
          break
        }
      } catch { /* try next */ }
    }
    if (!api) return { code: null, message: 'api module missing', ok: false, candidates: candidates.slice(0, 8) }

    const group = scene
    const detail = await api.GetCampaignV3Detail({ campaign_group_code: group })
    const detailCode = detail && detail.code
    const data = (detail && detail.data) || {}
    const tasks = Array.isArray(data.tasks) ? data.tasks : []
    const dailyTask = tasks.find((t) => t && /daily|checkin|sign/i.test(String(t.task_kind || t.campaign_code || '')))
    const daily = data.daily_signin || data.daily_checkin || dailyTask || null

    if (daily && (daily.checked_in_today === true || daily.checked === true || daily.task_status === 3)) {
      return {
        code: 0,
        ok: true,
        message: '今日已签到',
        detail_code: detailCode,
        checked: true,
        reward: daily.reward_amount ?? daily.reward ?? null,
        continuous_days: daily.continuous_days ?? null,
      }
    }

    if (detailCode !== 0) {
      return { code: detailCode, ok: false, message: (detail && (detail.msg || detail.message)) || 'detail not ok', detail_code: detailCode }
    }

    try {
      const res = await api.DailyCheckIn({ scene })
      const code = res && res.code
      const ok = code === 0
      return {
        code,
        ok,
        message: (res && (res.msg || res.message)) || (ok ? '签到成功' : '签到失败'),
        detail_code: detailCode,
        checked: res && res.data ? !!res.data.checked_in : undefined,
        reward: res && res.data ? res.data.reward_amount ?? res.data.reward ?? null : null,
        continuous_days: res && res.data ? res.data.continuous_days ?? null : null,
      }
    } catch (e) {
      const msg = String((e && e.message) || e)
      const m = /code=(\d+)/.exec(msg)
      return { code: m ? Number(m[1]) : null, ok: false, message: msg.slice(0, 200), detail_code: detailCode }
    }
  }, { scene })

  emit(result)
} catch (e) {
  failed = true
  emit({ code: null, ok: false, message: `web leg error: ${String((e && e.message) || e).slice(0, 200)}` })
} finally {
  await browser.close().catch(() => {})
  if (failed) process.exitCode = 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
