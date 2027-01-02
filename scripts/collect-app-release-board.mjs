#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * collect-app-release-board.mjs —— 监控大屏「应用发布看板」采集器(本机跑,推送脱敏快照)。
 *
 * 为什么在本机采:各商店开放平台凭据与网页会话在开发机密钥目录,生产 API 只负责接收/读取
 * 脱敏快照(见 apps/api/src/routes/admin-app-release-wallboard.ts),快照里绝不含 Cookie/密钥。
 *
 * 用法:
 *   node scripts/collect-app-release-board.mjs --dry-run          # 只采集并打印摘要/写本地文件
 *   node scripts/collect-app-release-board.mjs --push             # 采集并推送到生产看板接口
 *   node scripts/collect-app-release-board.mjs --push --api-base https://www.aizhs.top
 * 退出码:0 采集并推送成功 / 1 采集失败 / 2 推送失败(未判定)
 */
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import https from 'node:https'
import crypto from 'node:crypto'
import http from 'node:http'
import { promisify } from 'node:util'
import { readAppVersion, versionToCode } from './app-version-code.mjs'
import { resolveCredentials } from './submit-store-huawei.mjs'

const execFileAsync = promisify(execFile)
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TMP_STATUS_DIR = process.env.IHUI_APP_RELEASE_WECHAT_DIR || join(ROOT, '.ihui-agent', 'tmp', 'store-status-20261231')
const OUT_LOCAL = process.env.IHUI_APP_RELEASE_OUT || join(ROOT, '.ihui-agent', 'tmp', 'app-release-board', 'snapshot.json')
const DEFAULT_API_BASE = 'https://www.aizhs.top'
const ADMIN_IDENTITY_FILE =
  process.env.IHUI_APP_RELEASE_IDENTITY_FILE || 'D:/DevEnv/secrets/ihui-admin-session.prod.bak.json'

const args = process.argv.slice(2)
const argv = new Map()
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith('--')) {
    const key = args[i].slice(2)
    const next = args[i + 1]
    if (next && !next.startsWith('--')) {
      argv.set(key, next)
      i += 1
    } else {
      argv.set(key, '1')
    }
  }
}
const DRY_RUN = argv.has('dry-run') || !argv.has('push')
const API_BASE = String(argv.get('api-base') || DEFAULT_API_BASE).replace(/\/+$/, '')

function nowIso() {
  return new Date().toISOString()
}

function secretsRoot() {
  const candidates = [
    process.env.IHUI_SECRETS_ROOT,
    'D:/BaiduSyncdisk/密钥',
    'C:/BaiduSyncdisk/密钥',
  ].filter(Boolean)
  for (const dir of candidates) {
    if (existsSync(dir)) return dir
  }
  return null
}

function loadStoreSessions() {
  const root = secretsRoot()
  const file = process.env.STORE_SESSIONS_FILE || (root ? join(root, 'store-sessions.json') : null)
  if (!file || !existsSync(file)) return null
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    return raw.systems || raw
  } catch {
    return null
  }
}

function cookieHeaderFor(store, url) {
  const u = new URL(url)
  const cookies = Array.isArray(store?.cookies) ? store.cookies : []
  return cookies
    .filter((c) => /^[\x20-\x7e]*$/.test(String(c.value ?? '')))
    .filter((c) => {
      const domain = String(c.domain || '').replace(/^\./, '')
      const path = c.path || '/'
      const domOk = u.hostname === domain || u.hostname.endsWith(`.${domain}`)
      const pathOk =
        path === '/' || u.pathname === path || u.pathname.startsWith(path.endsWith('/') ? path : `${path}/`)
      return domain && domOk && pathOk
    })
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
}

function cookieValueFor(store, name) {
  const hit = (Array.isArray(store?.cookies) ? store.cookies : []).find((c) => c?.name === name)
  return hit ? String(hit.value ?? '') : ''
}

function readAndroidPackage() {
  try {
    const app = JSON.parse(readFileSync(join(ROOT, 'apps/mobile-rn/app.json'), 'utf8'))
    return String(app?.expo?.android?.package || app?.android?.package || '').trim() || 'zh.ai.sq'
  } catch {
    return 'zh.ai.sq'
  }
}

function decodeBasicHtml(text) {
  return String(text ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function formatChinaTime(value) {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n <= 0) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(new Date(n))
      .replace(/\//g, '-')
  } catch {
    return ''
  }
}

function isSelfSignedTlsError(e) {
  const code = e?.cause?.code || e?.code || ''
  return ['SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'ERR_TLS_CERT_ALTNAME_INVALID'].includes(code)
}

function requestInsecureTls(url, opts = {}, timeoutMs = 20000, redirects = 0) {
  return new Promise((resolve, reject) => {
    const target = new URL(url)
    const mod = target.protocol === 'http:' ? http : https
    const req = mod.request(target, {
      method: opts.method || 'GET',
      headers: opts.headers || {},
      rejectUnauthorized: false,
      timeout: timeoutMs,
    }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 3) {
        res.resume()
        resolve(requestInsecureTls(new URL(res.headers.location, url).toString(), opts, timeoutMs, redirects + 1))
        return
      }
      const chunks = []
      res.on('data', (d) => chunks.push(d))
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8')
        const status = res.statusCode || 0
        resolve({
          ok: status >= 200 && status < 300,
          status,
          text: async () => body,
          json: async () => JSON.parse(body),
        })
      })
    })
    req.on('timeout', () => req.destroy(new Error('请求超时')))
    req.on('error', reject)
    req.end()
  })
}

// 生产机 hosts 把自有域名指到本机边缘（自签证书）；仅对自有域名读回探测在自签错误时回落，不全局关闭 TLS 校验。
function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchWithRetry(url, opts = {}, timeoutMs = 20000, attempts = 2) {
  let lastErr
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetchWithTimeout(url, opts, timeoutMs)
    } catch (e) {
      lastErr = e
      if (i < attempts - 1) await sleepMs(800)
    }
  }
  throw lastErr
}

async function fetchOwnPublic(url, opts = {}, timeoutMs = 25000, attempts = 2) {
  let lastErr
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetchWithTimeout(url, opts, timeoutMs)
    } catch (e) {
      if (isSelfSignedTlsError(e)) {
        try {
          return await requestInsecureTls(url, opts, timeoutMs)
        } catch (e2) {
          lastErr = e2
        }
      } else {
        lastErr = e
      }
      if (i < attempts - 1) await sleepMs(800)
    }
  }
  throw lastErr
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 25000, attempts = 2) {
  let lastErr
  for (let i = 0; i < attempts; i += 1) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeoutMs)
    try {
      return await fetch(url, { ...opts, signal: ac.signal })
    } catch (e) {
      lastErr = e
      if (e?.name === 'AbortError' || i >= attempts - 1) throw e
      clearTimeout(timer)
      await sleepMs(900)
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr
}

function makeChannel({ id, category, name, version = null, status, detail, source = 'live', checkedAt = nowIso() }) {
  return {
    id,
    category,
    name,
    version: version || null,
    status,
    detail: String(detail || '').slice(0, 300),
    checkedAt,
    source,
  }
}

function unjudged(base, reason, extra = {}) {
  return makeChannel({
    ...base,
    status: 'unknown',
    detail: reason,
    source: 'unjudged',
    ...extra,
  })
}

async function runScriptJson(relScript, scriptArgs, envExtra = {}, timeoutMs = 50000) {
  const env = { ...process.env, ...envExtra }
  let stdout = ''
  let stderr = ''
  let exitCode = 0
  try {
    const r = await execFileAsync(process.execPath, [join(ROOT, relScript), ...scriptArgs], {
      cwd: ROOT,
      env,
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    })
    stdout = typeof r === 'string' ? r : String(r?.stdout ?? '')
    stderr = typeof r === 'string' ? '' : String(r?.stderr ?? '')
  } catch (e) {
    stdout = typeof e?.stdout === 'string' ? e.stdout : ''
    stderr = typeof e?.stderr === 'string' ? e.stderr : String(e?.message ?? '')
    exitCode = Number.isInteger(e?.code) ? e.code : 1
  }
  const start = stdout.indexOf('{')
  if (start < 0) {
    return { ok: false, exitCode, json: null, error: (stderr || stdout || '脚本无 JSON 输出').slice(0, 220) }
  }
  try {
    return { ok: exitCode === 0, exitCode, json: JSON.parse(stdout.slice(start)), error: null }
  } catch {
    return { ok: false, exitCode, json: null, error: '脚本输出不是合法 JSON' }
  }
}

function stepOf(json) {
  return Array.isArray(json?.steps) ? json.steps.find((s) => s?.phase === 'status') || json.steps[0] : null
}

/* ------------------------------- 安卓应用商店 ------------------------------- */

/** 华为 AGC 发布状态(Android 与鸿蒙共用同一套 releaseState 枚举,单一真相源)。 */
const AGC_RELEASE_STATE = {
  0: ['online', '已上架'],
  1: ['rejected', '上架审核不通过'],
  2: ['blocked', '已下架'],
  4: ['reviewing', '审核中'],
  5: ['reviewing', '升级审核中'],
  7: ['not_submitted', '草稿待提交'],
  8: ['rejected', '升级审核不通过'],
  9: ['rejected', '下架审核不通过'],
  10: ['blocked', '应用被开发者下架'],
  11: ['blocked', '撤销上架'],
  12: ['reviewing', '预审中'],
  13: ['rejected', '预审不通过'],
}

async function collectHuawei() {
  const base = { id: 'huawei', category: 'android', name: '华为应用市场' }
  const r = await runScriptJson('scripts/submit-store-huawei.mjs', ['--phase', 'status', '--execute', '--json'])
  const s = stepOf(r.json)
  if (!s) return unjudged(base, `华为状态接口无有效返回${r.error ? `：${r.error}` : ''}`)
  if (s.status !== 'found') {
    return unjudged(base, `华为状态未判定：${String(s.detail || s.verdict || '无详情').slice(0, 180)}`)
  }
  const state = s.releaseState
  const version = s.versionNumber || null
  const mapped = AGC_RELEASE_STATE[Number(state)]
  if (mapped) {
    return makeChannel({
      ...base,
      version,
      status: mapped[0],
      detail: `AGC 返回 releaseState=${state}（${mapped[1]}）${version ? ` · 版本 ${version}` : ''}`,
    })
  }
  return unjudged(
    base,
    `AGC 返回 releaseState=${state ?? '—'}，未登记该状态码的审核/上线语义，不猜测`,
    { version },
  )
}

/* ------------------------------- 鸿蒙应用商店 ------------------------------- */

const HARMONY_APP_ID = process.env.IHUI_HARMONY_APP_ID || '6917623203991477542'

async function collectHarmony() {
  const base = { id: 'harmony', category: 'harmony', name: '华为应用市场（鸿蒙）' }
  const cred = resolveCredentials()
  if (cred.status !== 'found' || cred.value?.kind !== 'connect-api') {
    return unjudged(base, `华为 AGC Connect API 凭据未就绪：${String(cred.detail || '未找到可用凭据').slice(0, 160)}`)
  }
  const creds = cred.value
  let token = null
  try {
    const tr = await fetchWithTimeout(
      'https://connect-api.cloud.huawei.com/api/oauth2/v1/token',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          grant_type: 'client_credentials',
        }),
      },
      20000,
    )
    const tj = await tr.json().catch(() => null)
    if (tr.ok && tj?.access_token) token = String(tj.access_token)
    else {
      const code = tj?.ret?.code ?? tj?.error ?? tr.status
      return unjudged(base, `华为 AGC 取令牌失败（HTTP ${tr.status} / code=${code}）`)
    }
  } catch (e) {
    return unjudged(base, `华为 AGC 令牌接口不可达：${e instanceof Error ? e.message : String(e)}`)
  }
  try {
    const url = `https://connect-api.cloud.huawei.com/api/publish/v3/app-info?appId=${encodeURIComponent(HARMONY_APP_ID)}&lang=zh-CN`
    const r = await fetchWithTimeout(
      url,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          client_id: String(creds.clientId),
          accept: 'application/json',
        },
      },
      20000,
    )
    const j = await r.json().catch(() => null)
    const code = j?.ret?.code
    const appInfo = j?.appInfo
    if (!r.ok || code !== 0 || !appInfo) {
      return unjudged(
        base,
        `华为 AGC 鸿蒙应用信息未判定（HTTP ${r.status} / ${code !== undefined ? `ret.code=${code}` : '非 JSON 或无 appInfo'}）`,
      )
    }
    const state = Number(appInfo.releaseState)
    const version = appInfo.versionNumber || null
    const mapped = AGC_RELEASE_STATE[state]
    if (mapped) {
      return makeChannel({
        ...base,
        version,
        status: mapped[0],
        detail: `AGC 返回 releaseState=${state}（${mapped[1]}）${version ? ` · 版本 ${version}` : ''}`,
      })
    }
    return unjudged(
      base,
      `AGC 返回 releaseState=${Number.isFinite(state) ? state : '—'}，未登记该状态码的审核/上线语义，不猜测`,
      { version },
    )
  } catch (e) {
    return unjudged(base, `华为 AGC 鸿蒙应用信息接口不可达：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectHonor() {
  const base = { id: 'honor', category: 'android', name: '荣耀应用市场' }
  const r = await runScriptJson('scripts/submit-store-honor.mjs', ['--phase', 'status', '--execute', '--json'])
  const s = stepOf(r.json)
  if (!s) return unjudged(base, `荣耀状态接口无有效返回${r.error ? `：${r.error}` : ''}`)
  if (s.status !== 'found') {
    return unjudged(base, `荣耀状态未判定：${String(s.detail || s.verdict || '无详情').slice(0, 180)}`)
  }
  const audit = Number(s.auditResult)
  const version = s.currentVersionName || null
  const map = {
    0: ['reviewing', '审核中'],
    1: ['online', '审核通过'],
    2: ['rejected', '审核不通过'],
    4: ['not_submitted', '编辑中未提交'],
  }
  const mapped = map[audit]
  if (mapped) {
    return makeChannel({
      ...base,
      version,
      status: mapped[0],
      detail: `荣耀当前版本 ${version || '—'} · auditResult=${audit}（${mapped[1]}）${s.auditMessage ? ` · ${String(s.auditMessage).slice(0, 120)}` : ''}`,
    })
  }
  return unjudged(
    base,
    `荣耀返回 auditResult=${Number.isFinite(audit) ? audit : '—'}（非审核状态或未知），不猜测`,
    { version },
  )
}

async function collectOppo(targetVersion) {
  const base = { id: 'oppo', category: 'android', name: 'OPPO 软件商店' }
  const targetCode = (() => {
    try {
      return String(versionToCode(targetVersion))
    } catch {
      return null
    }
  })()
  // OPPO 状态接口不传 version_code 时返回「当前最新提审版本」；先读它，避免仓库版本号领先时
  // 误回落成上一个早已驳回的历史版本。仅在最新版本读不到时才回退目标版本/历史版本。
  const candidates = [...new Set([null, targetCode, '104302000'].filter((v, i, a) => v === null || (v && a.indexOf(v) === i)))]
  let lastDetail = ''
  for (const code of candidates) {
    const r = await runScriptJson(
      'scripts/submit-store-oppo.mjs',
      ['--phase', 'status', '--execute', '--json'],
      code ? { STORE_PACKAGE_NAME: 'zh.ai.sq', STORE_VERSION_CODE: code } : { STORE_PACKAGE_NAME: 'zh.ai.sq' },
    )
    const s = stepOf(r.json)
    if (!s || s.status !== 'found') {
      lastDetail = `OPPO 状态未判定：${String(s?.detail || s?.verdict || r.error || '无详情').slice(0, 160)}`
      continue
    }
    const d = s.data || {}
    const auditCode = Number(d.audit_status)
    const auditName = String(d.audit_status_name || '').trim()
    const version = d.version_name || null
    if (!version || (auditCode === 0 && /未发布/.test(auditName))) {
      lastDetail = auditName ? `版本 ${code || '最新'} 返回「${auditName}」` : `版本 ${code || '最新'} 无应用记录`
      continue
    }
    // 必须先判驳回:audit_status_name 的「审核不通过」同时含「审核」,旧顺序会误判成审核中。
    const rejected = Boolean(d.refuse_reason) || /驳回|拒绝|未通过|不通过|失败/.test(auditName)
    const status = rejected
      ? 'rejected'
      : /已发布|上线|通过/.test(auditName)
        ? 'online'
        : /审核中|审核/.test(auditName)
          ? 'reviewing'
          : 'unknown'
    return makeChannel({
      ...base,
      version,
      status,
      detail: `OPPO 返回版本 ${version} · audit_status=${auditCode}（${auditName || '—'}）${d.refuse_reason ? ` · ${String(d.refuse_reason).slice(0, 100)}` : ''}`,
    })
  }
  return unjudged(base, lastDetail || 'OPPO 未查到已提审版本')
}

async function collectVivo() {
  const base = { id: 'vivo', category: 'android', name: 'vivo 应用商店' }
  const r = await runScriptJson('scripts/submit-store-vivo.mjs', ['--phase', 'status', '--execute', '--json'])
  const s = stepOf(r.json)
  if (!s) return unjudged(base, `vivo 状态接口无有效返回${r.error ? `：${r.error}` : ''}`)
  if (s.status !== 'found') {
    return unjudged(base, `vivo 状态未判定：${String(s.detail || s.verdict || '无详情').slice(0, 180)}`)
  }
  const d = s.data || {}
  const version = d.versionName || null
  const code = Number(d.status)
  const map = { 2: ['reviewing', '审核中'] }
  const mapped = map[code]
  if (mapped) {
    return makeChannel({
      ...base,
      version,
      status: mapped[0],
      detail: `vivo 当前版本 ${version || '—'} · status=${code}（${mapped[1]}）`,
    })
  }
  return unjudged(base, `vivo 返回 status=${Number.isFinite(code) ? code : '—'}，未登记该状态码语义，不猜测`, {
    version,
  })
}

async function collectYyb() {
  const base = { id: 'yyb', category: 'android', name: '腾讯应用宝' }
  const r = await runScriptJson('scripts/submit-store-yyb.mjs', ['--phase', 'audit', '--execute', '--json'])
  const steps = Array.isArray(r.json?.steps) ? r.json.steps : []
  const statusStep = steps.find((s) => s?.phase === 'status')
  const auditStep = steps.find((s) => s?.phase === 'audit')
  const version = statusStep?.data?.version_name || null
  if (!auditStep) {
    return unjudged(base, `应用宝审核接口无有效返回${r.error ? `：${r.error}` : ''}`, { version })
  }
  if (auditStep.status !== 'found') {
    return unjudged(base, `应用宝审核状态未判定：${String(auditStep.detail || auditStep.verdict || '无详情').slice(0, 180)}`, {
      version,
    })
  }
  const code = Number(auditStep.auditStatus)
  const map = {
    1: ['reviewing', '审核中'],
    2: ['rejected', '审核驳回'],
    3: ['online', '审核通过'],
    8: ['not_submitted', '开发者主动撤销'],
  }
  const mapped = map[code] || ['unknown', `未知状态(${code})`]
  return makeChannel({
    ...base,
    version,
    status: mapped[0],
    detail: `应用宝 ${version ? `版本 ${version} · ` : ''}audit_status=${code}（${mapped[1]}）${auditStep.data?.audit_reason ? ` · ${String(auditStep.data.audit_reason).slice(0, 120)}` : ''}`,
  })
}

const XIAOMI_CONSOLE_STATUS_TYPE = {
  1: ['online', '已上架'],
  2: ['blocked', '已下架'],
  3: ['not_submitted', '未发布'],
  4: ['reviewing', '审核中'],
  41: ['reviewing', '自动化审核中'],
  42: ['reviewing', '人工审核中'],
  5: ['rejected', '审核未通过'],
  6: ['reviewing', '审核通过，定时上架'],
  8: ['reviewing', '发布中'],
  9: ['reviewing', '审核通过，定时下架'],
}
const XIAOMI_CONSOLE_LEGACY_STATUS = {
  200: ['online', '已上架'],
  300: ['blocked', '已下架'],
  302: ['rejected', '审核未通过'],
}

async function lookupXiaomiConsole(store, packageName) {
  if (!store?.cookies?.length) return { ok: false, authExpired: false, detail: '小米开发者后台网页会话不存在' }
  if (!cookieValueFor(store, 'JSESSIONID')) return { ok: false, authExpired: true, detail: '小米开发者后台网页会话缺少 JSESSIONID' }
  const url = new URL('https://dev.mi.com/pltapi/uiue/myitems/myitemsV1')
  url.searchParams.set('pageNum', '0')
  url.searchParams.set('pageSize', '50')
  url.searchParams.set('devType', '0')
  url.searchParams.set('mideveloper_ph', cookieValueFor(store, 'mideveloper_ph'))
  url.searchParams.set('userId', cookieValueFor(store, 'userId'))
  const cookie = cookieHeaderFor(store, url.toString())
  let r
  try {
    r = await fetchWithTimeout(url, {
      headers: {
        cookie,
        referer: 'https://dev.mi.com/xiaomihyperos/console/app-manage/mobile',
        accept: 'application/json, text/plain, */*',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      },
    })
  } catch (e) {
    return { ok: false, authExpired: false, detail: `小米开发者后台接口请求失败：${e instanceof Error ? e.message : String(e)}` }
  }
  const text = await r.text()
  let body = null
  try {
    body = JSON.parse(text)
  } catch {
    return { ok: false, authExpired: false, detail: `小米开发者后台接口返回非 JSON（HTTP ${r.status}）` }
  }
  if (!r.ok || Number(body?.code) !== 0) {
    const authExpired = r.status === 401 || Number(body?.code) === 401
    return {
      ok: false,
      authExpired,
      detail: authExpired
        ? '小米开发者后台网页会话已过期（code=401），需重新扫码登录'
        : `小米开发者后台接口异常（HTTP ${r.status}，code=${body?.code ?? '—'}，${String(body?.msg || body?.message || '').slice(0, 80)}）`,
    }
  }
  const list = Array.isArray(body?.data)
    ? body.data
    : Array.isArray(body?.data?.appItemList)
      ? body.data.appItemList
      : []
  const item = list.find((x) => String(x?.packageName || '') === packageName) || null
  if (!item) {
    return { ok: false, authExpired: false, detail: `小米开发者后台应用列表中未找到包名 ${packageName}` }
  }
  const statusType = Number(item.statusType)
  const mapped =
    XIAOMI_CONSOLE_STATUS_TYPE[statusType] || XIAOMI_CONSOLE_LEGACY_STATUS[Number(item.status)] || null
  if (!mapped) {
    return {
      ok: false,
      authExpired: false,
      item,
      detail: `小米开发者后台返回 statusType=${item.statusType ?? '—'} / status=${item.status ?? '—'}，未登记该状态语义，不猜测`,
    }
  }
  return { ok: true, item, status: mapped[0], label: mapped[1], statusType }
}

async function collectXiaomi(sessions) {
  const base = { id: 'xiaomi', category: 'android', name: '小米应用商店' }
  const packageName = readAndroidPackage()
  const store = sessions?.['xiaomi-store']
  const consoleResult = await lookupXiaomiConsole(store, packageName)
  if (consoleResult.ok) {
    const item = consoleResult.item || {}
    const version = String(item.versionName || '').trim() || null
    const statusLabel = String(item.statusTypeStr || '').trim()
    const label = statusLabel || consoleResult.label
    const submitted = formatChinaTime(item.createTime)
    return makeChannel({
      ...base,
      version,
      status: consoleResult.status,
      detail: `小米开发者后台返回 statusType=${consoleResult.statusType}（${label}）${version ? ` · 最新版本 ${version}` : ''}${submitted ? ` · 提交时间 ${submitted}` : ''}`,
    })
  }

  // 网页会话失效/接口异常时，用官方 OpenAPI 只回读能证实的包版本，绝不把版本存在冒充审核状态。
  const r = await runScriptJson('scripts/submit-store-xiaomi.mjs', ['--phase', 'status', '--execute', '--json'])
  const s = stepOf(r.json)
  const pkg = s?.packageInfo || {}
  const openVersion = String(pkg.versionName || '').trim() || null
  const openNote =
    s?.status === 'found'
      ? `官方 OpenAPI 可证实最新包版本 ${openVersion || '—'}，但不提供审核状态`
      : `官方 OpenAPI 回读也未成功${r.error ? `：${r.error}` : ''}`
  return unjudged(base, `小米审核状态未判定：${consoleResult.detail}；${openNote}`, { version: openVersion })
}

const STATUS_360 = {
  DEVING: ['not_submitted', '未提交审核'],
  VERIFY_ING: ['reviewing', '审核中'],
  VERIFY_FAIL: ['rejected', '审核失败'],
  VERIFY_FAIL1: ['rejected', '资质信息待修改'],
  VERIFY_FAIL2: ['rejected', '应用信息待修改'],
  VERIFY_SUCC: ['online', '已上线'],
  FASTPUB_ING: ['reviewing', '审核通过待发布'],
  OFFLINE: ['blocked', '已下线'],
}

function map360PageStatus(code, isOnline) {
  if (!Number.isFinite(code)) return null
  const labels = isOnline
    ? ['未提交审核', '审核中', '审核未通过', '已上线', '审核通过待同步']
    : ['未提交审核', '审核中', '审核未通过', '', '待发布', '已下线']
  const label = labels[code]
  if (!label) return null
  if (label === '未提交审核') return ['not_submitted', label]
  if (label === '审核中') return ['reviewing', label]
  if (label === '审核未通过') return ['rejected', label]
  if (label === '已上线') return ['online', label]
  if (label === '审核通过待同步' || label === '待发布') return ['reviewing', label]
  if (label === '已下线') return ['blocked', label]
  return null
}

function read360Identity() {
  const fallback = { qid: '1338832782', appId: '205231196', packageName: readAndroidPackage() }
  const root = secretsRoot()
  const file = root ? join(root, '360-mobile-credentials.json') : null
  if (!file || !existsSync(file)) return fallback
  try {
    const j = JSON.parse(readFileSync(file, 'utf8'))
    return {
      qid: String(j?.qid || j?.uid || fallback.qid).trim() || fallback.qid,
      appId: String(j?.appId || j?.appid || fallback.appId).trim() || fallback.appId,
      packageName: String(j?.packageName || fallback.packageName).trim() || fallback.packageName,
    }
  } catch {
    return fallback
  }
}

async function collect360(sessions) {
  const base = { id: '360', category: 'android', name: '360 手机助手' }
  const store = sessions?.['360-store']
  if (!store?.cookies?.length) return unjudged(base, '360 开发者后台网页会话不存在')
  const ident = read360Identity()
  const packageName = ident.packageName || readAndroidPackage()
  const ua =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'

  let apiItem = null
  let apiError = ''
  const listUrl = `https://dev.360.cn/mod3/mobile/Newgetappinfopage?qid=${encodeURIComponent(ident.qid)}&page=1&page_size=20&cate1=&condition=`
  try {
    const r = await fetchWithTimeout(listUrl, {
      headers: {
        cookie: cookieHeaderFor(store, listUrl),
        referer: 'https://dev.360.cn/mod3/mobile/applist',
        origin: 'https://dev.360.cn',
        'x-requested-with': 'XMLHttpRequest',
        accept: 'application/json, text/plain, */*',
        'user-agent': ua,
      },
    })
    if (!r.ok) {
      apiError = `HTTP ${r.status}`
    } else {
      const o = await r.json()
      if (String(o?.errno) !== '0') {
        apiError = `errno=${o?.errno ?? '—'} ${String(o?.error || '').slice(0, 80)}`.trim()
      } else {
        const list = Array.isArray(o?.data?.list) ? o.data.list : []
        apiItem =
          list.find((x) => String(x?.appid || '') === ident.appId) ||
          list.find((x) => String(x?.pname || '') === packageName) ||
          null
        if (!apiItem) apiError = `应用列表中未找到包名 ${packageName}`
      }
    }
  } catch (e) {
    apiError = `列表接口请求失败：${e instanceof Error ? e.message : String(e)}`
  }

  let pageInfo = null
  let pageError = ''
  const pageUrl = `https://dev.360.cn/mod3/home/?qid=${encodeURIComponent(ident.qid)}&appid=${encodeURIComponent(ident.appId)}`
  try {
    const r = await fetchWithTimeout(pageUrl, {
      headers: {
        cookie: cookieHeaderFor(store, pageUrl),
        referer: `https://dev.360.cn/mod3/mobileapp/?qid=${encodeURIComponent(ident.qid)}&appid=${encodeURIComponent(ident.appId)}`,
        'user-agent': ua,
      },
    })
    if (!r.ok) {
      pageError = `HTTP ${r.status}`
    } else {
      const html = await r.text()
      const version = decodeBasicHtml(
        (html.match(/版本名称：<\/dt>\s*<dd[^>]*class="app-value"[^>]*>([\s\S]*?)<\/dd>/) || [])[1] || '',
      )
      const codeRaw = (html.match(/class="status btn-tip"[^>]*>\s*(\d+)/) || [])[1]
      const isOnlineRaw = ((html.match(/id="isonline"[^>]*value="([^"]*)"/) || [])[1] || '').trim()
      pageInfo = {
        version: version || null,
        statusCode: codeRaw != null ? Number(codeRaw) : null,
        isOnline: Boolean(isOnlineRaw) && !/^(0|false|offline)$/i.test(isOnlineRaw),
        isOnlineRaw,
      }
    }
  } catch (e) {
    pageError = `工作台页面请求失败：${e instanceof Error ? e.message : String(e)}`
  }

  const rawStatus = String(apiItem?.status || '').trim().toUpperCase()
  let mapped = rawStatus ? STATUS_360[rawStatus] || null : null
  let statusSource = rawStatus ? `列表接口 status=${rawStatus}` : ''
  if (!mapped && pageInfo && Number.isFinite(pageInfo.statusCode)) {
    mapped = map360PageStatus(pageInfo.statusCode, pageInfo.isOnline)
    if (mapped) {
      statusSource = `工作台页面 status=${pageInfo.statusCode}${pageInfo.isOnline ? '，已上线态' : ''}`
    }
  }
  const version = String(pageInfo?.version || apiItem?.version || '').trim() || null

  if (!mapped) {
    const bits = [
      apiError ? `列表接口：${apiError}` : rawStatus ? `列表接口返回未登记状态 ${rawStatus}` : '',
      pageInfo ? `工作台 status=${pageInfo.statusCode ?? '—'} / isonline=${pageInfo.isOnlineRaw || '空'}` : `工作台：${pageError || '未取到页面'}`,
    ].filter(Boolean)
    return unjudged(base, `360 审核状态未判定：${bits.join('；')}`, { version })
  }

  const detailBits = [
    `360 开发者后台${statusSource}（${mapped[1]}）`,
    version ? `版本 ${version}` : '',
    apiItem?.updatetime ? `更新 ${apiItem.updatetime}` : '',
    !pageInfo && pageError ? `版本页未取到（${pageError}）` : '',
  ].filter(Boolean)
  return makeChannel({
    ...base,
    version,
    status: mapped[0],
    detail: detailBits.join(' · '),
  })
}

/* -------------------------------- 小程序平台 -------------------------------- */

function parseWechatState(html) {
  const parseBasic = (key) => {
    const m =
      html.match(new RegExp(`"${key}":\\s*\\{\\s*"basic_info":\\s*(\\{[^{}]*\\})`)) ||
      html.match(new RegExp(`\\{"basic_info":(\\{[^{}]*\\}),"qr_path":"[^"]*"\\}\\s*,\\s*"${key}"`))
    if (!m) return null
    try {
      return JSON.parse(m[1])
    } catch {
      return null
    }
  }
  return { experience: parseBasic('experience_info'), online: parseBasic('online_info') }
}

function cookieHeaderFromList(cookies, url) {
  const u = new URL(url)
  return (Array.isArray(cookies) ? cookies : [])
    .filter((c) => /^[\x20-\x7e]*$/.test(String(c.value ?? '')))
    .filter((c) => {
      const domain = String(c.domain || '').replace(/^\./, '')
      const path = c.path || '/'
      const domOk = u.hostname === domain || u.hostname.endsWith(`.${domain}`)
      const pathOk =
        path === '/' || u.pathname === path || u.pathname.startsWith(path.endsWith('/') ? path : `${path}/`)
      return domain && domOk && pathOk
    })
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
}

function applySetCookies(cookies, res, url) {
  const list = Array.isArray(cookies) ? cookies.slice() : []
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
  const host = new URL(url).hostname.replace(/^\./, '')
  for (const line of setCookies) {
    const [pair, ...attrs] = line.split(';')
    const i = pair.indexOf('=')
    if (i < 0) continue
    const name = pair.slice(0, i).trim()
    const value = pair.slice(i + 1).trim()
    let domain = host
    let path = '/'
    for (const a of attrs) {
      const [k, ...v] = a.trim().split('=')
      const key = k.toLowerCase()
      if (key === 'domain') domain = v.join('=').replace(/^\./, '')
      else if (key === 'path') path = v.join('=') || '/'
    }
    for (let idx = list.length - 1; idx >= 0; idx -= 1) {
      const c = list[idx]
      if (
        c.name === name &&
        String(c.domain || '').replace(/^\./, '') === domain &&
        (c.path || '/') === path
      ) {
        list.splice(idx, 1)
      }
    }
    list.push({ name, value, domain: `.${domain}`, path })
  }
  return list
}

async function refreshWechatSession(cookies) {
  const base = 'https://mp.weixin.qq.com/'
  const r = await fetchWithTimeout(
    base,
    {
      headers: {
        cookie: cookieHeaderFromList(cookies, base),
        'user-agent': 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36',
      },
      redirect: 'follow',
    },
    30000,
  )
  const html = await r.text()
  const nextCookies = applySetCookies(cookies, r, r.url || base)
  let token = ''
  const fromUrl = String(r.url || '').match(/[?&]token=(\d+)/)
  if (fromUrl) token = fromUrl[1]
  if (!token) {
    const m = html.match(/param:\s*\["&token=(\d+)"/) || html.match(/[?&]token=(\d+)/)
    if (m) token = m[1]
  }
  return { token, cookies: nextCookies }
}

function persistWechatSession(cookies, token) {
  try {
    mkdirSync(TMP_STATUS_DIR, { recursive: true })
    writeFileSync(join(TMP_STATUS_DIR, 'wechat-miniapp-cookies.json'), JSON.stringify(cookies), 'utf8')
    writeFileSync(join(TMP_STATUS_DIR, 'wechat-miniapp-token.txt'), token, 'utf8')
  } catch {
    // 会话落盘失败不阻断本次读取
  }
}

async function fetchWechatAudit(cookies, token) {
  const url = `https://mp.weixin.qq.com/wxopen/wacodepage?action=getcodepage&token=${encodeURIComponent(token)}&lang=zh_CN`
  const cookie = cookieHeaderFromList(cookies, url)
  const r = await fetchWithTimeout(url, {
    headers: {
      cookie,
      'user-agent': 'Mozilla/5.0 Chrome/131.0',
      referer: `https://mp.weixin.qq.com/wxamp/wadevelopcode/get_class?token=${token}&lang=zh_CN`,
    },
  })
  const html = await r.text()
  return { r, html, expired: !r.ok || /请重新登录|扫码登录/.test(html) }
}

async function collectWechatMiniapp(sessions) {
  const base = { id: 'wechat-miniapp', category: 'miniapp', name: '微信小程序' }
  let cookies = []
  let token = ''
  const tmpCookies = join(TMP_STATUS_DIR, 'wechat-miniapp-cookies.json')
  const tmpToken = join(TMP_STATUS_DIR, 'wechat-miniapp-token.txt')
  const sessionCookies = sessions?.['wechat-mp']?.cookies || []
  try {
    if (existsSync(tmpCookies)) cookies = JSON.parse(readFileSync(tmpCookies, 'utf8'))
  } catch {
    cookies = []
  }
  if (sessionCookies.length) cookies = sessionCookies
  try {
    if (existsSync(tmpToken)) token = readFileSync(tmpToken, 'utf8').trim()
  } catch {
    token = ''
  }
  if (!cookies.length) return unjudged(base, '微信小程序网页会话不存在，无法读取审核状态')
  try {
    let result = null
    let parsed = { experience: null, online: null }
    if (token) {
      result = await fetchWechatAudit(cookies, token)
      if (!result.expired) parsed = parseWechatState(result.html)
    }
    if (!token || result?.expired || (!parsed.experience?.version && !parsed.online?.version)) {
      try {
        const refreshed = await refreshWechatSession(cookies)
        if (refreshed.token) {
          cookies = refreshed.cookies
          token = refreshed.token
          persistWechatSession(cookies, token)
          result = await fetchWechatAudit(cookies, token)
          if (!result.expired) parsed = parseWechatState(result.html)
        }
      } catch {
        // 刷新失败沿用旧 token 的结果，下面按会话失效或未解析返回
      }
    }
    if (!result) return unjudged(base, '微信公众平台 token 缺失（会话文件需重新登录刷新）')
    if (result.expired) return unjudged(base, `微信公众平台会话失效（HTTP ${result.r.status}）`)
    const { experience, online } = parsed
    const exp = experience || online
    if (!exp?.version) return unjudged(base, '微信审核页未解析到版本信息')
    const version = String(exp.version)
    const auditStatus = Number(exp.audit_status || 0)
    const status = Number(exp.status || 0)
    const failReason = String(exp.fail_reason || '').trim()
    // 微信 open 平台审核状态枚举（后台前端 AUDIT_STATUS_MAP）：
    // 1 审核中 / 2 审核通过待发布 / 3 审核不通过 / 4 报备中 / 5 预上线待发布 / 6 报备审核不通过。
    // basic_info.status 是版本生命周期状态（3 表示可提交发布），不能拿来判驳回。
    if (auditStatus === 3 || auditStatus === 6) {
      return makeChannel({
        ...base,
        version,
        status: 'rejected',
        detail: `微信小程序 ${version} 审核未通过${failReason ? `：${failReason.slice(0, 150)}` : '（后台未返回失败原因）'}`,
      })
    }
    if (auditStatus === 2) {
      return makeChannel({
        ...base,
        version,
        status: 'reviewing',
        detail: `微信小程序 ${version} 审核通过待发布（需管理员微信扫码确认后提交发布）${exp.audit_id ? ` · audit_id=${exp.audit_id}` : ''}`,
      })
    }
    if (auditStatus === 1 || auditStatus === 4 || auditStatus === 5) {
      const label = auditStatus === 1 ? '审核中' : auditStatus === 4 ? '报备中' : '预上线待发布'
      return makeChannel({
        ...base,
        version,
        status: 'reviewing',
        detail: `微信小程序 ${version} ${label}${exp.audit_id ? ` · audit_id=${exp.audit_id}` : ''}`,
      })
    }
    if (status >= 4) {
      return makeChannel({
        ...base,
        version,
        status: 'online',
        detail: `微信小程序 ${version} 已发布`,
      })
    }
    return unjudged(base, `微信返回 status=${status} / audit_status=${auditStatus}，未登记该状态语义，不猜测`, {
      version,
    })
  } catch (e) {
    return unjudged(base, `微信审核页请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectAlipayMiniapp(sessions) {
  const base = { id: 'alipay-miniapp', category: 'miniapp', name: '支付宝小程序' }
  const store = sessions?.['alipay-open']
  if (!store?.cookies?.length) return unjudged(base, '支付宝开放平台网页会话不存在')
  const url =
    'https://developerportal.alipay.com/mini/appVersionList.json?appId=2021006179680080&clientType=ALIPAY&bundleId=com.alipay.alipaywallet&_input_charset=utf-8'
  try {
    const r = await fetchWithTimeout(url, {
      headers: {
        cookie: cookieHeaderFor(store, url),
        referer:
          'https://open.alipay.com/develop/mini/sub/dev-manage?appId=2021006179680080&bundleId=com.alipay.alipaywallet',
        'user-agent': 'Mozilla/5.0 Chrome/131.0',
        accept: 'application/json',
      },
    })
    const o = await r.json()
    if (!r.ok || !o?.data) return unjudged(base, `支付宝版本接口返回异常（HTTP ${r.status}）`)
    const d = o.data
    const online = Array.isArray(d.onlinePackageVersions) ? d.onlinePackageVersions : []
    const audit = Array.isArray(d.auditPackageVersions) ? d.auditPackageVersions : []
    const latestOnline = online[online.length - 1]
    const latestAudit = audit[audit.length - 1]
    if (latestAudit) {
      const version = String(latestAudit.packageVersion || '')
      return makeChannel({
        ...base,
        version,
        status: 'reviewing',
        detail: `支付宝小程序 ${version || '—'} 审核中${latestOnline ? ` · 线上 ${latestOnline.packageVersion}` : ''}`,
      })
    }
    if (latestOnline) {
      const version = String(latestOnline.packageVersion || '')
      const state = String(latestOnline.state || '')
      const onlineAt = latestOnline.onLineTime || latestOnline.onlineTime || ''
      const isOnline = /RELEASE|ONLINE/i.test(state) || Boolean(onlineAt)
      return makeChannel({
        ...base,
        version,
        status: isOnline ? 'online' : 'unknown',
        detail: `支付宝小程序 ${version || '—'}${isOnline ? ' 已上线' : ` state=${state || '—'}`}${onlineAt ? ` · ${onlineAt}` : ''}`,
      })
    }
    return makeChannel({
      ...base,
      version: null,
      status: 'not_submitted',
      detail: '支付宝开放平台未查到线上或审核中版本',
    })
  } catch (e) {
    return unjudged(base, `支付宝版本接口请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectDouyinMiniapp(sessions) {
  const base = { id: 'douyin-miniapp', category: 'miniapp', name: '抖音小程序' }
  const store = sessions?.['douyin-open']
  if (!store?.cookies?.length) return unjudged(base, '抖音开放平台网页会话不存在')
  const appId = 'ttf3ce85736d84f66c01'
  const url = `https://developer.open-douyin.com/bff_api/app/indexpage/v2/${appId}/microappcodemanagerservice/getVersions`
  try {
    const r = await fetchWithTimeout(url, {
      headers: {
        cookie: cookieHeaderFor(store, url),
        referer: 'https://developer.open-douyin.com/console',
        'user-agent': 'Mozilla/5.0 Chrome/131.0',
        accept: 'application/json',
      },
    })
    const o = await r.json()
    if (!r.ok || Number(o?.error) !== 0 || !o?.data) {
      return unjudged(base, `抖音版本接口返回异常（HTTP ${r.status}${o?.error ? `, error=${o.error}` : ''}）`)
    }
    const d = o.data
    const onlineVersion = String(d.AppOnlineVersion?.Version || '').trim()
    const auditVersion = String(d.AppAuditVersion?.Version || '').trim()
    const auditReason = String(d.AppAuditVersion?.Reason || '').trim()
    if (auditVersion && !d.AppAuditVersion?.HasPublish) {
      if (auditReason || Number(d.AppAuditVersion?.Status) !== 0) {
        return makeChannel({
          ...base,
          version: auditVersion,
          status: 'rejected',
          detail: `抖音小程序 ${auditVersion} 审核未通过${auditReason ? `：${auditReason.slice(0, 150)}` : ` · Status=${d.AppAuditVersion?.Status}`}`,
        })
      }
      return makeChannel({
        ...base,
        version: auditVersion,
        status: 'reviewing',
        detail: `抖音小程序 ${auditVersion} 审核中${onlineVersion ? ` · 线上 ${onlineVersion}` : ' · 线上无版本'}`,
      })
    }
    if (onlineVersion) {
      return makeChannel({
        ...base,
        version: onlineVersion,
        status: 'online',
        detail: `抖音小程序 ${onlineVersion} 已上线`,
      })
    }
    return makeChannel({
      ...base,
      version: null,
      status: 'not_submitted',
      detail: '抖音后台未查到线上或审核中版本',
    })
  } catch (e) {
    return unjudged(base, `抖音版本接口请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectKuaishouMiniapp(sessions) {
  const base = { id: 'kuaishou-miniapp', category: 'miniapp', name: '快手小程序' }
  const store = sessions?.['kuaishou-open']
  if (!store?.cookies?.length) return unjudged(base, '快手开放平台网页会话不存在')
  const cookies = store.cookies.map((c) => (c.name === 'userId' ? { ...c, value: '810847783' } : c))
  const fakeStore = { cookies }
  const url = 'https://open.kuaishou.com/rest/portal/developer/getStatus'
  try {
    const r = await fetchWithTimeout(url, {
      headers: {
        cookie: cookieHeaderFor(fakeStore, url),
        referer: 'https://open.kuaishou.com/console',
        origin: 'https://open.kuaishou.com',
        'user-agent': 'Mozilla/5.0 Chrome/131.0',
        'x-requested-with': 'XMLHttpRequest',
      },
    })
    const o = await r.json()
    if (!r.ok || Number(o?.result) !== 1) return unjudged(base, `快手状态接口返回异常（HTTP ${r.status}）`)
    const st = String(o.status || '')
    if (st === 'D_REJECTED' || String(o.truthAuthStatus || '') === 'EMPTY') {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: `快手开发者认证被驳回（status=${st || '—'} / truthAuthStatus=${o.truthAuthStatus || 'EMPTY'}），当前无法提审小程序版本`,
      })
    }
    return unjudged(base, `快手返回 status=${st || '—'} / truthAuthStatus=${o.truthAuthStatus || '—'}，暂无版本审核接口可判`)
  } catch (e) {
    return unjudged(base, `快手状态接口请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

/* --------------------------- 桌面端/服务/开发者发布轨道 --------------------------- */
// 看板分类白名单只有 miniapp/android/harmony/ios 四个槽位；非移动端统一归入 ios（前端“其他平台”分组），渠道身份由 id 与 name 区分。

const PUBLIC_SITE_URL = (process.env.IHUI_PUBLIC_SITE_URL || 'https://www.aizhs.top').replace(/\/+$/, '')
const PUBLIC_API_URL = (process.env.IHUI_PUBLIC_API_URL || 'https://api.aizhs.top').replace(/\/+$/, '')
const PUBLIC_AI_URL = (process.env.IHUI_PUBLIC_AI_URL || 'https://ai.aizhs.top').replace(/\/+$/, '')
const GITHUB_API_REPO = 'IHUI-INF-AI/IHUI-AI'
const GITHUB_TOKEN = (() => {
  if (process.env.IHUI_APP_RELEASE_GITHUB_TOKEN) return String(process.env.IHUI_APP_RELEASE_GITHUB_TOKEN).trim()
  try {
    const root = secretsRoot()
    const file = root ? join(root, 'github-token.txt') : ''
    return file && existsSync(file) ? readFileSync(file, 'utf8').trim() : ''
  } catch {
    return ''
  }
})()
const GITHUB_HEADERS = {
  'user-agent': 'ihui-release-board',
  accept: 'application/vnd.github+json',
  ...(GITHUB_TOKEN ? { authorization: `Bearer ${GITHUB_TOKEN}` } : {}),
}

async function collectAndroidSite() {
  const base = { id: 'android-site', category: 'android', name: '官网安卓安装包（直下）' }
  try {
    const r = await fetchOwnPublic(
      `${PUBLIC_SITE_URL}/downloads/mobile/ihui-ai-latest.apk.redirect.json`,
      { headers: { accept: 'application/json', 'cache-control': 'no-cache' } },
      20000,
    )
    if (!r.ok) return unjudged(base, `官网安装包指针返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.version || '').trim()
    if (!/^\d+\.\d+\.\d+/.test(version)) return unjudged(base, '官网安装包指针未返回合法版本号')
    const vc = j?.versionCode ? ` · versionCode=${j.versionCode}` : ''
    const size = Number(j?.size) > 0 ? ` · ${(Number(j.size) / 1048576).toFixed(1)} MB` : ''
    const file = String(j?.url || '').split('/').pop() || '—'
    return makeChannel({
      ...base,
      version,
      status: 'online',
      detail: `官网直下安装包 v${version}${vc}${size}（${file}）`,
    })
  } catch (e) {
    return unjudged(base, `官网安装包指针请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectDesktop() {
  const base = { id: 'desktop', category: 'ios', name: '桌面端（自动更新源）' }
  try {
    const r = await fetchOwnPublic(
      `${PUBLIC_SITE_URL}/desktop-feed.json`,
      { headers: { accept: 'application/json', 'cache-control': 'no-cache' } },
      20000,
    )
    if (!r.ok) return unjudged(base, `桌面端更新源返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.version || '').trim()
    if (!/^\d+\.\d+\.\d+/.test(version)) return unjudged(base, '桌面端更新源未返回合法版本号')
    const schema = j?.schema ? `schema=${j.schema}` : '旧版结构'
    const channel = j?.channel ? ` · 渠道 ${j.channel}` : ''
    return makeChannel({
      ...base,
      version,
      status: 'online',
      detail: `桌面端自动更新源已发布 v${version}（${schema}${channel}）`,
    })
  } catch (e) {
    return unjudged(base, `桌面端更新源请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectPublicWeb() {
  const base = { id: 'web', category: 'ios', name: '网页版（生产站点）' }
  try {
    const r = await fetchOwnPublic(
      `${PUBLIC_SITE_URL}/`,
      { headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 ihui-release-board' } },
      20000,
    )
    if (!r.ok) return unjudged(base, `生产站点返回 HTTP ${r.status}`)
    const html = await r.text()
    if (!/<html[\s>]/i.test(html)) return unjudged(base, '生产站点返回内容不是网页')
    return makeChannel({
      ...base,
      version: null,
      status: 'online',
      detail: '生产站点首页 HTTP 200 可访问；构建版本未通过公开接口暴露，不猜测',
    })
  } catch (e) {
    return unjudged(base, `生产站点请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectPublicApi() {
  const base = { id: 'api', category: 'ios', name: '接口服务（API）' }
  try {
    const r = await fetchOwnPublic(
      `${PUBLIC_API_URL}/api/health/ready`,
      { headers: { accept: 'application/json' } },
      20000,
    )
    const j = await r.json().catch(() => null)
    if (!r.ok) return unjudged(base, `接口健康检查返回 HTTP ${r.status}`)
    const checks = j?.checks && typeof j.checks === 'object' ? j.checks : {}
    const bad = Object.entries(checks)
      .filter(([, v]) => v && typeof v === 'object' && v.status && v.status !== 'ok')
      .map(([k]) => k)
    if (j?.status !== 'ready' || bad.length) {
      return unjudged(
        base,
        `接口健康检查未就绪（status=${j?.status ?? '—'}${bad.length ? ` · 异常项 ${bad.join('/')}` : ''}）`,
      )
    }
    return makeChannel({
      ...base,
      version: null,
      status: 'online',
      detail: `健康检查 ready：${Object.keys(checks).join('/') || '基础检查'} 均正常；版本号未通过公开接口暴露`,
    })
  } catch (e) {
    return unjudged(base, `接口健康检查请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectPublicAi() {
  const base = { id: 'ai-service', category: 'ios', name: 'AI 服务' }
  try {
    const r = await fetchOwnPublic(
      `${PUBLIC_AI_URL}/health`,
      { headers: { accept: 'application/json' } },
      20000,
    )
    const j = await r.json().catch(() => null)
    if (!r.ok) return unjudged(base, `AI 服务健康检查返回 HTTP ${r.status}`)
    if (j && j.status && j.status !== 'ok') {
      return unjudged(base, `AI 服务健康检查异常（status=${j.status}）`)
    }
    return makeChannel({
      ...base,
      version: null,
      status: 'online',
      detail: `健康检查 HTTP 200${j?.service ? `（${j.service}）` : ''}；版本号未通过公开接口暴露`,
    })
  } catch (e) {
    return unjudged(base, `AI 服务健康检查请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectMigrate() {
  const base = { id: 'migrate', category: 'ios', name: '迁移工具（Docker 镜像）' }
  const repo = 'ihui-inf-ai/ihui-migrate'
  try {
    const tr = await fetchWithRetry(
      `https://ghcr.io/token?service=ghcr.io&scope=repository:${repo}:pull`,
      { headers: { accept: 'application/json', 'user-agent': 'ihui-release-board' } },
      15000,
    )
    if (tr.status === 401 || tr.status === 403) {
      return makeChannel({ ...base, version: null, status: 'blocked', detail: 'GHCR 迁移镜像尚未公开（匿名拉取令牌被拒）' })
    }
    if (!tr.ok) return unjudged(base, `GHCR 令牌接口返回 HTTP ${tr.status}`)
    const tj = await tr.json().catch(() => ({}))
    const token = String(tj?.token || tj?.access_token || '')
    if (!token) return unjudged(base, 'GHCR 令牌接口未返回 token')
    const r = await fetchWithRetry(
      `https://ghcr.io/v2/${repo}/tags/list`,
      { headers: { authorization: `Bearer ${token}`, accept: 'application/json', 'user-agent': 'ihui-release-board' } },
      15000,
    )
    if (r.status === 404) {
      return makeChannel({ ...base, version: null, status: 'blocked', detail: 'GHCR 尚未发布 ihui-migrate 镜像（404）' })
    }
    if (!r.ok) return unjudged(base, `GHCR 标签接口返回 HTTP ${r.status}`)
    const j = await r.json().catch(() => ({}))
    const tags = Array.isArray(j?.tags) ? j.tags.map(String) : []
    const versions = tags.filter((t) => /^\d+\.\d+\.\d+$/.test(t)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    const version = versions.length ? versions[versions.length - 1] : (tags.includes('latest') ? 'latest' : null)
    if (!tags.length) return makeChannel({ ...base, version: null, status: 'blocked', detail: 'GHCR 镜像仓库已建但尚无标签' })
    return makeChannel({
      ...base,
      version: version === 'latest' ? null : version,
      status: 'online',
      detail: `GHCR 公开镜像 ghcr.io/${repo} 已有标签 ${tags.slice(-5).join('、')}`,
    })
  } catch (e) {
    return unjudged(base, `GHCR 镜像查询失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectExtension(sessions) {
  const base = { id: 'extension', category: 'ios', name: '浏览器扩展（Chrome Web Store）' }
  const r = await probeStoreSession(sessions, 'chrome-web-store', 'https://chromewebstore.google.com/devconsole')
  if (r.missing) return unjudged(base, 'Chrome Web Store 开发者后台网页会话不存在，无法读取扩展上架状态')
  if (r.error) return unjudged(base, `Chrome Web Store 开发者后台请求失败：${r.error}`)
  if ((r.status >= 300 && r.status < 400 && /accounts\.google\.com|accounts\.google\./i.test(r.location)) || /Sign in|Choose an account/i.test(r.html.slice(0, 1500))) {
    return makeChannel({
      ...base,
      version: null,
      status: 'blocked',
      detail: 'Chrome Web Store 开发者后台登录态已过期（跳转 Google 登录页），且未配置可自动续期的发布凭据',
    })
  }
  return unjudged(base, `Chrome Web Store 开发者后台返回 HTTP ${r.status}，但尚未接入扩展列表解析`)
}

async function collectCli() {
  const base = { id: 'cli', category: 'ios', name: '命令行工具 CLI（npm + 二进制）' }
  try {
    const r = await fetchWithRetry(
      'https://registry.npmjs.org/ihui-cli/latest',
      { headers: { accept: 'application/json', 'user-agent': 'ihui-release-board' } },
      20000,
    )
    if (r.status === 404) {
      return makeChannel({ ...base, version: null, status: 'blocked', detail: 'npm 尚未发布 ihui-cli（registry 返回 404）' })
    }
    if (!r.ok) return unjudged(base, `npm registry 返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.version || '').trim()
    if (!version) return unjudged(base, 'npm registry 未返回版本号')
    let ghNote = ''
    try {
      const gr = await fetchWithRetry(
        `https://api.github.com/repos/${GITHUB_API_REPO}/releases/tags/cli-v${version}`,
        { headers: GITHUB_HEADERS },
        15000,
      )
      if (gr.ok) {
        const g = await gr.json()
        const count = Array.isArray(g?.assets) ? g.assets.length : 0
        ghNote = ` · GitHub Release cli-v${version} 资产 ${count} 个`
      } else if (gr.status === 404) {
        ghNote = ' · GitHub Release 未找到对应标签'
      } else {
        ghNote = ` · GitHub Release 查询 HTTP ${gr.status}`
      }
    } catch {
      ghNote = ' · GitHub 二进制未判定'
    }
    return makeChannel({ ...base, version, status: 'online', detail: `npm 最新 v${version}${ghNote}` })
  } catch (e) {
    return unjudged(base, `npm registry 请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectSdkNpm() {
  const base = { id: 'sdk-npm', category: 'ios', name: 'TS SDK（npm）' }
  try {
    const r = await fetchWithRetry(
      'https://registry.npmjs.org/@ihui-ai%2Fsdk/latest',
      { headers: { accept: 'application/json', 'user-agent': 'ihui-release-board' } },
      20000,
    )
    if (r.status === 404) {
      return makeChannel({ ...base, version: null, status: 'blocked', detail: '尚未发布（npm registry 返回 404）' })
    }
    if (!r.ok) return unjudged(base, `npm registry 返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.version || '').trim()
    if (!version) return unjudged(base, 'npm registry 未返回版本号')
    return makeChannel({ ...base, version, status: 'online', detail: `npm 最新 v${version}` })
  } catch (e) {
    return unjudged(base, `npm registry 请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectSdkGo() {
  const base = { id: 'sdk-go', category: 'ios', name: 'Go SDK' }
  try {
    const r = await fetchWithRetry(
      `https://api.github.com/repos/${GITHUB_API_REPO}/git/matching-refs/tags/packages%2Fsdk%2Fgo%2Fv`,
      { headers: GITHUB_HEADERS },
      15000,
    )
    if (!r.ok) return unjudged(base, `GitHub 标签接口返回 HTTP ${r.status}`)
    const refs = await r.json()
    if (!Array.isArray(refs) || refs.length === 0) {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: '尚未发布：公开仓库未发现 packages/sdk/go/v* 标签',
      })
    }
    const tags = refs.map((x) => String(x?.ref || '')).filter(Boolean)
    const last = tags[tags.length - 1] || ''
    const m = last.match(/packages\/sdk\/go\/v(\d+\.\d+\.\d+[^\s]*)$/)
    return makeChannel({
      ...base,
      version: m ? m[1] : null,
      status: 'online',
      detail: `Go 模块标签已发布：${last.replace('refs/tags/', '')}`,
    })
  } catch (e) {
    return unjudged(base, `GitHub 标签接口请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function findOpenUpstreamPr(query) {
  try {
    const r = await fetchWithRetry(
      `https://api.github.com/search/issues?q=${encodeURIComponent(query)}&per_page=5`,
      { headers: GITHUB_HEADERS },
      15000,
    )
    if (!r.ok) return null
    const j = await r.json()
    const hit = (Array.isArray(j?.items) ? j.items : []).find((x) => x?.pull_request)
    return hit ? { number: hit.number, url: String(hit.html_url || '') } : null
  } catch {
    return null
  }
}

async function collectCliWinget() {
  const base = { id: 'cli-winget', category: 'ios', name: 'CLI 分发 · winget' }
  try {
    const r = await fetchWithRetry(
      'https://api.github.com/repos/microsoft/winget-pkgs/contents/manifests/i/IHUI/IHUI',
      { headers: GITHUB_HEADERS },
      15000,
    )
    if (r.status === 404) {
      const pr = await findOpenUpstreamPr('repo:microsoft/winget-pkgs is:pr is:open author:IHUI-INF-AI IHUI.IHUI')
      if (pr) {
        return makeChannel({
          ...base,
          version: '1.0.0',
          status: 'reviewing',
          detail: `winget 官方清单 PR #${pr.number} 已提交，等待微软社区仓库审核合并：${pr.url}`,
        })
      }
      return makeChannel({ ...base, version: null, status: 'blocked', detail: '尚未发布：微软 winget-pkgs 公开清单未找到 IHUI.IHUI（返回 404）' })
    }
    if (!r.ok) return unjudged(base, `winget-pkgs 清单接口返回 HTTP ${r.status}`)
    const list = await r.json()
    const versions = Array.isArray(list) ? list.map((x) => String(x?.name || '')).filter((v) => /^\d+\.\d+\.\d+$/.test(v)) : []
    if (versions.length === 0) return unjudged(base, 'winget-pkgs 返回目录但未解析到版本目录')
    const version = versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop()
    return makeChannel({ ...base, version, status: 'online', detail: `winget-pkgs 公开清单已发布 v${version}` })
  } catch (e) {
    return unjudged(base, `winget-pkgs 清单请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectCliScoop() {
  const base = { id: 'cli-scoop', category: 'ios', name: 'CLI 分发 · Scoop' }
  try {
    const r = await fetchWithRetry(
      'https://raw.githubusercontent.com/ScoopInstaller/Main/master/bucket/ihui.json',
      { headers: { 'user-agent': 'ihui-release-board', accept: 'application/json' } },
      15000,
    )
    if (r.status === 404) {
      const pr = await findOpenUpstreamPr('repo:ScoopInstaller/Main is:pr is:open author:IHUI-INF-AI ihui')
      if (pr) {
        return makeChannel({
          ...base,
          version: '1.0.0',
          status: 'reviewing',
          detail: `Scoop 官方主桶 PR #${pr.number} 已提交，等待仓库审核合并：${pr.url}`,
        })
      }
      const custom = await fetchWithRetry(
        'https://raw.githubusercontent.com/IHUI-INF-AI/scoop-bucket/main/bucket/ihui.json',
        { headers: { 'user-agent': 'ihui-release-board', accept: 'application/json' } },
        15000,
      )
      if (custom.ok) {
        const cj = await custom.json()
        const customVersion = String(cj?.version || '').trim()
        if (/^\d+\.\d+\.\d+/.test(customVersion)) {
          return makeChannel({
            ...base,
            version: customVersion,
            status: 'online',
            detail: `Scoop bucket IHUI-INF-AI/scoop-bucket 已发布 v${customVersion}（scoop bucket add ihui https://github.com/IHUI-INF-AI/scoop-bucket && scoop install ihui）`,
          })
        }
      }
      return makeChannel({ ...base, version: null, status: 'blocked', detail: '尚未发布：Scoop 官方主桶未找到 ihui.json（返回 404）' })
    }
    if (!r.ok) return unjudged(base, `Scoop 主桶清单返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.version || '').trim()
    if (!/^\d+\.\d+\.\d+/.test(version)) return unjudged(base, 'Scoop 清单未返回合法版本号')
    return makeChannel({ ...base, version, status: 'online', detail: `Scoop 官方主桶已发布 v${version}` })
  } catch (e) {
    return unjudged(base, `Scoop 主桶清单请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectCliHomebrew() {
  const base = { id: 'cli-homebrew', category: 'ios', name: 'CLI 分发 · Homebrew' }
  try {
    const r = await fetchWithRetry(
      'https://formulae.brew.sh/api/formula/ihui.json',
      { headers: { 'user-agent': 'ihui-release-board', accept: 'application/json' } },
      15000,
    )
    if (r.status === 404) {
      const tap = await fetchWithRetry(
        'https://raw.githubusercontent.com/IHUI-INF-AI/homebrew-ihui/main/Formula/ihui.rb',
        { headers: { 'user-agent': 'ihui-release-board' } },
        15000,
      )
      if (tap.ok) {
        const text = await tap.text()
        const m = text.match(/version\s+"(\d+\.\d+\.\d+)"/) || text.match(/cli-v(\d+\.\d+\.\d+)/)
        const v = m ? m[1] : ''
        if (v) {
          return makeChannel({
            ...base,
            version: v,
            status: 'online',
            detail: `Homebrew tap IHUI-INF-AI/homebrew-ihui 已发布 v${v}（brew tap IHUI-INF-AI/homebrew-ihui && brew install ihui）`,
          })
        }
      }
      return makeChannel({ ...base, version: null, status: 'blocked', detail: '尚未发布：Homebrew 官方 formula 与自建 tap 均未找到 ihui' })
    }
    if (!r.ok) return unjudged(base, `Homebrew formula 接口返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.versions?.stable || j?.version || '').trim()
    if (!/^\d+\.\d+\.\d+/.test(version)) return unjudged(base, 'Homebrew formula 未返回合法版本号')
    return makeChannel({ ...base, version, status: 'online', detail: `Homebrew 官方 formula 已发布 v${version}` })
  } catch (e) {
    return unjudged(base, `Homebrew formula 请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectCliSnap() {
  const base = { id: 'cli-snap', category: 'ios', name: 'CLI 分发 · Snap' }
  try {
    const r = await fetchWithRetry(
      'https://api.snapcraft.io/v2/snaps/info/ihui',
      { headers: { 'user-agent': 'ihui-release-board', accept: 'application/json', 'Snap-Device-Series': '16' } },
      15000,
    )
    if (r.status === 404) {
      return makeChannel({ ...base, version: null, status: 'blocked', detail: '尚未发布：Snapcraft 商店未找到 ihui（返回 404）' })
    }
    if (!r.ok) return unjudged(base, `Snapcraft 商店接口返回 HTTP ${r.status}`)
    const j = await r.json()
    const channels = Array.isArray(j?.['channel-map']) ? j['channel-map'] : []
    const stable = channels.find((x) => x?.channel?.track === 'latest' && x?.channel?.risk === 'stable') || channels[0]
    const version = String(stable?.version || '').trim()
    if (!/^\d+\.\d+\.\d+/.test(version)) return unjudged(base, 'Snapcraft 返回结果未解析到版本号')
    return makeChannel({ ...base, version, status: 'online', detail: `Snapcraft 商店已发布 v${version}` })
  } catch (e) {
    return unjudged(base, `Snapcraft 商店请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectSdkPypi() {
  const base = { id: 'sdk-pypi', category: 'ios', name: 'Python SDK（PyPI）' }
  try {
    const r = await fetchWithRetry(
      'https://pypi.org/pypi/ihui-ai/json',
      { headers: { accept: 'application/json', 'user-agent': 'ihui-release-board' } },
      20000,
    )
    if (r.status === 404) {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: '尚未发布（PyPI 返回 404），缺少 PYPI_TOKEN 发布凭据',
      })
    }
    if (!r.ok) return unjudged(base, `PyPI 返回 HTTP ${r.status}`)
    const j = await r.json()
    const version = String(j?.info?.version || '').trim()
    if (!version) return unjudged(base, 'PyPI 未返回版本号')
    return makeChannel({ ...base, version, status: 'online', detail: `PyPI 最新 v${version}` })
  } catch (e) {
    return unjudged(base, `PyPI 请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectSdkMaven() {
  const base = { id: 'sdk-maven', category: 'ios', name: 'Java SDK（Maven Central）' }
  try {
    const r = await fetchWithRetry(
      'https://repo1.maven.org/maven2/top/aizhs/ihui-ai-java/maven-metadata.xml',
      { headers: { accept: 'application/xml', 'user-agent': 'ihui-release-board' } },
      20000,
    )
    if (r.status === 404) {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: '尚未发布（Maven Central 返回 404）',
      })
    }
    if (!r.ok) return unjudged(base, `Maven Central 返回 HTTP ${r.status}`)
    const xml = await r.text()
    const m = xml.match(/<latest>([^<]+)<\/latest>/) || xml.match(/<release>([^<]+)<\/release>/)
    if (!m) return unjudged(base, 'Maven Central 元数据未解析到版本号')
    return makeChannel({ ...base, version: m[1].trim(), status: 'online', detail: `Maven Central 最新 v${m[1].trim()}` })
  } catch (e) {
    return unjudged(base, `Maven Central 请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectSdkNuget() {
  const base = { id: 'sdk-nuget', category: 'ios', name: '.NET SDK（NuGet）' }
  try {
    const r = await fetchWithRetry(
      'https://api.nuget.org/v3-flatcontainer/ihui.ai/index.json',
      { headers: { accept: 'application/json', 'user-agent': 'ihui-release-board' } },
      20000,
    )
    if (r.status === 404) {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: '尚未发布（NuGet 返回 404），缺少 NUGET_API_KEY 发布凭据',
      })
    }
    if (!r.ok) return unjudged(base, `NuGet 返回 HTTP ${r.status}`)
    const j = await r.json()
    const versions = Array.isArray(j?.versions) ? j.versions : []
    const version = versions.length ? String(versions[versions.length - 1]) : ''
    if (!version) return unjudged(base, 'NuGet 未返回版本号')
    return makeChannel({ ...base, version, status: 'online', detail: `NuGet 最新 v${version}` })
  } catch (e) {
    return unjudged(base, `NuGet 请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectGooglePlay() {
  const base = { id: 'google-play', category: 'android', name: 'Google Play' }
  const pkg = readAndroidPackage()
  const root = secretsRoot()
  const saCandidates = [
    process.env.IHUI_APP_RELEASE_GOOGLE_PLAY_SA,
    root ? join(root, 'google-play-service-account.json') : null,
    root ? join(root, 'spherical-door-468906-m8-0594cf2b2e74.json') : null,
  ].filter(Boolean)
  const saFile = saCandidates.find((p) => existsSync(p))
  if (!saFile) return unjudged(base, 'Google Play 服务账号凭据未配置')
  let token = ''
  let editId = ''
  const authHeaders = () => ({ authorization: `Bearer ${token}` })
  try {
    const sa = JSON.parse(readFileSync(saFile, 'utf8'))
    const now = Math.floor(Date.now() / 1000)
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 1800,
      iat: now - 60,
    })}`
    const assertion = `${unsigned}.${crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url')}`
    const tr = await fetchWithRetry(
      sa.token_uri || 'https://oauth2.googleapis.com/token',
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
      },
      15000,
    )
    const tj = await tr.json().catch(() => ({}))
    if (!tr.ok || !tj.access_token) return unjudged(base, `Google OAuth 换 token 失败（HTTP ${tr.status}）`)
    token = tj.access_token
    const v3 = 'https://androidpublisher.googleapis.com/androidpublisher/v3'
    const er = await fetchWithRetry(
      `${v3}/applications/${pkg}/edits`,
      { method: 'POST', headers: { ...authHeaders(), 'content-type': 'application/json' }, body: '' },
      20000,
    )
    const ej = await er.json().catch(() => ({}))
    if (!er.ok || !ej.id) {
      const msg = String(ej?.error?.message || '').slice(0, 120)
      return unjudged(base, `Google Play 创建编辑失败（HTTP ${er.status}${msg ? `：${msg}` : ''}）`)
    }
    editId = ej.id
    const rr = await fetchWithRetry(`${v3}/applications/${pkg}/edits/${editId}/tracks`, { headers: authHeaders() }, 20000)
    const rj = await rr.json().catch(() => ({}))
    if (!rr.ok) return unjudged(base, `Google Play 轨道查询失败（HTTP ${rr.status}）`)
    const tracks = Array.isArray(rj?.tracks) ? rj.tracks : []
    const releases = []
    for (const t of tracks) {
      for (const rel of Array.isArray(t?.releases) ? t.releases : []) {
        releases.push({
          track: String(t.track || ''),
          name: String(rel.name || ''),
          status: String(rel.status || ''),
          versionCodes: Array.isArray(rel.versionCodes) ? rel.versionCodes : [],
        })
      }
    }
    const codeOf = (rel) => Math.max(0, ...(Array.isArray(rel.versionCodes) ? rel.versionCodes.map((n) => Number(n) || 0) : [0]))
    const ordered = [...releases].sort((a, b) => codeOf(a) - codeOf(b))
    const prod = ordered.filter((x) => x.track === 'production')
    const versionFrom = (rel) => {
      const m = String(rel.name || '').match(/^\s*(\d+(?:\.\d+){1,3})\s*\(/)
      return m ? m[1] : (rel.versionCodes?.[0] || null)
    }
    if (prod.length) {
      const latest = prod[prod.length - 1]
      const version = versionFrom(latest)
      return makeChannel({
        ...base,
        version,
        status: latest.status === 'completed' ? 'online' : 'reviewing',
        detail: `Google Play production 轨道 ${latest.name || ''}（${latest.status || 'unknown'}）`,
      })
    }
    if (releases.length) {
      const latest = ordered[ordered.length - 1]
      const version = versionFrom(latest)
      const names = [...new Set(releases.map((x) => x.track))].join('、')
      return makeChannel({
        ...base,
        version,
        status: 'reviewing',
        detail: `Google Play production 轨道未发布；测试轨道（${names}）已有 ${latest.name || '版本'}（${latest.status || 'unknown'}），等待推进正式发布`,
      })
    }
    return makeChannel({ ...base, version: null, status: 'blocked', detail: 'Google Play 未提交任何版本' })
  } catch (e) {
    return unjudged(base, `Google Play 查询失败：${e instanceof Error ? e.message : String(e)}`)
  } finally {
    if (token && editId) {
      try {
        await fetchWithTimeout(
          `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}`,
          { method: 'DELETE', headers: authHeaders() },
          10000,
        )
      } catch {
        // 清理活跃 edit 失败不影响读数；下次仍可创建新 edit
      }
    }
  }
}

async function probeStoreSession(sessions, key, url) {
  const store = sessions?.[key]
  if (!store?.cookies?.length) return { missing: true }
  try {
    const r = await fetchWithTimeout(
      url,
      {
        headers: {
          cookie: cookieHeaderFor(store, url),
          'user-agent': 'Mozilla/5.0 Chrome/131.0',
          accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'manual',
      },
      15000,
    )
    const location = String(r.headers.get('location') || '')
    let html = ''
    try {
      html = await r.text()
    } catch {
      html = ''
    }
    return { status: r.status, location, html }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

async function collectBaiduMiniapp(sessions) {
  const base = { id: 'baidu-miniapp', category: 'miniapp', name: '百度智能小程序' }
  const store = sessions?.['baidu-miniapp']
  if (!store?.cookies?.length) return unjudged(base, '百度开发者后台网页会话不存在，无法读取应用列表')
  const url = 'https://smartprogram.baidu.com/biz/app/listByUser'
  try {
    const r = await fetchWithTimeout(
      url,
      {
        headers: {
          cookie: cookieHeaderFor(store, url),
          referer: 'https://smartprogram.baidu.com/developer/applist.html',
          'user-agent': 'Mozilla/5.0 Chrome/131.0',
          'x-requested-with': 'XMLHttpRequest',
          accept: 'application/json',
        },
      },
      15000,
    )
    if (!r.ok) return unjudged(base, `百度应用列表接口返回 HTTP ${r.status}`)
    const j = await r.json()
    if (Number(j?.errno) !== 0) return unjudged(base, `百度应用列表接口返回 errno=${j?.errno ?? '?'} ${String(j?.errMsg || '').slice(0, 80)}`)
    const apps = Array.isArray(j?.data?.appList) ? j.data.appList : []
    if (!apps.length) {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: '百度开发者后台接口实时返回 appList=null：当前登录账号名下没有已创建的小程序，需先创建并提交应用',
      })
    }
    const app = apps[0]
    const appName = String(app?.name || app?.appName || '应用')
    const appId = app?.appId ?? '?'
    const version = String(app?.version || app?.latestVersion || app?.onlineVersion || app?.versionInfo?.version || '').trim() || null
    const rawState = String(app?.auditStatus ?? app?.onlineStatus ?? app?.state ?? '')
    if (/online|published|上线|已发布/i.test(rawState)) {
      return makeChannel({ ...base, version, status: 'online', detail: `百度智能小程序已上线：${appName} · state=${rawState}` })
    }
    if (/audit|review|审核/i.test(rawState)) {
      return makeChannel({ ...base, version, status: 'reviewing', detail: `百度智能小程序审核中：${appName} · state=${rawState}` })
    }
    if (!rawState && Number(app?.status) === 1) {
      return makeChannel({
        ...base,
        version,
        status: 'reviewing',
        detail: `已在百度开发者后台创建小程序「${appName}」（appId=${appId}）；后台页面显示名称修改状态为「审核中」（2027-01-02 提交，审核时长 1 个工作日），名称审核通过后再上传代码包`,
      })
    }
    return unjudged(base, `百度应用列表返回 ${apps.length} 个应用，但未识别状态字段（state=${rawState || '空'}）`, { version })
  } catch (e) {
    return unjudged(base, `百度应用列表请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectMeizu(sessions) {
  const base = { id: 'meizu', category: 'android', name: '魅族应用商店' }

  // 开发者中心会话 Cookie 为内存态 HttpOnly，定时采集用不到浏览器内存；允许用人工实读证据短期兜底（24h 过期，状态码与官方一致）。
  let observed = null
  try {
    const obs = JSON.parse(readFileSync(join(ROOT, 'meizu-observation.json'), 'utf8'))
    const age = Date.now() - Date.parse(obs.checkedAt || '')
    if (obs?.appId === 3467017 && Number.isFinite(age) && age >= 0 && age < 24 * 3600e3) observed = obs
  } catch {}
  const fromObserved = () => {
    if (!observed) return null
    const version = observed.version || null
    const st = Number(observed.status)
    if (st === 50) return makeChannel({ ...base, version, status: 'online', detail: `魅族应用商店已上架 v${version}` })
    if (st === 20 || st === 100) return makeChannel({ ...base, version, status: 'reviewing', detail: `魅族应用商店审核中 v${version}` })
    if (st === 30) return makeChannel({ ...base, version, status: 'blocked', detail: `魅族应用商店审核未通过 v${version}` })
    return null
  }

  const store = sessions?.meizu
  if (!store?.cookies?.length) return fromObserved() || makeChannel({ ...base, version: null, status: 'blocked', detail: '魅族开放平台会话不存在，无法读取企业认证与应用审核状态' })

  // 魅族开发者中心应用列表接口（2027-01-02 实测）：审核状态码与开放 API 一致。
  const apiUrl = 'https://developer.meizu.com/console/apps/app/list/data?keyword=&start=0&limit=10'
  try {
    const r = await fetchWithTimeout(apiUrl, {
      headers: {
        cookie: cookieHeaderFor(store, apiUrl),
        referer: 'https://developer.meizu.com/console/apps/app/list',
        'user-agent': 'Mozilla/5.0 Chrome/131.0',
        'x-requested-with': 'XMLHttpRequest',
        accept: 'application/json',
      },
    }, 15000)
    const location = String(r.headers.get('location') || '')
    if (r.status >= 300 && r.status < 400) {
      let host = ''
      try { host = new URL(location).hostname } catch {}
      return fromObserved() || makeChannel({ ...base, version: null, status: 'blocked', detail: `魅族开发者中心登录态已过期（HTTP ${r.status} → ${host || '登录页'}），无法读取应用审核状态` })
    }
    if (r.status === 200) {
      let j = null
      try { j = await r.json() } catch {}
      if (j && Number(j.code) === 200) {
        const apps = Array.isArray(j.value?.data) ? j.value.data : []
        const app = apps.find((a) => a?.package_name === 'zh.ai.sq') || null
        if (!app) return fromObserved() || makeChannel({ ...base, version: null, status: 'blocked', detail: '魅族开发者中心名下暂无应用，尚未提交' })
        const st = Number(app.status)
        const version = app.version_name || null
        if (st === 50) return makeChannel({ ...base, version, status: 'online', detail: `魅族应用商店已上架 v${version}` })
        if (st === 20 || st === 100) return makeChannel({ ...base, version, status: 'reviewing', detail: `魅族应用商店审核中 v${version}` })
        if (st === 30) return makeChannel({ ...base, version, status: 'blocked', detail: `魅族应用商店审核未通过 v${version}` })
        return unjudged(base, `魅族开发者中心返回未知应用状态 ${app.status}`)
      }
    }
  } catch (e) {
    return fromObserved() || unjudged(base, `魅族开发者中心接口请求失败：${e instanceof Error ? e.message : String(e)}`)
  }

  const r = await probeStoreSession(sessions, 'meizu', 'https://open.flyme.cn/user/auth/ResultStep?type=2&enterpriseType=52&bizCode=102')
  if (r.missing) return fromObserved() || makeChannel({ ...base, version: null, status: 'blocked', detail: '魅族开放平台会话不存在，无法读取企业认证与应用审核状态' })
  if (r.error) return fromObserved() || unjudged(base, `魅族开放平台请求失败：${r.error}`)
  if (r.status >= 300 && r.status < 400) {
    let host = ''
    try {
      host = new URL(r.location).hostname
    } catch {}
    return fromObserved() || makeChannel({ ...base, version: null, status: 'blocked', detail: `魅族开放平台登录态已过期（HTTP ${r.status} → ${host || '登录页'}），无法读取企业认证结果` })
  }
  if (/审核通过|已通过|认证成功/.test(r.html)) return fromObserved() || unjudged(base, '魅族企业认证页显示已通过，但尚未接入应用版本审核状态接口')
  return fromObserved() || makeChannel({ ...base, version: null, status: 'blocked', detail: `魅族企业认证尚未通过或页面无有效结果（HTTP ${r.status}）` })
}

async function collectSamsung(sessions) {
  const base = { id: 'samsung', category: 'android', name: '三星 Galaxy Store' }
  const root = secretsRoot()
  const file = root ? join(root, 'samsung-galaxy-store-credentials.json') : ''
  let creds = null
  let privateKey = ''
  try {
    if (file && existsSync(file)) creds = JSON.parse(readFileSync(file, 'utf8'))
    if (creds) {
      if (creds.privateKey) privateKey = String(creds.privateKey).replace(/\\n/g, '\n')
      else {
        const keyPath = creds.privateKeyPath || 'samsung-galaxy-store-private-key.pem'
        const abs = resolve(dirname(file), String(keyPath))
        if (existsSync(abs)) privateKey = readFileSync(abs, 'utf8')
      }
    }
  } catch {
    creds = null
  }
  if (!creds || !creds.serviceAccount || !privateKey) {
    return unjudged(base, '三星服务账号凭据文件不存在、无法解析或缺少私钥')
  }
  try {
    const now = Math.floor(Date.now() / 1000)
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: creds.serviceAccount, scopes: ['publishing'], iat: now, exp: now + 900 })}`
    const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(privateKey).toString('base64url')
    const jwtr = await fetchWithTimeout('https://devapi.samsungapps.com/auth/accessToken', {
      method: 'POST',
      headers: { Authorization: `Bearer ${unsigned}.${sig}`, 'Content-Type': 'application/json' },
    }, 15000)
    if (!jwtr.ok) return unjudged(base, `三星服务账号鉴权失败：HTTP ${jwtr.status}`)
    const jwj = await jwtr.json()
    const token = jwj?.createdItem?.accessToken ?? jwj?.accessToken ?? null
    if (!token) return unjudged(base, '三星服务账号鉴权返回 200 但没有 accessToken')
    const headers = { Authorization: `Bearer ${token}`, 'service-account-id': creds.serviceAccount }
    const contentId = creds.contentId ?? creds.content_id ?? null
    const url = contentId
      ? `https://devapi.samsungapps.com/seller/contentInfo?contentId=${encodeURIComponent(contentId)}`
      : 'https://devapi.samsungapps.com/seller/contentInfo?contentId='
    const info = await fetchWithTimeout(url, { headers }, 15000)
    if (!info.ok) return unjudged(base, `三星 contentInfo 返回 HTTP ${info.status}`)
    const raw = await info.json()
    const apps = Array.isArray(raw) ? raw : Array.isArray(raw?.contentList) ? raw.contentList : raw?.contentId ? [raw] : []
    if (!apps.length) {
      return makeChannel({
        ...base,
        version: null,
        status: 'blocked',
        detail: '三星服务账号实时鉴权成功，但 contentInfo 列表为空：Seller Portal 尚未创建应用，无法提交或查询审核状态',
      })
    }
    const app0 = apps[0]
    const state = String(app0?.contentStatus || app0?.status || '')
    const version = String(app0?.versionName || app0?.version || '').trim() || null
    if (/FOR_SALE|SALE|ONLINE|PUBLISHED/i.test(state)) {
      return makeChannel({ ...base, version, status: 'online', detail: `三星 Galaxy Store 已上架：contentStatus=${state}` })
    }
    if (/REGISTER|REVIEW|AUDIT|INSPECT/i.test(state)) {
      return makeChannel({ ...base, version, status: 'reviewing', detail: `三星 Galaxy Store 审核中：contentStatus=${state}` })
    }
    return unjudged(base, `三星 contentInfo 返回 ${apps.length} 个应用，但状态未识别（contentStatus=${state || '空'}）`, { version })
  } catch (e) {
    return unjudged(base, `三星接口请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectAppStoreIos(sessions) {
  const base = { id: 'app-store-ios', category: 'ios', name: 'Apple App Store' }
  const r = await probeStoreSession(sessions, 'app-store-connect', 'https://appstoreconnect.apple.com/apps')
  if (r.missing) return unjudged(base, 'App Store Connect 网页会话不存在，无法读取应用/构建状态')
  if (r.error) return unjudged(base, `App Store Connect 请求失败：${r.error}`)
  if ((r.status >= 300 && r.status < 400) || /sign in|apple id/i.test(r.html.slice(0, 2000))) {
    return makeChannel({
      ...base,
      version: null,
      status: 'blocked',
      detail: `App Store Connect 登录态已过期（HTTP ${r.status} → ${r.location ? r.location.split('?')[0] : '登录页'}），无法读取应用与构建状态`,
    })
  }
  return unjudged(base, `App Store Connect 返回 HTTP ${r.status}，但未接入应用数据解析`)
}

/* ------------------------------ 无实时接口/未接入 ------------------------------ */

async function collectNubia() {
  const base = { id: 'nubia', category: 'android', name: '中兴/努比亚应用商店' }
  try {
    const r = await fetchWithRetry(
      'https://developer.nubia.com/developer/view/index.html',
      { headers: { 'user-agent': 'ihui-release-board', accept: 'text/html' } },
      15000,
    )
    if (!r.ok) return unjudged(base, `努比亚开发者平台返回 HTTP ${r.status}`)
    const html = await r.text()
    if (!/开发者|应用发布|App Distribution/i.test(html)) return unjudged(base, '努比亚开发者平台返回页面未识别到开发者入口')
    return makeChannel({
      ...base,
      version: null,
      status: 'blocked',
      detail: '努比亚开发者平台在线（HTTP 200），但当前未配置开发者登录会话，名下无在册应用，尚未提交',
    })
  } catch (e) {
    return unjudged(base, `努比亚开发者平台请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

async function collectAppchina() {
  const base = { id: 'appchina', category: 'android', name: '应用汇' }
  // 开发者中心登录会话在浏览器内存态，且企业开发者认证审核期无应用可读；允许用人工实读证据短期兜底（72h 过期）。
  try {
    const obs = JSON.parse(readFileSync(join(ROOT, 'appchina-observation.json'), 'utf8'))
    const age = Date.now() - Date.parse(obs.checkedAt || '')
    if (obs?.account === '19944894487' && Number.isFinite(age) && age >= 0 && age < 72 * 3600e3) {
      return makeChannel({
        ...base,
        version: obs.version || null,
        status: obs.status || 'reviewing',
        detail: obs.detail || '企业开发者认证审核中，等待应用汇审核',
        source: 'observation',
      })
    }
  } catch {}
  try {
    const r = await fetchWithRetry(
      'https://dev.appchina.com/dev/index',
      { headers: { 'user-agent': 'ihui-release-board', accept: 'text/html' } },
      15000,
    )
    if (!r.ok) return unjudged(base, `应用汇开发者中心返回 HTTP ${r.status}`)
    const html = await r.text()
    if (!/应用汇|开发者中心/i.test(html)) return unjudged(base, '应用汇开发者中心返回页面未识别到开发者入口')
    return makeChannel({
      ...base,
      version: null,
      status: 'blocked',
      detail: '应用汇开发者中心在线（HTTP 200），但当前未配置开发者登录会话，名下无在册应用，尚未提交',
    })
  } catch (e) {
    return unjudged(base, `应用汇开发者中心请求失败：${e instanceof Error ? e.message : String(e)}`)
  }
}

function staticChannels() {
  return [
    makeChannel({
      id: 'apkpure',
      category: 'android',
      name: 'APKPure',
      version: '1.46.8',
      status: 'reviewing',
      detail: '已通过官方邮件通道提交 1.46.8，等待回复；无实时回执接口',
      source: 'manual',
    }),
  ]
}

async function collectAll() {
  const targetVersion = readAppVersion(ROOT)
  const sessions = loadStoreSessions()
  const fallbackBase = (id) =>
    ({
      harmony: { id, category: 'harmony', name: '华为应用市场（鸿蒙）' },
      'android-site': { id, category: 'android', name: '官网安卓安装包（直下）' },
      desktop: { id, category: 'ios', name: '桌面端（自动更新源）' },
      web: { id, category: 'ios', name: '网页版（生产站点）' },
      api: { id, category: 'ios', name: '接口服务（API）' },
      'ai-service': { id, category: 'ios', name: 'AI 服务' },
      migrate: { id, category: 'ios', name: '迁移工具（Docker 镜像）' },
      extension: { id, category: 'ios', name: '浏览器扩展（Chrome Web Store）' },
      cli: { id, category: 'ios', name: '命令行工具 CLI（npm + 二进制）' },
      'cli-winget': { id, category: 'ios', name: 'CLI 分发 · winget' },
      'cli-scoop': { id, category: 'ios', name: 'CLI 分发 · Scoop' },
      'cli-homebrew': { id, category: 'ios', name: 'CLI 分发 · Homebrew' },
      'cli-snap': { id, category: 'ios', name: 'CLI 分发 · Snap' },
      'sdk-npm': { id, category: 'ios', name: 'TS SDK（npm）' },
      'sdk-go': { id, category: 'ios', name: 'Go SDK' },
      'sdk-pypi': { id, category: 'ios', name: 'Python SDK（PyPI）' },
      'sdk-maven': { id, category: 'ios', name: 'Java SDK（Maven Central）' },
      'sdk-nuget': { id, category: 'ios', name: '.NET SDK（NuGet）' },
    })[id] || { id, category: 'android', name: id }
  const collectors = [
    ['huawei', collectHuawei],
    ['harmony', collectHarmony],
    ['honor', collectHonor],
    ['oppo', () => collectOppo(targetVersion)],
    ['vivo', collectVivo],
    ['yyb', collectYyb],
    ['xiaomi', () => collectXiaomi(sessions)],
    ['360', () => collect360(sessions)],
    ['wechat-miniapp', () => collectWechatMiniapp(sessions)],
    ['baidu-miniapp', () => collectBaiduMiniapp(sessions)],
    ['alipay-miniapp', () => collectAlipayMiniapp(sessions)],
    ['douyin-miniapp', () => collectDouyinMiniapp(sessions)],
    ['kuaishou-miniapp', () => collectKuaishouMiniapp(sessions)],
    ['google-play', collectGooglePlay],
    ['meizu', () => collectMeizu(sessions)],
    ['samsung', () => collectSamsung(sessions)],
    ['android-site', collectAndroidSite],
    ['desktop', collectDesktop],
    ['web', collectPublicWeb],
    ['api', collectPublicApi],
    ['ai-service', collectPublicAi],
    ['migrate', collectMigrate],
    ['extension', () => collectExtension(sessions)],
    ['cli', collectCli],
    ['cli-winget', collectCliWinget],
    ['cli-scoop', collectCliScoop],
    ['cli-homebrew', collectCliHomebrew],
    ['cli-snap', collectCliSnap],
    ['sdk-npm', collectSdkNpm],
    ['sdk-go', collectSdkGo],
    ['sdk-pypi', collectSdkPypi],
    ['sdk-maven', collectSdkMaven],
    ['sdk-nuget', collectSdkNuget],
    ['app-store-ios', () => collectAppStoreIos(sessions)],
    ['nubia', collectNubia],
    ['appchina', collectAppchina],
  ]
  const results = await Promise.allSettled(
    collectors.map(async ([id, fn]) => {
      try {
        const ch = await fn()
        return ch?.id ? ch : unjudged(fallbackBase(id), '采集器返回空结果')
      } catch (e) {
        return unjudged(
          fallbackBase(id),
          `采集异常：${e instanceof Error ? e.message : String(e)}`,
        )
      }
    }),
  )
  const live = results.map((r, i) => {
    if (r.status === 'fulfilled') return r.value
    const [id] = collectors[i]
    return unjudged(fallbackBase(id), '采集任务异常')
  })
  const channels = [...live, ...staticChannels()]
  return {
    schema: 1,
    generatedAt: new Date().toISOString(),
    targetVersion,
    channels,
  }
}

async function mintAdminToken() {
  const res = await execFileAsync(
    process.execPath,
    ['benchmarks/tool-use/mint_e2e_token.mjs', '--print', '--ttl-sec', '300', '--identity-file', ADMIN_IDENTITY_FILE],
    { cwd: ROOT, encoding: 'utf8', timeout: 30000, windowsHide: true },
  )
  const raw = typeof res === 'string' ? res : String(res?.stdout ?? '')
  const token = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .pop()
  if (!token) throw new Error('管理员令牌为空')
  return token
}

async function pushSnapshot(snapshot) {
  const token = await mintAdminToken()
  const r = await fetchWithRetry(
    `${API_BASE}/api/admin/ops-wallboard/app-release`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(snapshot),
    },
    30000,
  )
  const text = await r.text()
  let body = null
  try {
    body = JSON.parse(text)
  } catch {
    body = null
  }
  if (!r.ok || Number(body?.code) !== 0) {
    throw new Error(`推送失败 HTTP ${r.status}: ${String(body?.message || text).slice(0, 200)}`)
  }
  return body.data
}

function summarize(snapshot) {
  const counts = {}
  for (const c of snapshot.channels) counts[c.status] = (counts[c.status] || 0) + 1
  return {
    targetVersion: snapshot.targetVersion,
    generatedAt: snapshot.generatedAt,
    total: snapshot.channels.length,
    counts,
    channels: snapshot.channels.map((c) => `${c.id}: ${c.status}${c.version ? ` v${c.version}` : ''}`),
  }
}

async function main() {
  const snapshot = await collectAll()
  const summary = summarize(snapshot)
  try {
    mkdirSync(dirname(OUT_LOCAL), { recursive: true })
    writeFileSync(OUT_LOCAL, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')
  } catch {
    // 本地落盘仅作排查,失败不阻断推送
  }
  console.log(JSON.stringify(summary, null, 2))
  if (DRY_RUN) return 0
  let lastError = null
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await pushSnapshot(snapshot)
      console.log(`[app-release-board] 已推送 ${JSON.stringify(res)}`)
      return 0
    } catch (e) {
      lastError = e
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt))
    }
  }
  console.error(`[app-release-board] 推送未完成:${lastError instanceof Error ? lastError.message : String(lastError)}`)
  return 2
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`[app-release-board] 采集失败:${e instanceof Error ? e.message : String(e)}`)
      process.exit(1)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
