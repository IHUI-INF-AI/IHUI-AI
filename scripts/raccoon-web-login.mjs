// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小浣熊网页登录态种入(2026-12-07 立)—— 把「一次性网页登录」换成号池可永久轮换的 RT。
 *
 * 背景:桌面 IAM access_token 自身无 refresh grant(客户端 refresh() 首行硬拒),
 * 但网页登录会发 `raccoon_refresh_token` Cookie(Max-Age 1 年),网页端正是用
 * `POST /api/web/auth/v1/refresh {refresh_token}` 轮换的。本脚本用 Playwright 打开
 * 真实登录页,让李总完成一次短信+验证码,捕获 Cookie 后**先验一次刷新**,再交给
 * `relay-account-pool.mjs --file` 入池。入池后标准 6h 保活腿自动轮换,不再需要登录。
 *
 * 用法:
 *   node scripts/raccoon-web-login.mjs --profile 19944895160
 *   node scripts/raccoon-web-login.mjs --profile 19944895160 --import
 *   node scripts/raccoon-web-login.mjs --profile 19944895160 --timeout 600 --import
 *
 * 产物:%TEMP%\raccoon-web-session-<时间戳>.json(权限默认仅当前用户;不入仓、不打印令牌)
 * 退出码:0 成功 / 2 超时或未捕获 / 1 验活或入池失败。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const PROFILE_ROOT =
  process.env.RACCOON_PROFILE_ROOT || path.join('D:', 'DevEnv', 'ihui-raccoon-profiles')
const AUTHORIZE_URL =
  'https://xiaohuanxiong.com/authorize?login_source=desktop&appname=' +
  encodeURIComponent('办公小浣熊客户端')
const USER_INFO_URL = 'https://xiaohuanxiong.com/api/web/auth/v1/user_info'
const REFRESH_URL = 'https://xiaohuanxiong.com/api/web/auth/v1/refresh'
const CHROME_EPOCH_OFFSET_SEC = 11644473600

function parseArgs(argv) {
  const out = {
    profile: 'default',
    timeoutSec: 600,
    importAfter: false,
    proxy: process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '',
    name: '',
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--profile') out.profile = argv[++i] || out.profile
    else if (a === '--timeout') out.timeoutSec = Number(argv[++i] || 600)
    else if (a === '--import') out.importAfter = true
    else if (a === '--proxy') out.proxy = argv[++i] || ''
    else if (a === '--name') out.name = argv[++i] || ''
    else if (a === '--help' || a === '-h') out.help = true
  }
  return out
}

function maskPhone(v) {
  const s = String(v || '')
  return /^1[3-9]\d{9}$/.test(s) ? `${s.slice(0, 3)}****${s.slice(-4)}` : s
}

function cookieHeaderOf(cookies) {
  return cookies.map((c) => `${c.name}=${c.value}`).join('; ')
}

function chromeExpiry(expires) {
  // Playwright: 秒;Chrome 导出:1601 起微秒。会话 Cookie 用 0。
  if (typeof expires !== 'number' || !Number.isFinite(expires) || expires <= 0) return 0
  return Math.round((expires + CHROME_EPOCH_OFFSET_SEC) * 1e6)
}

function toImportCookies(cookies) {
  return cookies.map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    expires_utc: chromeExpiry(c.expires),
    httpOnly: !!c.httpOnly,
    secure: !!c.secure,
    sameSite: c.sameSite || 'Lax',
  }))
}

async function fetchJson(url, { method = 'GET', token, body, proxy } = {}) {
  const headers = {
    Accept: 'application/json',
    'Accept-Language': 'zh-Hans',
    'Content-Type': 'application/json',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const init = { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }
  if (proxy) {
    const { ProxyAgent, fetch: undiciFetch } = await import('undici')
    init.dispatcher = new ProxyAgent(proxy)
    const res = await undiciFetch(url, init)
    return { status: res.status, json: await res.json().catch(() => null) }
  }
  const res = await fetch(url, init)
  return { status: res.status, json: await res.json().catch(() => null) }
}

async function findLoginCookies(context) {
  const cookies = await context.cookies('https://xiaohuanxiong.com')
  const token = cookies.find((c) => c.name === 'raccoon_token' && c.value)
  const rt = cookies.find((c) => c.name === 'raccoon_refresh_token' && c.value)
  const xhx = cookies.find((c) => c.name === 'xhx_token' && c.value)
  return { cookies, token: token?.value || xhx?.value || '', rt: rt?.value || '' }
}

async function waitForLogin(context, timeoutSec, log) {
  const deadline = Date.now() + timeoutSec * 1000
  let lastHint = 0
  while (Date.now() < deadline) {
    const got = await findLoginCookies(context)
    if (got.token && got.rt) return got
    if (Date.now() - lastHint > 15000) {
      lastHint = Date.now()
      log('… 等待网页登录完成(短信 + 验证码);登录成功后会自动继续')
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  return null
}

async function main(argv) {
  const args = parseArgs(argv)
  if (args.help) {
    console.log(
      '用法: node scripts/raccoon-web-login.mjs [--profile 名称] [--timeout 600] [--import]\n' +
        '打开小浣熊网页登录页,完成一次登录后捕获 raccoon_refresh_token 并验活;--import 直接入池。',
    )
    return 0
  }
  const profileDir = path.join(PROFILE_ROOT, args.profile)
  fs.mkdirSync(profileDir, { recursive: true })
  const log = (m) => console.log(m)

  log(`▶ 打开登录页(profile=${args.profile})`)
  const context = await chromium.launchPersistentContext(profileDir, {
    headless: false,
    channel: process.env.RACCOON_BROWSER_CHANNEL || 'chrome',
    viewport: { width: 1280, height: 860 },
    args: ['--disable-blink-features=AutomationControlled'],
    ...(args.proxy ? { proxy: { server: args.proxy } } : {}),
  })
  try {
    const page = context.pages()[0] || (await context.newPage())
    await page.goto(AUTHORIZE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
    const got = await waitForLogin(context, args.timeoutSec, log)
    if (!got) {
      console.error('❌ 超时:未捕获到 raccoon_token + raccoon_refresh_token,请重试')
      return 2
    }

    const info = await fetchJson(USER_INFO_URL, { token: got.token, proxy: args.proxy })
    const data = info.json?.data ?? {}
    const phone = String(data.phone || args.name || '')
    const name = args.name || phone || `raccoon-${String(data.uuid || data.id || '').slice(-8)}`
    log(`✅ 已捕获网页登录态: ${maskPhone(phone) || name} (id=${data.id ?? '-'})`)

    // 先验一次刷新:确认 RT 真能轮换,避免把死 RT 种进池
    const refreshed = await fetchJson(REFRESH_URL, {
      method: 'POST',
      token: got.token,
      body: { refresh_token: got.rt },
      proxy: args.proxy,
    })
    const payload = refreshed.json?.data ?? refreshed.json ?? {}
    const nextToken = typeof payload.access_token === 'string' ? payload.access_token : ''
    const nextRt = typeof payload.refresh_token === 'string' ? payload.refresh_token : ''
    if (refreshed.status !== 200 || !nextToken) {
      console.error(
        `❌ RT 验活失败(HTTP ${refreshed.status}): ${JSON.stringify(refreshed.json).slice(0, 240)}`,
      )
      return 1
    }
    log('✅ RT 验活通过:已换到新 access_token + refresh_token')

    const finalToken = nextToken
    const finalRt = nextRt || got.rt
    const exp = (() => {
      try {
        const p = JSON.parse(Buffer.from(finalToken.split('.')[1], 'base64url').toString('utf8'))
        return typeof p.exp === 'number' ? new Date(p.exp * 1000).toISOString() : null
      } catch {
        return null
      }
    })()

    const payloadFile = path.join(
      os.tmpdir(),
      `raccoon-web-session-${Date.now()}-${args.profile.replace(/[^\w.-]/g, '_')}.json`,
    )
    const account = {
      name,
      token: finalToken,
      refreshToken: finalRt,
      expiresAt: exp,
      cookies: toImportCookies(got.cookies),
      source: `web-login:${args.profile}`,
    }
    fs.writeFileSync(payloadFile, JSON.stringify({ accounts: [account] }, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
    log(`✅ 已生成入池载荷: ${payloadFile}`)
    log(`   access_token 到期: ${exp ?? '未解出'}`)

    if (args.importAfter) {
      log('▶ 入池(relay-account-pool --file --provider raccoon)')
      const code = await new Promise((resolve) => {
        const child = spawn(
          process.execPath,
          [
            path.join(ROOT, 'scripts', 'relay-account-pool.mjs'),
            '--file',
            payloadFile,
            '--provider',
            'raccoon',
          ],
          { cwd: ROOT, stdio: 'inherit', windowsHide: true },
        )
        child.on('exit', (c) => resolve(c ?? 1))
        child.on('error', () => resolve(1))
      })
      // 入池成功后删除载荷(含明文凭据)
      if (code === 0) {
        fs.rmSync(payloadFile, { force: true })
        log('✅ 入池成功,载荷已销毁')
      } else {
        console.error(`❌ 入池失败(exit=${code}),载荷保留供排查: ${payloadFile}`)
      }
      return code
    }
    return 0
  } finally {
    await context.close().catch(() => {})
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ ${e instanceof Error ? e.message : String(e)}`)
      process.exit(1)
    })
}

export const __test__ = { maskPhone, chromeExpiry, toImportCookies, parseArgs }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
