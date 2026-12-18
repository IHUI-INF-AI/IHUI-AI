// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/*
 * IHUI 小浣熊号池云端滚动保活
 *
 * 设计原则：
 * 1. 云主机只保存账号的“当前可用票”，不接触生产数据库；
 * 2. 续期成功后通过生产 API 的独立密钥端点写回号池，CAS 版本号防止覆盖；
 * 3. 授权码链路完全自动：桌面授权页 -> loopback 回调 -> 兑换新 30 天票；
 * 4. 滑块由 Playwright 拖到最右，失败会保存截图并记录；
 * 5. 状态文件 AES-256-GCM 加密，权限 600。
 */
'use strict'

const { chromium } = require('playwright')
const crypto = require('crypto')
const fs = require('fs')
const http = require('http')
const path = require('path')

const HOME = process.env.RACCOON_DIR || path.resolve(__dirname)
const STATE_FILE = process.env.STATE_FILE || path.join(HOME, 'state.enc.json')
const SEED_FILE = path.join(HOME, 'seed.enc.json')
const KEY_FILE = process.env.STATE_KEY_FILE || path.join(HOME, 'state.key')
const LOG_DIR = path.join(HOME, 'logs')
const LOG_FILE = path.join(LOG_DIR, 'run.log')
const LAST_RUN = path.join(LOG_DIR, 'last-run.json')
const CALLBACK_PORT = Number(process.env.CALLBACK_PORT || 18888)
const CALLBACK = `http://127.0.0.1:${CALLBACK_PORT}/auth/callback`
const AUTHORIZE = 'https://xiaohuanxiong.com/authorize'
const EXCHANGE = 'https://xiaohuanxiong.com/api/web/auth/v1/login_with_authorization_code'
const USER_INFO = 'https://xiaohuanxiong.com/api/web/auth/v1/user_info'
const DUE_WINDOW_SECONDS = Number(process.env.DUE_WINDOW_SECONDS || 8 * 24 * 3600)
const CAPTCHA_MAX_ATTEMPTS = Number(process.env.CAPTCHA_MAX_ATTEMPTS || 6)
const HEADLESS = process.env.HEADLESS !== '0'
const CHROMIUM_PATH = process.env.CHROMIUM_PATH || '/usr/local/bin/chromium'
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36'

const checkOnly = process.argv.includes('--check')
const force = process.argv.includes('--force') || process.env.RACCOON_FORCE === '1'
const accountFilterArg = process.argv.find((a) => a.startsWith('--account='))
const accountFilter = accountFilterArg ? accountFilterArg.slice('--account='.length) : ''

function loadEnv() {
  const file = path.join(HOME, '.env')
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1)
    if (!process.env[m[1]]) process.env[m[1]] = v
  }
}
loadEnv()

function log(...args) {
  const line = `${new Date().toISOString()} ${args.join(' ')}`
  console.log(line)
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true })
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8')
  } catch {
    /* 日志失败不阻断 */
  }
}

function readKey() {
  const hex = fs.readFileSync(KEY_FILE, 'utf8').trim()
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('state.key 必须是 64 位 hex')
  return Buffer.from(hex, 'hex')
}

function decryptFile(file) {
  const o = JSON.parse(fs.readFileSync(file, 'utf8'))
  const d = crypto.createDecipheriv('aes-256-gcm', readKey(), Buffer.from(o.iv, 'base64'))
  d.setAuthTag(Buffer.from(o.tag, 'base64'))
  const plain = Buffer.concat([d.update(Buffer.from(o.ciphertext, 'base64')), d.final()]).toString(
    'utf8',
  )
  return JSON.parse(plain)
}

function saveState(state) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', readKey(), iv)
  const ct = Buffer.concat([c.update(JSON.stringify(state), 'utf8'), c.final()])
  const out = {
    iv: iv.toString('base64'),
    tag: c.getAuthTag().toString('base64'),
    ciphertext: ct.toString('base64'),
  }
  const tmp = `${STATE_FILE}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(out), { encoding: 'utf8', mode: 0o600 })
  fs.renameSync(tmp, STATE_FILE)
  fs.chmodSync(STATE_FILE, 0o600)
}

function writeStatus(state) {
  const data = {
    at: new Date().toISOString(),
    accounts: state.accounts.map((a) => ({
      name: a.name,
      uid: a.uid,
      expiresAt: a.expiresAt,
      baseVersion: a.baseVersion,
      disabled: Boolean(a.disabled),
      disabledReason: a.disabledReason || null,
      lastResult: a.lastResult || null,
      lastRenewedAt: a.lastRenewedAt || null,
      lastError: a.lastError || null,
    })),
  }
  try {
    fs.writeFileSync(path.join(HOME, 'status.json'), JSON.stringify(data, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
  } catch {
    /* ignore */
  }
}

function loadState() {
  if (!fs.existsSync(STATE_FILE)) {
    if (!fs.existsSync(SEED_FILE)) throw new Error('没有 state.enc.json / seed.enc.json')
    const seed = decryptFile(SEED_FILE)
    saveState(seed)
    log('已从加密种子导入状态')
    return seed
  }
  return decryptFile(STATE_FILE)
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
  return [account.name, account.id, account.uid].some((v) =>
    String(v || '').includes(accountFilter),
  )
}

async function accountName(token) {
  try {
    const r = await fetch(USER_INFO, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) return ''
    const d = (await r.json()).data || {}
    return `${d.phone || ''} ${d.name || ''}`.trim()
  } catch {
    return ''
  }
}

function buildAuthorizeUrl(state) {
  const u = new URL(AUTHORIZE)
  u.searchParams.set('login_source', 'desktop')
  u.searchParams.set('appname', '办公小浣熊客户端')
  u.searchParams.set('desktop_callback', 'loopback')
  u.searchParams.set('redirect', CALLBACK)
  u.searchParams.set('state', state)
  return u.toString()
}

async function clickCaptchaRefresh(page) {
  const candidates = [
    page.locator('.aliyunCaptcha-sliding-refresh').first(),
    page.locator('#aliyunCaptcha-sliding-refresh').first(),
    page.locator('.aliyunCaptcha-refresh').first(),
    page.locator('.aliyunCaptcha-refresh-icon').first(),
    page.locator('[class*="aliyunCaptcha"][class*="refresh"]').first(),
    page.getByText('请刷新', { exact: false }).first(),
    page.getByText('刷新', { exact: true }).first(),
  ]
  for (const loc of candidates) {
    try {
      if ((await loc.count()) && (await loc.isVisible())) {
        await loc.click({ timeout: 3000 })
        await page.waitForTimeout(1500)
        return true
      }
    } catch {
      /* 继续 */
    }
  }
  // 刷新图标可能是伪元素/无稳定类名：点“验证失败”提示条右侧的刷新图标区域
  try {
    const err = page.getByText(/验证失败/).first()
    if (await err.isVisible()) {
      const bb = await err.boundingBox()
      if (bb) {
        await page.mouse.click(bb.x + bb.width + 22, bb.y + bb.height / 2)
        await page.waitForTimeout(1500)
        return true
      }
    }
  } catch {
    /* 继续 */
  }
  // 最后兜底：重载授权页并重新点确认授权，拿到全新滑块
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(1200)
    const btn = page.getByRole('button', { name: /确认授权/ })
    if (await btn.count()) {
      await btn.first().click()
      await page.waitForTimeout(1200)
    }
    return true
  } catch {
    return false
  }
}

async function dragCaptcha(page) {
  const slider = page.locator('.aliyunCaptcha-sliding-slider')
  try {
    await slider.waitFor({ state: 'visible', timeout: 8000 })
  } catch {
    return false
  }
  const sb = await slider.boundingBox()
  const track = await page.locator('#aliyunCaptcha-sliding-wrapper').boundingBox()
  if (!sb || !track) return false
  const sx = sb.x + sb.width / 2
  const sy = sb.y + sb.height / 2
  const ex = track.x + track.width - 8
  await page.mouse.move(sx, sy)
  await page.mouse.down()
  const steps = 46
  for (let i = 1; i <= steps; i++) {
    const p = i / steps
    const x = sx + (ex - sx) * p + Math.sin(p * Math.PI) * 1.4
    await page.mouse.move(x, sy + Math.sin(i / 2.7) * 0.9)
    await page.waitForTimeout(18 + (i % 5) * 4)
  }
  await page.mouse.move(ex + 5, sy + 0.5)
  await page.waitForTimeout(120)
  await page.mouse.move(ex, sy)
  await page.mouse.up()
  await page.waitForTimeout(1600)
  return true
}

async function saveFailureShot(page, name) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true })
    const safe = String(name)
      .replace(/[^\w\u4e00-\u9fa5.-]+/g, '_')
      .slice(0, 40)
    const file = path.join(LOG_DIR, `fail-${safe}-${Date.now()}.png`)
    await page.screenshot({ path: file, fullPage: true })
    log(`失败截图 ${file}`)
  } catch {
    /* ignore */
  }
}

async function exchangeCode(code) {
  const r = await fetch(EXCHANGE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({ authorization_code: code }),
    signal: AbortSignal.timeout(30000),
  })
  const text = await r.text()
  let payload
  try {
    payload = JSON.parse(text)
  } catch {
    throw new Error(`兑换返回非 JSON HTTP ${r.status}: ${text.slice(0, 200)}`)
  }
  const data = payload.data || {}
  if (!r.ok || payload.code !== 0 || !data.access_token) {
    throw new Error(`兑换失败 HTTP ${r.status}: ${text.slice(0, 300)}`)
  }
  return data
}

async function writeback(account, token, refreshToken, expiresAt, baseVersion) {
  const secret = process.env.KEEPALIVE_SECRET || process.env.RACCOON_KEEPALIVE_SECRET
  if (!secret) throw new Error('缺少 KEEPALIVE_SECRET')
  const apiBase = (process.env.API_BASE || account.apiBase || 'https://api.aizhs.top').replace(
    /\/+$/,
    '',
  )
  const payload = {
    poolAccountId: account.id,
    baseVersion,
    accessToken: token,
    refreshToken: refreshToken || token,
    expiresAt,
  }
  let version = baseVersion
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(`${apiBase}/api/internal/relay/account-pool/raccoon-token`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-raccoon-keepalive-secret': secret,
        'user-agent': 'IHUI-Raccoon-Keepalive/1.0',
      },
      body: JSON.stringify({ ...payload, baseVersion: version }),
      signal: AbortSignal.timeout(30000),
    })
    const text = await r.text()
    let body
    try {
      body = JSON.parse(text)
    } catch {
      throw new Error(`写回返回非 JSON HTTP ${r.status}: ${text.slice(0, 200)}`)
    }
    if (r.ok && body.code === 0 && body.data) {
      const status = body.data.status
      if (status === 'applied') return Number(body.data.credVersion ?? version + 1)
      if (status === 'conflict' && Number.isFinite(Number(body.data.currentVersion))) {
        version = Number(body.data.currentVersion)
        log(`${account.name} 写回版本冲突，按 currentVersion=${version} 重试`)
        continue
      }
      throw new Error(`写回未应用: ${text.slice(0, 300)}`)
    }
    throw new Error(`写回失败 HTTP ${r.status}: ${text.slice(0, 300)}`)
  }
  throw new Error('写回连续版本冲突')
}

async function renewOne(browser, account) {
  const oldToken = account.token
  const oldExp = expOf(oldToken)
  const oldSub = jwtPayload(oldToken).sub
  const who = await accountName(oldToken)
  log(
    `开始续期 ${account.name}${who ? ` (${who})` : ''}，原到期 ${new Date(oldExp * 1000).toISOString()}`,
  )

  const state = crypto.randomBytes(32).toString('hex')
  const context = await browser.newContext({
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 1280, height: 900 },
    userAgent: USER_AGENT,
  })
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
    } catch {
      /* ignore */
    }
  })
  const page = await context.newPage()
  try {
    await context.addCookies([
      {
        name: 'xhx_token',
        value: oldToken,
        domain: '.xiaohuanxiong.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'Lax',
        expires: oldExp,
      },
      {
        name: 'website-session-present',
        value: '1',
        domain: '.xiaohuanxiong.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'Lax',
        expires: oldExp,
      },
    ])

    await page.goto(buildAuthorizeUrl(state), { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(1500)

    const btn = page.getByRole('button', { name: /确认授权/ })
    if (!(await btn.count())) {
      await saveFailureShot(page, account.name)
      throw new Error(
        `授权按钮不存在，页面标题=${await page.title().catch(() => '?')} URL=${page.url()}`,
      )
    }
    await btn.first().click()
    await page.waitForTimeout(1200)

    let dragged = false
    for (let attempt = 0; attempt < CAPTCHA_MAX_ATTEMPTS; attempt++) {
      if (page.url().startsWith(CALLBACK)) break
      dragged = await dragCaptcha(page)
      if (dragged) log(`${account.name} 滑块已拖过（第 ${attempt + 1} 次）`)
      await page.waitForTimeout(1000)
      if (page.url().startsWith(CALLBACK)) break
      const failed = await page
        .getByText(/验证失败|请刷新/)
        .first()
        .isVisible()
        .catch(() => false)
      if (failed) {
        if (attempt === 0) {
          try {
            fs.writeFileSync(
              path.join(LOG_DIR, `captcha-fail-${Date.now()}.html`),
              await page.content(),
            )
          } catch {
            /* ignore */
          }
        }
        const refreshed = await clickCaptchaRefresh(page)
        log(`${account.name} 滑块失败，刷新验证${refreshed ? '已点击' : '未找到按钮'}`)
      } else if (!dragged) {
        await page.waitForTimeout(800)
      }
    }

    try {
      await page.waitForURL((u) => u.href.startsWith(CALLBACK), { timeout: 60000 })
    } catch (e) {
      await saveFailureShot(page, account.name)
      const hint = dragged ? '滑块已拖但未回调' : '未出现滑块，页面未跳回调'
      throw new Error(`等待回调超时: ${hint}; URL=${page.url()}`)
    }
    const code = new URL(page.url()).searchParams.get('code')
    const cbState = new URL(page.url()).searchParams.get('state')
    if (!code) {
      await saveFailureShot(page, account.name)
      throw new Error(`回调无 code: ${page.url()}`)
    }
    if (cbState && cbState !== state) throw new Error('回调 state 不匹配')

    const data = await exchangeCode(code)
    const newToken = data.access_token
    const refreshToken =
      typeof data.refresh_token === 'string' && data.refresh_token ? data.refresh_token : newToken
    const newPayload = jwtPayload(newToken)
    const newExp = Number(newPayload.exp)
    if (newPayload.sub && oldSub && newPayload.sub !== oldSub)
      throw new Error('新票 sub 与原账号不一致')
    if (!(newExp > oldExp)) throw new Error(`新票未延长: old=${oldExp} new=${newExp}`)
    log(`${account.name} 兑换返回 refreshToken=${refreshToken === newToken ? 'same' : 'different'}`)

    await context.addCookies([
      {
        name: 'xhx_token',
        value: newToken,
        domain: '.xiaohuanxiong.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'Lax',
        expires: newExp,
      },
      {
        name: 'website-session-present',
        value: '1',
        domain: '.xiaohuanxiong.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'Lax',
        expires: newExp,
      },
    ])

    const newVersion = await writeback(
      account,
      newToken,
      refreshToken,
      new Date(newExp * 1000).toISOString(),
      account.baseVersion,
    )
    account.token = newToken
    account.refreshToken = refreshToken
    account.expiresAt = new Date(newExp * 1000).toISOString()
    account.baseVersion = newVersion
    account.lastResult = 'ok'
    account.lastRenewedAt = new Date().toISOString()
    account.lastError = null
    log(`${account.name} 续期成功，新到期 ${account.expiresAt}，credVersion=${newVersion}`)
    return {
      name: account.name,
      oldExp: new Date(oldExp * 1000).toISOString(),
      newExp: account.expiresAt,
      credVersion: newVersion,
    }
  } finally {
    await page.close().catch(() => {})
    await context.close().catch(() => {})
  }
}

;(async () => {
  fs.mkdirSync(LOG_DIR, { recursive: true })
  const state = loadState()
  if (!Array.isArray(state.accounts) || !state.accounts.length) throw new Error('状态中没有账号')
  const now = Math.floor(Date.now() / 1000)
  const candidates = state.accounts.filter((a) => !a.disabled && matchAccount(a))
  const disabled = state.accounts.filter((a) => a.disabled && matchAccount(a))
  const due = candidates.filter((a) => isDue(a, now))
  writeStatus(state)

  if (checkOnly) {
    console.log(due.length ? `DUE ${due.map((a) => a.name).join(',')}` : 'NOT_DUE')
    if (disabled.length) console.log(`DISABLED ${disabled.map((a) => a.name).join(',')}`)
    process.exit(due.length ? 0 : 10)
  }
  if (!due.length) {
    log(
      `未到续期窗口（检查 ${candidates.length} 个账号${disabled.length ? `，${disabled.length} 个已停用` : ''}），跳过`,
    )
    writeStatus(state)
    return
  }

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(
      '<!doctype html><meta charset="utf-8"><title>授权完成</title><body style="font-family:sans-serif;padding:40px"><h2>授权完成</h2><p>IHUI 云端保活任务已完成回调。</p></body>',
    )
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(CALLBACK_PORT, '127.0.0.1', resolve)
  })

  let browser
  const done = []
  const failed = []
  try {
    browser = await chromium.launch({
      headless: HEADLESS,
      executablePath: CHROMIUM_PATH,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
      ],
    })
    for (const account of due) {
      try {
        done.push(await renewOne(browser, account))
        saveState(state)
        writeStatus(state)
      } catch (e) {
        account.lastResult = 'failed'
        account.lastError = String((e && e.message) || e)
        failed.push({ name: account.name, error: account.lastError })
        saveState(state)
        writeStatus(state)
        log(`${account.name} 续期失败: ${account.lastError}`)
      }
    }
  } finally {
    if (browser) await browser.close().catch(() => {})
    server.close()
  }

  const report = { at: new Date().toISOString(), done, failed }
  fs.writeFileSync(LAST_RUN, JSON.stringify(report, null, 2), 'utf8')
  log(`本轮结束 done=${done.length} failed=${failed.length}`)
  process.exit(failed.length ? 1 : 0)
})().catch((e) => {
  console.error(new Date().toISOString(), 'FATAL', e)
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true })
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} FATAL ${(e && e.stack) || e}\n`)
  } catch {
    /* ignore */
  }
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
