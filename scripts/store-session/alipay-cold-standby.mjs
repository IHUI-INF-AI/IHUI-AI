#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 支付宝开放平台本机冷备保活（2026-12-31 立）。
 *
 * 生产服务器每 2 分钟做账号接口 + 两个 queryMenuTree 菜单心跳；本机作为第二台
 * 常在线机器只做冷备，不跟生产抢着续期：
 *   1. 生产健康时只读云端摘要并拉取最新 Cookie 快照（不调支付宝）；
 *   2. 生产 healthCheckedAt 超过 5 分钟不更新或 API 不可达时，本机才接手调用
 *      支付宝账号接口和两个菜单心跳，并把轮换后的 Cookie 保存在内存；
 *   3. 生产恢复后把最新快照推回云端，交还控制权（生产巡检会立即重新探活）；
 *   4. 本机关机时进程自然停止，生产主保活不受影响。
 *
 * 安全：不把 Cookie 写入磁盘、不打印 Cookie 或管理员令牌；只写状态摘要和日志。
 * 复用：Cookie 合并逻辑复用 tax-session-renewal.ts 的 mergeSetCookieHeaders。
 *
 * 用法：
 *   node scripts/store-session/alipay-cold-standby.mjs              # 常驻
 *   node scripts/store-session/alipay-cold-standby.mjs --once       # 只巡检一轮
 *   node scripts/store-session/alipay-cold-standby.mjs --self-test  # 离线自测
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { mergeSetCookieHeaders } from '../../apps/api/src/services/tax-session-renewal.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const API_BASE = (process.env.IHUI_API_BASE || 'https://www.aizhs.top').replace(/\/+$/, '')
const MINT_SCRIPT = path.join(ROOT, 'benchmarks', 'tool-use', 'mint_e2e_token.mjs')
const STATE_DIR = path.join(ROOT, '.ihui-agent', 'state')
const CONFIG_FILE = path.join(STATE_DIR, 'alipay-cold-standby.json')
const STATUS_FILE = path.join(STATE_DIR, 'alipay-cold-standby-status.json')
const LOG_FILE = path.join(STATE_DIR, 'alipay-cold-standby.log')
const LOCK_FILE = path.join(STATE_DIR, 'alipay-cold-standby.lock')

const POLL_INTERVAL_MS = 30_000
const STALE_MS = 5 * 60_000
const STANDBY_BEAT_MS = 120_000
const STANDBY_RETRY_MS = 30_000
const HANDOVER_GRACE_MS = 120_000
const TOKEN_TTL_SEC = 900
const TOKEN_REFRESH_MS = 7 * 60_000
const PROBE_TIMEOUT_MS = 15_000

const ALIPAY_HOST = 'developerportal.alipay.com'
const ALIPAY_PATH = '/account/getOpenAccount.json'
const ALIPAY_ACCOUNT_URL = 'https://developerportal.alipay.com/account/getOpenAccount.json'
const ALIPAY_MENU_TARGETS = [
  { host: 'openhome.alipay.com', path: '/queryMenuTree.json', menuKey: 'manage', charset: true },
  {
    host: 'open.alipay.com',
    path: '/queryMenuTree.json',
    menuKey: 'open.developer.apptab',
    charset: false,
  },
]
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2))
  fs.renameSync(tmp, file)
}

function rotateLogIfNeeded() {
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 2 * 1024 * 1024) {
      fs.renameSync(LOG_FILE, `${LOG_FILE}.1`)
    }
  } catch {
    // 日志轮转失败不阻断保活
  }
}

function writeLog(record) {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true })
    rotateLogIfNeeded()
    fs.appendFileSync(
      LOG_FILE,
      `${JSON.stringify({ ts: new Date().toISOString(), ...record })}\n`,
      'utf8',
    )
  } catch {
    // 日志失败不影响主流程
  }
}

function resolveIdentityFile() {
  const config = readJson(CONFIG_FILE)
  const candidates = [
    process.env.IHUI_ADMIN_IDENTITY_FILE,
    config?.identityFile,
  ].filter((v) => typeof v === 'string' && v.trim())
  for (const file of candidates) {
    if (fs.existsSync(file)) return file
  }
  return null
}

let cachedToken = ''
let cachedTokenAt = 0

function getToken(force = false) {
  const now = Date.now()
  if (!force && cachedToken && now - cachedTokenAt < TOKEN_REFRESH_MS) return cachedToken
  const identityFile = resolveIdentityFile()
  if (!identityFile) throw new Error('未找到管理员身份文件，请配置 .ihui-agent/state/alipay-cold-standby.json')
  const out = execFileSync(
    process.execPath,
    [MINT_SCRIPT, '--print', '--ttl-sec', String(TOKEN_TTL_SEC), '--identity-file', identityFile],
    { encoding: 'utf8', windowsHide: true, timeout: 30_000 },
  )
  const lines = out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  const token = lines[lines.length - 1] ?? ''
  if (!token || token.includes(' ') || token.length < 20) throw new Error('管理员令牌签发失败')
  cachedToken = token
  cachedTokenAt = now
  return token
}

async function apiRequest(pathname, options = {}) {
  const { method = 'GET', body, timeoutMs = 20_000, retryAuth = true } = options
  const res = await fetch(`${API_BASE}${pathname}`, {
    method,
    headers: {
      Authorization: `Bearer ${getToken()}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  })
  if ((res.status === 401 || res.status === 403) && retryAuth) {
    cachedToken = ''
    return apiRequest(pathname, { ...options, retryAuth: false })
  }
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('接口返回非 JSON')
  }
}

function normalizeDomain(value) {
  return String(value ?? '')
    .trim()
    .replace(/^\./, '')
    .toLowerCase()
}

/** 与生产 buildStoreCookieHeader 相同的 RFC 6265 域/路径/过期筛选与排序。 */
function buildCookieHeader(cookies, host, requestPath = '/', nowSec = Math.floor(Date.now() / 1000)) {
  const h = host.trim().toLowerCase()
  const matched = (cookies ?? [])
    .filter((c) => {
      if (!c || !c.name || typeof c.value !== 'string') return false
      if (!/^[\x20-\xff]+$/.test(c.name) || !/^[\x20-\xff]*$/.test(c.value)) return false
      if (typeof c.expires === 'number' && c.expires > 0 && c.expires <= nowSec) return false
      const d = normalizeDomain(c.domain)
      if (!d) return false
      const domainOk = c.hostOnly || c.name.startsWith('__Host-') ? h === d : h === d || h.endsWith(`.${d}`)
      if (!domainOk) return false
      const p = c.path || '/'
      if (p === '/') return true
      if (requestPath === p) return true
      return requestPath.startsWith(p.endsWith('/') ? p : `${p}/`)
    })
    .sort((a, b) => (b.path || '/').length - (a.path || '/').length || a.name.localeCompare(b.name))
  return matched.map((c) => `${c.name}=${c.value}`).join('; ')
}

function readSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie()
  const single = headers.get('set-cookie')
  return single ? [single] : []
}

/** 与生产 mergeStoreCookies 相同的 hostOnly 归一化，复用现有纯函数合并 Set-Cookie。 */
function mergeStoreCookies(cookies, setCookies, host, requestPath, nowSec) {
  if (setCookies.length === 0) return { cookies, changed: false }
  const index = requestPath.lastIndexOf('/')
  const defaultPath = index > 0 ? requestPath.slice(0, index) : '/'
  const prepared = cookies.map((c) =>
    c.hostOnly || c.name.startsWith('__Host-') ? { ...c, domain: host, hostOnly: true } : c,
  )
  const merged = mergeSetCookieHeaders(prepared, setCookies, { host, defaultPath, nowSec })
  let normalizedChanged = false
  const normalizedCookies = merged.cookies.map((cookie) => {
    if (cookie.hostOnly !== true) return cookie
    const d = normalizeDomain(cookie.domain)
    if (!d || d === host) return cookie
    normalizedChanged = true
    if (host === d || host.endsWith(`.${d}`)) return { ...cookie, hostOnly: false }
    return { ...cookie, domain: host, hostOnly: true }
  })
  return { cookies: normalizedCookies, changed: merged.changed || normalizedChanged }
}

async function callAlipayAccount(snapshot, fetchImpl = fetch) {
  const nowSec = Math.floor(Date.now() / 1000)
  try {
    const res = await fetchImpl(ALIPAY_ACCOUNT_URL, {
      method: 'GET',
      headers: {
        Cookie: buildCookieHeader(snapshot.cookies ?? [], ALIPAY_HOST, ALIPAY_PATH, nowSec),
        'User-Agent': BROWSER_UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: 'https://open.alipay.com/develop/manage',
        Origin: 'https://open.alipay.com',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    const text = await res.text()
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      readSetCookieHeaders(res.headers),
      ALIPAY_HOST,
      ALIPAY_PATH,
      nowSec,
    )
    const base = { cookies: merged.cookies, changed: merged.changed }
    if (res.status >= 300 && res.status < 400) {
      return { ...base, state: 'expired', detail: `HTTP ${res.status}` }
    }
    if (res.status === 401 || res.status === 403) {
      return { ...base, state: 'expired', detail: `HTTP ${res.status}` }
    }
    if (res.status < 200 || res.status >= 300) {
      return { ...base, state: 'transient', detail: `HTTP ${res.status}` }
    }
    let body = {}
    try {
      body = JSON.parse(text)
    } catch {
      return { ...base, state: 'transient', detail: '返回非 JSON' }
    }
    const stat = String(body.stat ?? '')
    const data = body.data ?? {}
    if (stat === 'ok' && typeof data.oid === 'string' && data.oid.length > 0) {
      return { ...base, state: 'alive', detail: 'stat=ok' }
    }
    if (stat === 'fail' || stat === 'deny') {
      return {
        ...base,
        state: 'expired',
        detail: `${stat === 'deny' ? 'stat=deny' : 'stat=fail'} ${String(body.msg ?? '')}`.trim().slice(0, 200),
      }
    }
    return { ...base, state: 'transient', detail: '账号接口返回无法判定' }
  } catch (error) {
    return {
      state: 'transient',
      detail: `请求失败：${String(error?.message ?? error).slice(0, 120)}`,
      cookies: snapshot.cookies ?? [],
      changed: false,
    }
  }
}

async function touchAlipayMenu(snapshot, cookies, fetchImpl = fetch) {
  const nowSec = Math.floor(Date.now() / 1000)
  let current = cookies
  let changed = false
  let ok = false
  for (const target of ALIPAY_MENU_TARGETS) {
    const ctoken =
      current.find((c) => {
        const d = normalizeDomain(c.domain)
        return c.name === 'ctoken' && (d === 'alipay.com' || d.endsWith('.alipay.com'))
      })?.value ?? ''
    const query = target.charset
      ? `menuKey=${encodeURIComponent(target.menuKey)}&_output_charset=utf-8&ctoken=${encodeURIComponent(ctoken)}`
      : `ctoken=${encodeURIComponent(ctoken)}&menuKey=${encodeURIComponent(target.menuKey)}`
    const url = `https://${target.host}${target.path}?${query}`
    try {
      const res = await fetchImpl(url, {
        method: 'GET',
        headers: {
          Cookie: buildCookieHeader(current, target.host, target.path, nowSec),
          'User-Agent': BROWSER_UA,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9',
          Referer: 'https://open.alipay.com/develop/manage',
          Origin: 'https://open.alipay.com',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      })
      const text = await res.text()
      const merged = mergeStoreCookies(
        current,
        readSetCookieHeaders(res.headers),
        target.host,
        target.path,
        nowSec,
      )
      current = merged.cookies
      changed = changed || merged.changed
      try {
        const body = JSON.parse(text)
        if (String(body.stat ?? '') === 'ok') ok = true
      } catch {
        // 单个菜单心跳返回非 JSON 不阻断另一个心跳
      }
    } catch {
      // 网络抖动下一轮再试
    }
  }
  return { ok, cookies: current, changed, detail: ok ? 'menu=ok' : 'menu=unavailable' }
}

async function heartbeatOnce(snapshot, fetchImpl = fetch) {
  const call = await callAlipayAccount(snapshot, fetchImpl)
  if (call.state !== 'alive') {
    return {
      ok: false,
      state: call.state,
      detail: call.detail,
      cookies: call.cookies,
      changed: call.changed,
    }
  }
  const touch = await touchAlipayMenu(snapshot, call.cookies, fetchImpl)
  return {
    ok: true,
    state: 'alive',
    detail: `${call.detail} ${touch.detail}`,
    cookies: touch.cookies,
    changed: call.changed || touch.changed,
  }
}

async function selfTest() {
  const snapshot = {
    version: 1,
    savedAt: 1798650412,
    cookies: [
      { name: 'ctoken', value: 'ct-token', domain: '.alipay.com', path: '/' },
      { name: 'JSESSIONID', value: 'home-old', domain: 'developerportal.alipay.com', path: '/', hostOnly: true },
    ],
  }
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    const u = new URL(url)
    if (u.hostname === 'developerportal.alipay.com') {
      return new Response(JSON.stringify({ stat: 'ok', data: { oid: 'mock' } }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'JSESSIONID=acc-new; Path=/; Domain=developerportal.alipay.com; Secure; HttpOnly',
        },
      })
    }
    if (u.hostname === 'openhome.alipay.com') {
      return new Response(JSON.stringify({ stat: 'ok' }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'JSESSIONID=home-new; Path=/; Domain=openhome.alipay.com; Secure; HttpOnly',
        },
      })
    }
    return new Response(JSON.stringify({ stat: 'ok' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  const result = await heartbeatOnce(snapshot, fetchImpl)
  const homeCookie = result.cookies.find(
    (c) => c.name === 'JSESSIONID' && c.domain === 'openhome.alipay.com',
  )
  if (
    !result.ok ||
    !calls.some((u) => u.startsWith('https://developerportal.alipay.com/account/getOpenAccount.json')) ||
    !calls.some((u) => u.startsWith('https://openhome.alipay.com/queryMenuTree.json')) ||
    !calls.some((u) => u.startsWith('https://open.alipay.com/queryMenuTree.json')) ||
    homeCookie?.value !== 'home-new'
  ) {
    throw new Error('自测失败：心跳链路或轮换 Cookie 合并不正确')
  }
  console.log(JSON.stringify({ ok: true, calls: calls.length, detail: result.detail }))
}

let latestSnapshot = null
let lastFreshCloudAt = 0
let cloudSummary = null
let standbyActive = false
let lastStandbyBeatAt = 0
let standbyNextBeatAt = 0
let lastPullAt = 0
let lastPushAttemptAt = 0
let handoverGraceUntil = 0
let lastLoggedState = ''
let lastCycleAt = 0
let lastError = null
let stopped = false

function updateStatus(extra = {}) {
  writeJsonAtomic(STATUS_FILE, {
    updatedAt: new Date().toISOString(),
    mode: standbyActive ? 'standby' : 'observer',
    cloudHealth: cloudSummary?.healthStatus ?? null,
    cloudCheckedAt: cloudSummary?.healthCheckedAt ?? null,
    lastFreshCloudAt: lastFreshCloudAt ? new Date(lastFreshCloudAt).toISOString() : null,
    hasSnapshot: Boolean(latestSnapshot),
    snapshotCookieCount: latestSnapshot?.cookies?.length ?? 0,
    lastPullAt: lastPullAt ? new Date(lastPullAt).toISOString() : null,
    lastStandbyBeatAt: lastStandbyBeatAt ? new Date(lastStandbyBeatAt).toISOString() : null,
    lastPushAttemptAt: lastPushAttemptAt ? new Date(lastPushAttemptAt).toISOString() : null,
    lastError,
    ...extra,
  })
}

function logTransition(force, record) {
  const key = JSON.stringify(record)
  if (!force && key === lastLoggedState) return
  lastLoggedState = key
  writeLog(record)
}

async function pollCloud(now) {
  const response = await apiRequest('/api/admin/store-session/', { method: 'GET' })
  const list = Array.isArray(response?.data) ? response.data : []
  const alipay = list.find((item) => item?.providerCode === 'alipay-open') ?? null
  cloudSummary = alipay
  const checkedMs = alipay?.healthCheckedAt ? Date.parse(alipay.healthCheckedAt) : NaN
  const cloudFresh = Number.isFinite(checkedMs) && now - checkedMs <= STALE_MS
  if (cloudFresh) lastFreshCloudAt = now

  // 冷备接手期间不要拉云端旧快照，避免把本机续出来的新 Cookie 覆盖回旧值。
  if (!standbyActive && latestSnapshot === null && alipay) {
    await pullSnapshot()
  } else if (!standbyActive && cloudFresh && now - lastPullAt >= POLL_INTERVAL_MS) {
    await pullSnapshot()
  }
  return cloudFresh
}

async function pullSnapshot() {
  const response = await apiRequest('/api/admin/store-session/pull', {
    method: 'POST',
    body: { providerCode: 'alipay-open' },
  })
  const snapshot = response?.data?.snapshot
  if (!snapshot || !Array.isArray(snapshot.cookies) || snapshot.cookies.length === 0) {
    throw new Error('云端快照为空')
  }
  latestSnapshot = {
    version: snapshot.version ?? 1,
    cookies: snapshot.cookies.map((c) => ({ ...c })),
    savedAt: snapshot.savedAt,
    renewedAt: snapshot.renewedAt,
  }
  lastPullAt = Date.now()
}

async function pushSnapshot() {
  if (!latestSnapshot) return false
  lastPushAttemptAt = Date.now()
  await apiRequest('/api/admin/store-session/push', {
    method: 'POST',
    body: {
      providerCode: 'alipay-open',
      cookies: latestSnapshot.cookies,
      savedAt: latestSnapshot.savedAt,
    },
  })
  return true
}

async function enterStandby(now, reason) {
  standbyActive = true
  lastStandbyBeatAt = 0
  standbyNextBeatAt = 0
  writeLog({
    event: 'standby_enter',
    reason,
    cloudHealth: cloudSummary?.healthStatus ?? null,
    cloudCheckedAt: cloudSummary?.healthCheckedAt ?? null,
    cookieCount: latestSnapshot?.cookies?.length ?? 0,
  })
}

async function runStandbyBeat(now) {
  if (!latestSnapshot) return
  lastStandbyBeatAt = now
  const result = await heartbeatOnce(latestSnapshot)
  latestSnapshot = {
    ...latestSnapshot,
    cookies: result.cookies,
    renewedAt: Math.floor(now / 1000),
  }
  if (result.ok) {
    standbyNextBeatAt = now + STANDBY_BEAT_MS
    writeLog({
      event: 'standby_beat',
      ok: true,
      detail: result.detail,
      changed: result.changed,
      cookieCount: latestSnapshot.cookies.length,
    })
  } else {
    standbyNextBeatAt = now + (result.state === 'expired' ? STANDBY_BEAT_MS : STANDBY_RETRY_MS)
    writeLog({
      event: 'standby_beat',
      ok: false,
      state: result.state,
      detail: result.detail,
    })
  }

  // 云端 API 一旦可达就把最新快照回写，交还生产调度；失败下轮继续试。
  try {
    await pushSnapshot()
    standbyActive = false
    handoverGraceUntil = now + HANDOVER_GRACE_MS
    writeLog({ event: 'standby_handover', ok: true, cookieCount: latestSnapshot.cookies.length })
  } catch (error) {
    writeLog({
      event: 'standby_push_failed',
      message: String(error?.message ?? error).slice(0, 160),
    })
  }
}

async function cycle() {
  const now = Date.now()
  lastCycleAt = now

  if (standbyActive) {
    // 刚接手必须先完成一次本机心跳，不能拿停机前的旧快照直接交还。
    if (lastStandbyBeatAt === 0 || now >= standbyNextBeatAt) {
      await runStandbyBeat(now)
      return
    }
    // 本机心跳后生产恢复：回写最新快照交还控制权。
    if (now - lastPushAttemptAt >= POLL_INTERVAL_MS) {
      try {
        await pushSnapshot()
        standbyActive = false
        handoverGraceUntil = now + HANDOVER_GRACE_MS
        writeLog({ event: 'standby_handover', ok: true, cookieCount: latestSnapshot?.cookies?.length ?? 0 })
      } catch (error) {
        lastError = `push: ${String(error?.message ?? error).slice(0, 160)}`
      }
    }
    updateStatus()
    return
  }

  try {
    const cloudFresh = await pollCloud(now)
    lastError = null
    if (!cloudFresh && now >= handoverGraceUntil && latestSnapshot) {
      const staleFor = lastFreshCloudAt ? now - lastFreshCloudAt : STALE_MS
      if (staleFor >= STALE_MS) {
        await enterStandby(now, 'production_stale')
        await runStandbyBeat(now)
      }
    }
    updateStatus()
    logTransition(false, {
      event: 'observe',
      cloudHealth: cloudSummary?.healthStatus ?? null,
      cloudCheckedAt: cloudSummary?.healthCheckedAt ?? null,
      fresh: cloudFresh,
      standby: standbyActive,
      cookieCount: latestSnapshot?.cookies?.length ?? 0,
    })
  } catch (error) {
    // API 失败不立刻接手，等超过 5 分钟没看到新鲜巡检才接管，避免网络瞬时抖动双打。
    lastError = `poll: ${String(error?.message ?? error).slice(0, 160)}`
    if (latestSnapshot && now >= handoverGraceUntil) {
      const staleFor = lastFreshCloudAt ? now - lastFreshCloudAt : STALE_MS
      if (staleFor >= STALE_MS) {
        await enterStandby(now, 'cloud_unreachable_or_stale')
      }
    }
    updateStatus()
    if (standbyActive && now >= standbyNextBeatAt) {
      await runStandbyBeat(now)
    } else {
      logTransition(false, {
        event: 'poll_error',
        message: lastError,
        cloudHealth: cloudSummary?.healthStatus ?? null,
        cloudCheckedAt: cloudSummary?.healthCheckedAt ?? null,
        freshMsAgo: lastFreshCloudAt ? now - lastFreshCloudAt : null,
        standby: standbyActive,
      })
    }
    updateStatus()
  }
}

function acquireLock() {
  fs.mkdirSync(STATE_DIR, { recursive: true })
  try {
    const existing = readJson(LOCK_FILE)
    if (existing?.pid && existing.pid !== process.pid) {
      try {
        process.kill(existing.pid, 0)
        return false
      } catch {
        // 旧进程已退出，回收锁
      }
    }
  } catch {
    // 锁文件损坏则覆盖
  }
  writeJsonAtomic(LOCK_FILE, { pid: process.pid, startedAt: new Date().toISOString() })
  return true
}

function releaseLock() {
  try {
    const existing = readJson(LOCK_FILE)
    if (existing?.pid === process.pid) fs.unlinkSync(LOCK_FILE)
  } catch {
    // 忽略
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    await selfTest()
    return
  }
  if (!acquireLock()) {
    console.log('已有冷备实例在运行，退出')
    return
  }
  const cleanup = () => {
    stopped = true
    releaseLock()
  }
  process.on('SIGINT', () => {
    cleanup()
    process.exit(0)
  })
  process.on('SIGTERM', () => {
    cleanup()
    process.exit(0)
  })
  process.on('exit', releaseLock)
  writeLog({ event: 'start', pid: process.pid, apiBase: API_BASE })

  if (argv.includes('--once')) {
    const monitorOnly = argv.includes('--monitor-only')
    try {
      const now = Date.now()
      const fresh = await pollCloud(now)
      updateStatus({ mode: 'observer', monitorOnly })
      writeLog({
        event: 'once',
        cloudHealth: cloudSummary?.healthStatus ?? null,
        cloudCheckedAt: cloudSummary?.healthCheckedAt ?? null,
        fresh,
        cookieCount: latestSnapshot?.cookies?.length ?? 0,
        monitorOnly,
      })
    } catch (error) {
      lastError = String(error?.message ?? error)
      updateStatus({ mode: 'observer', monitorOnly })
      writeLog({ event: 'once_error', message: lastError })
      process.exitCode = 1
    } finally {
      releaseLock()
    }
    return
  }

  while (!stopped) {
    await cycle()
    await sleep(POLL_INTERVAL_MS)
  }
}

main().catch((error) => {
  writeLog({ event: 'fatal', message: String(error?.stack ?? error).slice(0, 2000) })
  releaseLock()
  process.exit(1)
})
