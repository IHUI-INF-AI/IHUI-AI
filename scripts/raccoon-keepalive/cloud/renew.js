// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * IHUI 小浣熊号池云端滚动保活（连接云主机现有真实 Chrome 的 CDP，不启动任何新浏览器）。
 *
 * 背景：小浣熊桌面票是固定 30 天 IAM 票，没有 refresh grant；永久保活只能靠旧票走
 * 桌面授权页换一次性 code 再换新 30 天票。授权页必须过滑块，所以复用云主机上已运行的
 * 真实 Chrome（CDP 9222），在隔离浏览器上下文里完成授权并写回生产号池。
 *
 * 用法：
 *   node renew.js [--check] [--force] [--account=<name|id|uid>] [--no-writeback]
 * 依赖文件：
 *   <RACCOON_KEEPALIVE_HOME>/seed.json（600，含 secret 与账号 token，不提交仓库）
 */
'use strict'
const fs = require('fs')
const http = require('http')
const path = require('path')

const HOME = process.env.RACCOON_KEEPALIVE_HOME || '/home/user/raccoon-keepalive'
const SEED_FILE = process.env.RACCOON_SEED_FILE || path.join(HOME, 'seed.json')
const LOG_DIR = path.join(HOME, 'logs')
const LOG_FILE = path.join(LOG_DIR, 'run.log')
const LAST_RUN = path.join(LOG_DIR, 'last-run.json')
const CDP_BASE = process.env.CDP_BASE || 'http://127.0.0.1:9222'
const CALLBACK_PORT = Number(process.env.CALLBACK_PORT || 18888)
const CALLBACK = `http://127.0.0.1:${CALLBACK_PORT}/auth/callback`
const AUTHORIZE = 'https://xiaohuanxiong.com/authorize'
const EXCHANGE = 'https://xiaohuanxiong.com/api/web/auth/v1/login_with_authorization_code'
const USER_INFO = 'https://xiaohuanxiong.com/api/web/auth/v1/user_info'
const DUE_WINDOW_SECONDS = Number(process.env.DUE_WINDOW_SECONDS || 8 * 24 * 3600)
const CAPTCHA_MAX_ATTEMPTS = Number(process.env.CAPTCHA_MAX_ATTEMPTS || 6)
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36'

const checkOnly = process.argv.includes('--check')
const force = process.argv.includes('--force') || process.env.RACCOON_FORCE === '1'
const noWriteback = process.argv.includes('--no-writeback')
const accountFilterArg = process.argv.find((a) => a.startsWith('--account='))
const accountFilter = accountFilterArg ? accountFilterArg.slice('--account='.length) : ''

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function log(...args) {
  const line = `${new Date().toISOString()} ${args.join(' ')}`
  console.log(line)
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true })
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8')
  } catch {}
}

function loadSeed() {
  return JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'))
}
function saveSeed(seed) {
  const tmp = `${SEED_FILE}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(seed, null, 2), { encoding: 'utf8', mode: 0o600 })
  fs.renameSync(tmp, SEED_FILE)
  fs.chmodSync(SEED_FILE, 0o600)
}
function jwtPayload(token) {
  const parts = String(token).split('.')
  if (parts.length !== 3) throw new Error('token 不是三段 JWT')
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
}
function expOf(token) {
  const p = jwtPayload(token)
  if (!p.exp) throw new Error('JWT 无 exp')
  return Number(p.exp)
}
function isDue(account, nowSec) {
  return force || expOf(account.token) - nowSec <= DUE_WINDOW_SECONDS
}
function matchAccount(account) {
  if (!accountFilter) return true
  return [account.name, account.id, account.uid].some((v) => String(v || '').includes(accountFilter))
}
function writeStatus(seed) {
  try {
    fs.writeFileSync(
      path.join(HOME, 'status.json'),
      JSON.stringify({
        at: new Date().toISOString(),
        accounts: seed.accounts.map((a) => ({
          name: a.name,
          uid: a.uid,
          expiresAt: a.expiresAt,
          baseVersion: a.baseVersion,
          lastResult: a.lastResult || null,
          lastRenewedAt: a.lastRenewedAt || null,
          lastError: a.lastError || null,
        })),
      }, null, 2),
      { encoding: 'utf8', mode: 0o600 },
    )
  } catch {}
}

async function accountName(token) {
  try {
    const r = await fetch(USER_INFO, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA },
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) return ''
    const d = (await r.json()).data || {}
    return `${d.phone || ''} ${d.name || ''}`.trim()
  } catch {
    return ''
  }
}

class Cdp {
  constructor(wsUrl) {
    this.wsUrl = wsUrl
    this.nextId = 1
    this.pending = new Map()
    this.ws = null
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl)
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP connect timeout')), 10000)
      this.ws.onopen = () => { clearTimeout(timer); resolve() }
      this.ws.onerror = () => { clearTimeout(timer); reject(new Error('CDP websocket error')) }
    })
    this.ws.onmessage = (ev) => {
      let msg
      try { msg = JSON.parse(String(ev.data)) } catch { return }
      if (!msg.id) return
      const p = this.pending.get(msg.id)
      if (!p) return
      this.pending.delete(msg.id)
      if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message || JSON.stringify(msg.error)}`))
      else p.resolve(msg.result)
    }
    this.ws.onclose = () => {
      for (const p of this.pending.values()) p.reject(new Error('CDP websocket closed'))
      this.pending.clear()
    }
  }
  send(method, params = {}, sessionId) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`${method} timeout`))
      }, 30000)
      this.pending.set(id, {
        method,
        resolve: (v) => { clearTimeout(timer); resolve(v) },
        reject: (e) => { clearTimeout(timer); reject(e) },
      })
      const payload = { id, method, params }
      if (sessionId) payload.sessionId = sessionId
      try { this.ws.send(JSON.stringify(payload)) } catch (e) {
        this.pending.delete(id); clearTimeout(timer); reject(e)
      }
    })
  }
  close() { try { this.ws && this.ws.close() } catch {} }
}

async function openExistingBrowser() {
  const res = await fetch(`${CDP_BASE}/json/version`, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`现有浏览器 CDP 不可用 HTTP ${res.status}`)
  const info = await res.json()
  if (!info.webSocketDebuggerUrl) throw new Error('现有浏览器未返回 CDP 地址')
  const cdp = new Cdp(info.webSocketDebuggerUrl)
  await cdp.connect()
  return cdp
}

async function evalIn(cdp, sessionId, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
  if (r && r.exceptionDetails) throw new Error(`evaluate exception: ${r.exceptionDetails.text || 'unknown'}`)
  return r?.result?.value
}

async function waitFor(cdp, sessionId, expression, timeoutMs = 15000, interval = 400) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const v = await evalIn(cdp, sessionId, expression)
      if (v) return v
    } catch {}
    await sleep(interval)
  }
  return null
}

async function clickPoint(cdp, sessionId, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }, sessionId)
  await sleep(70)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 }, sessionId)
}

async function clickConfirm(cdp, sessionId) {
  const rect = await evalIn(cdp, sessionId, String.raw`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => (x.innerText || '').includes('确认授权'));
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width/2, y: r.y + r.height/2, text: b.innerText };
  })()`)
  if (!rect) return false
  await clickPoint(cdp, sessionId, rect.x, rect.y)
  return true
}

async function refreshCaptcha(cdp, sessionId) {
  const rect = await evalIn(cdp, sessionId, String.raw`(() => {
    const ids = ['#aliyunCaptcha-sliding-refresh', '.aliyunCaptcha-sliding-refresh', '.aliyunCaptcha-refresh', '.aliyunCaptcha-refresh-icon'];
    for (const s of ids) { const el = document.querySelector(s); if (el) { const r = el.getBoundingClientRect(); if (r.width>0 && r.height>0) return {x:r.x+r.width/2,y:r.y+r.height/2,via:s}; } }
    const err = document.querySelector('#aliyunCaptcha-sliding-fail-text');
    if (err) { const r = err.getBoundingClientRect(); return {x:r.x+r.width+22,y:r.y+r.height/2,via:'err-right'}; }
    return null;
  })()`)
  if (rect) {
    await clickPoint(cdp, sessionId, rect.x, rect.y)
    await sleep(1400)
    log(`captcha refresh clicked via=${rect.via}`)
    return true
  }
  return false
}

async function dragSlider(cdp, sessionId) {
  const geom = await waitFor(cdp, sessionId, String.raw`(() => {
    const s = document.querySelector('#aliyunCaptcha-sliding-slider');
    const w = document.querySelector('#aliyunCaptcha-sliding-wrapper');
    if (!s || !w) return null;
    if (getComputedStyle(s).display === 'none') return null;
    const sb = s.getBoundingClientRect(), tb = w.getBoundingClientRect();
    if (sb.width <= 0 || tb.width <= 0) return null;
    return { sx: sb.x + sb.width/2, sy: sb.y + sb.height/2, ex: tb.x + tb.width - 8, w: tb.width };
  })()`, 8000)
  if (!geom) return false
  const { sx, sy, ex } = geom
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy }, sessionId)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', buttons: 1, clickCount: 1 }, sessionId)
  const steps = 46
  for (let i = 1; i <= steps; i++) {
    const p = i / steps
    const x = sx + (ex - sx) * p + Math.sin(p * Math.PI) * 1.4
    const y = sy + Math.sin(i / 2.7) * 0.9
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 }, sessionId)
    await sleep(18 + (i % 5) * 4)
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ex + 5, y: sy + 0.5, button: 'left', buttons: 1 }, sessionId)
  await sleep(120)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ex, y: sy, button: 'left', buttons: 1 }, sessionId)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: ex, y: sy, button: 'left', buttons: 0, clickCount: 1 }, sessionId)
  await sleep(1600)
  return true
}

async function exchangeCode(code) {
  const r = await fetch(EXCHANGE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ authorization_code: code }),
    signal: AbortSignal.timeout(30000),
  })
  const text = await r.text()
  let payload
  try { payload = JSON.parse(text) } catch { throw new Error(`兑换返回非 JSON HTTP ${r.status}: ${text.slice(0, 200)}`) }
  const data = payload.data || {}
  if (!r.ok || payload.code !== 0 || !data.access_token) throw new Error(`兑换失败 HTTP ${r.status}: ${text.slice(0, 300)}`)
  return data
}

async function writeback(seed, account, token, refreshToken, expiresAt, baseVersion) {
  const secret = seed.secret || process.env.KEEPALIVE_SECRET || process.env.RACCOON_KEEPALIVE_SECRET
  if (!secret) throw new Error('缺少 KEEPALIVE_SECRET')
  const apiBase = (account.apiBase || 'https://api.aizhs.top').replace(/\/+$/, '')
  let version = baseVersion
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(`${apiBase}/api/internal/relay/account-pool/raccoon-token`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-raccoon-keepalive-secret': secret,
        'user-agent': 'IHUI-Raccoon-Keepalive-CDP/1.0',
      },
      body: JSON.stringify({
        poolAccountId: account.id,
        baseVersion: version,
        accessToken: token,
        refreshToken: refreshToken || token,
        expiresAt,
      }),
      signal: AbortSignal.timeout(30000),
    })
    const text = await r.text()
    let body
    try { body = JSON.parse(text) } catch { throw new Error(`写回返回非 JSON HTTP ${r.status}: ${text.slice(0, 200)}`) }
    if (r.ok && body.code === 0 && body.data) {
      if (body.data.status === 'applied') return Number(body.data.credVersion ?? version + 1)
      if (body.data.status === 'conflict' && Number.isFinite(Number(body.data.currentVersion))) {
        version = Number(body.data.currentVersion)
        log(`${account.name} 写回版本冲突，按 currentVersion=${version} 重试`)
        continue
      }
    }
    throw new Error(`写回失败 HTTP ${r.status}: ${text.slice(0, 300)}`)
  }
  throw new Error('写回连续版本冲突')
}

async function renewOne(cdp, seed, account) {
  const oldToken = account.token
  const oldExp = expOf(oldToken)
  const oldSub = jwtPayload(oldToken).sub
  const who = await accountName(oldToken)
  log(`开始续期 ${account.name}${who ? ` (${who})` : ''}，原到期 ${new Date(oldExp * 1000).toISOString()}`)

  const { browserContextId } = await cdp.send('Target.createBrowserContext', { disposeOnDetach: false })
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId, width: 1280, height: 900 })
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
  let callbackResolve
  const callbackPromise = new Promise((resolve) => { callbackResolve = resolve })
  let callbackData = null
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, `http://127.0.0.1:${CALLBACK_PORT}`)
      if (u.pathname === '/auth/callback') {
        callbackData = { code: u.searchParams.get('code') || '', state: u.searchParams.get('state') || '' }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>授权完成</title><style>@font-face{font-family:\'HarmonyOS Sans SC\';src:url(\'https://api.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2\') format(\'woff2\');font-weight:300;font-display:swap}@font-face{font-family:\'HarmonyOS Sans SC\';src:url(\'https://api.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2\') format(\'woff2\');font-weight:500;font-display:swap}@font-face{font-family:\'HarmonyOS Sans SC\';src:url(\'https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2\') format(\'woff2\');font-weight:600 800;font-display:swap}@font-face{font-family:\'HarmonyOS Sans SC\';src:url(\'https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2\') format(\'woff2\');font-weight:400;font-display:swap}body{margin:0;padding:24px;font-family:\'HarmonyOS Sans SC\',\'PingFang SC\',\'Microsoft YaHei\',sans-serif}</style></head><body><h2>授权完成</h2></body></html>')
        callbackResolve(callbackData)
      } else {
        res.writeHead(404); res.end('not found')
      }
    } catch {
      res.writeHead(500); res.end('error')
    }
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(CALLBACK_PORT, '127.0.0.1', resolve) })
  try {
    await cdp.send('Page.enable', {}, sessionId)
    await cdp.send('Runtime.enable', {}, sessionId)
    await cdp.send('Network.enable', {}, sessionId)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId)
    const newExpCookie = expOf(oldToken)
    for (const c of [
      { name: 'xhx_token', value: oldToken, domain: '.xiaohuanxiong.com', path: '/', secure: true, httpOnly: false, sameSite: 'Lax', expires: newExpCookie },
      { name: 'website-session-present', value: '1', domain: '.xiaohuanxiong.com', path: '/', secure: true, httpOnly: false, sameSite: 'Lax', expires: newExpCookie },
    ]) {
      await cdp.send('Network.setCookie', c, sessionId)
    }
    const state = require('crypto').randomBytes(32).toString('hex')
    const u = new URL(AUTHORIZE)
    u.searchParams.set('login_source', 'desktop')
    u.searchParams.set('appname', '办公小浣熊客户端')
    u.searchParams.set('desktop_callback', 'loopback')
    u.searchParams.set('redirect', CALLBACK)
    u.searchParams.set('state', state)
    await cdp.send('Page.navigate', { url: u.toString() }, sessionId)
    const ready = await waitFor(cdp, sessionId, String.raw`(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => (x.innerText || '').includes('确认授权'));
      return b ? true : false;
    })()`, 20000)
    if (!ready) throw new Error('授权页未出现确认授权按钮')
    await sleep(500)
    await clickConfirm(cdp, sessionId)
    await sleep(1200)

    let dragged = false
    for (let attempt = 0; attempt < CAPTCHA_MAX_ATTEMPTS; attempt++) {
      if (callbackData) break
      dragged = await dragSlider(cdp, sessionId)
      if (dragged) log(`${account.name} 滑块已拖过（第 ${attempt + 1} 次）`)
      await sleep(1000)
      if (callbackData) break
      const failed = await evalIn(cdp, sessionId, `document.body.innerText.includes('验证失败') || document.body.innerText.includes('授权码申请失败')`)
      if (failed) {
        const refreshed = await refreshCaptcha(cdp, sessionId)
        log(`${account.name} 滑块失败，刷新验证${refreshed ? '已点击' : '未找到按钮'}`)
        if (!refreshed) {
          await cdp.send('Page.reload', {}, sessionId)
          await sleep(1300)
          await clickConfirm(cdp, sessionId)
          await sleep(1200)
        }
      } else if (!dragged) {
        await sleep(800)
      }
    }
    const cb = await Promise.race([callbackPromise, sleep(60000).then(() => null)])
    if (!cb || !cb.code) throw new Error(`等待回调超时: ${dragged ? '滑块已拖但未回调' : '未出现滑块，页面未跳回调'}`)
    if (cb.state && cb.state !== state) throw new Error('回调 state 不匹配')
    const data = await exchangeCode(cb.code)
    const newToken = data.access_token
    const refreshToken = typeof data.refresh_token === 'string' && data.refresh_token ? data.refresh_token : newToken
    const newPayload = jwtPayload(newToken)
    const newExp = Number(newPayload.exp)
    if (newPayload.sub && oldSub && newPayload.sub !== oldSub) throw new Error('新票 sub 与原账号不一致')
    if (!(newExp > oldExp)) throw new Error(`新票未延长: old=${oldExp} new=${newExp}`)
    const expiresAt = new Date(newExp * 1000).toISOString()
    log(`${account.name} 已换到新 30 天票，新到期 ${expiresAt}`)
    let newVersion = account.baseVersion
    if (!noWriteback) {
      newVersion = await writeback(seed, account, newToken, refreshToken, expiresAt, account.baseVersion)
    }
    account.token = newToken
    account.refreshToken = refreshToken
    account.expiresAt = expiresAt
    account.baseVersion = newVersion
    account.lastResult = noWriteback ? 'test-ok' : 'ok'
    account.lastRenewedAt = new Date().toISOString()
    account.lastError = null
    return { name: account.name, oldExp: new Date(oldExp * 1000).toISOString(), newExp: expiresAt, credVersion: newVersion, noWriteback }
  } finally {
    try { await cdp.send('Target.closeTarget', { targetId }) } catch {}
    try { await cdp.send('Target.disposeBrowserContext', { browserContextId }) } catch {}
    try { server.close() } catch {}
  }
}

;(async () => {
  fs.mkdirSync(LOG_DIR, { recursive: true })
  const seed = loadSeed()
  if (!Array.isArray(seed.accounts) || !seed.accounts.length) throw new Error('seed.json 中没有账号')
  const now = Math.floor(Date.now() / 1000)
  const candidates = seed.accounts.filter(matchAccount)
  const due = candidates.filter((a) => isDue(a, now))
  writeStatus(seed)
  if (checkOnly) {
    console.log(due.length ? `DUE ${due.map((a) => a.name).join(',')}` : 'NOT_DUE')
    process.exit(due.length ? 0 : 10)
  }
  if (!due.length) {
    log(`未到续期窗口（检查 ${candidates.length} 个账号），跳过`)
    writeStatus(seed)
    return
  }
  const cdp = await openExistingBrowser()
  const done = []
  const failed = []
  try {
    for (const account of due) {
      try {
        done.push(await renewOne(cdp, seed, account))
        if (!noWriteback) saveSeed(seed)
        writeStatus(seed)
      } catch (e) {
        account.lastResult = 'failed'
        account.lastError = String((e && e.message) || e)
        failed.push({ name: account.name, error: account.lastError })
        if (!noWriteback) saveSeed(seed)
        writeStatus(seed)
        log(`${account.name} 续期失败: ${account.lastError}`)
      }
    }
  } finally {
    cdp.close()
  }
  const report = { at: new Date().toISOString(), done, failed }
  fs.writeFileSync(LAST_RUN, JSON.stringify(report, null, 2), 'utf8')
  log(`本轮结束 done=${done.length} failed=${failed.length}`)
  process.exit(failed.length ? 1 : 0)
})().catch((e) => {
  console.error(new Date().toISOString(), 'FATAL', e)
  try { fs.mkdirSync(LOG_DIR, { recursive: true }); fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} FATAL ${(e && e.stack) || e}\n`) } catch {}
  process.exit(1)
})