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
const [r] = await sql`select id,name,device_id from ai_relay_account_pool where provider_code='doubao' and is_enabled and health_status='healthy' and token_enc is not null and name like '19944895160%' order by updated_at desc limit 1`
const row = await readAccountForRefresh(r.id)
const cookie = buildCookieHeader({ row, credentials: decryptAccountCredentials(row) })
writeFileSync(cookieFile, cookie, 'utf8')
console.log('account', r.name, 'device', r.device_id, 'cookieLen', cookie.length)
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
await send('Page.navigate', { url: 'https://www.doubao.com/chat/' })
await sleep(12000)
const expr = `(async () => {
  const q = new URLSearchParams({
    version_code:'20800', language:'zh', device_platform:'web', doubao_device_platform:'web',
    aid:'582478', real_aid:'582478', pkg_type:'release_version', pc_version:'2.33.5',
    doubao_pc_version:'5.72.66', samantha_web:'1', web_platform:'desktop',
    'use-olympus-account':'1', web_tab_id:'0', device_id:${JSON.stringify(r.device_id || '19000000000000')},
    client_platform:'pc_client', region:'CN', sys_region:'CN', tz_name:'Asia/Shanghai'
  });
  const headers = { 'content-type':'application/json', accept:'application/json, text/plain, */*' };
  const base = 'https://www.doubao.com';
  const detail = await fetch(base + '/alice/ug/campaign/v3/detail/?' + q.toString(), { method:'POST', credentials:'include', headers, body: JSON.stringify({campaign_group_code:'pc_incentive_task_mvp_v3'}) });
  const dt = await detail.text();
  let dj; try { dj = JSON.parse(dt) } catch { dj = { raw: dt.slice(0,200) } }
  const checkin = await fetch(base + '/alice/ug/campaign/landing/checkin?' + q.toString(), { method:'POST', credentials:'include', headers, body: JSON.stringify({scene:'pc_incentive_task_mvp_v3'}) });
  const ct = await checkin.text();
  let cj; try { cj = JSON.parse(ct) } catch { cj = { raw: ct.slice(0,200) } }
  return JSON.stringify({ detailStatus: detail.status, detailCode: dj.code, detailMsg: dj.msg || dj.message || '', checked: dj?.data?.tasks?.[0]?.daily_checkin?.checked_in, checkinStatus: checkin.status, checkinCode: cj.code, checkinMsg: cj.msg || cj.message || '', raw: ct.slice(0,300) })
})()`
const out = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
console.log(out.result?.result?.value)
try { proc.kill() } catch {}
try { rmSync(profile, { recursive: true, force: true }) } catch {}
await sql.end(); process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
