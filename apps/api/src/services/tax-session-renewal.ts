// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话续期回写工具（2026-12-18 立）。
 *
 * 服务端调用税局已登录业务接口时，税局如果通过 Set-Cookie 轮换或延长会话票，
 * 必须把这些新票收回号池，否则下一轮仍拿旧票调用，等于没续期。
 * 本文件只做纯解析与合并（无数据库、无网络），便于单测钉住边界：
 *   - Max-Age 优先于 Expires；
 *   - Max-Age<=0 / 过期时间已过 = 删除同域旧票；
 *   - 同名 host-only 新票命中已有父域票时原地换值，不再叠一枚同名 Cookie；
 *   - 只改值/属性/过期时间，不丢其它域票，也不伪造凭据。
 */

export interface TaxCookie {
  name: string
  value: string
  domain?: string
  path?: string
  httpOnly?: boolean
  secure?: boolean
  /** 浏览器/税局侧的过期时间（Unix 秒）；仅作快照元数据，不参与服务端探活判断。 */
  expires?: number
}

export interface MergeSetCookieOptions {
  /** 本次响应所属主机名（用于补齐缺省 Domain 的 host-only 票）。 */
  host: string
  defaultPath?: string
  nowSec?: number
}

export interface MergeSetCookieResult {
  cookies: TaxCookie[]
  changed: boolean
}

interface ParsedSetCookie {
  name: string
  value: string
  domain?: string
  path: string
  httpOnly: boolean
  secure?: boolean
  expires?: number
  expired: boolean
}

function normalizeDomain(domain: string | undefined): string {
  return (domain || '').trim().replace(/^\./, '').toLowerCase()
}

function domainCovers(domain: string, host: string): boolean {
  const d = normalizeDomain(domain)
  const h = host.trim().toLowerCase()
  if (!d) return false
  return h === d || h.endsWith(`.${d}`)
}

function parseSetCookie(raw: string, nowSec: number): ParsedSetCookie | null {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const parts = raw.split(';')
  const first = (parts.shift() ?? '').trim()
  const eq = first.indexOf('=')
  if (eq <= 0) return null
  const name = first.slice(0, eq).trim()
  let value = first.slice(eq + 1).trim()
  if (!name) return null
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    value = value.slice(1, -1)
  }

  let domain: string | undefined
  let path = '/'
  let httpOnly = false
  let secure: boolean | undefined
  let expiresAt: number | null = null
  let maxAgeSec: number | null = null

  for (const part of parts) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const idx = trimmed.indexOf('=')
    const key = (idx >= 0 ? trimmed.slice(0, idx) : trimmed).trim().toLowerCase()
    const val = idx >= 0 ? trimmed.slice(idx + 1).trim() : ''
    if (key === 'domain' && val) {
      domain = normalizeDomain(val)
    } else if (key === 'path' && val) {
      path = val
    } else if (key === 'httponly') {
      httpOnly = true
    } else if (key === 'secure') {
      secure = true
    } else if (key === 'max-age') {
      const n = Number(val)
      if (Number.isFinite(n)) maxAgeSec = Math.trunc(n)
    } else if (key === 'expires') {
      const ms = Date.parse(val)
      if (Number.isFinite(ms)) expiresAt = Math.floor(ms / 1000)
    }
  }

  // RFC 6265：Max-Age 优先于 Expires；Max-Age<=0 或已过期都表示删除。
  let expires: number | undefined
  let expired = false
  if (maxAgeSec !== null) {
    if (maxAgeSec <= 0) {
      expired = true
    } else {
      expires = nowSec + maxAgeSec
    }
  } else if (expiresAt !== null) {
    if (expiresAt <= nowSec) {
      expired = true
    } else {
      expires = expiresAt
    }
  }

  return {
    name,
    value,
    ...(domain ? { domain } : {}),
    path,
    httpOnly,
    ...(secure === undefined ? {} : { secure }),
    ...(expires === undefined ? {} : { expires }),
    expired,
  }
}

/**
 * 把税局响应里的 Set-Cookie 合并进号池 Cookie 列表。
 *
 * `changed` 仅在确实有新增/替换/删除时置真，调用方据此决定是否重写加密快照，
 * 避免每次探活都产生一次无意义的加密写库。
 */
export function mergeSetCookieHeaders(
  existing: TaxCookie[],
  setCookieHeaders: string[],
  opts: MergeSetCookieOptions,
): MergeSetCookieResult {
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000)
  const host = opts.host.trim().toLowerCase()
  let cookies = existing.map((c) => ({ ...c }))
  let changed = false

  for (const raw of setCookieHeaders ?? []) {
    const parsed = parseSetCookie(raw, nowSec)
    if (!parsed) continue
    const path = parsed.path || opts.defaultPath || '/'
    const incomingDomain = parsed.domain ?? host
    const hostOnly = !parsed.domain

    const samePath = (c: TaxCookie) => (c.path || '/') === path
    let matchIdx = cookies.findIndex(
      (c) => c.name === parsed.name && samePath(c) && normalizeDomain(c.domain) === incomingDomain,
    )
    // 税局可能把原本挂在 .chinatax.gov.cn 的登录票用 host-only 重发，或用父域 Domain
    // 覆盖原 host-only 票；两者都按「同一枚票」原地换值，避免同时留新旧两枚同名 Cookie
    // 导致服务端取到旧值。
    if (matchIdx < 0) {
      matchIdx = cookies.findIndex((c) => {
        if (c.name !== parsed.name || !samePath(c)) return false
        const existingDomain = normalizeDomain(c.domain)
        if (hostOnly) return domainCovers(existingDomain, host)
        return (
          domainCovers(existingDomain, incomingDomain) ||
          domainCovers(incomingDomain, existingDomain)
        )
      })
    }

    if (parsed.expired) {
      if (matchIdx >= 0) {
        cookies.splice(matchIdx, 1)
        changed = true
        continue
      }
      const before = cookies.length
      cookies = cookies.filter((c) => {
        if (c.name !== parsed.name || !samePath(c)) return true
        if (parsed.domain) return normalizeDomain(c.domain) !== parsed.domain
        return !domainCovers(c.domain || '', host)
      })
      if (cookies.length !== before) changed = true
      continue
    }

    if (matchIdx >= 0) {
      const prev = cookies[matchIdx]
      if (!prev) continue
      const next: TaxCookie = {
        ...prev,
        name: parsed.name,
        value: parsed.value,
        domain: parsed.domain ?? prev.domain ?? incomingDomain,
        path,
        httpOnly: prev.httpOnly || parsed.httpOnly,
        secure: parsed.secure ?? prev.secure ?? true,
      }
      if (parsed.expires !== undefined) next.expires = parsed.expires
      else delete next.expires
      if (
        prev.value !== next.value ||
        prev.domain !== next.domain ||
        prev.path !== next.path ||
        prev.httpOnly !== next.httpOnly ||
        prev.secure !== next.secure ||
        prev.expires !== next.expires
      ) {
        cookies[matchIdx] = next
        changed = true
      }
    } else {
      cookies.push({
        name: parsed.name,
        value: parsed.value,
        domain: incomingDomain,
        path,
        httpOnly: parsed.httpOnly,
        secure: parsed.secure ?? true,
        ...(parsed.expires === undefined ? {} : { expires: parsed.expires }),
      })
      changed = true
    }
  }

  return { cookies, changed }
}

function isSsoTokenCookieForHost(cookie: TaxCookie, host: string): boolean {
  if (!cookie || cookie.name !== 'token' || !cookie.value) return false
  const domain = normalizeDomain(cookie.domain)
  if (!domain) return true
  const h = host.trim().toLowerCase()
  return h === domain || h.endsWith(`.${domain}`)
}

function ssoTokenScore(cookie: TaxCookie, host: string): number {
  const domain = normalizeDomain(cookie.domain)
  const h = host.trim().toLowerCase()
  const exact = h === domain ? 1000 : 0
  return exact + domain.length * 10 + (cookie.path || '/').length
}

function businessSessionSignature(cookies: TaxCookie[], hint?: string): string {
  const all = cookies.filter((c) => c && c.name.startsWith('tpass_') && c.value)
  const preferred = hint ? all.filter((c) => c.name === hint) : []
  const chosen = preferred.length > 0 ? preferred : all
  return chosen
    .map((c) => `${c.name}=${c.value}`)
    .sort()
    .join(';')
}

/**
 * 号池快照并集合并（2026-12-18 立）。
 *
 * 现场教训：桌面端隐藏保活窗停在未登录/登录中页面时也会回写快照，这类「薄快照」
 * 只有十几枚 Cookie，却把号池里完整的登录票整份覆盖掉；下一轮所有端都从这份残票
 * 恢复，表现就是「刚登录没多久又全端掉线、反复要求重新登录」。
 *
 * 号池是会话的权威副本，只允许新增/更新，不允许因为上报方抓得少而丢票：
 *   - 同名（同域同路径）以本次上报值为准；
 *   - 本次没带、库里还有且未过期的票原样保留；
 *   - 已过期的旧票不再补回，避免把死票塞回浏览器。
 */
export function mergeSnapshotCookies(
  poolCookies: TaxCookie[] | undefined,
  incomingCookies: TaxCookie[] | undefined,
  nowSec: number = Math.floor(Date.now() / 1000),
): TaxCookie[] {
  const pool = Array.isArray(poolCookies) ? poolCookies : []
  const incoming = Array.isArray(incomingCookies) ? incomingCookies : []
  if (!pool.length) return incoming.map((c) => ({ ...c }))
  const keyOf = (c: TaxCookie) => `${c.name}\u0000${(c.domain || '').toLowerCase()}\u0000${c.path || '/'}`
  const fresh = new Set(incoming.map(keyOf))
  const expired = (c: TaxCookie) =>
    typeof c.expires === 'number' && c.expires > 0 && c.expires <= nowSec
  const merged = incoming.map((c) => ({ ...c }))
  for (const c of pool) {
    if (fresh.has(keyOf(c))) continue
    if (expired(c)) continue
    merged.push({ ...c })
  }
  return merged
}

/**
 * 探活成功即把号池里的税局票有效期顺延（默认 30 天），杜绝「30 天没人开桌面端就整体过期」。
 *
 * 说明：税局侧会话是服务端滑动续期（业务票 JWT 里只有 login_user_key，没有 exp），
 * 只要后台每 3 分钟探活一次就一直活着；但浏览器快照带回来的 expires 是硬时间戳，
 * 桌面端长期不运行就不会再被续期到 30 天，到点后本地虽有过期标记、服务端其实还有效，
 * 反而会被误判成死票丢弃。因此每次真实探活成功都顺延一次，把「本地有效期」与
 * 「服务端真实状态」对齐。
 *
 * 规则：会话票（expires<=0）与剩余不足 7 天的票顺延到 now+30 天；剩余更久的保持原值。
 */
export function extendTaxCookieExpiry(
  cookies: TaxCookie[] | undefined,
  nowSec: number = Math.floor(Date.now() / 1000),
  days: number = 30,
  refreshWithinDays: number = 7,
): { cookies: TaxCookie[]; changed: number } {
  const list = Array.isArray(cookies) ? cookies : []
  const target = nowSec + Math.max(1, days) * 86400
  const threshold = nowSec + Math.max(0, refreshWithinDays) * 86400
  let changed = 0
  const next = list.map((c) => {
    const expires = typeof c.expires === 'number' ? c.expires : -1
    const isSession = expires <= 0
    if (isSession) {
      changed += 1
      return { ...c, expires: target }
    }
    if (expires < threshold) {
      changed += 1
      return { ...c, expires: target }
    }
    return { ...c }
  })
  return { cookies: next, changed }
}

/**
 * 桌面端快照回写时防止旧浏览器快照把服务端刚轮换的 SSO 主票顶回旧值：
 * 若业务会话票值完全没变（说明不是一次新的真实登录），而统一认证 token 不同，
 * 保留号池当前值；若桌面端快照根本没带上 token，也同样保留号池当前值。
 * 真正重新登录会同时换发新的业务会话票，此时正常接受新的 SSO 主票。
 */
export function reconcileSnapshotCookies(
  existingCookies: TaxCookie[],
  existingBusinessHint: string | undefined,
  incomingCookies: TaxCookie[],
  ssoHost: string = 'tpass.jilin.chinatax.gov.cn',
): { cookies: TaxCookie[]; preservedExistingSso: boolean } {
  const existing = existingCookies ?? []
  const incoming = incomingCookies ?? []
  const existingSso = existing.filter((c) => isSsoTokenCookieForHost(c, ssoHost))
  if (existingSso.length === 0) return { cookies: incoming, preservedExistingSso: false }
  const incomingSso = incoming.filter((c) => isSsoTokenCookieForHost(c, ssoHost))
  const existingBest = [...existingSso].sort(
    (a, b) => ssoTokenScore(b, ssoHost) - ssoTokenScore(a, ssoHost),
  )[0]
  const incomingBest = [...incomingSso].sort(
    (a, b) => ssoTokenScore(b, ssoHost) - ssoTokenScore(a, ssoHost),
  )[0]

  const sameBusinessSession = (() => {
    const ex = businessSessionSignature(existing, existingBusinessHint)
    const inc = businessSessionSignature(incoming, existingBusinessHint)
    return Boolean(ex && inc && ex === inc)
  })()

  const shouldPreserve = Boolean(
    !incomingBest ||
      (existingBest &&
        incomingBest &&
        incomingBest.value !== existingBest.value &&
        sameBusinessSession),
  )
  if (!shouldPreserve) return { cookies: incoming, preservedExistingSso: false }

  return {
    cookies: [
      ...incoming.filter((c) => !isSsoTokenCookieForHost(c, ssoHost)),
      ...existingSso.map((c) => ({ ...c })),
    ],
    preservedExistingSso: true,
  }
}