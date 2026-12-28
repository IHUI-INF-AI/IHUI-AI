// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  decryptJSON,
  encryptJSON,
  isEncryptedPayload,
  type EncryptedPayload,
} from '../../utils/crypto.js'
import {
  CdpSession,
  findOfficialTarget,
  listCdpTargets,
  openCdpTarget,
  type CdpCookie,
  type CdpTarget,
} from './cdp-client.js'
import { isOfficialChannelUrl, type OfficialChannel } from './official-domains.js'

const VAULT_VERSION = 1
const MAX_COOKIE_VALUE_LENGTH = 16_384
const MAX_STORAGE_VALUE_LENGTH = 32_768

const SESSION_COOKIE_SUFFIXES: Record<OfficialChannel, readonly string[]> = {
  tax: ['chinatax.gov.cn'],
  hrss: ['jlsi.jl.gov.cn', 'user.jl.gov.cn'],
  medical: ['ybj.jl.gov.cn', 'user.jl.gov.cn'],
}

export const OFFICIAL_SESSION_ENTRY_URLS: Record<OfficialChannel, string> = {
  tax: 'https://etax.jilin.chinatax.gov.cn:8443/',
  hrss: 'https://ggfw.jlsi.jl.gov.cn/#/personalServices',
  medical: 'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/InsuranceHisList',
}

interface OfficialSessionCookie {
  name: string
  value: string
  domain: string
  path: string
  secure: boolean
  httpOnly: boolean
  sameSite?: string
  expires?: number
  session?: boolean
}

interface OfficialOriginStorage {
  origin: string
  localStorage: Record<string, string>
  sessionStorage: Record<string, string>
}

export interface OfficialSessionPayload {
  version: 1
  channel: OfficialChannel
  accountLabel: string
  accountKey: string
  capturedAt: string
  expiresAt: string | null
  /** 服务端刷新换票成功的时间；用于阻止旧页面 Cookie 回写覆盖新票据 */
  lastRefreshedAt?: string | null
  /** 最近一次通过统一认证静默续签/保活的时间；用于节流主动回访，避免高频打官方登录链 */
  lastSsoRenewAt?: string | null
  /** 已被续期轮换掉的旧刷新票据摘要，防止旧页面在同步失败后把旧票覆盖回号池 */
  supersededRefreshTokenHashes?: string[]
  cookies: OfficialSessionCookie[]
  storages: OfficialOriginStorage[]
}

interface OfficialSessionMeta {
  id: string
  channel: OfficialChannel
  accountLabel: string
  capturedAt: string
  expiresAt: string | null
  cookieCount: number
  storageOriginCount: number
  expired: boolean
}

interface VaultFile {
  version: 1
  id: string
  channel: OfficialChannel
  updatedAt: string
  payload: EncryptedPayload
}

interface TargetInfo {
  url?: string
  title?: string
  text?: string
  accountLabel?: string
}

function vaultDir(): string {
  return (
    process.env.IHUI_OFFICIAL_SESSION_DIR || join(process.cwd(), 'storage', 'official-sessions')
  )
}

function hashKey(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 20)
}

function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase().replace(/^\./, '')
}

function hostMatches(domain: string, suffixes: readonly string[]): boolean {
  const host = normalizeDomain(domain)
  return suffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
}

function isSessionCookieForChannel(channel: OfficialChannel, cookie: CdpCookie): boolean {
  if (!cookie.name || !cookie.domain) return false
  return hostMatches(cookie.domain, SESSION_COOKIE_SUFFIXES[channel])
}

export function extractOfficialAccountLabel(text: string | null | undefined): string {
  const raw = String(text ?? '')
  const patterns = [
    /经办人[:：]\s*([\u4e00-\u9fa5·]{2,20})/,
    /参保人姓名[:：]\s*([\u4e00-\u9fa5·]{2,20})/,
    /姓名[:：]\s*([\u4e00-\u9fa5·]{2,20})/,
    /户名[:：]\s*([\u4e00-\u9fa5·A-Za-z0-9（）()]{2,30})/,
    /您好[!！]?\s*([\u4e00-\u9fa5·]{2,20})\s*登录类型/,
    /首页\s*([\u4e00-\u9fa5·]{2,20})[，,]\s*(?:早上好|上午好|下午好|晚上好|您好)/,
    /退出\s*([\u4e00-\u9fa5·]{2,20})\s*返回/,
  ]
  for (const pattern of patterns) {
    const matched = raw.match(pattern)?.[1]?.trim()
    if (matched) return matched
  }
  return ''
}

function sanitizeCookie(cookie: CdpCookie): OfficialSessionCookie | null {
  if (!cookie.name || !cookie.domain || cookie.value.length > MAX_COOKIE_VALUE_LENGTH) return null
  return {
    name: cookie.name,
    value: cookie.value,
    domain: cookie.domain,
    path: cookie.path || '/',
    secure: cookie.secure !== false,
    httpOnly: Boolean(cookie.httpOnly),
    sameSite: cookie.sameSite,
    expires: typeof cookie.expires === 'number' && cookie.expires > 0 ? cookie.expires : undefined,
    session: cookie.session,
  }
}

function sanitizeStorageMap(map: unknown): Record<string, string> {
  const result: Record<string, string> = {}
  if (!map || typeof map !== 'object') return result
  for (const [key, value] of Object.entries(map as Record<string, unknown>).slice(0, 120)) {
    if (!key || typeof value !== 'string' || value.length > MAX_STORAGE_VALUE_LENGTH) continue
    result[key] = value
  }
  return result
}

function isExpired(expiresAt: string | null): boolean {
  if (!expiresAt) return false
  const time = Date.parse(expiresAt)
  return Number.isFinite(time) && time <= Date.now()
}

/** 识别医保访问/刷新票据 Cookie 名称，兼容官方改版后的前后缀命名 */
export function medicalTokenKindOf(
  key: string,
): { kind: 'access' | 'refresh'; score: number } | null {
  const normalized = key.toLowerCase().replace(/[^a-z]/g, '')
  if (normalized.startsWith('old') || normalized.includes('previous')) return null
  const isAccess = normalized.endsWith('accesstoken')
  const isRefresh = normalized.endsWith('refreshtoken')
  if (!isAccess && !isRefresh) return null
  const canonical = isAccess ? 'accesstoken' : 'refreshtoken'
  let score = 1
  if (normalized === canonical) score = 2
  if (normalized === `servicemall${canonical}`) score = 3
  if (normalized.startsWith('new') || normalized.startsWith('next')) score = 4
  return { kind: isAccess ? 'access' : 'refresh', score }
}

export function bestMedicalTokenCookie<T extends { name: string; value: string }>(
  cookies: readonly T[],
  kind: 'access' | 'refresh',
  accept: (cookie: T) => boolean = () => true,
): T | null {
  let best: T | null = null
  let bestScore = 0
  for (const cookie of cookies) {
    if (!cookie.value || !accept(cookie)) continue
    const match = medicalTokenKindOf(cookie.name)
    if (!match || match.kind !== kind || match.score <= bestScore) continue
    best = cookie
    bestScore = match.score
  }
  return best
}

export function hashOfficialToken(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32)
}

/**
 * 服务端刷新换票后，如果浏览器同步失败，页面里仍是旧刷新票据。
 * 此时自动入池若拿旧页面覆盖号池，会把刚续期的新票据弄丢；用旧票摘要与页面加载时间共同判定陈旧写入。
 */
export function shouldRejectStaleBrowserSave(input: {
  pageTimeOriginMs: number
  refreshedAt?: string | null
  incomingRefreshToken: string
  vaultRefreshToken: string
  supersededRefreshTokenHashes?: string[]
}): boolean {
  if (
    input.incomingRefreshToken &&
    input.supersededRefreshTokenHashes?.includes(hashOfficialToken(input.incomingRefreshToken))
  ) {
    return true
  }
  const refreshedMs = input.refreshedAt ? Date.parse(input.refreshedAt) : NaN
  if (!Number.isFinite(refreshedMs)) return false
  if (!input.incomingRefreshToken || !input.vaultRefreshToken) return false
  if (input.incomingRefreshToken === input.vaultRefreshToken) return false
  if (!Number.isFinite(input.pageTimeOriginMs) || input.pageTimeOriginMs <= 0) {
    return Date.now() - refreshedMs < 15 * 60_000
  }
  return input.pageTimeOriginMs < refreshedMs
}

async function readVaultFile(filePath: string): Promise<VaultFile> {
  const parsed = JSON.parse(await readFile(filePath, 'utf8')) as Partial<VaultFile>
  if (parsed.version !== VAULT_VERSION || !parsed.id || !parsed.channel) {
    throw new Error('登录会话文件格式不正确')
  }
  if (!isEncryptedPayload(parsed.payload)) throw new Error('登录会话文件未加密或已损坏')
  return parsed as VaultFile
}

async function writeVaultFile(filePath: string, payload: OfficialSessionPayload): Promise<void> {
  await mkdir(vaultDir(), { recursive: true })
  const file: VaultFile = {
    version: VAULT_VERSION,
    id: hashKey(payload.accountKey),
    channel: payload.channel,
    updatedAt: payload.capturedAt,
    payload: encryptJSON(payload),
  }
  const tmp = `${filePath}.${process.pid}.tmp`
  await writeFile(tmp, JSON.stringify(file), { encoding: 'utf8', mode: 0o600 })
  await rename(tmp, filePath)
}

/** 从已登录的官方页面自动保存 Cookie、本地存储和会话存储(加密落盘) */
export async function saveOfficialSessionFromTarget(
  channel: OfficialChannel,
  session: CdpSession,
  info: TargetInfo = {},
): Promise<OfficialSessionMeta | null> {
  try {
    const sourceCookies = await session.getAllCookies()
    const cookies = sourceCookies
      .filter((cookie) => isSessionCookieForChannel(channel, cookie))
      .filter(
        (cookie) => !(cookie.expires && cookie.expires > 0 && cookie.expires * 1000 <= Date.now()),
      )
      .map(sanitizeCookie)
      .filter((cookie): cookie is OfficialSessionCookie => Boolean(cookie))

    let storage: OfficialOriginStorage | null = null
    try {
      const captured = await session.evaluate<{
        origin?: string
        localStorage?: Record<string, unknown>
        sessionStorage?: Record<string, unknown>
      }>(
        `(() => {
          const dump = (storage) => {
            const out = {};
            try {
              for (let i = 0; i < storage.length; i += 1) {
                const key = storage.key(i);
                if (key) out[key] = storage.getItem(key) || '';
              }
            } catch {}
            return out;
          };
          return {
            origin: location.origin,
            localStorage: dump(localStorage),
            sessionStorage: dump(sessionStorage)
          };
        })()`,
      )
      if (captured?.origin) {
        const localStorage = sanitizeStorageMap(captured.localStorage)
        const sessionStorage = sanitizeStorageMap(captured.sessionStorage)
        if (Object.keys(localStorage).length > 0 || Object.keys(sessionStorage).length > 0) {
          storage = { origin: captured.origin, localStorage, sessionStorage }
        }
      }
    } catch {
      // localStorage 在个别页面不可读时仍保存 Cookie
    }

    if (cookies.length === 0 && !storage) return null
    const storages = storage ? [storage] : []
    let matchedAccountLabel = ''
    let matchedFallbackLabel = ''
    const storageSignature = storages.length > 0 ? JSON.stringify(storages) : ''
    const ignoredIdentityCookies = new Set([
      'wmonid',
      'jsessionid',
      'session_flag',
      'headershow',
      'nationtoken',
    ])
    const currentSignatures = new Set(
      cookies
        .filter(
          (cookie) =>
            cookie.value.length >= 8 && !ignoredIdentityCookies.has(cookie.name.toLowerCase()),
        )
        .map((cookie) => `${cookie.name}|${cookie.value}`),
    )
    const currentRefreshToken =
      channel === 'medical' ? (bestMedicalTokenCookie(cookies, 'refresh')?.value ?? '') : ''
    const currentRefreshHash = currentRefreshToken ? hashOfficialToken(currentRefreshToken) : ''
    for (const existing of await loadSessionPayloads(channel)) {
      const sameStorage =
        storageSignature.length > 0 && JSON.stringify(existing.storages ?? []) === storageSignature
      const sameCookie =
        currentSignatures.size > 0 &&
        (existing.cookies ?? []).some(
          (cookie) =>
            cookie.value.length >= 8 &&
            !ignoredIdentityCookies.has(cookie.name.toLowerCase()) &&
            currentSignatures.has(`${cookie.name}|${cookie.value}`),
        )
      // Cookie 名或票据轮换后，页面里的旧刷新票据仍可通过已轮换摘要认出同一账号
      const existingRefreshToken =
        channel === 'medical'
          ? (bestMedicalTokenCookie(existing.cookies ?? [], 'refresh')?.value ?? '')
          : ''
      const sameAccountByToken =
        Boolean(currentRefreshHash) &&
        (existingRefreshToken === currentRefreshToken ||
          (existingRefreshToken &&
            hashOfficialToken(existingRefreshToken) === currentRefreshHash) ||
          Boolean(existing.supersededRefreshTokenHashes?.includes(currentRefreshHash)))
      if (!sameStorage && !sameCookie && !sameAccountByToken) continue
      if (existing.accountLabel && existing.accountLabel !== '默认登录账号') {
        matchedAccountLabel = existing.accountLabel
        break
      }
      if (!matchedFallbackLabel && existing.accountLabel) {
        matchedFallbackLabel = existing.accountLabel
      }
    }
    if (!matchedAccountLabel) matchedAccountLabel = matchedFallbackLabel
    const accountLabel =
      info.accountLabel?.trim() ||
      extractOfficialAccountLabel(info.text) ||
      matchedAccountLabel ||
      '默认登录账号'
    const accountKey = `${channel}:${accountLabel}`
    const nowIso = new Date().toISOString()
    const filePath = join(vaultDir(), `${channel}-${hashKey(accountKey)}.json`)
    let capturedAt = nowIso
    let preservedRefreshedAt: string | null = null
    let preservedSupersededHashes: string[] = []
    try {
      const previousFile = await readVaultFile(filePath)
      const previous = decryptJSON(previousFile.payload) as Partial<OfficialSessionPayload>
      preservedSupersededHashes = (previous.supersededRefreshTokenHashes ?? [])
        .filter((item): item is string => typeof item === 'string' && item.length > 0)
        .slice(-8)
      const previousCookies = (previous.cookies ?? [])
        .map((cookie) => `${cookie.domain}|${cookie.path}|${cookie.name}|${cookie.value}`)
        .sort()
      const currentCookies = cookies
        .map((cookie) => `${cookie.domain}|${cookie.path}|${cookie.name}|${cookie.value}`)
        .sort()
      const sameCookies = JSON.stringify(previousCookies) === JSON.stringify(currentCookies)
      const sameStorage = JSON.stringify(previous.storages ?? []) === JSON.stringify(storages)
      // 反复巡检到同一份登录态时不改写首次登录时间,保证多账号号池仍按真实登录先后排序
      if (sameCookies && sameStorage && typeof previous.capturedAt === 'string') {
        capturedAt = previous.capturedAt
      }
      // 只要刷新票据仍是同一枚，就保留刷新时间，供后续判断旧页面是否会覆盖新票据
      const previousToken =
        channel === 'medical'
          ? (bestMedicalTokenCookie(previous.cookies ?? [], 'refresh')?.value ?? '')
          : ''
      const currentToken =
        channel === 'medical' ? (bestMedicalTokenCookie(cookies, 'refresh')?.value ?? '') : ''
      if (previousToken && currentToken && previousToken === currentToken) {
        preservedRefreshedAt = previous.lastRefreshedAt ?? null
      }
    } catch {
      // 首次保存或旧文件损坏时按本次时间记录
    }
    const expiring = cookies
      .map((cookie) => cookie.expires)
      .filter((expires): expires is number => typeof expires === 'number' && expires > 0)
    // 会话 Cookie(无到期时间)或只要还有长期票据,就不能按最早的短票据把整池账号判过期
    const hasSessionCookie = cookies.some((cookie) => typeof cookie.expires !== 'number')
    const expiresAt =
      hasSessionCookie || expiring.length === 0
        ? null
        : new Date(Math.max(...expiring) * 1000).toISOString()
    const payload: OfficialSessionPayload = {
      version: 1,
      channel,
      accountLabel,
      accountKey,
      capturedAt,
      expiresAt,
      lastRefreshedAt: preservedRefreshedAt,
      supersededRefreshTokenHashes: preservedSupersededHashes,
      cookies,
      storages,
    }
    await writeVaultFile(filePath, payload)
    return {
      id: hashKey(accountKey),
      channel,
      accountLabel,
      capturedAt,
      expiresAt,
      cookieCount: cookies.length,
      storageOriginCount: payload.storages.length,
      expired: false,
    }
  } catch {
    return null
  }
}

/** 直接写回已更新的会话载荷(如服务端刷新接口换回新票据后),按账号覆盖对应号池文件 */
export async function saveOfficialSessionPayload(
  payload: OfficialSessionPayload,
): Promise<OfficialSessionMeta | null> {
  try {
    if (!payload.channel || !payload.accountKey) return null
    const filePath = join(vaultDir(), `${payload.channel}-${hashKey(payload.accountKey)}.json`)
    await writeVaultFile(filePath, payload)
    const expiring = payload.cookies
      .map((cookie) => cookie.expires)
      .filter((expires): expires is number => typeof expires === 'number' && expires > 0)
    const hasSessionCookie = payload.cookies.some((cookie) => typeof cookie.expires !== 'number')
    const expiresAt =
      payload.expiresAt ??
      (hasSessionCookie || expiring.length === 0
        ? null
        : new Date(Math.max(...expiring) * 1000).toISOString())
    return {
      id: hashKey(payload.accountKey),
      channel: payload.channel,
      accountLabel: payload.accountLabel,
      capturedAt: payload.capturedAt,
      expiresAt,
      cookieCount: payload.cookies.length,
      storageOriginCount: payload.storages?.length ?? 0,
      expired: isExpired(expiresAt),
    }
  } catch {
    return null
  }
}

export async function listOfficialSessions(
  channel?: OfficialChannel,
): Promise<OfficialSessionMeta[]> {
  try {
    const names = (await readdir(vaultDir())).filter((name) => name.endsWith('.json'))
    const result: OfficialSessionMeta[] = []
    for (const name of names) {
      try {
        const file = await readVaultFile(join(vaultDir(), name))
        if (channel && file.channel !== channel) continue
        const payload = decryptJSON(file.payload) as Partial<OfficialSessionPayload>
        if (!payload.accountLabel) continue
        result.push({
          id: file.id,
          channel: file.channel,
          accountLabel: payload.accountLabel,
          capturedAt: payload.capturedAt ?? file.updatedAt,
          expiresAt: payload.expiresAt ?? null,
          cookieCount: payload.cookies?.length ?? 0,
          storageOriginCount: payload.storages?.length ?? 0,
          expired: isExpired(payload.expiresAt ?? null),
        })
      } catch {
        // 单个损坏文件不影响其他账号
      }
    }
    return result.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))
  } catch {
    return []
  }
}

async function loadSessionPayloads(channel: OfficialChannel): Promise<OfficialSessionPayload[]> {
  try {
    const names = (await readdir(vaultDir())).filter(
      (name) => name.startsWith(`${channel}-`) && name.endsWith('.json'),
    )
    const payloads: OfficialSessionPayload[] = []
    for (const name of names) {
      try {
        const file = await readVaultFile(join(vaultDir(), name))
        if (file.channel !== channel) continue
        const payload = decryptJSON(file.payload) as OfficialSessionPayload
        if (isExpired(payload.expiresAt ?? null)) continue
        payloads.push(payload)
      } catch {
        // 跳过损坏文件,继续尝试其他账号
      }
    }
    return payloads.sort((a, b) =>
      (b.lastRefreshedAt || b.capturedAt).localeCompare(a.lastRefreshedAt || a.capturedAt),
    )
  } catch {
    return []
  }
}

/** 读取某渠道最近一次保存的登录会话(仅在保活续期时使用,内容不外传) */
export async function loadLatestOfficialSessionPayload(
  channel: OfficialChannel,
): Promise<OfficialSessionPayload | null> {
  const payloads = await loadSessionPayloads(channel)
  return payloads[0] ?? null
}

/**
 * 取最新的个人实名（UT01）人社会话，不按“最新一条”盲选：
 * 单位/法人会话重新登录后 capturedAt 会更新，若盲选最新会拿单位会话去调个人失业待遇接口导致失败。
 * 账号标签由 resolveHrssAccountLabelFromCookies 按官方 userType 生成，个人固定以“（个人）”结尾。
 */
export async function loadLatestPersonalHrssPayload(): Promise<OfficialSessionPayload | null> {
  const payloads = await loadSessionPayloads('hrss')
  return payloads.find((payload) => String(payload.accountLabel ?? '').includes('（个人）')) ?? null
}

/** 列出某渠道全部未过期的已保存会话，供保活逐个探测与自动切换有效账号（内容不外传） */
export async function listOfficialSessionPayloads(
  channel: OfficialChannel,
): Promise<OfficialSessionPayload[]> {
  return loadSessionPayloads(channel)
}

async function applySessionPayload(
  payload: OfficialSessionPayload,
  session: CdpSession,
  targetUrl?: string,
): Promise<{ accountLabel: string; cookieCount: number; storageOriginCount: number } | null> {
  let cookiesApplied = 0
  for (const cookie of payload.cookies) {
    if (typeof cookie.expires === 'number' && cookie.expires * 1000 <= Date.now()) continue
    const applied = await session.setCookie({ ...cookie })
    if (applied) cookiesApplied += 1
  }
  const url = targetUrl || OFFICIAL_SESSION_ENTRY_URLS[payload.channel]
  if (cookiesApplied > 0) {
    await session.send('Page.navigate', { url }).catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 4500))
  }
  let storageApplied = 0
  try {
    const applied = await session.evaluate<number>(
      `(() => {
        const stored = ${JSON.stringify(payload.storages)};
        let count = 0;
        const current = location.origin;
        for (const entry of stored) {
          if (!entry || entry.origin !== current) continue;
          try {
            for (const [key, value] of Object.entries(entry.localStorage || {})) {
              localStorage.setItem(key, String(value));
              count += 1;
            }
          } catch {}
          try {
            for (const [key, value] of Object.entries(entry.sessionStorage || {})) {
              sessionStorage.setItem(key, String(value));
              count += 1;
            }
          } catch {}
        }
        return count;
      })()`,
    )
    storageApplied = Number(applied) || 0
  } catch {
    // 页面不允许写存储时仍依赖 Cookie
  }
  if (cookiesApplied === 0 && storageApplied === 0) return null
  if (storageApplied > 0) {
    await session.send('Page.reload').catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
  return {
    accountLabel: payload.accountLabel,
    cookieCount: cookiesApplied,
    storageOriginCount: payload.storages.length,
  }
}

/** 把已保存的官方网厅登录会话注回内置浏览器,并打开业务入口页;成功返回恢复的账号信息 */
export async function restoreLatestOfficialSession(
  channel: OfficialChannel,
  session: CdpSession,
  targetUrl?: string,
): Promise<{ accountLabel: string; cookieCount: number; storageOriginCount: number } | null> {
  const payloads = await loadSessionPayloads(channel)
  for (const payload of payloads) {
    const restored = await applySessionPayload(payload, session, targetUrl).catch(() => null)
    if (restored) return restored
  }
  return null
}

/**
 * 没有现成官方页面时,在当前内置浏览器里新开业务入口页并自动恢复保存的登录会话。
 * 只对已接入会话号池的人社/医保个人网厅生效;没有保存过会话时返回 null。
 */
export async function ensureOfficialChannelTarget(
  channel: OfficialChannel,
): Promise<CdpTarget | null> {
  if (channel !== 'hrss' && channel !== 'medical') return null
  const existing = await findOfficialTarget((url) => isOfficialChannelUrl(channel, url))
  if (existing) return existing
  const payloads = await loadSessionPayloads(channel)
  if (payloads.length === 0) return null
  const url = OFFICIAL_SESSION_ENTRY_URLS[channel]
  const created = await openCdpTarget(url)
  if (!created) return null
  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(created)
    let restored: Awaited<ReturnType<typeof applySessionPayload>> = null
    for (const payload of payloads) {
      restored = await applySessionPayload(payload, session, url).catch(() => null)
      if (restored) break
    }
  } catch {
    // 页面暂时不可达时仍返回已创建的页面,由上层按未登录处理
  } finally {
    session?.close()
  }
  const targets = await listCdpTargets().catch(() => [])
  return targets.find((target) => target.id === created.id) ?? created
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
