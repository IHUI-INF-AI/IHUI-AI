// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话保险库服务（2026-12-15）。
 *
 * 职责：把吉林省电子税务局的登录参数与当前会话凭据加密托管，
 * 并提供探针判断会话是否仍然有效，供办税代办复用，避免反复人工登录。
 *
 * 明文凭据只在本文件的内存中存在，出口只有两条：
 *   - 加密写库（credentials_enc）
 *   - 服务端内部探活（拼 Cookie 头）
 * 任何对外的视图都必须走 toView() 脱敏。
 */
import https from 'node:https'
import { createHash } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { db } from '../db/index.js'
import { decryptJSON, encryptJSON, type EncryptedPayload } from '../utils/crypto.js'
import { taxSessionVault } from './tax-session-tables.js'
import { fetchEtaxTaxProfilesRaw } from './fin-accounting/etax-pull.js'
import {
  hasTpassSsoToken,
  probeTpassSso,
  recoverEtaxSessionViaSso,
  TAX_TPASS_HOST,
} from './tax-session-recovery.js'
import {
  extendTaxCookieExpiry,
  mergeSetCookieHeaders,
  mergeSnapshotCookies,
  reconcileSnapshotCookies,
  type TaxCookie,
} from './tax-session-renewal.js'

export type { TaxCookie } from './tax-session-renewal.js'

export const DEFAULT_ACCOUNT_KEY = 'admin'
const TAX_PLATFORM = 'tax_jilin'
const TAX_HOME_URL = 'https://etax.jilin.chinatax.gov.cn:8443/loginb/'
/** 税局首页地址对外只读导出(供自动补种登录态复用,避免各处再写一份字面量)。 */
export const TAX_PORTAL_HOME_URL = TAX_HOME_URL
const TAX_ETAX_HOST = 'etax.jilin.chinatax.gov.cn'

export interface TaxCredentials {
  loginName: string
  password: string
  nsrsbh: string
  djxh?: string
  companyName?: string
  loginPerson?: string
  identityType?: string
  bureauName?: string
  token?: string
  cookies?: TaxCookie[]
  /** 页面 localStorage 快照（登录态辅助，桌面端内置浏览器补种时一并写入）。 */
  localStorage?: Record<string, string>
  localStorageSavedAt?: string
  savedAt?: string
  note?: string
}

interface PutOptions {
  accountKey?: string
  displayName?: string
  probeIntervalMinutes?: number
}

export interface TaxSessionView {
  accountKey: string
  platform: string
  displayName: string | null
  sessionState: string
  lastProbeAt: string | null
  lastOkAt: string | null
  nextProbeAt: string | null
  expiresAt: string | null
  consecutiveFailures: number
  probeIntervalMinutes: number
  lastError: string | null
  maskedLoginName: string | null
  nsrsbhMasked: string | null
  companyName: string | null
  loginPerson: string | null
  identityType: string | null
  bureauName: string | null
  hasToken: boolean
  cookieCount: number
  updatedAt: string
}

export type TaxPoolSessionSignal = 'healthy' | 'reauth_required' | null

/** 把税局号池多账号状态收敛成界面提示口径：有健康账号优先，否则全部失效才算需重新登录 */
export function classifyTaxPoolSessionSignal(
  views: Array<Pick<TaxSessionView, 'sessionState' | 'hasToken'>>,
): TaxPoolSessionSignal {
  const accounts = views.filter((item) => item.hasToken)
  if (accounts.some((item) => item.sessionState === 'healthy')) return 'healthy'
  if (accounts.length > 0 && accounts.every((item) => item.sessionState === 'reauth_required')) {
    return 'reauth_required'
  }
  return null
}

function maskLogin(name: string | undefined | null): string | null {
  if (!name) return null
  const s = String(name)
  if (s.length <= 4) return s.charAt(0) + '*'.repeat(Math.max(1, s.length - 1))
  return s.slice(0, 3) + '*'.repeat(Math.max(2, s.length - 7)) + s.slice(-4)
}

function maskTaxNo(no: string | undefined | null): string | null {
  if (!no) return null
  const s = String(no)
  if (s.length <= 8) return s
  return s.slice(0, 6) + '*'.repeat(Math.max(2, s.length - 12)) + s.slice(-6)
}

function readCreds(cipher: string): TaxCredentials | null {
  try {
    return decryptJSON(JSON.parse(cipher) as EncryptedPayload) as TaxCredentials
  } catch {
    return null
  }
}

/** 从税局页面快照 localStorage 解析当前登录企业名称（navUserinfo.company_name） */
export function taxSnapshotCompanyName(localStorage?: Record<string, string> | null): string {
  try {
    const nav = JSON.parse(String(localStorage?.navUserinfo || '')) as { company_name?: unknown }
    return typeof nav?.company_name === 'string' ? nav.company_name.trim() : ''
  } catch {
    return ''
  }
}

/**
 * 同一自然人电子税务局账号下切换不同企业时，桌面端快照统一回写 admin 会互相覆盖。
 * 第一家企业沿用 admin（兼容既有账号），后续企业按企业名称派生独立号池键。
 */
export function resolveTaxSnapshotAccountKey(
  localStorage: Record<string, string> | null | undefined,
  adminCompanyName: string | null | undefined,
): string {
  const company = taxSnapshotCompanyName(localStorage)
  if (!company) return DEFAULT_ACCOUNT_KEY
  const primary = String(adminCompanyName || '').trim()
  if (!primary || primary === company) return DEFAULT_ACCOUNT_KEY
  const digest = createHash('sha256').update(company).digest('hex').slice(0, 16)
  return `company:${digest}`
}

export function toView(
  row: typeof taxSessionVault.$inferSelect,
  creds: TaxCredentials | null,
): TaxSessionView {
  return {
    accountKey: row.accountKey,
    platform: row.platform,
    displayName: row.displayName,
    sessionState: row.sessionState,
    lastProbeAt: row.lastProbeAt ? new Date(row.lastProbeAt).toISOString() : null,
    lastOkAt: row.lastOkAt ? new Date(row.lastOkAt).toISOString() : null,
    nextProbeAt: row.nextProbeAt ? new Date(row.nextProbeAt).toISOString() : null,
    expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
    consecutiveFailures: row.consecutiveFailures,
    probeIntervalMinutes: row.probeIntervalMinutes,
    lastError: row.lastError,
    maskedLoginName: maskLogin(creds?.loginName),
    nsrsbhMasked: maskTaxNo(creds?.nsrsbh),
    companyName: creds?.companyName ?? null,
    loginPerson: creds?.loginPerson ?? null,
    identityType: creds?.identityType ?? null,
    bureauName: creds?.bureauName ?? null,
    hasToken: Boolean(creds?.token),
    cookieCount: creds?.cookies?.length ?? 0,
    updatedAt: new Date(row.updatedAt).toISOString(),
  }
}

export async function putTaxSession(creds: TaxCredentials, opts: PutOptions = {}) {
  const accountKey = opts.accountKey ?? DEFAULT_ACCOUNT_KEY
  const payload = { ...creds, savedAt: creds.savedAt ?? new Date().toISOString() }
  const cipher = JSON.stringify(encryptJSON(payload))
  const interval = Math.max(1, Math.min(1440, opts.probeIntervalMinutes ?? 15))
  const now = new Date()
  const next = new Date(now.getTime() + interval * 60_000)

  const existing = await db
    .select()
    .from(taxSessionVault)
    .where(eq(taxSessionVault.accountKey, accountKey))
    .limit(1)
  if (existing.length) {
    const updated = await db
      .update(taxSessionVault)
      .set({
        credentialsEnc: cipher,
        displayName: opts.displayName ?? existing[0]?.displayName ?? null,
        probeIntervalMinutes: interval,
        sessionState: 'healthy',
        lastOkAt: now,
        nextProbeAt: next,
        consecutiveFailures: 0,
        lastError: null,
        updatedAt: now,
      })
      .where(eq(taxSessionVault.accountKey, accountKey))
      .returning()
    return { row: updated[0], creds: payload as TaxCredentials }
  }
  const inserted = await db
    .insert(taxSessionVault)
    .values({
      accountKey,
      platform: TAX_PLATFORM,
      displayName: opts.displayName ?? '吉林省电子税务局',
      credentialsEnc: cipher,
      sessionState: 'healthy',
      lastProbeAt: now,
      lastOkAt: now,
      nextProbeAt: next,
      probeIntervalMinutes: interval,
      consecutiveFailures: 0,
      updatedAt: now,
    })
    .returning()
  return { row: inserted[0], creds: payload as TaxCredentials }
}

interface TaxSnapshotPushInput {
  cookies?: TaxCookie[]
  localStorage?: Record<string, string>
  savedAt?: string
  savedAtEpoch?: number
}

/**
 * 桌面端内置浏览器登录成功/保活后回写号池快照（2026-12-17 补）。
 *
 * 为什么必须由桌面端回写：桌面端拿到的 localStorage（含 `xwcj_tpass_token`）只存在于
 * 它自己的 WebView2 profile，服务端读不到另一台机器的页面存储；只同步 Cookie 会在下次
 * 补种时把旧 token 塞回去，仍然进不了门户。这里只接受带真实登录令牌的快照，缺令牌
 * 一律拒绝，避免登录页/匿名页把号池里的有效快照覆盖掉。
 */
export async function pushTaxSessionSnapshot(
  input: TaxSnapshotPushInput,
  accountKey: string = DEFAULT_ACCOUNT_KEY,
  opts: { createIfMissing?: boolean } = {},
): Promise<{ ok: boolean; reason?: string; cookieCount: number; localStorageCount: number }> {
  const { row, creds: existing } = await readTaxSession(accountKey)
  if (!row && !opts.createIfMissing) {
    return { ok: false, reason: '号池尚无该账号的登录参数', cookieCount: 0, localStorageCount: 0 }
  }
  // 普通用户第一次在自己电脑上登录电子税务局时，号池里还没有他的档案：
  // 路由层按登录身份派生归属键并允许「首次推送即建档」，这里给出无密码的基线凭据，
  // 仅用于承载快照（Cookie + localStorage）。管理员仍要求先有登录参数。
  const creds: TaxCredentials = existing ?? {
    loginName: '',
    password: '',
    nsrsbh: '',
    note: '首次登录电子税务局，由桌面端快照自动建档',
  }
  let cookies: TaxCookie[] = (input.cookies ?? [])
    .filter((c) => c && typeof c.name === 'string' && c.name.trim() && typeof c.value === 'string')
    .map((c) => ({
      name: c.name.trim().slice(0, 120),
      value: c.value,
      domain: c.domain,
      path: c.path || '/',
      httpOnly: Boolean(c.httpOnly),
      secure: c.secure !== false,
      ...(typeof c.expires === 'number' && Number.isFinite(c.expires) && c.expires > 0
        ? { expires: Math.trunc(c.expires) }
        : {}),
    }))
  const lsIn = input.localStorage && typeof input.localStorage === 'object' ? input.localStorage : {}
  const localStorage: Record<string, string> = {}
  for (const [k, v] of Object.entries(lsIn)) {
    if (typeof v !== 'string') continue
    localStorage[k.slice(0, 200)] = v.slice(0, 20_000)
  }
  const lsCount = Object.keys(localStorage).length
  if (!cookies.length) {
    return { ok: false, reason: '快照缺少 Cookie', cookieCount: 0, localStorageCount: lsCount }
  }
  if (
    typeof localStorage['xwcj_tpass_token'] !== 'string' ||
    !localStorage['xwcj_tpass_token'].trim()
  ) {
    return { ok: false, reason: '快照不含税局登录令牌，拒绝覆盖号池', cookieCount: cookies.length, localStorageCount: lsCount }
  }
  // 防旧浏览器快照顶掉服务端刚轮换的统一认证主票；只有真正重新登录换发了
  // 新业务会话票时，才接受桌面端带来的新 SSO 主票。
  // 防「薄快照」把号池里完整的登录票整份覆盖掉：号池只允许新增/更新，不允许丢票。
  cookies = mergeSnapshotCookies(
    creds.cookies ?? [],
    reconcileSnapshotCookies(
      creds.cookies ?? [],
      creds.localStorage?.xwcj_tpass_token,
      cookies,
    ).cookies,
  )
  const parsedMs = input.savedAt ? Date.parse(input.savedAt) : NaN
  const incomingMs = Number.isFinite(parsedMs)
    ? parsedMs
    : input.savedAtEpoch && input.savedAtEpoch > 0
      ? input.savedAtEpoch * 1000
      : Date.now()
  const prevMs = Math.max(
    creds.savedAt ? Date.parse(creds.savedAt) || 0 : 0,
    creds.localStorageSavedAt ? Date.parse(creds.localStorageSavedAt) || 0 : 0,
  )
  // 只接受不早于现有快照的写入（留 60 秒时钟误差），防止另一个标签页/旧缓存把新票顶掉。
  if (prevMs > 0 && incomingMs + 60_000 < prevMs) {
    return {
      ok: false,
      reason: '快照时间早于号池现有快照，已忽略',
      cookieCount: cookies.length,
      localStorageCount: lsCount,
    }
  }
  const savedIso = new Date(incomingMs).toISOString()
  // 税局页面 localStorage.navUserinfo 带有当前登录企业名称；旧实现只沿用首次建档时的 companyName，
  // 同一自然人切换另一家公司登录后，税局号池仍显示旧公司名，会误判/串号。这里以当前页面真实企业名为准。
  let snapshotCompanyName = taxSnapshotCompanyName(localStorage)
  let snapshotBureauName = ''
  try {
    const info = JSON.parse(String(localStorage.userInfo || '')) as { competent_tax_bureau_name?: unknown }
    if (typeof info?.competent_tax_bureau_name === 'string') {
      snapshotBureauName = info.competent_tax_bureau_name.trim()
    }
  } catch {}
  const next: TaxCredentials = {
    ...creds,
    companyName: snapshotCompanyName || creds.companyName,
    ...(snapshotBureauName ? { bureauName: snapshotBureauName } : {}),
    cookies,
    localStorage,
    localStorageSavedAt: savedIso,
    savedAt: savedIso,
    note: '桌面端内置浏览器回写已登录会话快照',
  }
  await putTaxSession(next, {
    accountKey,
    displayName: next.companyName || creds.companyName || row?.displayName || undefined,
    probeIntervalMinutes: row?.probeIntervalMinutes,
  })
  return { ok: true, cookieCount: cookies.length, localStorageCount: lsCount }
}

/**
 * 标记会话状态（2026-12-15 补）。
 * 同日重写 tax-session-browser 时调用了它，但本文件漏了导出 —— API 启动即报
 * 「does not provide an export named 'markTaxSessionState'」，整条 8802 起不来。
 * 只改状态与备注，不碰凭据与探测间隔；putTaxSession 一律写 healthy，
 * 「同步来的会话还没经过真实业务调用」这类降级判断只能由这里落。
 */
export async function markTaxSessionState(
  accountKey: string,
  state: string,
  note: string,
): Promise<void> {
  const rows = await db
    .select({
      sessionState: taxSessionVault.sessionState,
      lastError: taxSessionVault.lastError,
    })
    .from(taxSessionVault)
    .where(eq(taxSessionVault.accountKey, accountKey))
    .limit(1)
  const existing = rows[0]
  if (!existing) return
  // 状态与备注都没变时不发空写、不推进 updatedAt。
  const changed: Partial<typeof taxSessionVault.$inferInsert> = {}
  if (existing.sessionState !== state) changed.sessionState = state
  if (existing.lastError !== note) changed.lastError = note
  if (Object.keys(changed).length === 0) return
  await db
    .update(taxSessionVault)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(taxSessionVault.accountKey, accountKey))
}

export async function readTaxSession(accountKey: string = DEFAULT_ACCOUNT_KEY) {
  const rows = await db
    .select()
    .from(taxSessionVault)
    .where(eq(taxSessionVault.accountKey, accountKey))
    .limit(1)
  if (!rows.length) return { row: null, creds: null as TaxCredentials | null }
  const row = rows[0]
  if (!row) return { row: null, creds: null as TaxCredentials | null }
  return { row, creds: readCreds(row.credentialsEnc) }
}

/**
 * 给桌面端内置浏览器用的会话快照导出（2026-12-17 立）。
 *
 * 只给管理员本人拉取：返回税局的 Cookie 与页面 localStorage，供桌面端写入
 * `etax-session.json` 完成免登录补种；**不返回账号密码**。路由层须挂 no-store。
 */
export async function exportTaxSessionForDesktop(accountKey: string = DEFAULT_ACCOUNT_KEY) {
  const { row, creds } = await readTaxSession(accountKey)
  const emptyLs: Record<string, string> = {}
  if (!creds)
    return {
      ok: false,
      cookies: [] as TaxCookie[],
      localStorage: emptyLs,
      savedAt: null as string | null,
      savedAtEpoch: 0,
    }
  const cookies = (creds.cookies ?? []).map((c) => ({ ...c }))
  const lsIn = creds.localStorage
  const localStorage: Record<string, string> = {}
  if (lsIn && typeof lsIn === 'object') {
    for (const k of Object.keys(lsIn)) {
      const v = lsIn[k]
      if (typeof v === 'string') localStorage[k] = v
    }
  }
  const newestMs = Math.max(
    creds.savedAt ? Date.parse(creds.savedAt) || 0 : 0,
    creds.localStorageSavedAt ? Date.parse(creds.localStorageSavedAt) || 0 : 0,
    0,
  ) || (row?.updatedAt ? new Date(row.updatedAt).getTime() : 0)
  return {
    ok: cookies.length > 0,
    cookies,
    localStorage,
    savedAt: creds.savedAt ?? null,
    savedAtEpoch: newestMs > 0 ? Math.floor(newestMs / 1000) : 0,
  }
}

function httpsGet(
  url: string,
  headers: Record<string, string>,
): Promise<{ status: number; body: string; location?: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      { method: 'GET', headers, rejectUnauthorized: false, timeout: 20000, secureOptions: 0x4 },
      (res) => {
        let data = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          data += chunk
          if (data.length > 400_000) res.destroy()
        })
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            body: data,
            location: res.headers.location as string | undefined,
          }),
        )
        res.on('close', () =>
          resolve({
            status: res.statusCode ?? 0,
            body: data,
            location: res.headers.location as string | undefined,
          }),
        )
      },
    )
    req.on('timeout', () => req.destroy(new Error('探针超时')))
    req.on('error', reject)
    req.end()
  })
}

export interface ProbeResult {
  ok: boolean
  state: 'healthy' | 'reauth_required' | 'degraded'
  reason: string
  status?: number
}

interface TaxProbeOutcome {
  result: ProbeResult
  /** 是否由税局真实业务接口/门户确认（412/403 网关近似判断不算）。 */
  gatewayConfirmedOk: boolean
  /** 税局 Set-Cookie 轮换后的新凭据；没有轮换时为 null。 */
  updatedCreds: TaxCredentials | null
}

/**
 * 用给定凭据执行一次真实税局探活（不读写数据库，供数据库/独立进程复用）。
 * 只读调用税种核定接口并合并 Set-Cookie，不修改任何持久化状态。
 */
export async function probeTaxCredentials(
  creds: TaxCredentials,
  opts: { lastOkAt?: Date | string | null } = {},
): Promise<TaxProbeOutcome> {
  const now = new Date()
  const cookies = creds.cookies ?? []
  if (!cookies.length) {
    return {
      result: { ok: false, state: 'reauth_required', reason: '缺少税局 Cookie' },
      gatewayConfirmedOk: false,
      updatedCreds: null,
    }
  }

  let result: ProbeResult
  // 只有「税局真回了 200 且响应看得出已登录」才置真；412/403 网关近似判断不算真确认。
  let gatewayConfirmedOk = false
  let updatedCreds: TaxCredentials | null = null

  // 每轮先打真实业务接口（税种核定 initView）。它只认号池里的 tpass_* 业务令牌，
  // 拿到有效核定列表 = 税局侧真正认可这组会话，并且本次请求会触发税局侧滑动续期。
  // 同时收回税局任何 Set-Cookie 续期/轮换后的新票，避免下一轮仍拿旧票。
  let biz = await fetchEtaxTaxProfilesRaw(cookies)
  // 会话失效先复验一次：税局偶发回 9999/登录超时可能是单节点抖动，
  // 不能一次抖动就把永久保活标成需重新登录。两次都明确失效才落 reauth_required。
  if (!biz.ok && biz.reason === 'session_invalid') {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const second = await fetchEtaxTaxProfilesRaw(cookies)
    if (second.ok || second.reason !== 'session_invalid') biz = second
  }
  // 两次都确认业务会话失效后，不直接判死刑：只要统一身份认证 SSO 还活着，
  // 服务端自动走 OAuth2 授权码回调换一枚新的电子税务局业务票，无需验证码/本地电脑。
  let recoveredCreds: TaxCredentials | null = null
  let ssoUnavailable = false
  if (!biz.ok && biz.reason === 'session_invalid') {
    const recovery = await recoverEtaxSessionViaSso(creds)
    if (recovery.recovered && recovery.updatedCreds) {
      const recoveredCookies = recovery.updatedCreds.cookies ?? []
      const verified = recoveredCookies.length
        ? await fetchEtaxTaxProfilesRaw(recoveredCookies)
        : null
      if (verified?.ok) {
        biz = verified
        recoveredCreds = recovery.updatedCreds
      }
    } else if (!recovery.ssoAlive) {
      // 统一认证主会话也失效时，服务端已无法自行换发新业务票；提示必须真实，
      // 不能再宣称后台能自动复活，否则界面长期误导为“再等等就好”。
      ssoUnavailable = true
    }
  }
  if (biz.ok) {
    gatewayConfirmedOk = true
    result = {
      ok: true,
      state: 'healthy',
      reason: recoveredCreds
        ? '税种核定接口确认会话有效（统一认证 SSO 自动重授权恢复）'
        : '税种核定接口确认会话有效（服务端保活续期）',
      status: 200,
    }
    if (recoveredCreds) {
      updatedCreds = recoveredCreds
      if (biz.setCookies && biz.setCookies.length > 0) {
        const merged = mergeSetCookieHeaders(recoveredCreds.cookies ?? [], biz.setCookies, {
          host: TAX_ETAX_HOST,
          defaultPath: '/',
        })
        if (merged.changed) {
          updatedCreds = { ...recoveredCreds, cookies: merged.cookies }
        }
      }
    } else if (biz.setCookies && biz.setCookies.length > 0) {
      const merged = mergeSetCookieHeaders(cookies, biz.setCookies, {
        host: TAX_ETAX_HOST,
        defaultPath: '/',
      })
      if (merged.changed) {
        updatedCreds = { ...creds, cookies: merged.cookies }
      }
    }
    // 探活成功即顺延号池票的本地有效期（默认 30 天）：税局侧是服务端滑动续期，
    // 桌面端长期不运行也不会让本地 expires 到点后被当成死票丢掉。
    {
      const base = updatedCreds ?? creds
      const extended = extendTaxCookieExpiry(base.cookies ?? [])
      if (extended.changed > 0) {
        updatedCreds = { ...base, cookies: extended.cookies }
      }
    }
  } else if (biz.reason === 'session_invalid') {
    result = {
      ok: false,
      state: 'reauth_required',
      reason: ssoUnavailable
        ? '税种核定接口提示业务会话失效，统一身份认证主会话也已过期，需要重新完成一次登录后再恢复自动续期'
        : '税种核定接口提示业务会话失效，后台持续自动重试并经统一认证自动复活',
      ...(biz.status === undefined ? {} : { status: biz.status }),
    }
  } else if (biz.reason === 'gateway_blocked') {
    result = {
      ok: false,
      state: 'degraded',
      reason: biz.message,
      ...(biz.status === undefined ? {} : { status: biz.status }),
    }
  } else {
    // 业务接口网络异常或回包异常时，再用门户首页 HTML 交叉确认一次。
    try {
      const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ')
      const res = await httpsGet(TAX_HOME_URL, {
        Cookie: cookieHeader,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      })
      const body = res.body || ''
      const looksLoggedIn =
        body.includes('xwcj_tpass_token') ||
        body.includes('我要办税') ||
        body.includes(creds.nsrsbh || '___never___') ||
        body.includes(creds.companyName || '___never___')
      const looksLoginPage = /登录/.test(body) && !looksLoggedIn
      if (res.status >= 300 && res.status < 400) {
        result = {
          ok: false,
          state: 'reauth_required',
          reason: `被重定向(${res.status})到登录`,
          status: res.status,
        }
      } else if (res.status === 200 && looksLoggedIn) {
        gatewayConfirmedOk = true
        result = { ok: true, state: 'healthy', reason: '税局会话有效', status: res.status }
      } else if (res.status === 200 && looksLoginPage) {
        result = {
          ok: false,
          state: 'reauth_required',
          reason: '返回登录页，需重新认证',
          status: res.status,
        }
      } else {
        result = {
          ok: false,
          state: 'degraded',
          reason: `响应异常(HTTP ${res.status})`,
          status: res.status,
        }
      }
    } catch (error) {
      result = { ok: false, state: 'degraded', reason: `探针失败：${(error as Error).message}` }
    }
  }

  // 412/403 = 税局前置 WAF 拦截无浏览器特征的请求，与「会话是否失效」无关。
  // 此时退回「最近一次成功时间」本地判断，避免把 WAF 拦截误报成需要重新登录。
  if (result.status === 412 || result.status === 403) {
    const lastOk = opts.lastOkAt ? new Date(opts.lastOkAt).getTime() : 0
    const ageHours = lastOk ? (now.getTime() - lastOk) / 3_600_000 : Number.POSITIVE_INFINITY
    if (ageHours <= 6) {
      result = {
        ok: true,
        state: 'healthy',
        reason: `税局前置网关拦截了服务端直连（HTTP ${result.status}），按本地会话新鲜度判定为有效`,
        status: result.status,
      }
    } else {
      // 长时间被网关拦截只代表「无法确认」，不代表税局已注销会话；保持 degraded
      // 才会按 1 分钟节奏持续重试，等网关恢复后立刻重新确认续期，绝不提前放弃保活。
      result = {
        ok: false,
        state: 'degraded',
        reason: `税局前置网关拦截服务端直连，且会话已超过 ${Math.floor(ageHours)} 小时未确认成功（持续重试）`,
        status: result.status,
      }
    }
  }

  return { result, gatewayConfirmedOk, updatedCreds }
}

function nextProbeIntervalMinutes(
  result: ProbeResult,
  configuredInterval: number,
): number {
  const okIntervalMinutes = Math.max(3, Math.min(5, configuredInterval || 5))
  // 即使税局连续两次判失效也绝不停跑：每 2 分钟继续「业务票据探活 + 统一认证 SSO
  // 自动重授权」，任何一侧恢复都会在 2 分钟内自动复活，不再降频到 60 分钟等人工。
  return result.ok ? okIntervalMinutes : result.state === 'reauth_required' ? 2 : 1
}

export async function probeTaxSession(
  accountKey: string = DEFAULT_ACCOUNT_KEY,
): Promise<ProbeResult> {
  // 时间基准在函数入口取一次：下面的 WAF 分支（412/403）要算「距上次成功多少小时」，
  // 提到开头后，同一次探针内 lastProbeAt 与 ageHours 共享同一个时间点。
  const now = new Date()
  const { row, creds } = await readTaxSession(accountKey)
  if (!row || !creds) return { ok: false, state: 'reauth_required', reason: '未托管任何税局会话' }
  const cookies = creds.cookies ?? []
  if (!cookies.length) return { ok: false, state: 'reauth_required', reason: '缺少税局 Cookie' }

  const outcome = await probeTaxCredentials(creds, { lastOkAt: row.lastOkAt })
  const result = outcome.result
  let finalCreds = outcome.updatedCreds

  // 每个账号的每一轮探活都顺带触达统一认证 SSO：无论业务会话当前是健康、
  // 网关降级还是已被判失效，只要号池里还有 SSO 主票就按 3~5 分钟节奏持续续期，
  // 避免主票先于业务票过期；业务票真失效时才有可用 SSO 自动换发新业务票。
  // 税局若在 authorize 响应轮换/续期 SSO 主票，必须立即收回号池。
  if (hasTpassSsoToken(finalCreds ?? creds)) {
    try {
      const sso = await probeTpassSso(finalCreds ?? creds)
      if (sso.alive && sso.setCookies.length > 0) {
        const base = finalCreds ?? creds
        const mergedSso = mergeSetCookieHeaders(base.cookies ?? [], sso.setCookies, {
          host: TAX_TPASS_HOST,
          defaultPath: '/',
        })
        if (mergedSso.changed) {
          finalCreds = { ...base, cookies: mergedSso.cookies }
        }
      }
    } catch {
      // 统一认证巡检异常不影响本账号业务会话的正常续期判定。
    }
  }

  // 服务端如果轮换或自动换发了新的业务/SSO 票据值，推进快照时间，
  // 让桌面端下次打开税局页面时按「号池更新」自动拉取新票，而不是被旧时间戳挡住。
  if (
    finalCreds &&
    cookieValueFingerprint(finalCreds.cookies) !== cookieValueFingerprint(creds.cookies)
  ) {
    finalCreds = { ...finalCreds, savedAt: now.toISOString() }
  }

  const mergedCredsEnc = finalCreds ? JSON.stringify(encryptJSON(finalCreds)) : null

  // 永久保活节奏：正常时 3~5 分钟内必须由税局真实确认并滑动续期一次（即使号池行里
  // 以前配置了更长的 8/15 分钟间隔也强制收敛到 5 分钟上限）；网络/WAF 异常 1 分钟重试；
  // 已被税局连续两次明确判失效也保持 2 分钟一轮「业务票探活 + 统一认证 SSO 自动复活」，
  // 绝不停跑等人工登录。
  const intervalMinutes = nextProbeIntervalMinutes(result, row.probeIntervalMinutes || 5)
  const next = new Date(now.getTime() + intervalMinutes * 60_000)
  // 是否真的被税局确认过一次成功：网关近似结论不能给 lastOkAt 续命，
  // 否则每次探针都把 6 小时窗口重新推满，会话状态会永远停在「健康」。
  const reallyOk = Boolean(result.ok && outcome.gatewayConfirmedOk)
  const updateSet: Partial<typeof taxSessionVault.$inferInsert> = {
    sessionState: result.state,
    lastProbeAt: now,
    lastOkAt: reallyOk ? now : row.lastOkAt,
    nextProbeAt: next,
    consecutiveFailures: result.ok ? 0 : row.consecutiveFailures + 1,
    lastError: reallyOk ? null : result.reason,
    updatedAt: now,
    ...(mergedCredsEnc ? { credentialsEnc: mergedCredsEnc } : {}),
  }
  await db
    .update(taxSessionVault)
    .set(updateSet)
    .where(eq(taxSessionVault.accountKey, accountKey))
  return result
}

/**
 * Cookie 业务值指纹（只比较域/路径/名/值，不比较过期时间）：
 * 用来判断服务端续期或 SSO 自动换票是否真的改变了票据值；只有值变了才推进快照时间，
 * 让桌面端下次打开税局页面时能自动拉取服务端换到的新票。
 */
function cookieValueFingerprint(cookies: TaxCookie[] | undefined): string {
  return (cookies ?? [])
    .map((c) =>
      [c.name, (c.domain || '').replace(/^\./, '').toLowerCase(), c.path || '/', c.value].join('|'),
    )
    .sort()
    .join('; ')
}

/**
 * 只合并税局返回的 SSO Set-Cookie 轮换，不改会话状态与探活时间。
 * 用 credentialsEnc 做乐观锁，避免本进程合并 SSO 票时覆盖另一个进程刚轮换的业务票。
 */
export async function mergeTaxSessionCookies(
  accountKey: string,
  setCookies: string[],
): Promise<TaxCredentials | null> {
  if (!setCookies.length) return null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { row, creds } = await readTaxSession(accountKey)
    if (!row || !creds) return null
    const merged = mergeSetCookieHeaders(creds.cookies ?? [], setCookies, {
      host: TAX_TPASS_HOST,
      defaultPath: '/',
    })
    if (!merged.changed) return null
    const valueChanged =
      cookieValueFingerprint(merged.cookies) !== cookieValueFingerprint(creds.cookies)
    const nowIso = new Date().toISOString()
    const nextCreds: TaxCredentials = {
      ...creds,
      cookies: merged.cookies,
      ...(valueChanged ? { savedAt: nowIso } : {}),
    }
    const updated = await db
      .update(taxSessionVault)
      .set({
        credentialsEnc: JSON.stringify(encryptJSON(nextCreds)),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(taxSessionVault.accountKey, accountKey),
          eq(taxSessionVault.credentialsEnc, row.credentialsEnc),
        ),
      )
      .returning({ accountKey: taxSessionVault.accountKey })
    if (updated.length > 0) return nextCreds
  }
  return null
}

/**
 * 数据库恢复后，把独立保活进程在断库期间用本地备份探活得到的最新 Cookie 与状态回写号池。
 * 若数据库里已有更新的探活结果（例如 API 进程刚探过），不覆盖，返回 applied=false。
 */
export async function syncTaxSessionBackupToDb(
  accountKey: string,
  backupCreds: TaxCredentials,
  result: ProbeResult,
  gatewayConfirmedOk: boolean,
  probedAt: Date,
): Promise<{ applied: boolean }> {
  const now = new Date()
  const { row, creds } = await readTaxSession(accountKey)
  if (!row || !creds) return { applied: false }
  const dbProbeMs = row.lastProbeAt ? new Date(row.lastProbeAt).getTime() : 0
  if (dbProbeMs > probedAt.getTime() + 1000) return { applied: false }
  const nextCreds: TaxCredentials = {
    ...creds,
    ...(backupCreds.nsrsbh ? { nsrsbh: backupCreds.nsrsbh } : {}),
    ...(backupCreds.companyName ? { companyName: backupCreds.companyName } : {}),
    ...(backupCreds.loginPerson ? { loginPerson: backupCreds.loginPerson } : {}),
    ...(backupCreds.identityType ? { identityType: backupCreds.identityType } : {}),
    ...(backupCreds.bureauName ? { bureauName: backupCreds.bureauName } : {}),
    ...(backupCreds.cookies && backupCreds.cookies.length > 0 ? { cookies: backupCreds.cookies } : {}),
  }
  const intervalMinutes = nextProbeIntervalMinutes(result, row.probeIntervalMinutes || 5)
  const reallyOk = Boolean(result.ok && gatewayConfirmedOk)
  const updateSet: Partial<typeof taxSessionVault.$inferInsert> = {
    credentialsEnc: JSON.stringify(encryptJSON(nextCreds)),
    sessionState: result.state,
    lastProbeAt: probedAt,
    lastOkAt: reallyOk ? probedAt : row.lastOkAt,
    nextProbeAt: new Date(now.getTime() + intervalMinutes * 60_000),
    consecutiveFailures: result.ok ? 0 : row.consecutiveFailures + 1,
    lastError: reallyOk ? null : result.reason,
    updatedAt: now,
  }
  await db
    .update(taxSessionVault)
    .set(updateSet)
    .where(eq(taxSessionVault.accountKey, accountKey))
  return { applied: true }
}

/**
 * 独立保活进程内部用：一次取出全部账号的解密凭据，用于为每个账号刷新本地加密备份。
 * 只供服务端进程内调用，不经过任何对外路由，不返回给客户端。
 */
export async function listTaxSessionCredentials() {
  const rows = await db.select().from(taxSessionVault)
  return rows.map((row) => ({
    accountKey: row.accountKey,
    row,
    creds: readCreds(row.credentialsEnc),
  }))
}

export async function listTaxSessions() {
  const rows = await db.select().from(taxSessionVault)
  return rows.map((row) => toView(row, readCreds(row.credentialsEnc)))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠