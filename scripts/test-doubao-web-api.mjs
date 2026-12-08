// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import postgres from 'postgres'
import { readAccountForRefresh } from '../apps/api/src/services/relay-account-pool-scheduler.ts'
import { decryptAccountCredentials } from '../apps/api/src/services/relay-account-pool-service.ts'
import { buildCookieHeader } from '../apps/api/src/services/upstream-adapters/doubao-adapter.ts'
const chrome = 'C:/Users/Administrator/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe'
const port = 19000 + Math.floor(Math.random() * 1000)
const profile = mkdtempSync(join(tmpdir(), 'ihui-doubao-web-'))
const cookieFile = join(profile, 'cookie.txt')
const sql = postgres({ host: '127.0.0.1', port: 8810, user: 'ihui', password: process.env.PGPASSWORD || 'fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi', database: 'ihui_dev' })
const [r] = await sql`select id,name from ai_relay_account_pool where provider_code='doubao' and is_enabled and health_status='healthy' and token_enc is not null and name like '19944895160%' order by updated_at desc limit 1`
const row = await readAccountForRefresh(r.id)
const cookie = buildCookieHeader({ row, credentials: decryptAccountCredentials(row) })
writeFileSync(cookieFile, cookie, 'utf8')
console.log('account', r.name)
const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((res) => setTimeout(res, ms))
for (let i = 0; i < 40; i += 1) { try { const res = await fetch(`http://127.0.0.1:${port}/json/version`); if (res.ok) break } catch {} await sleep(500) }
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0; const pending = new Map()
const send = (method, params) => new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })) })
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
await new Promise((resolve) => { ws.onopen = resolve })
await send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) SamanthaDoubao/2.33.5 Chrome/147.0.7727.149 Safari/537.36' })
for (const p of cookie.split('; ')) { const i = p.indexOf('='); if (i > 0) await send('Network.setCookie', { name: p.slice(0, i), value: p.slice(i + 1), domain: '.doubao.com', path: '/', secure: true }) }
await send('Page.navigate', { url: 'https://www.doubao.com/pc/agent-explore' })
await sleep(15000)
const expr = `(async () => {
  const key = Object.keys(window).find(k => /rspackChunk|webpackChunk/i.test(k))
  if (!key) return JSON.stringify({ code: 'no_chunk' })
  let req = null
  try { window[key].push([['webcheckin' + Date.now()], {}, (r) => { req = r }]) } catch (e) { return JSON.stringify({ code: 'push_failed' }) }
  if (!req) return JSON.stringify({ code: 'no_require' })
  let api = null
  for (const mid of Object.keys(req.m || {})) {
    try {
      const mod = req(mid)
      if (mod && mod.incentiveTaskUgCampaignApiService) { api = mod.incentiveTaskUgCampaignApiService; break }
      if (mod && mod.ugCampaignApiService && mod.ugCampaignApiService.DailyCheckIn) { api = mod.ugCampaignApiService; break }
    } catch (e) {}
  }
  if (!api) return JSON.stringify({ code: 'no_api' })
  let detail
  try { detail = await api.GetCampaignV3Detail({ campaign_group_code: 'pc_incentive_task_mvp_v3' }) } catch (e) { return JSON.stringify({ code: 'detail_throw', message: String(e).slice(0,200) }) }
  const tasks = detail && detail.data && detail.data.tasks || []
  const task = tasks.find(t => t && t.task_kind === 'daily_signin')
  const checked = !!(task && task.daily_checkin && task.daily_checkin.checked_in)
  if (checked) return JSON.stringify({ detailCode: detail.code, checked: true, code: 0, message: 'already' })
  let res
  try { res = await api.DailyCheckIn({ scene: 'pc_incentive_task_mvp_v3' }) } catch (e) { return JSON.stringify({ detailCode: detail.code, checked: false, code: null, message: 'checkin_throw:' + String(e).slice(0,160) }) }
  return JSON.stringify({ detailCode: detail.code, checked: false, code: res && res.code, message: res && (res.msg || res.message), data: res && res.data })
})()`
const out = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
console.log(out.result?.result?.value)
try { proc.kill() } catch {}
try { rmSync(profile, { recursive: true, force: true }) } catch {}
await sql.end(); process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
