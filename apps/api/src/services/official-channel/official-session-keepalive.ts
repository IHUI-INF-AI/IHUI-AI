// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅登录会话保活(2026-12-20)。
 *
 * 人社/医保网厅登录后只保存静态快照不够:官方访问票据会过期,过期后再保存只会得到
 * 登录页。这里在内置浏览器现有已登录页面上做两件事:
 *   1. 医保:定时调用页面同源的 `/login/refresh` 刷新接口,换回新的 accessToken /
 *      refreshToken 并写回 Cookie,再立刻加密保存进号池;
 *   2. 人社:定时用页面自带的加密请求能力调用一次轻量已登录接口(用户信息),
 *      让服务端滑动续期并收集轮换后的 Cookie,再写回号池。
 * 全程只在已登录的官方页面内执行,不新开浏览器窗口,不读取/外传任何票据明文。
 */
import { MEDICAL_REFRESH_PATH } from './official-session-keepalive-scripts.js'
import { open, readFile, stat, unlink } from 'node:fs/promises'
import { join } from 'node:path'

import { CdpSession, listAllCdpTargets, type CdpTarget } from './cdp-client.js'
import { buildMedicalRefreshBody, unwrapMedicalRefreshResponse } from './medical-gateway-crypto.js'
import {
  MEDICAL_COOKIE_DOMAIN_RE,
  MEDICAL_FETCH_UA,
  MEDICAL_GATEWAY_ORIGIN,
  MEDICAL_GATEWAY_SUCCESS_CODES,
  buildMedicalServerCookieAuth,
  decodeMedicalCookieToken,
  shouldRetryMedicalGatewayEnvelope,
} from './medical-gateway-session.js'
import { prepareHrssPageInfo, probeHrssInPage } from './official-page-guard.js'
import {
  applyHrssSetCookies,
  probeHrssServerSession,
  renewHrssSessionViaSso,
  saveOfficialSessionFromTargetSmart,
} from './hrss-server-client.js'
export { isHrssProbeSuccess } from './hrss-server-client.js'
import { isOfficialChannelUrl, type OfficialChannel } from './official-domains.js'
import { classifyOfficialLogin } from './profile-hints.js'
import { enterMedicalPersonalHallIfNeeded, isLoggedInOfficialPage } from './portal-reader.js'
import {
  OFFICIAL_SESSION_ENTRY_URLS,
  bestMedicalTokenCookie,
  ensureOfficialChannelTarget,
  hashOfficialToken,
  listOfficialSessionPayloads,
  loadLatestOfficialSessionPayload,
  medicalTokenKindOf,
  restoreLatestOfficialSession,
  saveOfficialSessionFromTarget,
  saveOfficialSessionPayload,
  type OfficialSessionPayload,
} from './official-session-vault.js'

const KEEPALIVE_LOCK_TTL_MS = 3 * 60_000

type OfficialKeepaliveAction =
  | 'refreshed'
  | 'page-refreshed'
  | 'restored'
  | 'probed'
  | 'saved'
  | 'idle'
  | 'skipped'
  | 'refresh-failed'
  | 'expired'
  | 'error'

interface OfficialKeepaliveChannelResult {
  channel: OfficialChannel
  action: OfficialKeepaliveAction
  ok: boolean
  code?: string | number
  message?: string
  saved?: boolean
  durationMs: number
}

interface OfficialKeepaliveRunResult {
  ranAt: string
  skippedByLock?: boolean
  results: OfficialKeepaliveChannelResult[]
}

let lastRun: OfficialKeepaliveRunResult | null = null
let medicalServerRefreshCooldownUntilMs = 0
/** 刷新成功但号池写盘暂时失败时暂存的新票据，下一轮优先续写并继续用新票据刷新 */
let pendingMedicalPayload: OfficialSessionPayload | null = null
const MEDICAL_REFRESH_PROTOCOL_COOLDOWN_MS = 10 * 60_000
const MEDICAL_REFRESH_PROTOCOL_ERROR_CODES = new Set(['decrypt-error', 'bad-response', 'no-token'])

function medicalRefreshCooldownFailure(): MedicalServerRefreshResult | null {
  if (Date.now() >= medicalServerRefreshCooldownUntilMs) return null
  return {
    ok: false,
    code: 'protocol-cooldown',
    message: '刷新接口响应格式异常，当前改由官方页面自愈续期',
  }
}

export function officialSessionKeepaliveSnapshot(): OfficialKeepaliveRunResult | null {
  return lastRun
    ? { ranAt: lastRun.ranAt, skippedByLock: lastRun.skippedByLock, results: [...lastRun.results] }
    : null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return ''
}

export interface MedicalRefreshTokens {
  accessToken: string
  refreshToken: string
  accessTokenCookieName?: string
  refreshTokenCookieName?: string
}

/** 递归提取医保刷新响应里的新票据，兼容字段名改版如 newAccessToken / authRefreshToken */
export function extractMedicalRefreshTokens(body: unknown): MedicalRefreshTokens {
  let accessToken = ''
  let refreshToken = ''
  let accessScore = 0
  let refreshScore = 0
  const visit = (value: unknown, depth: number): void => {
    if (depth > 4) return
    const record = asRecord(value)
    if (!record) return
    for (const [key, raw] of Object.entries(record)) {
      const kind = medicalTokenKindOf(key)
      if (typeof raw === 'string' && raw.trim().length > 0 && raw.length <= 4096) {
        const trimmed = raw.trim()
        if (kind?.kind === 'access' && kind.score > accessScore) {
          accessToken = trimmed
          accessScore = kind.score
        }
        if (kind?.kind === 'refresh' && kind.score > refreshScore) {
          refreshToken = trimmed
          refreshScore = kind.score
        }
      } else if (raw && typeof raw === 'object') {
        visit(raw, depth + 1)
      }
    }
  }
  visit(body, 0)
  return { accessToken, refreshToken }
}

/** 官方改为通过 Set-Cookie 下发新票据时，从响应头里兜底提取(兼容 Cookie 名改版) */
export function extractMedicalRefreshTokensFromSetCookie(
  setCookies: string[],
): MedicalRefreshTokens {
  let accessToken = ''
  let refreshToken = ''
  let accessName = ''
  let refreshName = ''
  let accessScore = 0
  let refreshScore = 0
  for (const raw of setCookies) {
    const firstPart = raw.split(';', 1)[0] ?? ''
    const eq = firstPart.indexOf('=')
    if (eq <= 0) continue
    const originalName = firstPart.slice(0, eq).trim()
    const kind = medicalTokenKindOf(originalName)
    if (!kind) continue
    const rawValue = firstPart.slice(eq + 1).trim()
    if (!rawValue) continue
    const value = decodeMedicalCookieToken(rawValue)
    if (kind.kind === 'access' && kind.score > accessScore) {
      accessToken = value
      accessName = originalName
      accessScore = kind.score
    }
    if (kind.kind === 'refresh' && kind.score > refreshScore) {
      refreshToken = value
      refreshName = originalName
      refreshScore = kind.score
    }
  }
  return {
    accessToken,
    refreshToken,
    ...(accessName ? { accessTokenCookieName: accessName } : {}),
    ...(refreshName ? { refreshTokenCookieName: refreshName } : {}),
  }
}

const MEDICAL_ERROR_MESSAGE_RE =
  /失败|过期|异常|错误|无效|未登录|重新登录|下线|失效|非法|拒绝|其他设备|异地|expired|invalid|unauthorized|fail/i

function hasMedicalErrorFields(record: Record<string, unknown>): boolean {
  if (String(record.type ?? '').toLowerCase() === 'error') return true
  if (record.success === false) return true
  const message = `${textOf(record.message)} ${textOf(record.msg)} ${textOf(record.error)}`.trim()
  return Boolean(message && MEDICAL_ERROR_MESSAGE_RE.test(message))
}

/** 判断响应里是否存在明确的失败信号，避免在成功码改版时把真正的错误当成功 */
export function hasMedicalRefreshErrorSignal(body: unknown): boolean {
  const record = asRecord(body)
  if (!record) return false
  if (hasMedicalErrorFields(record)) return true
  const data = asRecord(record.data)
  return data ? hasMedicalErrorFields(data) : false
}

/** 成功码改版但已下发新票据、且无任何明确失败信号时，应继续按成功处理 */
export function shouldAcceptMedicalRefreshPayload(
  success: boolean,
  errorSignal: boolean,
  hasTokens: boolean,
): boolean {
  if (success) return true
  return !errorSignal && hasTokens
}

/** 判断医保刷新响应是否成功(官方失败时 type=error,code 如 163396) */
export function isMedicalRefreshSuccess(body: unknown): boolean {
  const record = asRecord(body)
  if (!record) return false
  if (hasMedicalErrorFields(record)) return false
  const data = asRecord(record.data)
  if (data && hasMedicalErrorFields(data)) return false
  if (record.success === true) return true
  const code = textOf(record.code).trim()
  if (MEDICAL_GATEWAY_SUCCESS_CODES.has(code)) return true
  if (!data) return false
  if (data.success === true) return true
  return MEDICAL_GATEWAY_SUCCESS_CODES.has(textOf(data.code).trim())
}

interface PageInfo {
  url: string
  title: string
  text: string
}

async function readPageInfo(session: CdpSession, timeoutMs = 8000): Promise<PageInfo> {
  const info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
    "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 6000) }))()",
    timeoutMs,
  )
  return { url: info?.url ?? '', title: info?.title ?? '', text: info?.text ?? '' }
}

const MEDICAL_DISCOVERY_INTERVAL_MS = 10 * 60_000
let preferredMedicalRefreshPath = MEDICAL_REFRESH_PATH
let discoveredMedicalRefreshPaths: string[] = []
let lastMedicalRefreshDiscoveryAtMs = 0

/** 从官方前端脚本里提取可能的刷新接口路径，用于接口路径改版后的自动发现 */
export function extractMedicalRefreshPathsFromText(text: string): string[] {
  if (!text) return []
  const scores = new Map<string, number>()
  const add = (pathname: string, score: number): void => {
    scores.set(pathname, Math.max(scores.get(pathname) ?? 0, score))
  }
  const basePrefixes = new Set<string>()
  for (const item of text.matchAll(/P_USC_PATH\s*:\s*["']([^"']+)["']/gi)) {
    if (item[1]?.startsWith('/')) basePrefixes.add(item[1].replace(/\/+$/, ''))
  }
  for (const item of text.matchAll(/["'`](\/hsa-pss-pw\/[A-Za-z0-9/_\-.]+)["'`]/gi)) {
    const prefix = item[1]?.replace(/\/+$/, '')
    if (prefix && prefix.length > '/hsa-pss-pw'.length) basePrefixes.add(prefix)
  }
  const pattern = /["'`](\/[A-Za-z0-9/_\-.?=&%:]{2,240}refresh[A-Za-z0-9/_\-.?=&%:]{0,120})["'`]/gi
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text))) {
    const refreshPath = match[1] ?? ''
    const pathname = (refreshPath.split(/[?#]/)[0] ?? '').replace(/\/{2,}/g, '/')
    if (!pathname.startsWith('/') || !/refresh/i.test(pathname)) continue
    if (/\.(?:js|css|map|png|jpe?g|gif|svg|ico|woff2?)$/i.test(pathname)) continue
    let score = 1
    if (/\/login\//i.test(pathname)) score += 4
    if (/^\/hsa-pss-pw\/.*\/login\/refresh$/i.test(pathname)) score += 8
    if (/^\/hsa-pss-pw\//i.test(pathname)) score += 3
    if (/\/refresh$/i.test(pathname)) score += 2
    add(pathname, score)
    if (!/^\/hsa-pss-pw\/web\/pw\/forward\//i.test(pathname)) {
      for (const prefix of basePrefixes) {
        add(`${prefix}${pathname}`, score + 6)
      }
    }
  }
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .slice(0, 8)
    .map(([pathname]) => pathname)
}

async function discoverMedicalRefreshPathsFromPage(): Promise<string[]> {
  const now = Date.now()
  if (now - lastMedicalRefreshDiscoveryAtMs < MEDICAL_DISCOVERY_INTERVAL_MS) {
    return discoveredMedicalRefreshPaths
  }
  lastMedicalRefreshDiscoveryAtMs = now
  try {
    const pageUrls = [
      `${MEDICAL_GATEWAY_ORIGIN}/hallEnter/`,
      `${MEDICAL_GATEWAY_ORIGIN}/hallPersonal/`,
    ]
    const pages = await Promise.all(
      pageUrls.map((pageUrl) =>
        fetch(pageUrl, {
          headers: { 'User-Agent': MEDICAL_FETCH_UA, Accept: 'text/html,application/xhtml+xml' },
          signal: AbortSignal.timeout(8000),
        })
          .then((response) => (response.ok ? response.text() : ''))
          .then((html) => ({ pageUrl, html }))
          .catch(() => ({ pageUrl, html: '' })),
      ),
    )
    const scriptUrls: URL[] = []
    for (const { pageUrl, html } of pages) {
      if (!html) continue
      for (const match of html.matchAll(
        /<script[^>]+src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi,
      )) {
        const src = match[1] || match[2] || match[3] || ''
        try {
          const resolved = new URL(src, pageUrl)
          if (resolved.protocol !== 'https:') continue
          if (!/(?:^|\.)ybj\.jl\.gov\.cn$/i.test(resolved.hostname)) continue
          if (!/\.js$/i.test(resolved.pathname)) continue
          if (scriptUrls.some((item) => item.href === resolved.href)) continue
          scriptUrls.push(resolved)
        } catch {
          // 忽略无法解析的脚本地址
        }
        if (scriptUrls.length >= 24) break
      }
      if (scriptUrls.length >= 24) break
    }
    if (scriptUrls.length === 0) return discoveredMedicalRefreshPaths
    const texts = await Promise.all(
      scriptUrls.map((url) =>
        fetch(url, {
          headers: { 'User-Agent': MEDICAL_FETCH_UA, Accept: '*/*' },
          signal: AbortSignal.timeout(8000),
        })
          .then((response) => (response.ok ? response.text() : ''))
          .catch(() => ''),
      ),
    )
    const found = new Set<string>()
    for (const text of texts) {
      for (const pathname of extractMedicalRefreshPathsFromText(text)) found.add(pathname)
    }
    if (found.size > 0) discoveredMedicalRefreshPaths = [...found].slice(0, 8)
  } catch {
    // 页面或脚本暂不可达时保留已有候选
  }
  return discoveredMedicalRefreshPaths
}

interface MedicalServerRefreshResult {
  ok: boolean
  code?: string
  message?: string
  tokens?: MedicalRefreshTokens
}

export { decodeMedicalCookieToken } from './medical-gateway-session.js'

/** 直接用号池里的刷新票据调医保官方刷新接口,不依赖内置浏览器页面在前台 */
async function refreshMedicalServerSide(
  payload: OfficialSessionPayload,
): Promise<MedicalServerRefreshResult> {
  const { refreshToken, accessToken, cookieHeader } = buildMedicalServerCookieAuth(payload)
  if (!refreshToken) {
    return { ok: false, code: 'missing-token', message: '号池医保会话缺少刷新票据' }
  }
  const attempt = async (
    pathname: string,
    wrapInData: boolean,
  ): Promise<MedicalServerRefreshResult> => {
    let requestBody: string
    try {
      requestBody = buildMedicalRefreshBody(refreshToken, Date.now(), { wrapInData }).body
    } catch (error) {
      return {
        ok: false,
        code: 'crypto-error',
        message: `医保刷新报文构造失败: ${(error as Error).message}`.slice(0, 300),
      }
    }
    try {
      const response = await fetch(`${MEDICAL_GATEWAY_ORIGIN}${pathname}`, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(accessToken ? { accessToken } : {}),
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
          encryptFlag: 'true',
          Origin: MEDICAL_GATEWAY_ORIGIN,
          Referer: `${MEDICAL_GATEWAY_ORIGIN}/hallEnter/`,
          'User-Agent': MEDICAL_FETCH_UA,
        },
        body: requestBody,
      })
      const raw = await response.text()
      const setCookieHeaders =
        typeof response.headers.getSetCookie === 'function'
          ? response.headers.getSetCookie()
          : response.headers.get('set-cookie')
            ? [response.headers.get('set-cookie') as string]
            : []
      const cookieTokens = extractMedicalRefreshTokensFromSetCookie(setCookieHeaders)
      const hasCookieTokens = Boolean(cookieTokens.accessToken || cookieTokens.refreshToken)
      const cookieSuccess = (): MedicalServerRefreshResult => ({
        ok: true,
        code: '0',
        message: '医保登录票据已刷新（Cookie 下发）',
        tokens: cookieTokens,
      })
      let parsed: unknown = null
      try {
        parsed = JSON.parse(raw)
      } catch {
        if (hasCookieTokens) return cookieSuccess()
        return { ok: false, code: 'bad-response', message: '医保刷新接口返回非 JSON 响应' }
      }
      let body: unknown
      try {
        body = unwrapMedicalRefreshResponse(parsed)
      } catch {
        if (hasCookieTokens) return cookieSuccess()
        return { ok: false, code: 'decrypt-error', message: '医保刷新响应解密失败' }
      }
      const record = asRecord(body)
      if (!record) {
        if (hasCookieTokens) return cookieSuccess()
        return { ok: false, code: 'bad-response', message: '医保刷新接口返回异常' }
      }
      const bodyTokens = extractMedicalRefreshTokens(record)
      const hasAnyTokens =
        Boolean(bodyTokens.accessToken || bodyTokens.refreshToken) || hasCookieTokens
      // 官方把成功码从 0 改成其他值时，只要未出现明确失败信号且确实下发了新票据，就继续按成功处理
      if (
        !shouldAcceptMedicalRefreshPayload(
          isMedicalRefreshSuccess(record),
          hasMedicalRefreshErrorSignal(record),
          hasAnyTokens,
        )
      ) {
        const nested = asRecord(record.data)
        return {
          ok: false,
          code: textOf(record.code).trim() || textOf(nested?.code).trim() || undefined,
          message:
            textOf(record.message || record.msg || nested?.message || nested?.msg).slice(0, 300) ||
            '医保登录票据刷新失败',
        }
      }
      const tokens = bodyTokens
      const mergedTokens: MedicalRefreshTokens = {
        accessToken: tokens.accessToken || cookieTokens.accessToken,
        refreshToken: tokens.refreshToken || cookieTokens.refreshToken,
        ...(cookieTokens.accessTokenCookieName
          ? { accessTokenCookieName: cookieTokens.accessTokenCookieName }
          : {}),
        ...(cookieTokens.refreshTokenCookieName
          ? { refreshTokenCookieName: cookieTokens.refreshTokenCookieName }
          : {}),
      }
      if (!mergedTokens.accessToken && !mergedTokens.refreshToken) {
        if (hasCookieTokens) return cookieSuccess()
        return { ok: false, code: 'no-token', message: '医保刷新响应未返回新票据' }
      }
      return {
        ok: true,
        code: textOf(record.code).trim() || undefined,
        message: textOf(record.message || record.msg).slice(0, 300) || '医保登录票据已刷新',
        tokens: mergedTokens,
      }
    } catch (error) {
      return {
        ok: false,
        code: 'network-error',
        message: `医保刷新请求异常: ${(error as Error).message}`.slice(0, 300),
      }
    }
  }
  const tryPath = async (pathname: string): Promise<MedicalServerRefreshResult> => {
    const first = await attempt(pathname, false)
    if (first.ok || !shouldRetryMedicalRefreshWithWrappedEnvelope(first)) return first
    const second = await attempt(pathname, true)
    return second.ok ? second : second.code ? second : first
  }
  let result = await tryPath(preferredMedicalRefreshPath)
  if (!result.ok && shouldRetryMedicalRefreshWithWrappedEnvelope(result)) {
    const tried = new Set<string>([preferredMedicalRefreshPath])
    for (const pathname of discoveredMedicalRefreshPaths) {
      if (tried.has(pathname)) continue
      tried.add(pathname)
      const alternative = await tryPath(pathname)
      if (alternative.ok) {
        preferredMedicalRefreshPath = pathname
        discoveredMedicalRefreshPaths = [pathname, ...discoveredMedicalRefreshPaths].filter(
          (item, index, list) => list.indexOf(item) === index,
        )
        return alternative
      }
    }
    const discovered = await discoverMedicalRefreshPathsFromPage()
    for (const pathname of discovered) {
      if (tried.has(pathname)) continue
      tried.add(pathname)
      const alternative = await tryPath(pathname)
      if (alternative.ok) {
        preferredMedicalRefreshPath = pathname
        return alternative
      }
    }
    // 协议异常时清掉发现缓存，下一次重试立刻重新抓取官方最新前端脚本
    lastMedicalRefreshDiscoveryAtMs = 0
  }
  return result
}

/** 裸信封被官方改版/拒收时，只在明确的协议/网关异常下再试一次外层 data 包裹，避免重复消耗票据 */
export function shouldRetryMedicalRefreshWithWrappedEnvelope(
  result: MedicalServerRefreshResult,
): boolean {
  return shouldRetryMedicalGatewayEnvelope(result)
}

async function persistMedicalRefreshedPayload(
  payload: OfficialSessionPayload,
  tokens: MedicalRefreshTokens,
): Promise<{ saved: boolean; payload: OfficialSessionPayload }> {
  const encodedAccess = tokens.accessToken ? encodeURIComponent(tokens.accessToken) : ''
  const encodedRefresh = tokens.refreshToken ? encodeURIComponent(tokens.refreshToken) : ''
  const accessName = tokens.accessTokenCookieName || 'service-mall-accesstoken'
  const refreshName = tokens.refreshTokenCookieName || 'service-mall-refreshtoken'
  const updatedCookies = payload.cookies.flatMap((cookie) => {
    if (cookie.name === accessName && encodedAccess) {
      return cookie.value === encodedAccess
        ? [cookie]
        : [{ ...cookie, value: encodedAccess, expires: undefined, session: true }]
    }
    if (cookie.name === refreshName && encodedRefresh) {
      return cookie.value === encodedRefresh
        ? [cookie]
        : [{ ...cookie, value: encodedRefresh, expires: undefined, session: true }]
    }
    // 官方更换票据 Cookie 名时清掉旧名，避免旧名的过期 Cookie 干扰读取
    if (
      (cookie.name === 'service-mall-accesstoken' && accessName !== cookie.name && encodedAccess) ||
      (cookie.name === 'service-mall-refreshtoken' && refreshName !== cookie.name && encodedRefresh)
    ) {
      return []
    }
    return [cookie]
  })
  for (const [name, value] of [
    [accessName, encodedAccess],
    [refreshName, encodedRefresh],
  ] as const) {
    if (updatedCookies.some((cookie) => cookie.name === name) || !value) continue
    updatedCookies.push({
      name,
      value,
      domain: 'wt.hs.ybj.jl.gov.cn',
      path: '/',
      secure: true,
      httpOnly: false,
      session: true,
    })
  }
  const previousRefreshValue =
    bestMedicalTokenCookie(payload.cookies, 'refresh', (cookie) =>
      MEDICAL_COOKIE_DOMAIN_RE.test(cookie.domain),
    )?.value ?? ''
  const supersededHashes = [...(payload.supersededRefreshTokenHashes ?? [])]
  if (previousRefreshValue && encodedRefresh && previousRefreshValue !== encodedRefresh) {
    const previousHash = hashOfficialToken(previousRefreshValue)
    if (!supersededHashes.includes(previousHash)) supersededHashes.push(previousHash)
  }
  const nextPayload: OfficialSessionPayload = {
    ...payload,
    cookies: updatedCookies,
    expiresAt: null,
    lastRefreshedAt: new Date().toISOString(),
    supersededRefreshTokenHashes: supersededHashes.slice(-8),
  }
  let meta = await saveOfficialSessionPayload(nextPayload).catch(() => null)
  if (!meta) {
    await new Promise((resolve) => setTimeout(resolve, 150))
    meta = await saveOfficialSessionPayload(nextPayload).catch(() => null)
  }
  // 即使号池临时写盘失败也把新票据留在内存并交给浏览器同步，避免已轮换的旧刷新票据被官方作废后彻底丢会话
  const saved = Boolean(meta)
  pendingMedicalPayload = saved ? null : nextPayload
  return { saved, payload: nextPayload }
}

async function currentMedicalPayload(): Promise<OfficialSessionPayload | null> {
  if (pendingMedicalPayload) {
    const meta = await saveOfficialSessionPayload(pendingMedicalPayload).catch(() => null)
    if (meta) {
      pendingMedicalPayload = null
    } else {
      return pendingMedicalPayload
    }
  }
  return loadLatestOfficialSessionPayload('medical')
}

/** 轮询官方页面直到已登录，必要时自动点“进入个人网厅”（页面脚本加载有快有慢，不能只等固定 4.5 秒） */
async function waitForMedicalLoggedIn(session: CdpSession, timeoutMs = 12_000): Promise<PageInfo> {
  const deadline = Date.now() + timeoutMs
  let info: PageInfo = { url: '', title: '', text: '' }
  while (Date.now() < deadline) {
    info = await readPageInfo(session, 4000).catch(() => info)
    if (
      /进入个人网厅/.test(info.text) &&
      !/personLogin|扫码登录/i.test(`${info.url} ${info.title}`)
    ) {
      const entered = await enterMedicalPersonalHallIfNeeded(session).catch(() => null)
      if (entered) info = { url: entered.url, title: entered.title, text: entered.text }
    }
    if (isLoggedIn('medical', info)) return info
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  return info
}

/** 把服务端已刷新的医保 Cookie 同步到内置浏览器页面并确认页面仍保持登录态 */
/** 医保单位网厅页面(单位经办人登录的 /hallUnit/ 路由)不参与个人网厅保活,避免被切到 personLogin */
export function isMedicalUnitHallUrl(url: string): boolean {
  return /\/hallUnit(?:\/|$|#)/i.test(url)
}

async function syncMedicalCookiesToBrowser(payload: OfficialSessionPayload): Promise<boolean> {
  const targets = (await findChannelTargets('medical')).filter(
    (target) => !isMedicalUnitHallUrl(target.url),
  )
  const target = targets[0]
  if (!target) return false
  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    for (const cookie of payload.cookies) {
      if (
        !MEDICAL_COOKIE_DOMAIN_RE.test(cookie.domain) &&
        !/user\.jl\.gov\.cn$/i.test(cookie.domain)
      ) {
        continue
      }
      await session.setCookie({ ...cookie }).catch(() => false)
    }
    const before = await readPageInfo(session, 4000).catch(() => null)
    if (before && /hallPersonal\//i.test(before.url)) {
      await session.send('Page.reload', { ignoreCache: true }).catch(() => undefined)
    } else {
      await session
        .send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical })
        .catch(() => undefined)
    }
    let info = await waitForMedicalLoggedIn(session, 12_000)
    if (isLoggedIn('medical', info)) return true
    await session
      .send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical })
      .catch(() => undefined)
    info = await waitForMedicalLoggedIn(session, 8000)
    return isLoggedIn('medical', info)
  } catch {
    return false
  } finally {
    session?.close()
  }
}

function isLoggedIn(channel: OfficialChannel, info: PageInfo): boolean {
  return channel === 'tax' ? classifyOfficialLogin(info) === true : isLoggedInOfficialPage(info)
}

async function findChannelTargets(channel: OfficialChannel): Promise<CdpTarget[]> {
  return (await listAllCdpTargets().catch(() => [])).filter(
    (target) => target.type === 'page' && isOfficialChannelUrl(channel, target.url),
  )
}

async function saveAfterKeepalive(
  channel: OfficialChannel,
  session: CdpSession,
  info: PageInfo,
  _payload: OfficialSessionPayload | null,
): Promise<boolean> {
  // 保存统一走 smart 包装：人社按浏览器当前真实账号解析个人/单位标签，不把最新 payload 的标签强套到当前页面。
  const meta = await saveOfficialSessionFromTargetSmart(channel, session, {
    url: info.url,
    title: info.title,
    text: info.text,
  })
  return Boolean(meta)
}

async function tryServerMedicalRefresh(
  payload: OfficialSessionPayload | null,
  startedAt: number,
): Promise<{
  result: OfficialKeepaliveChannelResult | null
  failure: MedicalServerRefreshResult | null
}> {
  if (!payload) return { result: null, failure: null }
  const refreshed = await refreshMedicalServerSide(payload)
  if (!refreshed.ok || !refreshed.tokens) {
    if (refreshed.code && MEDICAL_REFRESH_PROTOCOL_ERROR_CODES.has(refreshed.code)) {
      medicalServerRefreshCooldownUntilMs = Date.now() + MEDICAL_REFRESH_PROTOCOL_COOLDOWN_MS
    }
    return { result: null, failure: refreshed }
  }
  medicalServerRefreshCooldownUntilMs = 0
  const persisted = await persistMedicalRefreshedPayload(payload, refreshed.tokens)
  await syncMedicalCookiesToBrowser(persisted.payload).catch(() => false)
  return {
    result: {
      channel: 'medical',
      action: 'refreshed',
      ok: true,
      code: refreshed.code,
      message: persisted.saved
        ? refreshed.message || '医保登录票据已刷新'
        : `${refreshed.message || '医保登录票据已刷新'}（号池保存待重试）`,
      saved: persisted.saved,
      durationMs: Date.now() - startedAt,
    },
    failure: null,
  }
}

/**
 * 服务端刷新接口因官方改版/字段变更失效时的兜底：让内置浏览器里的官方页面自己重载，
 * 由官方最新前端代码决定如何续期/换票，再把浏览器里最新 Cookie 写回号池。
 * 这样接口路径、请求头或加密信封变化时，不再依赖我们硬编码的旧协议。
 */
async function tryMedicalPageFallback(
  payload: OfficialSessionPayload | null,
  session: CdpSession,
): Promise<{ ok: boolean; info: PageInfo; saved: boolean; message: string }> {
  let info: PageInfo = { url: '', title: '', text: '' }
  try {
    const before = await readPageInfo(session).catch(() => null)
    if (before && /hallPersonal\//i.test(before.url)) {
      await session.send('Page.reload', { ignoreCache: true }).catch(() => undefined)
    } else {
      await session
        .send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical })
        .catch(() => undefined)
    }
    info = await waitForMedicalLoggedIn(session, 12_000)

    // 被官方页面强制登出或页面脚本清掉本地态时，用号池里仍有效的会话把官方页面恢复回来；
    // 号池票据若已真正失效，官方页面会回到登录入口，不会把登录页状态写回号池。
    let recoveredFromPool = false
    if (!isLoggedIn('medical', info) && payload) {
      const restored = await restoreLatestOfficialSession(
        'medical',
        session,
        OFFICIAL_SESSION_ENTRY_URLS.medical,
      ).catch(() => null)
      if (restored) {
        info = await waitForMedicalLoggedIn(session, 10_000)
        recoveredFromPool = isLoggedIn('medical', info)
      }
    }

    if (!isLoggedIn('medical', info) && !/hallPersonal\//i.test(info.url)) {
      await session
        .send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical })
        .catch(() => undefined)
      info = await waitForMedicalLoggedIn(session, 6000)
    }

    if (!isLoggedIn('medical', info)) {
      return {
        ok: false,
        info,
        saved: false,
        message: '官方页面重载并尝试恢复号池后仍未保持登录态',
      }
    }
    const saved = await saveOfficialSessionFromTarget('medical', session, {
      url: info.url,
      title: info.title,
      text: info.text,
      accountLabel: payload?.accountLabel,
    }).then(Boolean)
    return {
      ok: true,
      info,
      saved,
      message: recoveredFromPool
        ? '服务端刷新接口不可用，已用号池会话恢复官方页面并保存最新登录态'
        : '服务端刷新接口不可用，已由官方页面自愈并保存最新登录态',
    }
  } catch (error) {
    return {
      ok: false,
      info,
      saved: false,
      message: `官方页面自愈失败: ${(error as Error).message}`.slice(0, 300),
    }
  }
}

async function runMedicalKeepalive(): Promise<OfficialKeepaliveChannelResult> {
  const startedAt = Date.now()
  const payload = await currentMedicalPayload()
  const allTargets = await findChannelTargets('medical')
  const unitHallTargets = allTargets.filter((target) => isMedicalUnitHallUrl(target.url))
  const targets = allTargets.filter((target) => !isMedicalUnitHallUrl(target.url))
  // 医保单位网厅与个人网厅同域但登录体系不同：单位业务页打开时绝不能被个人网厅保活导航走
  if (targets.length === 0 && unitHallTargets.length > 0) {
    return {
      channel: 'medical',
      action: 'skipped',
      ok: true,
      message: '检测到医保单位网厅页面，本轮跳过个人网厅保活，避免切走单位业务页',
      durationMs: Date.now() - startedAt,
    }
  }
  if (targets.length === 0) {
    const server = await tryServerMedicalRefresh(payload, startedAt)
    if (server.result) return server.result
    if (!payload) {
      return {
        channel: 'medical',
        action: 'skipped',
        ok: false,
        message: server.failure?.message || '没有打开的医保官方页面',
        code: server.failure?.code,
        durationMs: Date.now() - startedAt,
      }
    }
    // 内置浏览器还开着但医保标签被关掉时，复用现有停靠浏览器重新打开医保入口页做页面自愈
    const ensured = await ensureOfficialChannelTarget('medical').catch(() => null)
    if (ensured) {
      const freshTargets = await findChannelTargets('medical')
      const target =
        freshTargets.find((item) => item.id === ensured.id) ?? freshTargets[0] ?? ensured
      let session: CdpSession | null = null
      try {
        session = await CdpSession.open(target)
        const fallback = await tryMedicalPageFallback(payload, session)
        if (fallback.ok) {
          return {
            channel: 'medical',
            action: 'page-refreshed',
            ok: true,
            message: fallback.message,
            saved: fallback.saved,
            durationMs: Date.now() - startedAt,
          }
        }
        return {
          channel: 'medical',
          action: 'refresh-failed',
          ok: false,
          code: server.failure?.code,
          message: `${server.failure?.message || '医保旧票据无法续期'}；${fallback.message}`.slice(
            0,
            300,
          ),
          saved: false,
          durationMs: Date.now() - startedAt,
        }
      } catch {
        // 重新打开的页面不可达时按未打开页面处理
      } finally {
        session?.close()
      }
    }
    return {
      channel: 'medical',
      action: 'idle',
      ok: false,
      code: server.failure?.code,
      message: server.failure?.message || '医保旧票据无法续期，等待重新登录',
      durationMs: Date.now() - startedAt,
    }
  }

  let chosen: { target: CdpTarget; session: CdpSession; info: PageInfo; loggedIn: boolean } | null =
    null
  for (const target of targets.slice(0, 6)) {
    let session: CdpSession | null = null
    try {
      session = await CdpSession.open(target)
      let info = await readPageInfo(session)
      // 扫码后先停在 hallEnter 欢迎页,先点“进入个人网厅”换发正式业务会话,不能拿旧 Cookie 刷新
      if (
        /进入个人网厅/.test(info.text) &&
        !/personLogin|扫码登录/i.test(`${info.url} ${info.title}`)
      ) {
        const entered = await enterMedicalPersonalHallIfNeeded(session).catch(() => null)
        if (entered) info = { url: entered.url, title: entered.title, text: entered.text }
      }
      const loggedIn = isLoggedIn('medical', { ...info, url: info.url || target.url })
      if (loggedIn) {
        chosen?.session.close()
        chosen = { target, session, info, loggedIn }
        break
      }
      if (!chosen) chosen = { target, session, info, loggedIn }
      else session.close()
    } catch {
      session?.close()
    }
  }
  if (!chosen) {
    const server = await tryServerMedicalRefresh(payload, startedAt)
    if (server.result) return server.result
    return {
      channel: 'medical',
      action: 'skipped',
      ok: false,
      message: '医保官方页面暂不可达',
      durationMs: Date.now() - startedAt,
    }
  }
  const { session, info, loggedIn } = chosen
  try {
    if (loggedIn) {
      if (!payload) {
        const saved = await saveAfterKeepalive('medical', session, info, payload)
        return {
          channel: 'medical',
          action: 'saved',
          ok: saved,
          message: saved ? '已保存当前医保登录会话' : '医保登录会话保存失败',
          saved,
          durationMs: Date.now() - startedAt,
        }
      }
      const loginCooldown = medicalRefreshCooldownFailure()
      const server = loginCooldown
        ? { result: null, failure: loginCooldown }
        : await tryServerMedicalRefresh(payload, startedAt)
      if (server.result) return server.result
      const fallback = await tryMedicalPageFallback(payload, session)
      if (fallback.ok) {
        return {
          channel: 'medical',
          action: 'page-refreshed',
          ok: true,
          message: fallback.message,
          saved: fallback.saved,
          durationMs: Date.now() - startedAt,
        }
      }
      const saved = isLoggedIn('medical', fallback.info)
        ? await saveAfterKeepalive('medical', session, fallback.info, payload)
        : false
      return {
        channel: 'medical',
        action: 'refresh-failed',
        ok: false,
        code: server.failure?.code,
        message: `${server.failure?.message || '医保登录票据刷新失败'}；${fallback.message}`.slice(
          0,
          300,
        ),
        saved,
        durationMs: Date.now() - startedAt,
      }
    }

    // 页面停在被强制登出后的登录页时，先尝试服务端换票；换票接口也失效则用号池恢复官方页面自愈
    const pageCooldown = medicalRefreshCooldownFailure()
    const server = pageCooldown
      ? { result: null, failure: pageCooldown }
      : await tryServerMedicalRefresh(payload, startedAt)
    if (server.result) return server.result
    const serverFailure = server.failure
    if (payload) {
      const fallback = await tryMedicalPageFallback(payload, session)
      if (fallback.ok) {
        return {
          channel: 'medical',
          action: 'page-refreshed',
          ok: true,
          message: fallback.message,
          saved: fallback.saved,
          durationMs: Date.now() - startedAt,
        }
      }
      return {
        channel: 'medical',
        action: 'idle',
        ok: false,
        code: serverFailure?.code,
        message: `${serverFailure?.message || '医保旧票据无法续期'}；${fallback.message}`.slice(
          0,
          300,
        ),
        durationMs: Date.now() - startedAt,
      }
    }
    return {
      channel: 'medical',
      action: 'idle',
      ok: false,
      code: serverFailure?.code,
      message: serverFailure?.message || '当前未登录，等待重新登录',
      durationMs: Date.now() - startedAt,
    }
  } catch (error) {
    return {
      channel: 'medical',
      action: 'error',
      ok: false,
      message: (error as Error).message.slice(0, 300),
      durationMs: Date.now() - startedAt,
    }
  } finally {
    session.close()
  }
}

interface HrssServerCandidateOutcome {
  usable: OfficialSessionPayload | null
  probed: Awaited<ReturnType<typeof probeHrssServerSession>> | null
  renewDetail: string
  /** 本轮是否真的向官方统一认证发起了静默换票（用于过期后的冷却节流，避免每 5 分钟反复打登录链） */
  renewAttempted?: boolean
}

/**
 * 用服务端直连探测号池里的人社会话，失效时尝试统一认证静默换票。
 * 返回已写回续期票据和 lastRefreshedAt 的可用载荷，避免页面探活误判后继续用失效 Cookie。
 */
async function probeHrssCandidateWithRetry(
  payload: OfficialSessionPayload,
): Promise<Awaited<ReturnType<typeof probeHrssServerSession>>> {
  const first = await probeHrssServerSession(payload)
  // 网络抖动/官方短暂超时返回 error 时立刻再试一次；只有官方明确返回 expired 才进入过期流程，
  // 避免一次瞬时网络失败把有效账号误判为失效并触发无谓重新登录。
  if (first.status !== 'error') return first
  await new Promise((resolve) => setTimeout(resolve, 1200))
  return probeHrssServerSession(payload)
}

async function refreshHrssServerCandidate(
  candidate: OfficialSessionPayload,
): Promise<HrssServerCandidateOutcome> {
  let lastRenewDetail = ''
  let renewAttempted = false
  const proactiveIntervalMs = 30 * 60_000
  const lastSsoAttempt = candidate.lastSsoRenewAt
    ? Date.parse(candidate.lastSsoRenewAt)
    : Number.NaN
  const ssoCooldownActive =
    Number.isFinite(lastSsoAttempt) && Date.now() - lastSsoAttempt < proactiveIntervalMs
  const probed = await probeHrssCandidateWithRetry(candidate)
  let activeProbed = probed
  let usable: OfficialSessionPayload | null = probed.ok ? candidate : null
  if (probed.ok) {
    // 业务票仍有效时也定期回访一次官方统一认证链：既确认主会话仍存活，
    // 能换到新票就提前轮换并复核，不能换也保持当前有效会话，避免等票据过期才发现。
    if (!ssoCooldownActive) {
      renewAttempted = true
      const renewed = await renewHrssSessionViaSso(candidate)
      lastRenewDetail = renewed.detail
      if (renewed.renewed) {
        const recheck = await probeHrssServerSession(renewed.payload)
        if (recheck.ok) {
          usable = renewed.payload
          activeProbed = recheck
        } else {
          // 新票复核未通过时不替换原有效会话，但同样记录尝试时间，避免下一轮继续高频回访。
          usable = { ...candidate, lastSsoRenewAt: new Date().toISOString() }
        }
      } else {
        usable = { ...candidate, lastSsoRenewAt: new Date().toISOString() }
      }
    }
  }
  if (!probed.ok && probed.status === 'expired') {
    // 业务票过期时，若号池里的吉林省统一认证 Cookie 仍有效，先走官方 loginByJsb 静默换票再复核。
    // 若刚尝试过仍在冷却期，不再每 5 分钟重复打官方统一认证链，避免触发频控影响其他账号。
    if (ssoCooldownActive) {
      lastRenewDetail = '统一认证静默续签冷却中，登录态已过期，需要重新登录'
    } else {
      renewAttempted = true
      const renewed = await renewHrssSessionViaSso(candidate)
      lastRenewDetail = renewed.detail
      if (renewed.renewed) {
        const recheck = await probeHrssServerSession(renewed.payload)
        if (recheck.ok) {
          usable = renewed.payload
          activeProbed = recheck
        } else {
          lastRenewDetail = `${renewed.detail}（新票复核未通过）`
        }
      }
    }
  }
  if (usable) {
    const updated = applyHrssSetCookies(usable, activeProbed.setCookies)
    updated.lastRefreshedAt = new Date().toISOString()
    return { usable: updated, probed: activeProbed, renewDetail: lastRenewDetail, renewAttempted }
  }
  return {
    usable: null,
    probed: probed.ok ? activeProbed : probed,
    renewDetail: lastRenewDetail,
    renewAttempted,
  }
}

async function probeHrssServerCandidates(
  payloads: OfficialSessionPayload[],
): Promise<HrssServerCandidateOutcome> {
  let lastResult: Awaited<ReturnType<typeof probeHrssServerSession>> | null = null
  let lastRenewDetail = ''
  for (const candidate of payloads) {
    const outcome = await refreshHrssServerCandidate(candidate)
    if (outcome.probed) lastResult = outcome.probed
    if (outcome.renewDetail) lastRenewDetail = outcome.renewDetail
    if (outcome.usable) return outcome
  }
  return { usable: null, probed: lastResult, renewDetail: lastRenewDetail }
}

interface HrssPoolKeepaliveOutcome {
  total: number
  refreshed: number
  expired: number
  lastProbed: Awaited<ReturnType<typeof probeHrssServerSession>> | null
  lastRenewDetail: string
}

/**
 * 人社号池多账号逐个保活：个人实名与单位/法人会话是两套独立登录态，
 * 必须各自探活、各自静默续签、各自写回，不能只刷新最新一条人社会话。
 */
async function keepaliveAllHrssPoolPayloads(): Promise<HrssPoolKeepaliveOutcome> {
  const payloads = await listOfficialSessionPayloads('hrss')
  // 按官方 userType 分账号后，旧版页面文字标签（如“李春川”“公司名”无后缀、“默认登录账号”）
  // 已被规范标签“姓名（个人）”“单位名称（单位）”取代；这些旧文件保留不删，但不再逐个探活/续签，
  // 也不再计入“登录态过期需重新登录”，避免误报让人反复扫码。
  const canonicalLabels = payloads
    .map((item) => String(item.accountLabel ?? ''))
    .filter((label) => /（(?:个人|单位)）$/.test(label))
  const canonicalBases = new Set(canonicalLabels.map((label) => label.replace(/（(?:个人|单位)）$/, '')))
  const hasCanonicalPersonal = canonicalLabels.some((label) => label.includes('（个人）'))
  const isCoveredLegacy = (candidate: OfficialSessionPayload): boolean => {
    const label = String(candidate.accountLabel ?? '')
    if (/（(?:个人|单位)）$/.test(label)) return false
    if (canonicalBases.has(label)) return true
    if (label === '默认登录账号' && canonicalLabels.length > 0) return true
    if (label.endsWith('（个人）') === false && hasCanonicalPersonal && /个人/.test(label)) return true
    return false
  }
  const activePayloads = payloads.filter((item) => !isCoveredLegacy(item))
  let refreshed = 0
  let expired = 0
  let lastProbed: Awaited<ReturnType<typeof probeHrssServerSession>> | null = null
  let lastRenewDetail = ''
  for (const candidate of activePayloads) {
    const outcome = await refreshHrssServerCandidate(candidate)
    if (outcome.probed) lastProbed = outcome.probed
    if (outcome.renewDetail) lastRenewDetail = outcome.renewDetail
    if (outcome.usable) {
      await saveOfficialSessionPayload(outcome.usable).catch(() => false)
      refreshed += 1
    } else if (outcome.probed?.status === 'expired') {
      expired += 1
      if (outcome.renewAttempted) {
        // 记下本次已向官方统一认证尝试续签的时间，冷却期内不再反复打登录链。
        await saveOfficialSessionPayload({
          ...candidate,
          lastSsoRenewAt: new Date().toISOString(),
        }).catch(() => false)
      }
    }
  }
  return { total: activePayloads.length, refreshed, expired, lastProbed, lastRenewDetail }
}

async function runHrssKeepalive(): Promise<OfficialKeepaliveChannelResult> {
  const startedAt = Date.now()
  // 个人实名与单位/法人是两套独立会话：先逐个账号完成服务端探活/静默续签/写回，
  // 不能只刷新最新一条，否则后登录的个人会话会把先登录的单位会话“饿死”过期。
  const bulk = await keepaliveAllHrssPoolPayloads()
  const payload = await loadLatestOfficialSessionPayload('hrss')
  const targets = await findChannelTargets('hrss')
  if (targets.length === 0) {
    if (bulk.total === 0) {
      return {
        channel: 'hrss',
        action: 'skipped',
        ok: false,
        message: '没有可用的人社会话或官方页面',
        durationMs: Date.now() - startedAt,
      }
    }
    if (bulk.refreshed > 0) {
      return {
        channel: 'hrss',
        action: 'probed',
        ok: true,
        code: bulk.lastProbed?.code || '1',
        message:
          bulk.expired > 0
            ? `人社号池已续期 ${bulk.refreshed} 个账号，另有 ${bulk.expired} 个账号登录态过期需重新登录`
            : `人社号池已续期 ${bulk.refreshed} 个账号`,
        saved: true,
        durationMs: Date.now() - startedAt,
      }
    }
    const probed = bulk.lastProbed
    return {
      channel: 'hrss',
      action: probed?.status === 'expired' ? 'expired' : 'error',
      ok: false,
      code: probed?.code,
      message:
        bulk.expired > 0
          ? `人社号池有 ${bulk.expired} 个账号登录态过期，需要重新登录`
          : probed?.message || bulk.lastRenewDetail || '人社服务端探活未通过',
      durationMs: Date.now() - startedAt,
    }
  }
  let chosen: { session: CdpSession; info: PageInfo; textLoggedIn: boolean } | null = null
  for (const target of targets.slice(0, 6)) {
    let session: CdpSession | null = null
    try {
      session = await CdpSession.open(target)
      const info = await prepareHrssPageInfo(session)
      if (!info) {
        session.close()
        continue
      }
      const textLoggedIn = isLoggedIn('hrss', { ...info, url: info.url || target.url })
      if (textLoggedIn) {
        chosen = { session, info, textLoggedIn }
        break
      }
      if (!chosen) chosen = { session, info, textLoggedIn }
      else session.close()
    } catch {
      session?.close()
    }
  }
  if (!chosen) {
    return {
      channel: 'hrss',
      action: 'skipped',
      ok: false,
      message: '人社官方页面暂不可达',
      durationMs: Date.now() - startedAt,
    }
  }
  const { session, info, textLoggedIn } = chosen
  try {
    // 页面正文有时停在登录过期提示/登录入口,但号池票据仍有效:注入号池 Cookie 后
    // 用页面原生加密请求做一次真实认证检查,通过就恢复页面并写回最新会话。
    if (!textLoggedIn && payload) {
      for (const cookie of payload.cookies) {
        if (!/jlsi\.jl\.gov\.cn$|user\.jl\.gov\.cn$/i.test(cookie.domain)) continue
        await session.setCookie({ ...cookie }).catch(() => false)
      }
    }
    let probed = await probeHrssInPage(session)
    if (
      !probed.ok &&
      (probed.code === 'no-base' || probed.code === 'timeout' || probed.code === 'error')
    ) {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      probed = await probeHrssInPage(session)
    }
    if (!probed.ok) {
      // 页内探活失败时再走服务端直连复核与统一认证静默换票；页面上的旧 Cookie 不能作为成功依据。
      const poolPayloads = await listOfficialSessionPayloads('hrss')
      const recovered = await probeHrssServerCandidates(poolPayloads)
      if (recovered.usable && recovered.probed) {
        const savedPool = await saveOfficialSessionPayload(recovered.usable)
        const restored = await restoreLatestOfficialSession(
          'hrss',
          session,
          OFFICIAL_SESSION_ENTRY_URLS.hrss,
        ).catch(() => null)
        if (restored) {
          const after = await readPageInfo(session)
          const saved = await saveAfterKeepalive('hrss', session, after, recovered.usable)
          return {
            channel: 'hrss',
            action: 'restored',
            ok: true,
            code: recovered.probed.code || '1',
            message: recovered.probed.message || '人社登录态已续期并恢复',
            saved: saved || !!savedPool,
            durationMs: Date.now() - startedAt,
          }
        }
        return {
          channel: 'hrss',
          action: 'probed',
          ok: true,
          code: recovered.probed.code || '1',
          message: recovered.probed.message || '人社登录态已续期（页面恢复待下次）',
          saved: !!savedPool,
          durationMs: Date.now() - startedAt,
        }
      }
      return {
        channel: 'hrss',
        action: textLoggedIn || recovered.probed?.status === 'expired' ? 'expired' : 'idle',
        ok: false,
        code: recovered.probed?.code || probed.code,
        message:
          recovered.probed?.message ||
          recovered.renewDetail ||
          probed.message ||
          '人社会话探活未通过',
        durationMs: Date.now() - startedAt,
      }
    }
    // 探活通过但页面仍显示未登录(重启/过期后 SPA 不会自己刷新):无论停在哪个人社页,
    // 都用号池会话重新进入一次,避免后台票据有效而用户眼前还是“登录”入口。
    if (!textLoggedIn) {
      const restored = await restoreLatestOfficialSession(
        'hrss',
        session,
        OFFICIAL_SESSION_ENTRY_URLS.hrss,
      ).catch(() => null)
      if (!restored) {
        return {
          channel: 'hrss',
          action: 'probed',
          ok: true,
          code: probed.code,
          message: probed.message || '人社会话已续期，页面恢复失败',
          saved: false,
          durationMs: Date.now() - startedAt,
        }
      }
      const after = await readPageInfo(session)
      const saved = await saveAfterKeepalive('hrss', session, after, payload)
      return {
        channel: 'hrss',
        action: 'restored',
        ok: true,
        code: probed.code,
        message: probed.message || '人社登录态已自动续期并恢复',
        saved,
        durationMs: Date.now() - startedAt,
      }
    }
    const saved = await saveAfterKeepalive('hrss', session, info, payload)
    return {
      channel: 'hrss',
      action: 'probed',
      ok: true,
      code: probed.code,
      message: probed.message || '人社会话已滑动续期',
      saved,
      durationMs: Date.now() - startedAt,
    }
  } catch (error) {
    return {
      channel: 'hrss',
      action: 'error',
      ok: false,
      message: (error as Error).message.slice(0, 300),
      durationMs: Date.now() - startedAt,
    }
  } finally {
    session.close()
  }
}

function keepaliveLockPath(): string {
  const dir =
    process.env.IHUI_OFFICIAL_SESSION_DIR || join(process.cwd(), 'storage', 'official-sessions')
  return join(dir, '.keepalive.lock')
}

/** 保活正在刷新/同步浏览器期间，自动入池不得拿旧 Cookie 回写号池 */
export async function isOfficialSessionKeepaliveLockActive(): Promise<boolean> {
  try {
    const info = await stat(keepaliveLockPath())
    return Date.now() - info.mtimeMs <= KEEPALIVE_LOCK_TTL_MS
  } catch {
    return false
  }
}

async function shouldReclaimKeepaliveLock(lockPath: string, mtimeMs: number): Promise<boolean> {
  const age = Date.now() - mtimeMs
  if (age > KEEPALIVE_LOCK_TTL_MS) return true
  try {
    const raw = await readFile(lockPath, 'utf8')
    const parsed = JSON.parse(raw) as { pid?: unknown }
    const pid = typeof parsed.pid === 'number' ? parsed.pid : Number(parsed.pid)
    if (!Number.isInteger(pid) || pid <= 0) return age > 10_000
    if (pid === process.pid) return age > 10_000
    try {
      process.kill(pid, 0)
      return false
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'ESRCH'
    }
  } catch {
    return age > 10_000
  }
}

async function acquireKeepaliveLock(): Promise<(() => Promise<void>) | null> {
  const lockPath = keepaliveLockPath()
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const handle = await open(lockPath, 'wx', 0o600)
      await handle
        .writeFile(JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), 'utf8')
        .catch(() => undefined)
      await handle.close()
      return async () => {
        await unlink(lockPath).catch(() => undefined)
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'EEXIST') return null
      try {
        const info = await stat(lockPath)
        if (await shouldReclaimKeepaliveLock(lockPath, info.mtimeMs)) {
          await unlink(lockPath).catch(() => undefined)
          continue
        }
      } catch {
        continue
      }
      return null
    }
  }
  return null
}

/**
 * 跑一轮医保+人社会话保活。蓝绿双实例共用本机号池目录时,用文件锁确保同一时刻只有
 * 一个实例轮换票据,避免刷新令牌被并发消费后互相覆盖。
 */
export async function runOfficialSessionKeepaliveOnce(): Promise<OfficialKeepaliveRunResult> {
  const ranAt = new Date().toISOString()
  const release = await acquireKeepaliveLock()
  if (!release) {
    const skipped: OfficialKeepaliveRunResult = { ranAt, skippedByLock: true, results: [] }
    lastRun = skipped
    return skipped
  }
  try {
    const results: OfficialKeepaliveChannelResult[] = []
    results.push(await runMedicalKeepalive())
    results.push(await runHrssKeepalive())
    const result: OfficialKeepaliveRunResult = { ranAt, results }
    lastRun = result
    return result
  } finally {
    await release()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
