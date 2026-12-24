// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电子税务局官方页面登录态补种(2026-12-25 立)。
 *
 * 背景:管理员号池(tax_session_vault, accountKey=admin)已由后台保活任务与桌面端
 * 持续续期,但申报/缴款/完税凭证自动操作连接的内置浏览器停靠页可能停在登录页或
 * 登录态已过期。这里读取号池密文会话,把 chinatax 域 Cookie 与 etax 页面 localStorage
 * 补种进现有 CDP 页面并重新打开税局首页,避免每次都要求用户重新登录。
 *
 * 安全边界:只允许补种 chinatax.gov.cn 域的 Cookie;不读取/不新建其它浏览器窗口,
 * 只在调用方已连接的内置浏览器目标内操作。
 */
import { classifyOfficialLogin } from './profile-hints.js'
import {
  DEFAULT_ACCOUNT_KEY,
  probeTaxSession,
  readTaxSession,
  TAX_PORTAL_HOME_URL,
  type ProbeResult,
  type TaxCredentials,
} from '../tax-session-vault.js'

export const TAX_HOME_URL = TAX_PORTAL_HOME_URL

export interface TaxBootstrapCookie {
  name: string
  value: string
  domain: string
  path: string
  httpOnly: boolean
  secure: boolean
  expires?: number
}

export interface TaxBootstrapSession {
  evaluate<T = unknown>(expression: string, timeoutMs?: number): Promise<T>
  setCookie(cookie: TaxBootstrapCookie): Promise<boolean>
  send<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>
}

export interface TaxPageInfo {
  url?: string
  title?: string
  text?: string
}

export interface SeedTaxSessionResult {
  cookiesAttempted: number
  cookiesSet: number
  localStorageSet: number
  navigations: number
  finalInfo: TaxPageInfo
}

export interface EnsureTaxLoginResult {
  loginState: boolean | null
  restored: boolean
  vaultFound: boolean
  vaultState: string | null
  vaultReason: string | null
  info: TaxPageInfo
  seedCount: number
}

interface VaultReadResult {
  row: { sessionState?: string | null } | null
  creds: TaxCredentials | null
}

export interface EnsureTaxLoginDeps {
  readVault?: (accountKey?: string) => Promise<VaultReadResult>
  probeVault?: (accountKey?: string) => Promise<ProbeResult>
  sleep?: (ms: number) => Promise<void>
}

function sleepDefault(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 只挑选允许补种的税局 Cookie,过滤其它域与空值票 */
export function selectVaultTaxCookies(
  creds: Pick<TaxCredentials, 'cookies'> | null | undefined,
): TaxBootstrapCookie[] {
  const out: TaxBootstrapCookie[] = []
  for (const cookie of creds?.cookies ?? []) {
    if (!cookie || typeof cookie.name !== 'string' || typeof cookie.value !== 'string') continue
    const name = cookie.name.trim()
    if (!name || !cookie.value) continue
    const domain = String(cookie.domain ?? '')
      .trim()
      .toLowerCase()
    if (!domain) continue
    const bare = domain.replace(/^\./, '')
    if (bare !== 'chinatax.gov.cn' && !bare.endsWith('.chinatax.gov.cn')) continue
    out.push({
      name,
      value: cookie.value,
      domain,
      path: cookie.path || '/',
      httpOnly: Boolean(cookie.httpOnly),
      secure: cookie.secure !== false,
      ...(typeof cookie.expires === 'number' &&
      Number.isFinite(cookie.expires) &&
      cookie.expires > 0
        ? { expires: Math.trunc(cookie.expires) }
        : {}),
    })
  }
  return out
}

export function selectVaultLocalStorage(
  creds: Pick<TaxCredentials, 'localStorage'> | null | undefined,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(creds?.localStorage ?? {})) {
    if (!key || typeof value !== 'string') continue
    if (key === 'ihui_tax_keepalive') continue
    out[key.slice(0, 200)] = value.slice(0, 20_000)
  }
  return out
}

export async function readTaxPageInfo(session: TaxBootstrapSession): Promise<TaxPageInfo> {
  return session.evaluate<TaxPageInfo>(
    "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 8000) }))()",
  )
}

function classifyPage(info: TaxPageInfo): boolean | null {
  return classifyOfficialLogin({
    url: info.url ?? '',
    title: info.title ?? '',
    text: info.text ?? '',
  })
}

async function waitForTaxPageReady(
  session: TaxBootstrapSession,
  sleep: (ms: number) => Promise<void>,
  timeoutMs = 8000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const probe = await session.evaluate<{ state?: string; url?: string }>(
        '({ state: document.readyState, url: location.href })',
        2000,
      )
      if (probe?.state === 'complete' && probe.url && probe.url !== 'about:blank') {
        await sleep(350)
        return
      }
    } catch {
      // 页面正在导航时执行上下文可能暂时不可用，继续等下一轮
    }
    if (Date.now() >= deadline) return
    await sleep(250)
  }
}

async function navigateHome(
  session: TaxBootstrapSession,
  sleep: (ms: number) => Promise<void>,
): Promise<number> {
  try {
    await session.send('Page.enable')
  } catch {
    // Page.enable 失败不阻断导航
  }
  try {
    await session.send('Page.navigate', { url: TAX_HOME_URL })
  } catch {
    return 0
  }
  await waitForTaxPageReady(session, sleep)
  return 1
}

/** 把号池会话 Cookie 与 localStorage 补种到税局页面并重开税局首页 */
export async function seedVaultSessionIntoTaxPage(
  session: TaxBootstrapSession,
  creds: TaxCredentials,
  deps: { sleep?: (ms: number) => Promise<void> } = {},
): Promise<SeedTaxSessionResult> {
  const sleep = deps.sleep ?? sleepDefault
  const cookies = selectVaultTaxCookies(creds)
  let cookiesSet = 0
  for (const cookie of cookies) {
    try {
      if (await session.setCookie(cookie)) cookiesSet += 1
    } catch {
      // 单枚 Cookie 写入失败不中断其余票
    }
  }
  let navigations = await navigateHome(session, sleep)
  let localStorageSet = 0
  const localStorage = selectVaultLocalStorage(creds)
  if (Object.keys(localStorage).length > 0) {
    const script = `(() => { const data=${JSON.stringify(localStorage)}; let n=0; for (const k of Object.keys(data)) { try { localStorage.setItem(k, data[k]); n+=1; } catch {} } return n; })()`
    try {
      localStorageSet = Number(await session.evaluate<number>(script)) || 0
    } catch {
      localStorageSet = 0
    }
    if (localStorageSet > 0) {
      navigations += await navigateHome(session, sleep)
    }
  }
  const finalInfo = await readTaxPageInfo(session)
  return {
    cookiesAttempted: cookies.length,
    cookiesSet,
    localStorageSet,
    navigations,
    finalInfo,
  }
}

export interface OpenTaxPortalOptions<T> {
  userId?: string | null | undefined
  initialTarget: T | null
  findTarget: () => Promise<T | null>
  openPage: (
    userId: string,
  ) => Promise<{ success: boolean; errorCode?: string | undefined; error?: string | undefined }>
  sleep?: (ms: number) => Promise<void>
  pollAttempts?: number
  pollIntervalMs?: number
}

export interface OpenTaxPortalResult<T> {
  target: T | null
  opened: boolean
  attempted: boolean
  failureReason: string | null
}

export function describeDesktopOpenFailure(errorCode?: string): string {
  switch (errorCode) {
    case 'TARGET_NOT_CONNECTED':
      return '桌面端内置浏览器未连接'
    case 'UNSUPPORTED_ACTION':
      return '桌面端版本过旧，不支持自动导航'
    case 'TIMEOUT':
      return '桌面端自动打开税局页面超时'
    case 'EXECUTION_FAILED':
      return '桌面端自动打开税局页面失败'
    default:
      return '自动打开税局页面失败'
  }
}

/**
 * 没有已打开的税局页面时,通过桌面端内置浏览器自动导航到税局首页并等待 CDP 目标出现。
 * 未传用户身份或已有目标时不派发任何指令;失败原因用业务中文返回,不暴露内部错误码。
 */
export async function openTaxPortalTarget<T>(
  opts: OpenTaxPortalOptions<T>,
): Promise<OpenTaxPortalResult<T>> {
  if (opts.initialTarget) {
    return { target: opts.initialTarget, opened: false, attempted: false, failureReason: null }
  }
  const userId = String(opts.userId ?? '').trim()
  if (!userId) {
    return { target: null, opened: false, attempted: false, failureReason: null }
  }
  let dispatched: { success: boolean; errorCode?: string | undefined; error?: string | undefined }
  try {
    dispatched = await opts.openPage(userId)
  } catch {
    return {
      target: null,
      opened: false,
      attempted: true,
      failureReason: '自动打开税局页面失败',
    }
  }
  if (!dispatched?.success) {
    return {
      target: null,
      opened: false,
      attempted: true,
      failureReason: describeDesktopOpenFailure(dispatched?.errorCode),
    }
  }
  const sleep = opts.sleep ?? sleepDefault
  const attempts = Math.max(1, Math.min(30, Math.trunc(opts.pollAttempts ?? 15)))
  const interval = Math.max(50, Math.trunc(opts.pollIntervalMs ?? 400))
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let found: T | null = null
    try {
      found = await opts.findTarget()
    } catch {
      found = null
    }
    if (found) {
      return { target: found, opened: true, attempted: true, failureReason: null }
    }
    if (attempt < attempts - 1) await sleep(interval)
  }
  return {
    target: null,
    opened: true,
    attempted: true,
    failureReason: '已发送打开指令但未发现电子税务局页面',
  }
}

export async function vaultSessionAvailability(
  deps: { readVault?: (accountKey?: string) => Promise<VaultReadResult> } = {},
): Promise<{ hasSession: boolean; state: string | null }> {
  const readVault = deps.readVault ?? readTaxSession
  try {
    const { row, creds } = await readVault(DEFAULT_ACCOUNT_KEY)
    return {
      hasSession: selectVaultTaxCookies(creds).length > 0,
      state: row?.sessionState ?? null,
    }
  } catch {
    return { hasSession: false, state: null }
  }
}

/** 号池已有票据但已被税局判为必须重新登录：自动补种/探活都救不回来，调用方应立即提示。 */
export function isVaultReauthRequired(availability: {
  hasSession: boolean
  state: string | null
}): boolean {
  return availability.hasSession && availability.state === 'reauth_required'
}

/**
 * 保证当前内置浏览器税局页面处于已登录态:
 * - 已登录(含无法判定)直接放行,不动号池;
 * - 停在登录页时读取管理员号池补种一次;仍失败则调用号池探活(会触发 SSO 自动续期)后再补种一次。
 */
export async function ensureTaxPageLoggedIn(
  session: TaxBootstrapSession,
  initialInfo: TaxPageInfo,
  deps: EnsureTaxLoginDeps = {},
): Promise<EnsureTaxLoginResult> {
  const state0 = classifyPage(initialInfo)
  if (state0 !== false) {
    return {
      loginState: state0,
      restored: false,
      vaultFound: false,
      vaultState: null,
      vaultReason: null,
      info: initialInfo,
      seedCount: 0,
    }
  }
  const readVault = deps.readVault ?? readTaxSession
  const probeVault = deps.probeVault ?? probeTaxSession
  const sleep = deps.sleep ?? sleepDefault

  let vault = await readVault(DEFAULT_ACCOUNT_KEY)
  if (selectVaultTaxCookies(vault.creds).length === 0) {
    return {
      loginState: false,
      restored: false,
      vaultFound: false,
      vaultState: vault.row?.sessionState ?? null,
      vaultReason: '管理员号池没有可补种的电子税务局登录票据',
      info: initialInfo,
      seedCount: 0,
    }
  }

  let seed = await seedVaultSessionIntoTaxPage(session, vault.creds as TaxCredentials, { sleep })
  let info = seed.finalInfo
  let state = classifyPage(info)
  if (state !== false) {
    return {
      loginState: state,
      restored: true,
      vaultFound: true,
      vaultState: vault.row?.sessionState ?? null,
      vaultReason: null,
      info,
      seedCount: 1,
    }
  }

  let probe: ProbeResult | null = null
  try {
    probe = await probeVault(DEFAULT_ACCOUNT_KEY)
  } catch {
    probe = null
  }
  if (probe?.ok) {
    vault = await readVault(DEFAULT_ACCOUNT_KEY)
    if (selectVaultTaxCookies(vault.creds).length > 0) {
      seed = await seedVaultSessionIntoTaxPage(session, vault.creds as TaxCredentials, { sleep })
      info = seed.finalInfo
      state = classifyPage(info)
      return {
        loginState: state,
        restored: true,
        vaultFound: true,
        vaultState: probe.state ?? vault.row?.sessionState ?? null,
        vaultReason: state === false ? probe.reason : null,
        info,
        seedCount: 2,
      }
    }
  }

  return {
    loginState: state,
    restored: true,
    vaultFound: true,
    vaultState: probe?.state ?? vault.row?.sessionState ?? null,
    vaultReason: probe?.reason ?? null,
    info,
    seedCount: 1,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
