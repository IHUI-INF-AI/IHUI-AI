#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * notify-admin-clawbot —— 把一条运维告警推到 admin 账号的微信智联 ClawBot（总管收件会话）。
 *
 * 立因（2026-12-21）：备份失败告警此前只走邮件；用户点出 admin 账号已有在线 ClawBot，
 * 要求故障告警不能只靠一条通道。微信智联的总管绑定键与推送目标都已在生产就位
 * （`im:master:bind:<adminId>:wechat_hub:<accountId>:<notifyChatId>`），这里复用它，
 * 不再造第二套绑定/发送协议：通过本机 API 的 `POST /api/im-gateway/send`，用共享
 * JWT_SECRET 现签 60 秒有效、仅限 `master-notify` 用途、一次一密的内部服务票。
 *
 * 约束：
 * - 只发送真实告警；与 notify-deploy-failure.ts 同一张「只记账不寄信」标题闸。
 * - 同一 alert-id 在窗口（默认 4 小时）内只推一次，避免备份重试反复刷屏；去重状态在
 *   `.ihui-agent/state/clawbot-alert-state.json`（运行态，不是备份副本）。
 * - 任何日志/报错都不回显 JWT_SECRET、内部票或数据库口令。
 * - 不依赖第三方 npm 包；数据库目标用 psql 只读取，票面用 node:crypto 现签。
 *
 * 用法：
 *   node scripts/notify-admin-clawbot.mjs --title "数据库备份失败" \
 *        --message-file .ihui-agent/tmp/alert.txt [--alert-id pg-backup-failure]
 *        [--dedupe-hours 4] [--force-alert] [--dry-run]
 *   node scripts/notify-admin-clawbot.mjs --self-test
 *
 * 退出码：0 成功/被去重压制/预演通过；1 投递或解析失败；2 参数错误。
 */
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, parse, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_API_BASE = 'http://127.0.0.1:8802'
const MASTER_SCOPE = 'master-notify'
const INTERNAL_AUDIENCE = 'ihui-internal-service'
const INTERNAL_TYPE = 'internal-service-ticket'
const TICKET_TTL_SECONDS = 60
const DEFAULT_DEDUPE_HOURS = 4
const STATE_REL = join('.ihui-agent', 'state', 'clawbot-alert-state.json')
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LOG_ONLY_TITLE_RE =
  /(号池保活摘除|SloApiAvailabilityBudgetLow|SloAiServiceAvailabilityBudgetLow|证据链外锚|通道自测)/i

function parseArgs(argv) {
  const out = {
    title: '',
    message: '',
    messageFile: '',
    alertId: '',
    dedupeHours: DEFAULT_DEDUPE_HOURS,
    forceAlert: false,
    dryRun: false,
    selfTest: false,
  }
  const next = (flag, i) => {
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw new Error(`${flag} 缺值`)
    return { value, index: i + 1 }
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--title') {
      const r = next(a, i)
      out.title = r.value
      i = r.index
    } else if (a === '--message') {
      const r = next(a, i)
      out.message = r.value
      i = r.index
    } else if (a === '--message-file') {
      const r = next(a, i)
      out.messageFile = r.value
      i = r.index
    } else if (a === '--alert-id') {
      const r = next(a, i)
      out.alertId = r.value.trim()
      i = r.index
    } else if (a === '--dedupe-hours') {
      const r = next(a, i)
      const n = Number(r.value)
      if (!Number.isFinite(n) || n < 0) throw new Error('--dedupe-hours 必须是非负数')
      out.dedupeHours = n
      i = r.index
    } else if (a === '--force-alert') out.forceAlert = true
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--self-test') out.selfTest = true
    else throw new Error(`不认识参数 ${a}`)
  }
  return out
}

/** 读取本地 .env 的键值（仅用于取 DATABASE_URL/PORT/JWT_SECRET，不打印内容）。 */
function parseDotenv(text) {
  const out = {}
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

function readTextIfExists(path) {
  try {
    return existsSync(path) ? readFileSync(path, 'utf8') : ''
  } catch {
    return ''
  }
}

function devEnvRoot(env = process.env) {
  const fromEnv = String(env.IHUI_DEVENV_ROOT ?? '').trim()
  if (fromEnv) return fromEnv
  return join(parse(ROOT).root, 'DevEnv')
}

function resolveJwtSecret(env = process.env) {
  const fileSecret = readTextIfExists(join(devEnvRoot(env), 'secrets', 'jwt_secret.txt')).trim()
  if (fileSecret) return fileSecret
  const envFile = parseDotenv(readTextIfExists(join(ROOT, 'apps', 'api', '.env')))
  return String(env.JWT_SECRET || envFile.JWT_SECRET || '').trim()
}

function resolveDatabase(env = process.env) {
  const apiEnv = parseDotenv(readTextIfExists(join(ROOT, 'apps', 'api', '.env')))
  const url = String(env.DATABASE_URL || apiEnv.DATABASE_URL || '').trim()
  let parsed = null
  try {
    if (url) parsed = new URL(url)
  } catch {
    parsed = null
  }
  const host = parsed?.hostname || '127.0.0.1'
  const port = parsed?.port || '8810'
  const user = parsed?.username || 'ihui'
  const database = parsed?.pathname?.replace(/^\//, '') || 'ihui'
  const filePassword = readTextIfExists(join(devEnvRoot(env), 'secrets', 'pg_password.txt')).trim()
  const password = filePassword || (parsed?.password ? decodeURIComponent(parsed.password) : '')
  return { host, port, user, database, password }
}

function resolvePsql(env = process.env) {
  const candidates = [
    String(env.IHUI_PSQL_EXE ?? '').trim(),
    join(devEnvRoot(env), 'runtimes', 'pgsql', 'bin', 'psql.exe'),
    join(devEnvRoot(env), 'runtimes', 'pgsql', 'bin', 'psql'),
    'psql',
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (candidate === 'psql') {
      if (process.platform === 'win32') continue
      return candidate
    }
    if (existsSync(candidate)) return candidate
  }
  return 'psql'
}

/** 解析 psql -tA 输出的一行：userId|accountId|status|notifyChatId。纯函数便于自检。 */
export function parseTargetRow(stdout) {
  const lines = String(stdout ?? '')
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter(Boolean)
  for (const line of lines) {
    const parts = line.split('|')
    if (parts.length < 4) continue
    const [userId, accountId, status, ...rest] = parts
    const notifyChatId = rest.join('|').trim()
    if (!UUID_RE.test(userId) || !UUID_RE.test(accountId) || !notifyChatId) {
      throw new Error('admin ClawBot 目标行不完整（需要 userId/accountId/notifyChatId）')
    }
    return {
      userId: userId.toLowerCase(),
      accountId: accountId.toLowerCase(),
      status: status || '',
      notifyChatId,
      chatId: `${accountId.toLowerCase()}:${notifyChatId}`,
    }
  }
  return null
}

function resolveAdminClawbotTarget(env = process.env) {
  const adminUsername = String(env.IHUI_ADMIN_USERNAME || 'admin').trim()
  if (!/^[A-Za-z0-9_.-]{1,64}$/.test(adminUsername)) throw new Error('admin 用户名格式不合法')
  const db = resolveDatabase(env)
  const sql =
    "SELECT u.id, a.id, a.status, COALESCE(a.metadata->'master'->>'notifyChatId', '') " +
    'FROM users u JOIN wechat_hub_accounts a ON a.user_id = u.id ' +
    `WHERE u.username = '${adminUsername}' ` +
    "AND LOWER(COALESCE(a.metadata->'master'->>'enabled', '')) IN ('true', '1') " +
    "AND COALESCE(a.metadata->'master'->>'notifyChatId', '') <> '' " +
    "ORDER BY CASE WHEN a.status = 'online' THEN 0 ELSE 1 END, a.updated_at DESC NULLS LAST LIMIT 1;"
  const args = [
    '-X',
    '-q',
    '-t',
    '-A',
    '-F',
    '|',
    '-v',
    'ON_ERROR_STOP=1',
    '-h',
    db.host,
    '-p',
    db.port,
    '-U',
    db.user,
    '-d',
    db.database,
    '-c',
    sql,
  ]
  const stdout = execFileSync(resolvePsql(env), args, {
    env: { ...process.env, ...env, PGPASSWORD: db.password },
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  })
  const target = parseTargetRow(stdout)
  if (!target) throw new Error('admin 未开启 ClawBot 总管通知或没有收件会话')
  if (target.status !== 'online')
    throw new Error(`admin ClawBot 账号不在线（status=${target.status || 'unknown'}）`)
  return target
}

/** 解析管理员账号本身（不要求已绑定 ClawBot）：告警转交 AI 总管时复用同一套库连接与管理员口径。 */
export function resolveAdminUser(env = process.env) {
  const adminUsername = String(env.IHUI_ADMIN_USERNAME || 'admin').trim()
  if (!/^[A-Za-z0-9_.-]{1,64}$/.test(adminUsername)) throw new Error('admin 用户名格式不合法')
  const db = resolveDatabase(env)
  const sql = `SELECT id, COALESCE(role_id, 0) FROM users WHERE username = '${adminUsername}' LIMIT 1;`
  const args = [
    '-X',
    '-q',
    '-t',
    '-A',
    '-F',
    '|',
    '-v',
    'ON_ERROR_STOP=1',
    '-h',
    db.host,
    '-p',
    db.port,
    '-U',
    db.user,
    '-d',
    db.database,
    '-c',
    sql,
  ]
  const stdout = execFileSync(resolvePsql(env), args, {
    env: { ...process.env, ...env, PGPASSWORD: db.password },
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  })
  const line = String(stdout ?? '')
    .split(/\r?\n/)
    .map((v) => v.trim())
    .find(Boolean)
  if (!line) throw new Error(`users 表未找到管理员账号 ${adminUsername}`)
  const [userId, roleRaw] = line.split('|')
  if (!UUID_RE.test(String(userId ?? ''))) throw new Error('管理员用户 ID 格式不合法')
  const roleId = Number.isFinite(Number(roleRaw)) ? Number(roleRaw) : 1
  return { userId: userId.toLowerCase(), roleId }
}

export function buildInternalServiceTicket({
  userId,
  secret,
  scope = MASTER_SCOPE,
  nowSeconds = Math.floor(Date.now() / 1000),
  ttlSeconds = TICKET_TTL_SECONDS,
  jti = randomUUID(),
}) {
  if (!UUID_RE.test(String(userId ?? ''))) throw new Error('内部票 userId 必须是 UUID')
  if (!secret) throw new Error('JWT_SECRET 缺失')
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0 || ttlSeconds > 300) {
    throw new Error('内部票 TTL 必须在 1..300 秒内')
  }
  const header = { alg: 'HS256', typ: 'JWT' }
  const payload = {
    sub: String(userId).toLowerCase(),
    aud: INTERNAL_AUDIENCE,
    type: INTERNAL_TYPE,
    scope,
    jti,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  }
  const b64url = (value) => Buffer.from(value, 'utf8').toString('base64url')
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`
  const signature = createHmac('sha256', secret).update(unsigned, 'utf8').digest('base64url')
  return { token: `${unsigned}.${signature}`, payload }
}

/** 与 ai-service master_notify._push_response_ok 同一判定：HTTP 200 但 sent=false 不能算成功。 */
export function judgeSendResponse(status, payload) {
  if (status < 200 || status >= 300) return { ok: false, reason: `HTTP ${status}` }
  if (!payload || typeof payload !== 'object') return { ok: false, reason: '响应不是 JSON 对象' }
  const inner = payload.data && typeof payload.data === 'object' ? payload.data : payload
  const failed =
    inner.sent === false ||
    inner.ok === false ||
    payload.ok === false ||
    payload.success === false ||
    ['business-rejected', 'failed', 'no-receipt'].includes(inner.status)
  if (failed) {
    return {
      ok: false,
      reason: String(
        inner.error || inner.reason || payload.message || inner.status || '平台未送达',
      ).slice(0, 200),
    }
  }
  if (inner.sent !== true) return { ok: false, reason: '响应未明确 sent=true（不得当作已送达）' }
  return { ok: true, reason: String(inner.status ?? 'sent') }
}

function redact(text, secrets = []) {
  let out = String(text ?? '')
  for (const secret of secrets) {
    if (secret && secret.length >= 4) out = out.split(secret).join('***')
  }
  return out
    .replace(/(authorization|bearer|token|secret|api[_-]?key|passw)[^\s,;]*/gi, '$1=***')
    .slice(0, 240)
}

function stateFilePath(env = process.env) {
  return String(env.IHUI_CLAWBOT_STATE_FILE || '').trim() || join(ROOT, STATE_REL)
}

function readState(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeState(file, state) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(state, null, 2), { encoding: 'utf8', flag: 'w' })
  renameSync(tmp, file)
}

function isSuppressed(state, alertId, dedupeHours, nowMs) {
  if (!alertId || dedupeHours <= 0) return false
  const last = Date.parse(String(state[alertId]?.lastSentAt ?? ''))
  if (!Number.isFinite(last)) return false
  return nowMs - last < dedupeHours * 3600 * 1000
}

async function sendToClawbot({ target, text, apiBase, jwtSecret, timeoutMs = 15000 }) {
  const { token } = buildInternalServiceTicket({ userId: target.userId, secret: jwtSecret })
  let response
  try {
    response = await fetch(`${apiBase}/api/im-gateway/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-service-ticket': token,
        'x-user-id': target.userId,
      },
      body: JSON.stringify({
        platform: 'wechat_hub',
        chatId: target.chatId,
        messageType: 'text',
        text,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (e) {
    return { ok: false, reason: redact(e?.message || e || '请求失败', [jwtSecret, token]) }
  }
  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  const verdict = judgeSendResponse(response.status, payload)
  return {
    ok: verdict.ok,
    reason: redact(verdict.reason, [jwtSecret, token]),
    status: response.status,
  }
}

function selfTest() {
  const cases = []
  const check = (name, ok) => cases.push({ name, ok: Boolean(ok) })
  const secret = 'unit-test-secret-not-real'
  const uid = '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35'
  const { token, payload } = buildInternalServiceTicket({
    userId: uid,
    secret,
    nowSeconds: 1700000000,
    ttlSeconds: 60,
    jti: 'fixed-jti',
  })
  const [h, p, s] = token.split('.')
  const expectedSig = createHmac('sha256', secret).update(`${h}.${p}`, 'utf8').digest('base64url')
  check('票由三段组成', Boolean(h && p && s))
  check('签名可复算', s === expectedSig)
  check('票面 aud 正确', payload.aud === INTERNAL_AUDIENCE)
  check('票面 type 正确', payload.type === INTERNAL_TYPE)
  check('票面 scope 正确', payload.scope === MASTER_SCOPE)
  check('票面 sub 是 admin uuid', payload.sub === uid)
  check('票面 TTL 60 秒', payload.exp - payload.iat === 60)
  check(
    '缺密钥抛错',
    (() => {
      try {
        buildInternalServiceTicket({ userId: uid, secret: '' })
        return false
      } catch {
        return true
      }
    })(),
  )
  check(
    '解析目标行',
    parseTargetRow(`oops\n${uid}|2e63a70a-e466-4e14-88f3-31a566ead44a|online|chat@im.wechat\n`)
      .chatId === `2e63a70a-e466-4e14-88f3-31a566ead44a:chat@im.wechat`,
  )
  check('空行返回 null', parseTargetRow('\n') === null)
  check(
    'HTTP 200 sent=true 成功',
    judgeSendResponse(200, { success: true, data: { sent: true, status: 'delivered' } }).ok,
  )
  check(
    'HTTP 200 sent=false 判失败',
    !judgeSendResponse(200, { success: true, data: { sent: false, error: 'iLink ret=-2' } }).ok,
  )
  check('HTTP 401 判失败', !judgeSendResponse(401, { success: false }).ok)
  check(
    '状态 business-rejected 判失败',
    !judgeSendResponse(200, { data: { sent: true, status: 'business-rejected' } }).ok,
  )
  check('没有 sent 字段判失败', !judgeSendResponse(200, { success: true, data: {} }).ok)
  check(
    '去重窗口内压制',
    isSuppressed(
      { x: { lastSentAt: '2026-01-01T00:00:00Z' } },
      'x',
      4,
      Date.parse('2026-01-01T02:00:00Z'),
    ),
  )
  check(
    '去重窗口外放行',
    !isSuppressed(
      { x: { lastSentAt: '2026-01-01T00:00:00Z' } },
      'x',
      4,
      Date.parse('2026-01-01T05:00:00Z'),
    ),
  )
  check(
    '无 alertId 不去重',
    !isSuppressed(
      { x: { lastSentAt: '2026-01-01T00:00:00Z' } },
      '',
      4,
      Date.parse('2026-01-01T02:00:00Z'),
    ),
  )
  const bad = cases.filter((c) => !c.ok)
  for (const c of cases) console.log(`${c.ok ? 'ok' : 'FAIL'} - ${c.name}`)
  console.log(
    `notify-admin-clawbot self-test: ${bad.length ? `${bad.length} 红` : '全绿'} (${cases.length - bad.length}/${cases.length})`,
  )
  return bad.length ? 1 : 0
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  let args
  try {
    args = parseArgs(argv)
  } catch (e) {
    console.error(`❌ ${e.message}`)
    return 2
  }
  if (args.selfTest) return selfTest()
  if (!args.title.trim()) {
    console.error('❌ 缺 --title')
    return 2
  }
  if (LOG_ONLY_TITLE_RE.test(args.title)) {
    console.log('[SKIP] 标题属于只记账不寄信类别，不推 ClawBot')
    return 0
  }
  let message = args.message
  if (args.messageFile) {
    try {
      message = readFileSync(args.messageFile, 'utf8').replace(/^\uFEFF/, '')
    } catch (e) {
      console.error(`❌ 读取 --message-file 失败: ${redact(e?.message || e)}`)
      return 2
    }
  }
  const text = [args.title.trim(), String(message ?? '').trim()].filter(Boolean).join('\n\n')
  if (!text) {
    console.error('❌ 告警正文为空')
    return 2
  }

  const stateFile = stateFilePath(env)
  const state = readState(stateFile)
  if (!args.forceAlert && isSuppressed(state, args.alertId, args.dedupeHours, Date.now())) {
    console.log(`[SKIP] 同一告警 ${args.alertId} 在 ${args.dedupeHours} 小时窗口内已推送，本次压制`)
    return 0
  }

  let target
  try {
    target = resolveAdminClawbotTarget(env)
  } catch (e) {
    console.error(`[ERROR] 解析 admin ClawBot 目标失败: ${redact(e?.message || e)}`)
    return 1
  }
  if (args.dryRun) {
    console.log(
      `[DRY-RUN] 已解析 admin ClawBot：账号=${target.accountId.slice(0, 8)}… 状态=${target.status} 正文=${text.length} 字（未发送）`,
    )
    return 0
  }

  const jwtSecret = resolveJwtSecret(env)
  if (!jwtSecret) {
    console.error('[ERROR] ClawBot 推送失败: JWT_SECRET 缺失')
    return 1
  }
  const apiBase = String(env.IHUI_API_BASE_URL || DEFAULT_API_BASE)
    .trim()
    .replace(/\/+$/, '')
  const result = await sendToClawbot({ target, text, apiBase, jwtSecret })
  if (!result.ok) {
    console.error(`[ERROR] admin ClawBot 推送失败: ${result.reason}`)
    return 1
  }
  if (args.alertId) {
    state[args.alertId] = { lastSentAt: new Date().toISOString(), title: args.title.trim() }
    try {
      writeState(stateFile, state)
    } catch (e) {
      console.error(`[WARN] ClawBot 已送达但去重状态写入失败: ${redact(e?.message || e)}`)
    }
  }
  console.log(
    `[OK] 已推送 admin ClawBot（账号=${target.accountId.slice(0, 8)}…，平台状态=${result.reason}）`,
  )
  return 0
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (invokedDirectly) {
  main().then((code) => {
    process.exitCode = code
  })
}
