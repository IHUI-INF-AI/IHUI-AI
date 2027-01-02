// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/*
 * 小浣熊号池滚动保活：用当前 30 天票走桌面授权码链路，换一张新的 30 天票。
 * 不依赖密码、短信、扫码；授权页若出滑块，由 Playwright 拖到最右。
 * 由 run.ps1 每天调用，仅在到期前 8 天内真正执行。
 */
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const crypto = require('crypto')
const fs = require('fs')
const http = require('http')
const path = require('path')

const repoRoot = path.resolve(__dirname, '..', '..')
const checkOnly = process.argv.includes('--check')
const force = process.argv.includes('--force') || process.env.RACCOON_FORCE === '1'
const DUE_WINDOW_SECONDS = 8 * 24 * 3600
const CDP_URL = process.env.RACCOON_CDP_URL || 'http://127.0.0.1:9222'
const CALLBACK = 'http://127.0.0.1:18888/auth/callback'
const EXCHANGE = 'https://xiaohuanxiong.com/api/web/auth/v1/login_with_authorization_code'
const USER_INFO = 'https://xiaohuanxiong.com/api/web/auth/v1/user_info'

function readEnvFile(file) {
  if (!fs.existsSync(file)) return {}
  const out = {}
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1)
    out[m[1]] = v
  }
  return out
}

const env = {
  ...readEnvFile(path.join(repoRoot, '.env')),
  ...readEnvFile(process.env.IHUI_PROD_ENV || 'D:\\DevEnv\\ihui-prod\\.env'),
  ...process.env,
}

function findPsql() {
  const candidates = [env.PSQL_BIN, 'D:\\DevEnv\\runtimes\\pgsql\\bin\\psql.exe', 'psql'].filter(
    Boolean,
  )
  for (const c of candidates) {
    try {
      execFileSync(c, ['--version'], { stdio: 'ignore', timeout: 5000 })
      return c
    } catch {
      /* 继续找 */
    }
  }
  throw new Error('找不到 psql，请设置 PSQL_BIN')
}

function dbArgs() {
  const raw = env.DATABASE_URL
  if (!raw) throw new Error('缺少 DATABASE_URL')
  const u = new URL(raw)
  return {
    host: u.hostname,
    port: u.port || '5432',
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, '') || 'ihui_dev',
  }
}

function runPsql(sql) {
  const psql = findPsql()
  const db = dbArgs()
  return execFileSync(
    psql,
    [
      '-h',
      db.host,
      '-p',
      db.port,
      '-U',
      db.user,
      '-d',
      db.database,
      '-v',
      'ON_ERROR_STOP=1',
      '-At',
      '-c',
      sql,
    ],
    {
      encoding: 'utf8',
      timeout: 60000,
      env: { ...process.env, PGPASSWORD: db.password, PGCLIENTENCODING: 'UTF8' },
    },
  ).trim()
}

function runPsqlFile(file) {
  const psql = findPsql()
  const db = dbArgs()
  return execFileSync(
    psql,
    [
      '-h',
      db.host,
      '-p',
      db.port,
      '-U',
      db.user,
      '-d',
      db.database,
      '-v',
      'ON_ERROR_STOP=1',
      '-f',
      file,
    ],
    {
      encoding: 'utf8',
      timeout: 60000,
      env: { ...process.env, PGPASSWORD: db.password, PGCLIENTENCODING: 'UTF8' },
    },
  ).trim()
}

function keyBytes() {
  const secret = env.CREDENTIALS_ENCRYPTION_KEY
  if (!secret) throw new Error('缺少 CREDENTIALS_ENCRYPTION_KEY')
  return Buffer.from(secret, 'ascii').subarray(0, 32)
}

function decryptToken(tokenEnc) {
  const enc = typeof tokenEnc === 'string' ? JSON.parse(tokenEnc) : tokenEnc
  const d = crypto.createDecipheriv('aes-256-gcm', keyBytes(), Buffer.from(enc.iv, 'base64'))
  d.setAuthTag(Buffer.from(enc.tag, 'base64'))
  return Buffer.concat([d.update(Buffer.from(enc.ciphertext, 'base64')), d.final()]).toString(
    'utf8',
  )
}

function encryptToken(token) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', keyBytes(), iv)
  const ct = Buffer.concat([c.update(token, 'utf8'), c.final()])
  return JSON.stringify({
    iv: iv.toString('base64'),
    ciphertext: ct.toString('base64'),
    tag: c.getAuthTag().toString('base64'),
  })
}

function jwtPayload(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
}

function log(...args) {
  console.log(new Date().toISOString(), ...args)
}

async function accountName(token) {
  const r = await fetch(USER_INFO, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0',
    },
  })
  if (!r.ok) throw new Error(`user_info HTTP ${r.status}`)
  const d = (await r.json()).data || {}
  return `${d.phone || '?'} ${d.name || ''}`.trim()
}

async function dragCaptcha(page) {
  const slider = page.locator('.aliyunCaptcha-sliding-slider')
  try {
    await slider.waitFor({ state: 'visible', timeout: 5000 })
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
  for (let i = 1; i <= 30; i++) {
    await page.mouse.move(sx + ((ex - sx) * i) / 30, sy + Math.sin(i / 3) * 0.8)
    await page.waitForTimeout(25)
  }
  await page.mouse.up()
  return true
}

async function renewOne(context, row) {
  const oldToken = decryptToken(row.token_enc)
  const oldPayload = jwtPayload(oldToken)
  const who = await accountName(oldToken)
  log(`开始续期 ${row.name} (${who})，原到期 ${new Date(oldPayload.exp * 1000).toISOString()}`)

  const state = crypto.randomBytes(32).toString('hex')
  const url =
    'https://xiaohuanxiong.com/authorize?' +
    new URLSearchParams({
      login_source: 'desktop',
      appname: '办公小浣熊客户端',
      desktop_callback: 'loopback',
      redirect: CALLBACK,
      state,
    }).toString()

  await context.addCookies([
    {
      name: 'xhx_token',
      value: oldToken,
      domain: '.xiaohuanxiong.com',
      path: '/',
      httpOnly: false,
      secure: true,
      sameSite: 'Lax',
      expires: oldPayload.exp,
    },
    {
      name: 'website-session-present',
      value: '1',
      domain: '.xiaohuanxiong.com',
      path: '/',
      httpOnly: false,
      secure: true,
      sameSite: 'Lax',
      expires: oldPayload.exp,
    },
  ])

  const page = await context.newPage()
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(1200)
    const btn = page.getByRole('button', { name: /确认授权/ })
    if (!(await btn.count())) throw new Error(`授权按钮不存在，页面标题=${await page.title()}`)
    await btn.first().click()
    const dragged = await dragCaptcha(page)
    if (dragged) log(`${row.name} 滑块已拖过`)
    await page.waitForURL((u) => u.href.startsWith(CALLBACK), { timeout: 45000 })
    const code = new URL(page.url()).searchParams.get('code')
    if (!code) throw new Error(`回调无 code: ${page.url()}`)
    const resp = await fetch(EXCHANGE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ authorization_code: code }),
    })
    const payload = await resp.json()
    const data = payload.data || {}
    if (!resp.ok || payload.code !== 0 || !data.access_token) {
      throw new Error(`兑换失败 HTTP ${resp.status}: ${JSON.stringify(payload).slice(0, 300)}`)
    }
    const newToken = data.access_token
    const newPayload = jwtPayload(newToken)
    if (newPayload.exp <= oldPayload.exp) throw new Error('新票没有延长有效期')
    await context.addCookies([
      {
        name: 'xhx_token',
        value: newToken,
        domain: '.xiaohuanxiong.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'Lax',
        expires: newPayload.exp,
      },
      {
        name: 'website-session-present',
        value: '1',
        domain: '.xiaohuanxiong.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'Lax',
        expires: newPayload.exp,
      },
    ])
    log(`${row.name} 续期成功，新到期 ${new Date(newPayload.exp * 1000).toISOString()}`)
    return { ...row, oldExp: oldPayload.exp, newToken, newExp: newPayload.exp }
  } finally {
    await page.close().catch(() => {})
  }
}

;(async () => {
  const rows = JSON.parse(
    runPsql(
      "select coalesce(json_agg(json_build_object('id',id,'name',name,'token_enc',token_enc,'exp',extract(epoch from token_expires_at))), '[]'::json) " +
        "from ai_relay_account_pool where provider_code='raccoon' and token_enc is not null",
    ),
  )
  const now = Math.floor(Date.now() / 1000)
  const due = force ? rows : rows.filter((r) => Number(r.exp) - now <= DUE_WINDOW_SECONDS)
  if (checkOnly) {
    console.log(due.length ? `DUE ${due.map((r) => r.name).join(',')}` : 'NOT_DUE')
    process.exit(due.length ? 0 : 10)
  }
  if (!due.length) {
    log('未到续期窗口，跳过')
    return
  }

  // 授权回调落本地；即使已有监听在跑，EADDRINUSE 也不影响 waitForURL 读取地址。
  const callbackServer = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(
      `<!doctype html><meta charset="utf-8"><title>授权完成</title><style>@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2) format('woff2');font-display:swap;font-weight:300}@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2) format('woff2');font-display:swap;font-weight:500}@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2) format('woff2');font-display:swap;font-weight:600 800}@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2) format('woff2');font-display:swap;font-weight:400}body{font-family:'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;padding:40px}</style><body><h2>授权完成</h2><p>请回到 IHUI 保活任务。</p></body>`,
    )
  })
  callbackServer.on('error', () => {})
  callbackServer.listen(18888, '127.0.0.1')

  const browser = await chromium.connectOverCDP(CDP_URL, { timeout: 20000 })
  const context = browser.contexts()[0]
  const done = []
  const failed = []
  for (const row of due) {
    try {
      done.push(await renewOne(context, row))
    } catch (e) {
      failed.push({ name: row.name, error: String((e && e.message) || e) })
      log(`${row.name} 续期失败: ${String((e && e.message) || e)}`)
    }
  }

  if (done.length) {
    let sql = 'BEGIN;\n'
    for (const r of done) {
      const enc = encryptToken(r.newToken).replace(/'/g, "''")
      const name = r.name.replace(/'/g, "''")
      sql += `UPDATE ai_relay_account_pool SET token_enc='${enc}', refresh_token_enc='${enc}', token_expires_at=to_timestamp(${r.newExp}), refresh_failure_count=0, last_error_message=NULL, health_status='healthy', cred_version=cred_version+1, last_refresh_at=now(), updated_at=now() WHERE provider_code='raccoon' AND name='${name}';\n`
    }
    sql += 'COMMIT;\n'
    const tmp = path.join(require('os').tmpdir(), `raccoon-keepalive-${Date.now()}.sql`)
    fs.writeFileSync(tmp, sql, 'utf8')
    try {
      runPsqlFile(tmp)
    } finally {
      fs.rmSync(tmp, { force: true })
    }
    log(`已写回号池 ${done.length} 个账号`)
  }

  const report = {
    at: new Date().toISOString(),
    done: done.map((r) => ({ name: r.name, oldExp: r.oldExp, newExp: r.newExp })),
    failed,
  }
  const outDir =
    process.env.IHUI_KEEPALIVE_LOG_DIR || 'D:\\DevEnv\\ihui-prod\\logs\\raccoon-keepalive'
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'last-run.json'), JSON.stringify(report, null, 2), 'utf8')
  log(JSON.stringify(report))
  callbackServer.close()
  process.exit(failed.length ? 1 : 0)
})().catch((e) => {
  console.error(new Date().toISOString(), 'FATAL', e)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
