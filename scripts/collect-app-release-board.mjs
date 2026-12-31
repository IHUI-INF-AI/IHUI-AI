#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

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
import { promisify } from 'node:util'
import { readAppVersion, versionToCode } from './app-version-code.mjs'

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

async function fetchWithTimeout(url, opts = {}, timeoutMs = 25000) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeoutMs)
  try {
    return await fetch(url, { ...opts, signal: ac.signal })
  } finally {
    clearTimeout(timer)
  }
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

const HUAWEI_RELEASE_STATE = {
  4: ['reviewing', '审核中'],
  7: ['not_submitted', '草稿待提交'],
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
  const mapped = HUAWEI_RELEASE_STATE[Number(state)]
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
  const candidates = [...new Set([targetCode, '104302000'].filter(Boolean))]
  let lastDetail = ''
  for (const code of candidates) {
    const r = await runScriptJson(
      'scripts/submit-store-oppo.mjs',
      ['--phase', 'status', '--execute', '--json'],
      { STORE_PACKAGE_NAME: 'zh.ai.sq', STORE_VERSION_CODE: code },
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
      lastDetail = auditName ? `版本 ${code} 返回「${auditName}」` : `版本 ${code} 无应用记录`
      continue
    }
    const status = /审核中|审核/.test(auditName)
      ? 'reviewing'
      : /已发布|上线|通过/.test(auditName)
        ? 'online'
        : /驳回|拒绝|未通过/.test(auditName) || d.refuse_reason
          ? 'rejected'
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

async function collectXiaomi() {
  const base = { id: 'xiaomi', category: 'android', name: '小米应用商店' }
  const r = await runScriptJson('scripts/submit-store-xiaomi.mjs', ['--phase', 'status', '--execute', '--json'])
  const s = stepOf(r.json)
  if (!s) return unjudged(base, `小米状态接口无有效返回${r.error ? `：${r.error}` : ''}`)
  if (s.status !== 'found') {
    return unjudged(base, `小米状态未判定：${String(s.detail || s.verdict || '无详情').slice(0, 180)}`)
  }
  return unjudged(base, `小米接口返回 result=0（查询成功）但未返回版本/审核字段，无法判定审核状态`)
}

/* -------------------------------- 小程序平台 -------------------------------- */

function parseWechatState(html) {
  const parseBasic = (key) => {
    const m = html.match(new RegExp(`"${key}":\\{"basic_info":(\\{[^{}]*\\})`))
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
  try {
    if (existsSync(tmpCookies)) cookies = JSON.parse(readFileSync(tmpCookies, 'utf8'))
  } catch {
    cookies = []
  }
  if (!cookies.length) cookies = sessions?.['wechat-mp']?.cookies || []
  try {
    if (existsSync(tmpToken)) token = readFileSync(tmpToken, 'utf8').trim()
  } catch {
    token = ''
  }
  if (!cookies.length) return unjudged(base, '微信小程序网页会话不存在，无法读取审核状态')
  try {
    let result = null
    if (token) result = await fetchWechatAudit(cookies, token)
    if (!token || result?.expired) {
      try {
        const refreshed = await refreshWechatSession(cookies)
        if (refreshed.token) {
          cookies = refreshed.cookies
          token = refreshed.token
          persistWechatSession(cookies, token)
          result = await fetchWechatAudit(cookies, token)
        }
      } catch {
        // 刷新失败沿用旧 token 的结果，下面按会话失效返回
      }
    }
    if (!result) return unjudged(base, '微信公众平台 token 缺失（会话文件需重新登录刷新）')
    if (result.expired) return unjudged(base, `微信公众平台会话失效（HTTP ${result.r.status}）`)
    const { experience, online } = parseWechatState(result.html)
    const exp = experience || online
    if (!exp?.version) return unjudged(base, '微信审核页未解析到版本信息')
    const version = String(exp.version)
    const auditStatus = Number(exp.audit_status || 0)
    const status = Number(exp.status || 0)
    const failReason = String(exp.fail_reason || '').trim()
    if (failReason || auditStatus === 2) {
      return makeChannel({
        ...base,
        version,
        status: 'rejected',
        detail: `微信小程序 ${version} 审核未通过${failReason ? `：${failReason.slice(0, 150)}` : ''}`,
      })
    }
    if (auditStatus >= 1 || (status === 2 && exp.audit_id)) {
      return makeChannel({
        ...base,
        version,
        status: 'reviewing',
        detail: `微信小程序 ${version} 审核中${exp.audit_id ? ` · audit_id=${exp.audit_id}` : ''}`,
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

/* ------------------------------ 无实时接口/未接入 ------------------------------ */

function staticChannels() {
  return [
    makeChannel({
      id: 'baidu-miniapp',
      category: 'miniapp',
      name: '百度智能小程序',
      version: null,
      status: 'blocked',
      detail: '百度智能小程序个人主体限制，未提交；如需上架需企业主体重新接入',
      source: 'manual',
    }),
    makeChannel({
      id: '360',
      category: 'android',
      name: '360 手机助手',
      version: '1.46.8',
      status: 'unknown',
      detail: '网页控制台上传记录：1.46.8 已上传待审；暂无实时状态查询接口，未判定当前审核结果',
      source: 'manual',
    }),
    makeChannel({
      id: 'meizu',
      category: 'android',
      name: '魅族应用商店',
      version: null,
      status: 'blocked',
      detail: '缺少魅族开放平台 clientId/secret，尚未提交',
      source: 'manual',
    }),
    makeChannel({
      id: 'samsung',
      category: 'android',
      name: '三星 Galaxy Store',
      version: null,
      status: 'blocked',
      detail: '三星开发者后台登录态过期，尚未提交',
      source: 'manual',
    }),
    makeChannel({
      id: 'google-play',
      category: 'android',
      name: 'Google Play',
      version: null,
      status: 'blocked',
      detail: 'Google Play 服务账号返回 403，尚未提交',
      source: 'manual',
    }),
    makeChannel({
      id: 'apkpure',
      category: 'android',
      name: 'APKPure',
      version: '1.46.8',
      status: 'reviewing',
      detail: '已通过官方邮件通道提交 1.46.8，等待回复；无实时回执接口',
      source: 'manual',
    }),
    makeChannel({
      id: 'app-store-ios',
      category: 'ios',
      name: 'Apple App Store',
      version: null,
      status: 'blocked',
      detail: '未配置苹果开发者凭据，尚未提交 iOS 版本',
      source: 'manual',
    }),
  ]
}

async function collectAll() {
  const targetVersion = readAppVersion(ROOT)
  const sessions = loadStoreSessions()
  const collectors = [
    ['huawei', collectHuawei],
    ['honor', collectHonor],
    ['oppo', () => collectOppo(targetVersion)],
    ['vivo', collectVivo],
    ['yyb', collectYyb],
    ['xiaomi', collectXiaomi],
    ['wechat-miniapp', () => collectWechatMiniapp(sessions)],
    ['alipay-miniapp', () => collectAlipayMiniapp(sessions)],
    ['douyin-miniapp', () => collectDouyinMiniapp(sessions)],
    ['kuaishou-miniapp', () => collectKuaishouMiniapp(sessions)],
  ]
  const results = await Promise.allSettled(
    collectors.map(async ([id, fn]) => {
      try {
        const ch = await fn()
        return ch?.id ? ch : unjudged({ id, category: 'android', name: id }, '采集器返回空结果')
      } catch (e) {
        return unjudged(
          { id, category: 'android', name: id },
          `采集异常：${e instanceof Error ? e.message : String(e)}`,
        )
      }
    }),
  )
  const live = results.map((r, i) => {
    if (r.status === 'fulfilled') return r.value
    const [id] = collectors[i]
    return unjudged({ id, category: 'android', name: id }, '采集任务异常')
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
  const r = await fetchWithTimeout(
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
