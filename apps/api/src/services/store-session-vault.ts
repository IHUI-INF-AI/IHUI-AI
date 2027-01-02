// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 应用上架平台（店铺）会话云端托管与 HTTP 保活（2026-12-26 立）。
 *
 * 立因：19 个开发者后台此前靠桌面端常驻隐藏 WebView 保活，占内存且离开这台电脑就断；
 * 改为复用 `ai_relay_account_pool` 的店铺账号行加密保存会话快照，服务端按平台轻量
 * HTTP 接口定时续期并合并 Set-Cookie，桌面端只在首次登录/扫码/验证码时打开真实页面。
 *
 * 存储：仍用 `cookies_enc`（AES-256-GCM，字段级加密）承载完整会话快照 JSON：
 * `{ cookies, localStorage, sessionStorage, keepaliveRequest, savedAt, renewedAt }`；
 * 健康字段复用既有 `healthStatus / healthCheckedAt / lastRefreshAt / lastErrorMessage`，
 * 不新增数据库列、不碰号池调度字段（这些行仍保持 `tempUnschedulable=true`）。
 *
 * 安全出口：对外摘要/接口响应永不含 Cookie 值、localStorage 值或自定义请求头值；
 * 仅 `/pull` 给已鉴权桌面端返回原始快照，并显式跳过全局响应脱敏。
 */

import { and, asc, eq, inArray, isNotNull, isNull, lt, ne, or } from 'drizzle-orm'

import { aiRelayAccountPool } from '@ihui/database'
import { pushAlert } from './alert-notification-service.js'
import {
  STORE_PLATFORMS,
  storePlatformOf,
  type StorePlatform,
} from '@ihui/shared/constants/store-platforms'

import { db } from '../db/index.js'
import { decryptField, encryptField } from '../utils/crypto.js'
import { createStoreAccount } from './relay-store-accounts.js'
import { mergeSetCookieHeaders, type TaxCookie } from './tax-session-renewal.js'
import { fetchWithChromeFingerprint } from './store-session-stealth-probe.js'

/** 店铺会话 Cookie：字段与桌面端 `store-sessions.json` 对齐，可原样复用税局 Cookie 合并器。 */
export interface StoreCookie extends TaxCookie {
  sameSite?: string
  session?: boolean
  hostOnly?: boolean
}

export interface StoreKeepaliveRequest {
  method?: string
  url?: string
  headers?: Record<string, string> | Array<[string, string]>
}

export interface StoreSessionSnapshot {
  version?: number
  cookies: StoreCookie[]
  localStorage?: Record<string, string>
  sessionStorage?: Record<string, string>
  keepaliveRequest?: StoreKeepaliveRequest
  savedAt?: number | string
  renewedAt?: number
}

export interface StoreSessionSummary {
  providerCode: string
  label: string
  healthStatus: string
  healthCheckedAt: string | null
  lastRefreshAt: string | null
  lastErrorMessage: string | null
  cookieCount: number
  savedAt: number | null
  canKeepalive: boolean
  keepaliveUrl: string | null
}

export type StoreProbeState = 'alive' | 'expired' | 'transient' | 'unconfigured'

export interface StoreProbeResult {
  state: StoreProbeState
  status: number
  url: string
  host: string
  message: string
  cookiesChanged: boolean
  cookies: StoreCookie[]
}

export interface StoreProbeDeps {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  nowSec?: number
}

const STORE_CODES = STORE_PLATFORMS.map((p) => p.providerCode)
const DEFAULT_PROBE_TIMEOUT_MS = 12_000
const DEFAULT_KEEPALIVE_INTERVAL_MS = 10 * 60_000
// 支付宝开放平台服务端空转约 10 分钟即可能失效：实测 10 分钟巡检间隔会在下一轮前
// 掉线（16:47 健康 → 16:58 deny），而 2 分钟菜单心跳可长期保持，故单独收紧到 2 分钟。
const ALIPAY_KEEPALIVE_INTERVAL_MS = 2 * 60_000
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const LOGIN_PATH_RE =
  /(accounts\.google\.com|auth\.alipay\.com|account\.xiaomi\.com|id\.vivo\.com\.cn|hnid-|id1\.cloud\.huawei\.com|passport\.baidu\.com|passport\.kuaishou\.com|passport\.tencent\.com|ptlogin2\.|login\.taobao\.com|account\.apple\.com|appleid\.apple\.com|\/login|login_page|loginauth|\/signin|sign_in|\/register|cas\/portal|service\/login|oauth\/login|oauth2\/login|\/p\/login|devconsole\/register)/i
const LOGIN_BODY_MARKERS = [
  '扫码登录',
  '请登录',
  '账号登录',
  'loginForm',
  'login-form',
  'passport-login',
]
// 反爬/人机校验页（Cloudflare 等）拿到 403 不代表会话失效，只代表这台探针被挡在门外。
const BOT_CHALLENGE_BODY_MARKERS = [
  'Just a moment',
  'cf-browser-verification',
  'challenge-platform',
  'cf_chl_opt',
  'Attention Required! | Cloudflare',
  '_Incapsula_Resource',
]
// 平台常见“HTTP 200 但业务层已掉线”的 JSON 特征：网关/接口不抛 401，只在 body 里回业务码。
const JSON_AUTH_FAILURE_PATTERNS = [
  /"error"\s*:\s*"forbidden"/i,
  /"code"\s*:\s*"?(?:BE000401|401|403)"?\b/i,
  /"errno"\s*:\s*(?:401|403|800003|800029)\b/i,
  /"msg"\s*:\s*"无权限"/,
  /"(?:msg|message)"\s*:\s*"[^"]*(?:登录状态失效|登录已经超过有效期|请重新登录|未登录|无权限)/i,
]
const FORBIDDEN_HEADER_NAMES = new Set([
  'cookie',
  'host',
  'content-length',
  'connection',
  'transfer-encoding',
  'upgrade',
  'origin',
  'referer',
  'user-agent',
  'accept-encoding',
  'accept-language',
  'priority',
])

function normalizeDomain(value: string | undefined): string {
  return (value ?? '').trim().replace(/^\./, '').toLowerCase()
}

function normalizeCookieDomainForMerge(cookie: StoreCookie, host: string): StoreCookie {
  if (cookie.hostOnly || cookie.name.startsWith('__Host-')) {
    return { ...cookie, domain: host, hostOnly: true }
  }
  return cookie
}

/** 依据 RFC 6265 的域/路径/过期规则拼 Cookie 请求头；请求时绝不带上别的域或已过期的票。 */
export function buildStoreCookieHeader(
  cookies: StoreCookie[],
  host: string,
  path = '/',
  nowSec = Math.floor(Date.now() / 1000),
  /**
   * 应用宝实测：它的 open 平台票据（ovb_open_access_token、xy-flow-id 等）到期后服务端仍认，
   * 而按 RFC 剔除过期项后反而回 `code:-7 request auth fail`。这一家探活必须照浏览器原样把
   * 种子里的 Cookie 全部带上，所以给它一个显式的"不过滤过期"开关，别的地域维持 RFC 语义。
   */
  includeExpired = false,
): string {
  const h = host.trim().toLowerCase()
  const reqPath = path || '/'
  const matched = (cookies ?? [])
    .filter((c) => {
      if (!c || !c.name || typeof c.value !== 'string') return false
      // fetch 的 Header 只接受 Latin-1：允许 0x20-0xFF（浏览器 Cookie 里的 UTF-8 字节就落在这段），
      // 只跳过真正的控制字符/损坏残留，避免把合法票据整条丢掉。
      if (!/^[\x20-\xff]+$/.test(c.name) || !/^[\x20-\xff]*$/.test(c.value)) return false
      if (!includeExpired && typeof c.expires === 'number' && c.expires > 0 && c.expires <= nowSec)
        return false
      const d = normalizeDomain(c.domain)
      if (!d) return false
      const domainOk =
        c.hostOnly || c.name.startsWith('__Host-') ? h === d : h === d || h.endsWith(`.${d}`)
      if (!domainOk) return false
      const p = c.path || '/'
      if (p === '/') return true
      if (reqPath === p) return true
      return reqPath.startsWith(p.endsWith('/') ? p : `${p}/`)
    })
    .sort((a, b) => (b.path || '/').length - (a.path || '/').length || a.name.localeCompare(b.name))
  return matched.map((c) => `${c.name}=${c.value}`).join('; ')
}

function allowedStoreHosts(platform: StorePlatform): string[] {
  const hosts = new Set<string>()
  try {
    hosts.add(new URL(platform.loginUrl).hostname.toLowerCase())
  } catch {
    // 登录地址非法由桌面端打开逻辑拦截；这里只做空集合兜底
  }
  for (const h of platform.apiHosts ?? []) hosts.add(h.trim().toLowerCase())
  return [...hosts].filter(Boolean)
}

export function isAllowedStoreHost(platform: StorePlatform, host: string): boolean {
  const h = host.trim().toLowerCase()
  if (!h) return false
  return allowedStoreHosts(platform).some((allowed) => h === allowed || h.endsWith(`.${allowed}`))
}

function normalizeKeepaliveHeaders(raw: StoreKeepaliveRequest['headers']): Array<[string, string]> {
  const pairs: Array<[string, string]> = []
  const push = (name: unknown, value: unknown) => {
    if (typeof name !== 'string' || typeof value !== 'string') return
    const n = name.trim()
    const v = value.trim()
    if (!n || !v || v.length > 4096 || n.length > 120) return
    const lower = n.toLowerCase()
    if (
      FORBIDDEN_HEADER_NAMES.has(lower) ||
      lower.startsWith('sec-') ||
      lower.startsWith('proxy-')
    ) {
      return
    }
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(n)) return
    pairs.push([n, v])
  }
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (Array.isArray(entry)) push(entry[0], entry[1])
    }
  } else if (raw && typeof raw === 'object') {
    for (const [name, value] of Object.entries(raw)) push(name, value)
  }
  return pairs.slice(0, 30)
}

export interface StoreKeepaliveTarget {
  url: string
  method: 'GET' | 'HEAD'
  headers: Record<string, string>
}

function headerValueOf(headers: Record<string, string>, lowerName: string): string {
  const key = Object.keys(headers).find((k) => k.toLowerCase() === lowerName)
  return key ? (headers[key] ?? '') : ''
}

/** 华为 AGC 网页的写请求校验头：csrf 来自登录 Cookie，团队 ID 来自会话上下文。 */
function deriveHuaweiCsrf(cookies: StoreCookie[]): string {
  const direct = (cookies ?? []).find((c) => c.name === 'csrfToken' && c.value)?.value
  if (direct && /^[\x21-\x7e]+$/.test(direct)) return direct
  const raw = (cookies ?? []).find((c) => c.name === 'developer_userdata' && c.value)?.value
  if (!raw) return ''
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as { csrftoken?: unknown }
    const token = typeof parsed?.csrftoken === 'string' ? parsed.csrftoken : ''
    return /^[\x21-\x7e]+$/.test(token) ? token : ''
  } catch {
    return ''
  }
}

/** 解析本轮云端保活请求：优先用桌面端实测记录的 GET 心跳，否则回落到平台登记入口。 */
export function resolveStoreKeepaliveTarget(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
): StoreKeepaliveTarget | null {
  let parsed: URL | null = null
  let usedRecorded = false
  const recorded = snapshot.keepaliveRequest
  const recordedMethod = (recorded?.method || 'GET').trim().toUpperCase()
  if (recorded?.url && (recordedMethod === 'GET' || recordedMethod === 'HEAD')) {
    try {
      const candidate = new URL(recorded.url, platform.loginUrl)
      if (candidate.protocol === 'https:' && isAllowedStoreHost(platform, candidate.hostname)) {
        parsed = candidate
        usedRecorded = true
      }
    } catch {
      parsed = null
    }
  }
  if (!parsed) {
    const hint = platform.keepaliveHint?.trim()
    if (!hint) return null
    try {
      const candidate = new URL(hint, platform.loginUrl)
      if (candidate.protocol !== 'https:') return null
      if (!isAllowedStoreHost(platform, candidate.hostname)) return null
      parsed = candidate
    } catch {
      return null
    }
  }
  const headers: Record<string, string> = {
    'User-Agent': BROWSER_UA,
    Accept: 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    Referer: `${parsed.origin}/`,
  }
  if (usedRecorded && recorded?.headers) {
    for (const [name, value] of normalizeKeepaliveHeaders(recorded.headers)) {
      // 记录头里可能带大小写不同的同名头；统一以规范化后的键覆盖默认值
      const existing = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase())
      if (existing) delete headers[existing]
      headers[name] = value
    }
  }
  if (platform.providerCode === 'huawei-agc') {
    if (!headerValueOf(headers, 'x-hd-csrf')) {
      const csrf = deriveHuaweiCsrf(snapshot.cookies ?? [])
      if (csrf) headers['x-hd-csrf'] = csrf
    }
    if (!headerValueOf(headers, 'agcteamid')) {
      const teamId =
        snapshot.sessionStorage?.['x-teamID-AGC'] ?? snapshot.sessionStorage?.['x-uid'] ?? ''
      if (teamId) headers.agcTeamId = teamId
    }
  }
  // 应用宝的 current_user_info 校验 Referer 必须带后台路径，根路径会被直接判"未登录"
  // （HTTP 200 + 失效文案，最容易误判成探针写错）。这里与本机续期脚本 renewYyb 用同一套头：
  // Referer=/p/home + Origin + XHR。只在快照没记录真实头时兜底，记录头优先。
  if (platform.providerCode === 'yyb-store') {
    const setHeader = (name: string, value: string) => {
      const existing = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase())
      if (existing) delete headers[existing]
      headers[name] = value
    }
    const referer = headerValueOf(headers, 'referer')
    if (!referer || /^https?:\/\/[^/]+\/?$/.test(referer)) {
      setHeader('Referer', `${parsed.origin}/p/home`)
    }
    if (!headerValueOf(headers, 'origin')) setHeader('Origin', parsed.origin)
    if (!headerValueOf(headers, 'x-requested-with')) setHeader('X-Requested-With', 'XMLHttpRequest')
  }
  return {
    url: parsed.toString(),
    method: recordedMethod === 'HEAD' ? 'HEAD' : 'GET',
    headers,
  }
}

export function resolveStoreKeepaliveUrl(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
): string | null {
  return resolveStoreKeepaliveTarget(platform, snapshot)?.url ?? null
}

function looksLikeLoginLocation(
  platform: StorePlatform,
  requestUrl: string,
  location: string,
): boolean {
  try {
    const dest = new URL(location, requestUrl)
    const destHost = dest.hostname.toLowerCase()
    if (LOGIN_PATH_RE.test(dest.href)) return true
    const loginHost = new URL(platform.loginUrl).hostname.toLowerCase()
    if (destHost !== new URL(requestUrl).hostname.toLowerCase() && destHost === loginHost)
      return true
    for (const h of platform.loggedOutHosts ?? []) {
      const host = h.trim().toLowerCase()
      if (host && (destHost === host || destHost.endsWith(`.${host}`))) return true
    }
    return false
  } catch {
    return false
  }
}

export function classifyStoreProbeResponse(input: {
  platform: StorePlatform
  requestUrl: string
  status: number
  location?: string | null
  contentType?: string | null
  bodySample?: string
}): StoreProbeState {
  const { status } = input
  // 先把“人机校验墙”排除掉：Cloudflare 类挑战页常以 403/503 返回，判成掉线会产生永久假红。
  if (BOT_CHALLENGE_BODY_MARKERS.some((marker) => (input.bodySample ?? '').includes(marker))) {
    return 'transient'
  }
  if (status === 401 || status === 403) return 'expired'
  if (status >= 300 && status < 400) {
    if (!input.location) return 'transient'
    return looksLikeLoginLocation(input.platform, input.requestUrl, input.location)
      ? 'expired'
      : 'alive'
  }
  if (status >= 200 && status < 300) {
    const ct = (input.contentType ?? '').toLowerCase()
    const body = input.bodySample ?? ''
    if (input.platform.keepaliveLoggedOutMarkers?.some((marker) => body.includes(marker))) {
      return 'expired'
    }
    if (JSON_AUTH_FAILURE_PATTERNS.some((pattern) => pattern.test(body))) return 'expired'
    // 会话接口本应回 JSON，却回落到 HTML 登录壳（如华为 AGC 的 credentials 接口），按掉线处理。
    if (
      input.platform.keepaliveExpectJson &&
      (ct.includes('text/html') || body.trimStart().startsWith('<'))
    ) {
      return 'expired'
    }
    if (ct.includes('text/html') && body) {
      if (LOGIN_BODY_MARKERS.some((marker) => body.includes(marker))) return 'expired'
    }
    return 'alive'
  }
  if (status === 429 || status >= 500 || status === 408) return 'transient'
  return 'transient'
}

const APKPURE_PROBE_API_URL = 'https://developer.apkpure.com/api/v1/user/info?hl=en'

/**
 * APKPure 开发者后台在 Cloudflare 托管人机校验后面：Node fetch 的 TLS 指纹只能拿到 403 挑战页，
 * 真伪登录态由 Chrome 指纹的 HTTP/2 请求取回的 `/api/v1/user/info` 业务体判定（is_user_login）。
 */
export function classifyApkpureProbeBody(status: number, body: string): StoreProbeState {
  if (BOT_CHALLENGE_BODY_MARKERS.some((marker) => body.includes(marker))) return 'transient'
  if (status === 401 || status === 403) return 'expired'
  if (status < 200 || status >= 300) return 'transient'
  try {
    const parsed = JSON.parse(body) as {
      payload?: { userInfoResponse?: { is_user_login?: unknown } }
    }
    const info = parsed.payload?.userInfoResponse
    if (!info || typeof info !== 'object') return 'transient'
    if (info.is_user_login === true) return 'alive'
    if (info.is_user_login === false) return 'expired'
    return 'transient'
  } catch {
    return 'transient'
  }
}

/**
 * 只有 APKPure 走「Chrome 指纹 TLS/HTTP2 请求过墙后取登录态」；其它平台与注入了 fetchImpl 的
 * 单测一律返回 null，走原有纯 HTTP 探针。
 */
async function probeStoreViaChromeFingerprint(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreProbeResult | null> {
  if (platform.providerCode !== 'apkpure' || deps.fetchImpl) return null
  const cookies = snapshot.cookies ?? []
  if (cookies.length === 0) return null
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const target = new URL(APKPURE_PROBE_API_URL)
  const cookieHeader = buildStoreCookieHeader(cookies, target.hostname, target.pathname, nowSec)
  try {
    const fetched = await fetchWithChromeFingerprint({ url: APKPURE_PROBE_API_URL, cookieHeader })
    const state = classifyApkpureProbeBody(fetched.status, fetched.body)
    // APKPure 每次业务响应都会带 Set-Cookie 把 _usi 的 Expires 往后滑（实测同一值、到期时间顺延），
    // 指纹探针这条路径以前把 Set-Cookie 丢了 = 白探活、票不会续期；这里按与纯 HTTP 探针相同规则合并回写。
    const merged = mergeStoreCookies(
      cookies,
      fetched.setCookies ?? [],
      target.hostname,
      target.pathname,
      nowSec,
    )
    const message =
      state === 'alive'
        ? `HTTP ${fetched.status}`
        : state === 'expired'
          ? `会话已失效（HTTP ${fetched.status}）`
          : `保活接口暂时不可用（HTTP ${fetched.status}）`
    return {
      state,
      status: fetched.status,
      url: APKPURE_PROBE_API_URL,
      host: 'developer.apkpure.com',
      message,
      cookiesChanged: merged.changed,
      cookies: merged.cookies,
    }
  } catch {
    return null
  }
}

function readSetCookieHeaders(headers: Headers): string[] {
  const withGetSetCookie = headers as Headers & { getSetCookie?: () => string[] }
  if (typeof withGetSetCookie.getSetCookie === 'function') {
    return withGetSetCookie.getSetCookie()
  }
  const single = headers.get('set-cookie')
  return single ? [single] : []
}

function mergeStoreCookies(
  cookies: StoreCookie[],
  setCookies: string[],
  host: string,
  requestPath: string,
  nowSec: number,
): { cookies: StoreCookie[]; changed: boolean } {
  if (setCookies.length === 0) return { cookies, changed: false }
  const index = requestPath.lastIndexOf('/')
  const defaultPath = index > 0 ? requestPath.slice(0, index) : '/'
  const prepared = cookies.map((c) => normalizeCookieDomainForMerge(c, host))
  const merged = mergeSetCookieHeaders(prepared as TaxCookie[], setCookies, {
    host,
    defaultPath,
    nowSec,
  })
  // 浏览器原本按 host-only 保存的票（如快手 account_id@open.kuaishou.com），服务端轮换时可能用
  // 父域 Domain=kuaishou.com 重发；合并器会原地保留 prev.hostOnly=true 却换成父域，导致
  // buildStoreCookieHeader 按 host-only 规则把它过滤掉，续期后下一次探活即误判失效。
  // 这里按最终 domain 纠正：落到父域且覆盖当前主机时改为普通域 Cookie，避免再被过滤。
  let normalizedChanged = false
  const normalizedCookies = (merged.cookies as StoreCookie[]).map((cookie) => {
    if (cookie.hostOnly !== true) return cookie
    const d = normalizeDomain(cookie.domain)
    if (!d || d === host) return cookie
    normalizedChanged = true
    if (host === d || host.endsWith(`.${d}`)) return { ...cookie, hostOnly: false }
    return { ...cookie, domain: host, hostOnly: true }
  })
  return { cookies: normalizedCookies, changed: merged.changed || normalizedChanged }
}

/**
 * 快手开放平台的开发者会话不是靠首页心跳续命：
 * 1. 先走 SSO 隐藏 iframe 同款链路（id.kuaishou.com passToken → open.kuaishou.com/rest/infra/sts），
 *    刷新 passToken / kuaishou.mp.developer_st / _ph；
 * 2. 再用有效账号态换 `/account/account_token` 的一次性 localTicket；
 * 3. 最后走 `/rest/portal/account/sts?ticket=` 换新 accountToken。
 * 以前只打公开首页 `/`，匿名也 200，导致后台假健康而会话实际过期。
 */
async function renewKuaishouSnapshot(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<{ ok: boolean; changed: boolean; cookies: StoreCookie[]; detail: string }> {
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  const userAgent =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  let cookies = snapshot.cookies ?? []
  let changed = false
  const mergeResponseCookies = (headers: Headers, host: string, path: string) => {
    const merged = mergeStoreCookies(cookies, readSetCookieHeaders(headers), host, path, nowSec)
    cookies = merged.cookies
    changed = changed || merged.changed
  }
  const request = async (
    url: string,
    host: string,
    path: string,
    referer: string,
    accept = 'application/json, text/plain, */*',
  ): Promise<{
    status: number
    body: Record<string, unknown>
    text: string
    headers: Headers
    location: string | null
  }> => {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Cookie: buildStoreCookieHeader(cookies, host, path, nowSec),
        'User-Agent': userAgent,
        Accept: accept,
        Referer: referer,
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    let body: Record<string, unknown> = {}
    try {
      const parsed: unknown = JSON.parse(text)
      if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>
    } catch {
      body = {}
    }
    return {
      status: res.status,
      body,
      text,
      headers: res.headers,
      location: res.headers.get('location'),
    }
  }
  let ssoNote = ''
  try {
    // 第 1 步：SSO passToken 链（与浏览器隐藏 iframe 相同：passToken 302 → open /rest/infra/sts）。
    // 旧快照可能没有 passToken（或已失效），此时不能直接判整条保活失败：只要现有
    // account_global_token 仍有效，仍可走 account_token → account/sts 换出新的本地账号票据。
    const ssoId = `SSO_${Date.now()}`
    const resultBase = 'https://id.kuaishou.com/pc/account/passToken/result'
    const followUrl = `${resultBase}?successful=true&id=${ssoId}&for=passTokenSuccess`
    const failUrl = `${resultBase}?successful=false&id=${ssoId}&for=pullTokenFail`
    const stsCallback =
      'https://open.kuaishou.com/rest/infra/sts?followUrl=' +
      encodeURIComponent(followUrl) +
      '&failUrl=' +
      encodeURIComponent(failUrl) +
      '&setRootDomain=true'
    const ssoUrl =
      'https://id.kuaishou.com/pass/kuaishou/login/passToken?callback=' +
      encodeURIComponent(stsCallback) +
      '&__loginPage=' +
      encodeURIComponent(failUrl) +
      '&sid=kuaishou.mp.developer'
    const ssoRes = await request(
      ssoUrl,
      'id.kuaishou.com',
      '/pass/kuaishou/login/passToken',
      'https://open.kuaishou.com/console',
      'text/html,application/xhtml+xml,*/*',
    )
    // 只在确认拿到 passToken 跳转时才合并响应 Cookie；失败跳转（无 passToken 时回到
    // /pc/account/passToken/result）会带清理 userId 等 Set-Cookie，提前合并会把现有有效账号态弄坏。
    if (!ssoRes.location) {
      ssoNote = `sso passToken 未返回跳转（HTTP ${ssoRes.status}）`
    } else {
      let stsTarget: URL | null = null
      try {
        stsTarget = new URL(ssoRes.location, 'https://id.kuaishou.com')
      } catch {
        ssoNote = 'sso passToken 跳转地址非法'
      }
      if (stsTarget) {
        if (
          stsTarget.protocol !== 'https:' ||
          stsTarget.hostname.toLowerCase() !== 'open.kuaishou.com' ||
          stsTarget.pathname !== '/rest/infra/sts'
        ) {
          ssoNote = `sso passToken 跳转到了非预期地址：${stsTarget.hostname}${stsTarget.pathname}`
        } else {
          mergeResponseCookies(ssoRes.headers, 'id.kuaishou.com', '/pass/kuaishou/login/passToken')
          const stsRes = await request(
            stsTarget.toString(),
            'open.kuaishou.com',
            '/rest/infra/sts',
            'https://open.kuaishou.com/console',
            'application/json, text/plain, */*',
          )
          if (Number(stsRes.body.result) === 1) {
            mergeResponseCookies(stsRes.headers, 'open.kuaishou.com', '/rest/infra/sts')
          } else {
            ssoNote = `infra sts result=${String(stsRes.body.result ?? stsRes.status)}`
          }
        }
      }
    }
  } catch (error) {
    ssoNote = `sso passToken 失败：${(error as Error).message.slice(0, 100)}`
  }
  try {
    // 第 2 步：账号全局态换一次性 localTicket
    const accountToken = await request(
      'https://open.kuaishou.com/account/account_token',
      'open.kuaishou.com',
      '/account/account_token',
      'https://open.kuaishou.com/console',
    )
    mergeResponseCookies(accountToken.headers, 'open.kuaishou.com', '/account/account_token')
    const data = accountToken.body.data
    const ticket =
      data && typeof data === 'object' ? (data as Record<string, unknown>).localTicket : undefined
    const resultCode = Number(accountToken.body.result)
    if (accountToken.status !== 200 || resultCode !== 1 || typeof ticket !== 'string' || !ticket) {
      const reason = String(accountToken.body.error_msg ?? accountToken.body.msg ?? '')
      return {
        ok: false,
        changed,
        cookies,
        detail:
          `${ssoNote ? `${ssoNote}；` : ''}account_token result=${String(accountToken.body.result ?? accountToken.status)} ${reason}`.trim(),
      }
    }
    // 第 3 步：localTicket 换新 accountToken
    const stsPath = '/rest/portal/account/sts'
    const accountSts = await request(
      `https://open.kuaishou.com${stsPath}?ticket=${encodeURIComponent(ticket)}`,
      'open.kuaishou.com',
      stsPath,
      'https://open.kuaishou.com/console',
    )
    mergeResponseCookies(accountSts.headers, 'open.kuaishou.com', stsPath)
    const ok = accountSts.status === 200 && Number(accountSts.body.result) === 1
    return {
      ok,
      changed,
      cookies,
      detail: ok
        ? ssoNote
          ? `account_token/sts ok（sso 未刷新：${ssoNote}）`
          : 'sso/account_token/sts ok'
        : `account sts result=${String(accountSts.body.result ?? accountSts.status)} ${String(accountSts.body.error_msg ?? accountSts.body.msg ?? '')}`.trim(),
    }
  } catch (error) {
    return {
      ok: false,
      changed,
      cookies,
      detail: `${ssoNote ? `${ssoNote}；` : ''}快手续期失败：${(error as Error).message.slice(0, 120)}`,
    }
  }
}

type StoreRenewResult = { ok: boolean; changed: boolean; cookies: StoreCookie[]; detail: string }

/** 华为 AGC 的访问令牌只有约 1 小时寿命，必须主动 POST 刷新；探活 GET 不会延长它。 */
async function renewHuaweiSnapshot(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const unchanged = { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
  const url = 'https://svc-drcn.developer.huawei.com/codeserver/oauth2/v1/refreshAccessToken'
  const csrf = deriveHuaweiCsrf(snapshot.cookies ?? [])
  if (!csrf) return { ...unchanged, ok: false, detail: '缺少 csrfToken，无法刷新华为令牌' }
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const cookieHeader = buildStoreCookieHeader(
    snapshot.cookies ?? [],
    'svc-drcn.developer.huawei.com',
    '/',
    nowSec,
  )
  const hdDate = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'User-Agent': BROWSER_UA,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-hd-date': hdDate,
        'x-hd-csrf': csrf,
      },
      body: '{}',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      body = { returnCode: '-', description: text.slice(0, 100) }
    }
    // 刷新响应里的 Set-Cookie 不能按域名合并：它们只标 svc 域，按域并会变成 svc 专属 Cookie，
    // 探针（agc 域）拿到的还是旧 authInfo 就会 401。按 Cookie 名替换原值、沿用原域与路径。
    const jar = new Map((snapshot.cookies ?? []).map((c) => [c.name, { ...c }]))
    let changed = false
    let authCleared = false
    for (const raw of readSetCookieHeaders(res.headers)) {
      const kv = raw.split(';')[0] ?? ''
      const eq = kv.indexOf('=')
      if (eq <= 0) continue
      const name = kv.slice(0, eq).trim()
      const value = kv.slice(eq + 1)
      const existing = jar.get(name)
      if (!existing) continue
      // 会话已失效时服务端会回 authInfo=; Max-Age=0：这是“清掉旧票”而不是“续到了新票”。
      // 以前把它当 changed 写进内存快照，探针带着空 authInfo 必 401，还把一次有效刷新悄悄吞掉。
      if (value === '') {
        authCleared = true
        continue
      }
      if (existing.value !== value) {
        existing.value = value
        changed = true
      }
    }
    // returnCode=0 只说明 HTTP 链路通了；sessionExpired=1 代表 SSO 会话本身已失效，
    // 此时必须判失败并保留原快照，不能把空 authInfo 当新令牌。刷新成功但探活失败时，
    // runStoreSessionKeepaliveOnce 会把新 Cookie 落库，一次性轮换令牌才不会丢。
    const sessionExpired = String(body.sessionExpired ?? '') === '1'
    const ok =
      res.status === 200 &&
      String(body.returnCode ?? '') === '0' &&
      !sessionExpired &&
      !authCleared
    if (!ok) {
      return {
        ...unchanged,
        ok: false,
        detail: `${String(body.returnCode ?? res.status)} ${String(body.description ?? '')}${
          sessionExpired ? ' sessionExpired=1' : ''
        }${authCleared ? ' authInfo被清空' : ''}`.trim(),
      }
    }
    return {
      ok: true,
      changed,
      cookies: changed ? (snapshot.cookies ?? []).map((c) => ({ ...c, value: jar.get(c.name)?.value ?? c.value })) : snapshot.cookies ?? [],
      detail: `expire=${String(body.expireTime ?? '-')} cookieExpire=${String(body.cookieExpireTime ?? '-')}`,
    }
  } catch (error) {
    return {
      ...unchanged,
      ok: false,
      detail: `刷新失败：${(error as Error).message.slice(0, 120)}`,
    }
  }
}

/**
 * 支付宝开放平台真正的登录态接口是 developerportal 的 getOpenAccount.json：
 * 带 Referer 才返回 stat=ok，未登录或会话失效返回 stat=fail；页面 /develop/manage
 * 只是前端壳，CDN/跳转不能作为可靠判据。该接口同时承担会话活跃与 Cookie 轮换。
 */
const ALIPAY_OPEN_ACCOUNT_URL = 'https://developerportal.alipay.com/account/getOpenAccount.json'

interface AlipayAccountCall {
  state: 'alive' | 'expired' | 'transient'
  status: number
  message: string
  cookies: StoreCookie[]
  changed: boolean
}

async function callAlipayOpenAccount(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<AlipayAccountCall> {
  const host = 'developerportal.alipay.com'
  const path = '/account/getOpenAccount.json'
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const res = await fetchImpl(ALIPAY_OPEN_ACCOUNT_URL, {
      method: 'GET',
      headers: {
        Cookie: buildStoreCookieHeader(snapshot.cookies ?? [], host, path, nowSec),
        'User-Agent': BROWSER_UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: 'https://open.alipay.com/develop/manage',
        Origin: 'https://open.alipay.com',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      readSetCookieHeaders(res.headers),
      host,
      path,
      nowSec,
    )
    const base = { status: res.status, cookies: merged.cookies, changed: merged.changed }
    if (res.status >= 300 && res.status < 400) {
      return {
        ...base,
        state: res.status === 301 || res.status === 302 || res.status === 303 || res.status === 307 || res.status === 308 ? 'expired' : 'transient',
        message: `HTTP ${res.status}`,
      }
    }
    if (res.status === 401 || res.status === 403) {
      return { ...base, state: 'expired', message: `HTTP ${res.status}` }
    }
    if (res.status < 200 || res.status >= 300) {
      return { ...base, state: 'transient', message: `HTTP ${res.status}` }
    }
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      return { ...base, state: 'transient', message: '返回非 JSON' }
    }
    const stat = String(body.stat ?? '')
    const data = (body.data ?? {}) as Record<string, unknown>
    if (stat === 'ok' && typeof data.oid === 'string' && data.oid.length > 0) {
      return { ...base, state: 'alive', message: 'stat=ok' }
    }
    if (stat === 'fail' || stat === 'deny') {
      return {
        ...base,
        state: 'expired',
        message: `${stat === 'deny' ? 'stat=deny' : 'stat=fail'} ${String(body.msg ?? '')}`.trim().slice(0, 200),
      }
    }
    return { ...base, state: 'transient', message: '账号接口返回无法判定' }
  } catch (error) {
    return {
      state: 'transient',
      status: 0,
      message: `请求失败：${(error as Error).message.slice(0, 120)}`,
      cookies: snapshot.cookies ?? [],
      changed: false,
    }
  }
}

/**
 * 支付宝开放平台除账号接口外，还会在控制台加载菜单树（queryMenuTree）时刷新服务端活动时间。
 * 只打 getOpenAccount 时实测约 68 分钟后会被强制判 deny；补上这两个真实页面业务心跳后，
 * 会话可跨过原来的 68 分钟窗口继续保持 healthy。菜单接口要求携带当前 ctoken，轮换的
 * JSESSIONID / spanner 必须合并回快照，否则下一轮又会掉线。
 */
async function touchAlipaySession(
  _snapshot: StoreSessionSnapshot,
  cookies: StoreCookie[],
  deps: StoreProbeDeps,
): Promise<{ ok: boolean; cookies: StoreCookie[]; changed: boolean; detail: string }> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  let current = cookies
  let changed = false
  let ok = false
  const targets = [
    { host: 'openhome.alipay.com', path: '/queryMenuTree.json', menuKey: 'manage', charset: true },
    {
      host: 'open.alipay.com',
      path: '/queryMenuTree.json',
      menuKey: 'open.developer.apptab',
      charset: false,
    },
  ]
  for (const target of targets) {
    const ctoken =
      current.find((c) => {
        const d = String(c.domain ?? '').replace(/^\./, '').toLowerCase()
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
          Cookie: buildStoreCookieHeader(current, target.host, target.path, nowSec),
          'User-Agent': BROWSER_UA,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9',
          Referer: 'https://open.alipay.com/develop/manage',
          Origin: 'https://open.alipay.com',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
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
        const body = JSON.parse(text) as Record<string, unknown>
        if (String(body.stat ?? '') === 'ok') ok = true
      } catch {
        // 单个菜单心跳返回非 JSON 不阻断另一个心跳
      }
    } catch {
      // 网络抖动下一轮续期再试
    }
  }
  return { ok, cookies: current, changed, detail: ok ? 'menu=ok' : 'menu=unavailable' }
}

async function renewAlipaySnapshot(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const call = await callAlipayOpenAccount(snapshot, deps)
  if (call.state !== 'alive') {
    return { ok: false, changed: call.changed, cookies: call.cookies, detail: call.message }
  }
  const touch = await touchAlipaySession(snapshot, call.cookies, deps)
  return {
    ok: true,
    changed: call.changed || touch.changed,
    cookies: touch.cookies,
    detail: `${call.message} ${touch.detail}`,
  }
}

/**
 * OPPO 开放平台真正的登录态与活跃心跳是 POST /account/index/basic：带当前 Cookie 返回
 * code=0 且 data.info 才算有效（未登录为 code=300005）；旧 check-login.json 在会话空闲后
 * 会误报 800029，不能作为唯一判据。该请求还会刷新服务端活跃时间，成功时合并轮换 Cookie。
 */
async function renewOppoSnapshot(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const unchanged = { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
  const url = 'https://open.oppomobile.com/account/index/basic'
  const host = 'open.oppomobile.com'
  const path = '/account/index/basic'
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Cookie: buildStoreCookieHeader(snapshot.cookies ?? [], host, path, nowSec),
        'User-Agent': BROWSER_UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        'Content-Type': 'application/json;charset=UTF-8',
        Referer: 'https://open.oppomobile.com/new/ecological/app',
      },
      body: '{}',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      body = {}
    }
    const data = (body.data ?? {}) as Record<string, unknown>
    const info = (data.info ?? {}) as Record<string, unknown>
    const ok = res.status === 200 && Number(body.code) === 0 && Object.keys(info).length > 0
    if (!ok) {
      return {
        ...unchanged,
        ok: false,
        detail: `code=${String(body.code ?? res.status)} ${String(body.message ?? '')}`.trim().slice(0, 200),
      }
    }
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      readSetCookieHeaders(res.headers),
      host,
      path,
      nowSec,
    )
    return {
      ok: true,
      changed: merged.changed,
      cookies: merged.cookies,
      detail: `user=${String(info.company_name ?? info.dev_id ?? 'ok')}`,
    }
  } catch (error) {
    return { ...unchanged, ok: false, detail: `续期失败：${(error as Error).message.slice(0, 120)}` }
  }
}

/** 荣耀开发者平台：页面自己的 csrf 接口，拿到新令牌即说明会话被服务端认可并轮换 Cookie。 */
async function renewHonorSnapshot(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const unchanged = { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
  const url = 'https://developer.honor.com/portal/auth/csrf?withSite=true'
  const host = 'developer.honor.com'
  const path = '/portal/auth/csrf'
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Cookie: buildStoreCookieHeader(snapshot.cookies ?? [], host, path, nowSec),
        'User-Agent': BROWSER_UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: 'https://developer.honor.com/cn/manageCenter/overview',
        Origin: 'https://developer.honor.com',
        'X-Requested-With': 'XMLHttpRequest',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      body = {}
    }
    const data = (body.data ?? {}) as Record<string, unknown>
    const token = typeof data.csrfToken === 'string' ? data.csrfToken : ''
    const ok = res.status === 200 && String(body.code) === '200' && token.length > 0
    if (!ok) {
      return {
        ...unchanged,
        ok: false,
        detail: `${String(body.code ?? res.status)} ${String(body.msg ?? '')}`.trim().slice(0, 200),
      }
    }
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      readSetCookieHeaders(res.headers),
      host,
      path,
      nowSec,
    )
    return { ok: true, changed: merged.changed, cookies: merged.cookies, detail: `csrf=${token.slice(0, 12)}…` }
  } catch (error) {
    return { ...unchanged, ok: false, detail: `续期失败：${(error as Error).message.slice(0, 120)}` }
  }
}

/** 应用宝：调用页面自己的 current_user_info 接口，返回 ret=0 且带 userId 才算会话有效并合并轮换票。 */
async function renewYybSnapshot(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const unchanged = { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
  const target = resolveStoreKeepaliveTarget(platform, snapshot)
  if (!target) {
    return { ...unchanged, ok: false, detail: '应用宝续期地址未配置' }
  }
  const parsedUrl = new URL(target.url)
  const host = parsedUrl.hostname.toLowerCase()
  const path = parsedUrl.pathname
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const cookieHeader = buildStoreCookieHeader(snapshot.cookies ?? [], host, path, nowSec, true)
    const res = await fetchImpl(target.url, {
      method: target.method,
      headers: { ...target.headers, ...(cookieHeader ? { Cookie: cookieHeader } : {}) },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      body = {}
    }
    const data = (body.data ?? {}) as Record<string, unknown>
    const ok = res.status === 200 && Number(body.ret) === 0 && !!data.userId
    if (!ok) {
      return {
        ...unchanged,
        ok: false,
        detail: `ret=${String(body.ret ?? res.status)} ${String(body.msg ?? '')}`.trim().slice(0, 200),
      }
    }
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      readSetCookieHeaders(res.headers),
      host,
      path,
      nowSec,
    )
    return {
      ok: true,
      changed: merged.changed,
      cookies: merged.cookies,
      detail: `user=${String(data.name ?? data.userId)}`,
    }
  } catch (error) {
    return { ...unchanged, ok: false, detail: `续期失败：${(error as Error).message.slice(0, 120)}` }
  }
}

/**
 * App Store Connect：登录后 dqsid 是约 30 分钟的短期页面票，真正的账号会话在同域
 * myacinfo 等 Cookie 里；只要账号会话仍有效，请求 olympus/v1/session 会在 Set-Cookie
 * 里签发新的 dqsid。只打 /apps 页面也能碰巧刷新，但该接口在短票过期后可能先回登录壳，
 * 所以云端每轮先走会话接口换票，再交给通用探针做业务页验证。
 */
async function renewAppleSnapshot(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const unchanged = { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
  const url = 'https://appstoreconnect.apple.com/olympus/v1/session'
  const host = 'appstoreconnect.apple.com'
  const path = '/olympus/v1/session'
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Cookie: buildStoreCookieHeader(snapshot.cookies ?? [], host, path, nowSec),
        'User-Agent': BROWSER_UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: 'https://appstoreconnect.apple.com/apps',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      readSetCookieHeaders(res.headers),
      host,
      path,
      nowSec,
    )
    if (res.status === 401 || res.status === 403 || (res.status >= 300 && res.status < 400)) {
      return {
        ...unchanged,
        ok: false,
        detail:
          res.status >= 300 && res.status < 400
            ? `HTTP ${res.status} → ${res.headers.get('location') ?? '-'}`
            : `HTTP ${res.status}`,
      }
    }
    if (res.status < 200 || res.status >= 300) {
      return { ...unchanged, ok: false, detail: `HTTP ${res.status}` }
    }
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      return { ...unchanged, ok: false, detail: '会话接口返回非 JSON' }
    }
    const user = body.user as Record<string, unknown> | undefined
    const provider = body.provider as Record<string, unknown> | undefined
    if (!user || typeof user !== 'object' || !provider || !provider.providerId) {
      const loginState = classifyStoreProbeResponse({
        platform,
        requestUrl: url,
        status: res.status,
        contentType: res.headers.get('content-type') ?? '',
        bodySample: text.slice(0, 8192),
      })
      return {
        ...unchanged,
        ok: false,
        detail: `会话接口未返回有效用户（${loginState}）`,
      }
    }
    return {
      ok: true,
      changed: merged.changed,
      cookies: merged.cookies,
      detail: `session=ok provider=${String(provider.name ?? provider.providerId).slice(0, 80)}`,
    }
  } catch (error) {
    return { ...unchanged, ok: false, detail: `续期失败：${(error as Error).message.slice(0, 120)}` }
  }
}

/**
 * 三星 Seller Portal：登录会话挂在服务端，单打 /member/getSellerDetail.as 不算页面活跃。
 * 这里按真实浏览器打开后台首页时的调用顺序，依次访问首页、应用数量卡片和最新公告接口，
 * 让每次巡检都形成一轮完整心跳，并合并响应里可能轮换的 Cookie。
 */
async function renewSamsungSnapshot(
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps,
): Promise<StoreRenewResult> {
  const unchanged = { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
  const host = 'seller.samsungapps.com'
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  let current = snapshot.cookies ?? []
  let changed = false
  const runStep = async (
    path: string,
    headers: Record<string, string>,
    body?: string,
  ): Promise<{ ok: boolean; text: string; status: number; detail?: string }> => {
    const url = `https://${host}${path}`
    const res = await fetchImpl(url, {
      method: body === undefined ? 'GET' : 'POST',
      ...(body === undefined ? {} : { body }),
      headers: {
        Cookie: buildStoreCookieHeader(current, host, path, nowSec),
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: 'https://seller.samsungapps.com/main/sellerMain.as',
        ...headers,
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const merged = mergeStoreCookies(current, readSetCookieHeaders(res.headers), host, path, nowSec)
    current = merged.cookies
    changed = changed || merged.changed
    const text = await res.text()
    if (res.status === 401 || res.status === 403 || (res.status >= 300 && res.status < 400)) {
      return {
        ok: false,
        text: '',
        status: res.status,
        detail:
          res.status >= 300 && res.status < 400
            ? `HTTP ${res.status} → ${res.headers.get('location') ?? '-'}`
            : `HTTP ${res.status}`,
      }
    }
    if (res.status < 200 || res.status >= 300) {
      return { ok: false, text: '', status: res.status, detail: `HTTP ${res.status}` }
    }
    return { ok: true, text, status: res.status }
  }
  try {
    const page = await runStep('/main/sellerMain.as', {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    })
    if (!page.ok) return { ...unchanged, ok: false, detail: `后台首页 ${page.detail ?? `HTTP ${page.status}`}` }
    if (!page.text.includes('getApplicationCount.as')) {
      return { ...unchanged, ok: false, detail: '后台首页落回登录页' }
    }
    // 三星后台每 10 分钟由前端 POST /member/updateSellerSession.as 延长服务端会话；
    // 只刷页面不会明确续期，必须调用官方延长接口，否则会话仍会到期退出。
    const session = await runStep(
      '/member/updateSellerSession.as',
      {
        Accept: 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      },
      'ssdummy=',
    )
    if (!session.ok) {
      return { ...unchanged, ok: false, cookies: current, changed, detail: `会话续期 ${session.detail ?? `HTTP ${session.status}`}` }
    }
    let sessionResult = ''
    try {
      const parsed = JSON.parse(session.text) as Record<string, unknown>
      sessionResult = typeof parsed.result === 'string' ? parsed.result : ''
    } catch {
      return { ...unchanged, ok: false, cookies: current, changed, detail: '会话续期接口返回非 JSON' }
    }
    if (sessionResult !== 'success' && sessionResult !== 'wait') {
      return { ...unchanged, ok: false, cookies: current, changed, detail: `会话续期未通过（${sessionResult || 'unknown'}）` }
    }
    const count = await runStep('/main/getApplicationCount.as', {
      Accept: 'application/json, text/javascript, */*; q=0.01',
      'X-Requested-With': 'XMLHttpRequest',
    })
    if (!count.ok) {
      return { ...unchanged, ok: false, cookies: current, changed, detail: `应用数量 ${count.detail ?? `HTTP ${count.status}`}` }
    }
    let countBody: Record<string, unknown> = {}
    try {
      countBody = JSON.parse(count.text) as Record<string, unknown>
    } catch {
      return { ...unchanged, ok: false, cookies: current, changed, detail: '应用数量接口返回非 JSON' }
    }
    if (typeof countBody.total !== 'number' || typeof countBody.sale !== 'number') {
      return { ...unchanged, ok: false, cookies: current, changed, detail: '应用数量接口未返回有效数据' }
    }
    const notices = await runStep('/main/getLatestNoticeList.as', {
      Accept: 'application/json, text/javascript, */*; q=0.01',
      'X-Requested-With': 'XMLHttpRequest',
    })
    if (!notices.ok) {
      return { ...unchanged, ok: false, cookies: current, changed, detail: `最新公告 ${notices.detail ?? `HTTP ${notices.status}`}` }
    }
    let noticeCount = 0
    try {
      const parsed = JSON.parse(notices.text) as unknown
      if (!Array.isArray(parsed)) {
        return { ...unchanged, ok: false, cookies: current, changed, detail: '最新公告接口返回格式异常' }
      }
      noticeCount = parsed.length
    } catch {
      return { ...unchanged, ok: false, cookies: current, changed, detail: '最新公告接口返回非 JSON' }
    }
    return {
      ok: true,
      changed,
      cookies: current,
      detail: `session=${sessionResult} dashboard=ok apps=${String(countBody.total)} notices=${noticeCount}`,
    }
  } catch (error) {
    return { ...unchanged, ok: false, cookies: current, changed, detail: `续期失败：${(error as Error).message.slice(0, 120)}` }
  }
}

/** 云端续期分发：有专门刷新链路的平台先换票再探活；没有实现的平台原样交给探活。 */
export async function renewStoreSnapshotTokens(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps = {},
): Promise<StoreRenewResult> {
  if (platform.providerCode === 'kuaishou-open') {
    return renewKuaishouSnapshot(snapshot, deps)
  }
  if (platform.providerCode === 'huawei-agc') {
    return renewHuaweiSnapshot(snapshot, deps)
  }
  if (platform.providerCode === 'oppo-store') {
    return renewOppoSnapshot(snapshot, deps)
  }
  if (platform.providerCode === 'honor-store') {
    return renewHonorSnapshot(snapshot, deps)
  }
  if (platform.providerCode === 'yyb-store') {
    return renewYybSnapshot(platform, snapshot, deps)
  }
  if (platform.providerCode === 'alipay-open') {
    return renewAlipaySnapshot(snapshot, deps)
  }
  if (platform.providerCode === 'app-store-connect') {
    return renewAppleSnapshot(platform, snapshot, deps)
  }
  if (platform.providerCode === 'samsung') {
    return renewSamsungSnapshot(snapshot, deps)
  }
  return { ok: true, changed: false, cookies: snapshot.cookies ?? [], detail: '' }
}

/** 执行一次纯 HTTP 探活；不依赖浏览器/WebView，可在任意服务端进程跑。 */
export async function probeStoreSnapshot(
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot,
  deps: StoreProbeDeps = {},
): Promise<StoreProbeResult> {
  // APKPure 前面是 Cloudflare 人机墙：纯 HTTP 必吃 403 挑战页，改由 Chrome 指纹的 TLS/HTTP2 请求过墙后取登录态
  const viaChrome = await probeStoreViaChromeFingerprint(platform, snapshot, deps)
  if (viaChrome) return viaChrome
  if (platform.providerCode === 'alipay-open') {
    const call = await callAlipayOpenAccount(snapshot, deps)
    return {
      state: call.state,
      status: call.status,
      url: ALIPAY_OPEN_ACCOUNT_URL,
      host: 'developerportal.alipay.com',
      message:
        call.state === 'alive'
          ? `HTTP ${call.status}`
          : call.state === 'expired'
            ? `会话已失效（${call.message}）`
            : `保活接口暂时不可用（${call.message}）`,
      cookiesChanged: call.changed,
      cookies: call.cookies,
    }
  }
  const target = resolveStoreKeepaliveTarget(platform, snapshot)
  if (!target) {
    return {
      state: 'unconfigured',
      status: 0,
      url: '',
      host: '',
      message: '平台未配置可用的保活地址',
      cookiesChanged: false,
      cookies: snapshot.cookies ?? [],
    }
  }
  const parsedUrl = new URL(target.url)
  const host = parsedUrl.hostname.toLowerCase()
  const nowSec = deps.nowSec ?? Math.floor(Date.now() / 1000)
  const cookieHeader = buildStoreCookieHeader(
    snapshot.cookies ?? [],
    host,
    parsedUrl.pathname,
    nowSec,
    // 应用宝：票据到期后服务端仍认，按 RFC 剔除过期项反而判未登录，照浏览器原样全带上
    platform.providerCode === 'yyb-store',
  )
  const headers: Record<string, string> = { ...target.headers }
  if (cookieHeader) headers.Cookie = cookieHeader
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  try {
    const res = await fetchImpl(target.url, {
      method: target.method,
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const setCookies = readSetCookieHeaders(res.headers)
    let bodySample = ''
    const contentType = res.headers.get('content-type') ?? ''
    const contentLength = Number(res.headers.get('content-length') ?? '0')
    if (!contentType.toLowerCase().includes('text/html') || contentLength < 512_000) {
      try {
        const text = await res.text()
        bodySample = text.slice(0, 32_768)
      } catch {
        bodySample = ''
      }
    }
    const state = classifyStoreProbeResponse({
      platform,
      requestUrl: target.url,
      status: res.status,
      location: res.headers.get('location'),
      contentType,
      bodySample,
    })
    const merged = mergeStoreCookies(
      snapshot.cookies ?? [],
      setCookies,
      host,
      parsedUrl.pathname,
      nowSec,
    )
    const message =
      state === 'alive'
        ? `HTTP ${res.status}`
        : state === 'expired'
          ? `会话已失效（HTTP ${res.status}）`
          : `保活接口暂时不可用（HTTP ${res.status}）`
    return {
      state,
      status: res.status,
      url: target.url,
      host,
      message,
      cookiesChanged: merged.changed,
      cookies: merged.cookies,
    }
  } catch (error) {
    return {
      state: 'transient',
      status: 0,
      url: target.url,
      host,
      message: `保活请求失败：${(error as Error).message.slice(0, 120)}`,
      cookiesChanged: false,
      cookies: snapshot.cookies ?? [],
    }
  }
}

function sanitizeStringRecord(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const out: Record<string, string> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (Object.keys(out).length >= 200) break
    if (typeof key !== 'string' || key.length > 200 || typeof raw !== 'string') continue
    out[key] = raw.slice(0, 20_000)
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function sanitizeCookies(raw: unknown): StoreCookie[] {
  if (!Array.isArray(raw)) return []
  const out: StoreCookie[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const c = item as Record<string, unknown>
    if (typeof c.name !== 'string' || !c.name || typeof c.value !== 'string') continue
    if (out.length >= 500) break
    const cookie: StoreCookie = {
      name: c.name.slice(0, 120),
      value: c.value.slice(0, 20_000),
    }
    if (typeof c.domain === 'string' && c.domain) cookie.domain = c.domain.slice(0, 200)
    if (typeof c.path === 'string' && c.path) cookie.path = c.path.slice(0, 200)
    if (typeof c.httpOnly === 'boolean') cookie.httpOnly = c.httpOnly
    if (typeof c.secure === 'boolean') cookie.secure = c.secure
    if (typeof c.expires === 'number' && Number.isFinite(c.expires) && c.expires > 0) {
      cookie.expires = Math.trunc(c.expires)
    }
    if (typeof c.sameSite === 'string') cookie.sameSite = c.sameSite.slice(0, 20)
    if (typeof c.session === 'boolean') cookie.session = c.session
    if (typeof c.hostOnly === 'boolean') cookie.hostOnly = c.hostOnly
    out.push(cookie)
  }
  return out
}

export function normalizeStoreSnapshot(input: unknown): StoreSessionSnapshot | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  // 兼容旧形态：cookiesEnc 里直接是 Cookie 数组
  if (Array.isArray(raw)) {
    const cookies = sanitizeCookies(raw)
    return cookies.length > 0 ? { version: 1, cookies } : null
  }
  const cookies = sanitizeCookies(raw.cookies)
  const snapshot: StoreSessionSnapshot = { version: 1, cookies }
  const localStorage = sanitizeStringRecord(raw.localStorage)
  const sessionStorage = sanitizeStringRecord(raw.sessionStorage)
  if (localStorage) snapshot.localStorage = localStorage
  if (sessionStorage) snapshot.sessionStorage = sessionStorage
  const req = raw.keepaliveRequest
  if (req && typeof req === 'object') {
    const r = req as Record<string, unknown>
    snapshot.keepaliveRequest = {
      method: typeof r.method === 'string' ? r.method.slice(0, 10) : 'GET',
      url: typeof r.url === 'string' ? r.url.slice(0, 2000) : undefined,
      headers: (r.headers as StoreKeepaliveRequest['headers'] | undefined) ?? undefined,
    }
  }
  if (typeof raw.savedAt === 'number' || typeof raw.savedAt === 'string')
    snapshot.savedAt = raw.savedAt
  if (typeof raw.renewedAt === 'number') snapshot.renewedAt = raw.renewedAt
  return snapshot
}

export function readStoreSnapshotFromRow(row: {
  cookiesEnc?: string | null
}): StoreSessionSnapshot | null {
  if (!row.cookiesEnc) return null
  try {
    const plain = decryptField(row.cookiesEnc)
    const parsed: unknown = JSON.parse(plain)
    return normalizeStoreSnapshot(parsed)
  } catch {
    return null
  }
}

async function findStoreRow(providerCode: string) {
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        eq(aiRelayAccountPool.providerCode, providerCode),
        isNull(aiRelayAccountPool.ownerUserId),
      ),
    )
    .orderBy(asc(aiRelayAccountPool.createdAt))
    .limit(1)
  return rows[0] ?? null
}

async function ensureStoreRow(providerCode: string) {
  const existing = await findStoreRow(providerCode)
  if (existing) return existing
  const platform = storePlatformOf(providerCode)
  if (!platform) return null
  await createStoreAccount({
    providerCode: platform.providerCode,
    name: platform.defaultName,
    uid: platform.defaultUid,
  })
  return findStoreRow(providerCode)
}

function savedAtSeconds(value: StoreSessionSnapshot['savedAt']): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 10_000_000_000 ? Math.floor(value / 1000) : Math.floor(value)
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value)
    if (Number.isFinite(ms)) return Math.floor(ms / 1000)
  }
  return null
}

function summarizeRow(
  row: typeof aiRelayAccountPool.$inferSelect,
  platform: StorePlatform,
  snapshot: StoreSessionSnapshot | null,
): StoreSessionSummary {
  const saved = snapshot ? savedAtSeconds(snapshot.savedAt) : null
  return {
    providerCode: platform.providerCode,
    label: platform.label,
    healthStatus: row.healthStatus,
    healthCheckedAt: row.healthCheckedAt ? row.healthCheckedAt.toISOString() : null,
    lastRefreshAt: row.lastRefreshAt ? row.lastRefreshAt.toISOString() : null,
    lastErrorMessage: row.lastErrorMessage ?? null,
    cookieCount: snapshot?.cookies.length ?? 0,
    savedAt: saved,
    canKeepalive: snapshot ? resolveStoreKeepaliveTarget(platform, snapshot) !== null : false,
    keepaliveUrl: snapshot ? resolveStoreKeepaliveUrl(platform, snapshot) : null,
  }
}

export async function saveStoreSessionSnapshot(
  providerCode: string,
  input: unknown,
): Promise<{ ok: true; summary: StoreSessionSummary } | { ok: false; reason: string }> {
  const platform = storePlatformOf(providerCode)
  if (!platform) return { ok: false, reason: '未知的应用上架平台' }
  const snapshot = normalizeStoreSnapshot(input)
  if (!snapshot || snapshot.cookies.length === 0) {
    return { ok: false, reason: '会话快照为空或 Cookie 格式不正确' }
  }
  const row = await ensureStoreRow(platform.providerCode)
  if (!row) return { ok: false, reason: '未找到该平台的号池账号行' }
  const now = new Date()
  const nextSnapshot: StoreSessionSnapshot = {
    ...snapshot,
    savedAt: snapshot.savedAt ?? Math.floor(now.getTime() / 1000),
    renewedAt: Math.floor(now.getTime() / 1000),
  }
  const wasDown = row.healthStatus === 'down'
  await db
    .update(aiRelayAccountPool)
    .set({
      cookiesEnc: encryptField(JSON.stringify(nextSnapshot)),
      // 写入新快照只代表凭据已更新，不代表已通过平台真实业务接口验证；
      // 必须留给后台保活巡检立即探活，避免“写入即 healthy”阻断巡检。
      // 但原本已判 down 的平台在重复回推无效快照时保持 down，避免 down→unknown→down
      // 反复触发掉线告警、把邮箱刷爆；新登录快照通过探活后仍会立刻恢复 healthy。
      healthStatus: wasDown ? 'down' : 'unknown',
      healthCheckedAt: null,
      lastRefreshAt: null,
      lastErrorMessage: wasDown ? row.lastErrorMessage : null,
      updatedAt: now,
    })
    .where(eq(aiRelayAccountPool.id, row.id))
  return {
    ok: true,
    summary: summarizeRow(
      {
        ...row,
        healthStatus: wasDown ? 'down' : 'unknown',
        healthCheckedAt: null,
        lastRefreshAt: null,
        lastErrorMessage: wasDown ? row.lastErrorMessage : null,
      },
      platform,
      nextSnapshot,
    ),
  }
}

export async function exportStoreSessionSnapshot(providerCode: string): Promise<{
  providerCode: string
  snapshot: StoreSessionSnapshot
  summary: StoreSessionSummary
} | null> {
  const platform = storePlatformOf(providerCode)
  if (!platform) return null
  const row = await findStoreRow(platform.providerCode)
  if (!row) return null
  const snapshot = readStoreSnapshotFromRow(row)
  if (!snapshot) return null
  return {
    providerCode: platform.providerCode,
    snapshot,
    summary: summarizeRow(row, platform, snapshot),
  }
}

export async function listStoreSessionSummaries(): Promise<StoreSessionSummary[]> {
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        inArray(aiRelayAccountPool.providerCode, STORE_CODES),
        isNull(aiRelayAccountPool.ownerUserId),
      ),
    )
    .orderBy(asc(aiRelayAccountPool.providerCode))
  const byCode = new Map<string, (typeof rows)[number]>()
  for (const row of rows) {
    if (!byCode.has(row.providerCode)) byCode.set(row.providerCode, row)
  }
  return STORE_PLATFORMS.map((platform) => {
    const row = byCode.get(platform.providerCode)
    if (!row) {
      return {
        providerCode: platform.providerCode,
        label: platform.label,
        healthStatus: 'unlinked',
        healthCheckedAt: null,
        lastRefreshAt: null,
        lastErrorMessage: null,
        cookieCount: 0,
        savedAt: null,
        canKeepalive: Boolean(platform.keepaliveHint),
        keepaliveUrl: platform.keepaliveHint ?? null,
      }
    }
    return summarizeRow(row, platform, readStoreSnapshotFromRow(row))
  })
}

async function persistProbeResult(
  row: typeof aiRelayAccountPool.$inferSelect,
  snapshot: StoreSessionSnapshot,
  result: StoreProbeResult,
  now: Date,
): Promise<void> {
  const base = {
    healthCheckedAt: now,
    updatedAt: now,
  }
  // 轮换出来的新 Cookie（华为/AKS 刷新、OPPO/快手 Set-Cookie 轮换）不论探活结果如何都要落库：
  // 只写 healthy 会让“续期成功但探活瞬时失败”的下一轮又拿旧的一次性令牌，最终把会话判断成永久掉线。
  const nextSnapshot: StoreSessionSnapshot = result.cookiesChanged
    ? {
        ...snapshot,
        cookies: result.cookies,
        version: 1,
        renewedAt: Math.floor(now.getTime() / 1000),
      }
    : snapshot
  const persistCookies = result.cookiesChanged
    ? { cookiesEnc: encryptField(JSON.stringify(nextSnapshot)) }
    : {}
  if (result.state === 'alive') {
    await db
      .update(aiRelayAccountPool)
      .set({
        ...base,
        healthStatus: 'healthy',
        lastRefreshAt: now,
        lastErrorMessage: null,
        ...persistCookies,
      })
      .where(eq(aiRelayAccountPool.id, row.id))
    return
  }
  if (result.state === 'expired') {
    await db
      .update(aiRelayAccountPool)
      .set({
        ...base,
        healthStatus: 'down',
        lastErrorMessage: result.message.slice(0, 500),
        ...persistCookies,
      })
      .where(eq(aiRelayAccountPool.id, row.id))
    return
  }
  if (result.state === 'unconfigured') {
    await db
      .update(aiRelayAccountPool)
      .set({
        ...base,
        healthStatus: row.healthStatus === 'healthy' ? 'healthy' : 'unknown',
        lastErrorMessage: result.message.slice(0, 500),
        ...persistCookies,
      })
      .where(eq(aiRelayAccountPool.id, row.id))
    return
  }
  await db
    .update(aiRelayAccountPool)
    .set({
      ...base,
      healthStatus: row.healthStatus === 'healthy' ? 'healthy' : 'unknown',
      lastErrorMessage: result.message.slice(0, 500),
      ...persistCookies,
    })
    .where(eq(aiRelayAccountPool.id, row.id))
}

export interface KeepaliveRunOptions {
  fetchImpl?: typeof fetch
  now?: Date
  intervalMs?: number
  limit?: number
  timeoutMs?: number
}

export interface KeepaliveRunResult {
  checked: number
  alive: number
  expired: number
  transient: number
  skipped: number
  refreshed: number
  refreshFailed: number
  renewError: string | null
}

/** 巡检到期店铺会话；每行先用条件 UPDATE 抢占 `healthCheckedAt`，多实例不会重复请求。 */
export async function runStoreSessionKeepaliveOnce(
  opts: KeepaliveRunOptions = {},
): Promise<KeepaliveRunResult> {
  const now = opts.now ?? new Date()
  const intervalMs =
    opts.intervalMs ??
    (Number(process.env.STORE_SESSION_KEEPALIVE_INTERVAL_MS) || DEFAULT_KEEPALIVE_INTERVAL_MS)
  const cutoff = new Date(now.getTime() - intervalMs)
  const alipayCutoff = new Date(now.getTime() - Math.min(intervalMs, ALIPAY_KEEPALIVE_INTERVAL_MS))
  const limit = Math.max(1, Math.min(100, opts.limit ?? 30))
  const due = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        inArray(aiRelayAccountPool.providerCode, STORE_CODES),
        isNull(aiRelayAccountPool.ownerUserId),
        isNotNull(aiRelayAccountPool.cookiesEnc),
        or(
          and(
            eq(aiRelayAccountPool.providerCode, 'alipay-open'),
            or(isNull(aiRelayAccountPool.healthCheckedAt), lt(aiRelayAccountPool.healthCheckedAt, alipayCutoff)),
          ),
          and(
            ne(aiRelayAccountPool.providerCode, 'alipay-open'),
            or(isNull(aiRelayAccountPool.healthCheckedAt), lt(aiRelayAccountPool.healthCheckedAt, cutoff)),
          ),
        ),
      ),
    )
    .orderBy(asc(aiRelayAccountPool.healthCheckedAt))
    .limit(limit)

  let checked = 0
  let alive = 0
  let expired = 0
  let transient = 0
  let skipped = 0
  let refreshed = 0
  let refreshFailed = 0
  let renewError: string | null = null
  for (const row of due) {
    const platform = storePlatformOf(row.providerCode)
    if (!platform) continue
    // 原子抢占：只有检查时间仍是旧值（或为空）的那一个实例拿到本轮权利
    const claimed = await db
      .update(aiRelayAccountPool)
      .set({ healthCheckedAt: now, updatedAt: now })
      .where(
        and(
          eq(aiRelayAccountPool.id, row.id),
          row.healthCheckedAt
            ? eq(aiRelayAccountPool.healthCheckedAt, row.healthCheckedAt)
            : isNull(aiRelayAccountPool.healthCheckedAt),
        ),
      )
      .returning({ id: aiRelayAccountPool.id })
    if (claimed.length === 0) continue
    const snapshot = readStoreSnapshotFromRow(row)
    if (!snapshot || snapshot.cookies.length === 0) {
      skipped += 1
      continue
    }
    // 华为令牌约 1 小时到期，只探活不刷新等于必然掉线；先刷新再探活，云端就能自己养活会话。
    let effective = snapshot
    const renewed = await renewStoreSnapshotTokens(platform, snapshot, {
      fetchImpl: opts.fetchImpl,
      timeoutMs: opts.timeoutMs,
      nowSec: Math.floor(now.getTime() / 1000),
    })
    if (renewed.changed) {
      effective = {
        ...snapshot,
        cookies: renewed.cookies,
        renewedAt: Math.floor(now.getTime() / 1000),
      }
      if (renewed.ok) refreshed += 1
    }
    if (!renewed.ok) {
      refreshFailed += 1
      renewError = `${platform.providerCode}:${renewed.detail}`.slice(0, 240)
    }
    const result = await probeStoreSnapshot(platform, effective, {
      fetchImpl: opts.fetchImpl,
      timeoutMs: opts.timeoutMs,
      nowSec: Math.floor(now.getTime() / 1000),
    })
    // 会话刚掉的那一刻就告警，别等下次要用时才发现。只在 healthy/unknown → expired 的跳变发一次。
    if (result.state === 'expired' && row.healthStatus !== 'down') {
      await pushAlert({
        title: `商店会话掉线：${platform.label}`,
        message: `${platform.label} 登录态已失效（${result.message}），需要重新登录后由云端接管续期。`,
        severity: 'critical',
        source: 'store-session',
        metadata: { providerCode: platform.providerCode, checkedAt: now.toISOString() },
      }).catch(() => undefined)
    }
    // 刷新来的新 Cookie 也要落库，否则下一轮又拿旧令牌去换。
    const persistResult = renewed.changed ? { ...result, cookiesChanged: true } : result
    checked += 1
    if (result.state === 'alive') alive += 1
    else if (result.state === 'expired') expired += 1
    else transient += 1
    await persistProbeResult(row, snapshot, persistResult, now)
  }
  return { checked, alive, expired, transient, skipped, refreshed, refreshFailed, renewError }
}

export async function probeStoreSessionNow(
  providerCode: string,
  deps: StoreProbeDeps = {},
): Promise<{
  ok: boolean
  result?: StoreProbeResult
  summary?: StoreSessionSummary
  reason?: string
}> {
  const platform = storePlatformOf(providerCode)
  if (!platform) return { ok: false, reason: '未知的应用上架平台' }
  const row = await findStoreRow(platform.providerCode)
  if (!row) return { ok: false, reason: '未找到该平台的号池账号行' }
  const snapshot = readStoreSnapshotFromRow(row)
  if (!snapshot || snapshot.cookies.length === 0) {
    return { ok: false, reason: '该平台尚未托管会话快照，请先在桌面端登录' }
  }
  const now = new Date()
  const nowSec = deps.nowSec ?? Math.floor(now.getTime() / 1000)
  const renewed = await renewStoreSnapshotTokens(platform, snapshot, { ...deps, nowSec })
  const effective = renewed.changed
    ? { ...snapshot, cookies: renewed.cookies, renewedAt: nowSec }
    : snapshot
  const result = await probeStoreSnapshot(platform, effective, { ...deps, nowSec })
  const persistResult = renewed.changed ? { ...result, cookiesChanged: true } : result
  await persistProbeResult(row, snapshot, persistResult, now)
  const updatedSnapshot: StoreSessionSnapshot = result.cookiesChanged
    ? { ...snapshot, cookies: result.cookies, renewedAt: nowSec }
    : effective
  const nextRow: typeof row = {
    ...row,
    healthStatus:
      result.state === 'alive'
        ? 'healthy'
        : result.state === 'expired'
          ? 'down'
          : row.healthStatus === 'healthy'
            ? 'healthy'
            : 'unknown',
    healthCheckedAt: now,
    lastRefreshAt: result.state === 'alive' ? now : row.lastRefreshAt,
    lastErrorMessage: result.state === 'alive' ? null : result.message.slice(0, 500),
  }
  return {
    ok: true,
    result,
    summary: summarizeRow(nextRow, platform, updatedSnapshot),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
