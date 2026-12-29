// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话自动复活（2026-12-18 加固）。
 *
 * 立因：单独续期电子税务局业务会话，只能保证「不被空闲超时清掉」；
 * 一旦电子税务局侧的会话令牌被税局提前判失效，只靠号池里同一枚票重试永远回不来。
 * 实际上登录时税局同时下发了两层会话：
 *   1) 电子税务局业务会话（tpass_<clientId> Cookie，initView 每 5 分钟续期）；
 *   2) 吉林税务统一身份认证 SSO（tpass 域 token Cookie）。
 * 只要 SSO 还活着，就可以在服务端重新走一遍 OAuth2 授权码回调：
 *   tpass /auth/oauth2/login（带 SSO Cookie）→ 302 带 code 跳回电子税务局回调
 *   → 回调 Set-Cookie 换发新的业务会话票。
 * 全程不需要用户打开电脑、不需要验证码、不需要人工点任何东西。
 *
 * 本模块只做纯协议编排（HTTP 请求可注入，便于测试），不直接读写数据库；
 * 是否采用新 Cookie 由调用方再用税局真实业务接口确认，绝不盲信。
 */
import https from 'node:https';

import { randomBytes } from 'node:crypto';

import { cookieHeaderFor } from './fin-accounting/etax-pull.js';

import { CdpSession, listAllCdpTargets, listCdpTargets } from './official-channel/cdp-client.js';

import { mergeSetCookieHeaders } from './tax-session-renewal.js';

import type { TaxCredentials } from './tax-session-vault.js';

export const TAX_TPASS_HOST = 'tpass.jilin.chinatax.gov.cn'

const TAX_ETAX_HOST = 'etax.jilin.chinatax.gov.cn'
const TAX_ETAX_ORIGIN = 'https://etax.jilin.chinatax.gov.cn:8443'
const TAX_TPASS_ORIGIN = 'https://tpass.jilin.chinatax.gov.cn:8443'

/**
 * 电子税务局在统一身份认证平台登记了多个 OAuth2 客户端：
 *   - mhzx（门户主站）：业务 Cookie 为 tpass_weadc9f99bf545dabaf46dwc6b249fp5，
 *     回调 /mhzx/api/mh/tpass/code；
 *   - szc（新电局统一工作台）：回调 /szc/szzh/sjswszzh/tpass/code。
 * 门户登录态实际绑定 mhzx 客户端，恢复时必须优先用与现有 tpass_* Cookie /
 * localStorage.xwcj_tpass_token 匹配的客户端，否则换回的业务票不会被门户接口认可。
 */
interface EtaxOAuthClient {
  key: 'mhzx' | 'szc'
  clientId: string
  callback: string
  cookieName: string
}

const ETAX_OAUTH_CLIENT_MHZX: EtaxOAuthClient = {
  key: 'mhzx',
  clientId: 'weadc9f99bf545dabaf46dwc6b249fp5',
  callback: `${TAX_ETAX_ORIGIN}/mhzx/api/mh/tpass/code`,
  cookieName: 'tpass_weadc9f99bf545dabaf46dwc6b249fp5',
}

const ETAX_OAUTH_CLIENT_SZC: EtaxOAuthClient = {
  key: 'szc',
  clientId: 'g6x9dxdrx94847xr9556584ab65rg5bb',
  callback: `${TAX_ETAX_ORIGIN}/szc/szzh/sjswszzh/tpass/code`,
  cookieName: 'tpass_g6x9dxdrx94847xr9556584ab65rg5bb',
}

const ETAX_OAUTH_CLIENTS: readonly EtaxOAuthClient[] = [
  ETAX_OAUTH_CLIENT_MHZX,
  ETAX_OAUTH_CLIENT_SZC,
]

/** 兼容旧导出：默认指向门户实际使用的 mhzx 客户端。 */
export const ETAX_OAUTH_CALLBACK = ETAX_OAUTH_CLIENT_MHZX.callback

const TPASS_OAUTH_LOGIN_PATH = '/api/v1.0/auth/oauth2/login'

const TAX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0'

export interface RecoveryHttpResponse {
  status: number
  location: string
  setCookies: string[]
  body?: string
  error?: string
}

export type RecoveryHttpGet = (
  url: string,
  headers: Record<string, string>,
) => Promise<RecoveryHttpResponse>

interface SsoRecoveryResult {
  /** 是否从统一认证 SSO 换回了新的电子税务局业务会话。 */
  recovered: boolean
  /** 合并后的新凭据；未恢复时为 null。 */
  updatedCreds: TaxCredentials | null
  /** 统一认证 SSO 当前是否仍有效（无论回调是否成功）。 */
  ssoAlive: boolean
  reason: string
}

interface SsoRecoveryOptions {
  get?: RecoveryHttpGet
  state?: string
  /** 测试或自定义宿主注入的桌面端内置浏览器回调；真实生产默认走 CDP。 */
  completeViaDesktopBrowser?: (
    callbackUrl: string,
    creds: TaxCredentials,
  ) => Promise<{ setCookies: string[] } | null>
}

/** 默认 HTTP GET：不跟随跳转，原样取回 302 的 Location 与 Set-Cookie。 */
function defaultRecoveryHttpGet(
  url: string,
  headers: Record<string, string>,
): Promise<RecoveryHttpResponse> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value: RecoveryHttpResponse) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    try {
      const req = https.request(
        url,
        {
          method: 'GET',
          headers,
          rejectUnauthorized: false,
          timeout: 20_000,
          secureOptions: 0x4,
        },
        (res) => {
          let body = ''
          res.setEncoding('utf8')
          res.on('data', (chunk) => {
            if (body.length < 200_000) body += chunk
          })
          const rawSetCookie = res.headers['set-cookie']
          finish({
            status: res.statusCode ?? 0,
            location: String(res.headers.location ?? ''),
            setCookies: Array.isArray(rawSetCookie)
              ? rawSetCookie
              : rawSetCookie
                ? [rawSetCookie]
                : [],
            body,
          })
        },
      )
      req.on('timeout', () => {
        req.destroy()
        finish({ status: 0, location: '', setCookies: [], error: '统一认证 SSO 请求超时' })
      })
      req.on('error', (error) => {
        finish({
          status: 0,
          location: '',
          setCookies: [],
          error: error.message || '统一认证 SSO 请求失败',
        })
      })
      req.end()
    } catch (error) {
      finish({
        status: 0,
        location: '',
        setCookies: [],
        error: (error as Error).message,
      })
    }
  })
}

/** 判断号池里是否真的还有发给统一认证域名的 SSO 主票（名称为 token）。 */
export function hasTpassSsoToken(creds: TaxCredentials): boolean {
  return (creds.cookies ?? []).some((c) => {
    if (!c || c.name !== 'token' || typeof c.value !== 'string' || !c.value) return false
    const dom = (c.domain || '').replace(/^\./, '').toLowerCase()
    if (!dom) return true
    return TAX_TPASS_HOST === dom || TAX_TPASS_HOST.endsWith(`.${dom}`)
  })
}

/** 统一认证域名 Cookie 头：同名 Cookie 只保留最精确域名（tpass 专域优先于 .chinatax.gov.cn）。 */
function tpassCookieHeaderFor(cookies: NonNullable<TaxCredentials['cookies']>): string {
  const host = TAX_TPASS_HOST.toLowerCase()
  const chosen = new Map<string, { value: string; score: number }>()
  for (const c of cookies) {
    if (!c || !c.name) continue
    const dom = (c.domain || '').replace(/^\./, '').toLowerCase()
    if (dom && !(host === dom || host.endsWith(`.${dom}`))) continue
    const path = c.path || '/'
    if (path !== '/' && !path.startsWith('/')) continue
    const score = (host === dom ? 1000 : 0) + dom.length * 10 + path.length
    const prev = chosen.get(c.name)
    if (!prev || score > prev.score) chosen.set(c.name, { value: String(c.value ?? ''), score })
  }
  return [...chosen.entries()].map(([name, item]) => `${name}=${item.value}`).join('; ')
}

export function buildTpassAuthorizeUrl(
  state: string,
  client: EtaxOAuthClient = ETAX_OAUTH_CLIENT_MHZX,
): string {
  const query = new URLSearchParams({
    redirect_uri: client.callback,
    client_id: client.clientId,
    response_type: 'code',
    state,
  })
  return `${TAX_TPASS_ORIGIN}${TPASS_OAUTH_LOGIN_PATH}?${query.toString()}`
}

/**
 * 按当前凭据推断应该优先使用的 OAuth 客户端：
 * 先看 localStorage.xwcj_tpass_token（页面使用的业务 Cookie 名），
 * 再看现有 tpass_* Cookie，最后固定优先门户主站 mhzx。
 */
export function preferredOAuthClients(creds: TaxCredentials): EtaxOAuthClient[] {
  const hint = String(creds.localStorage?.xwcj_tpass_token ?? '').trim()
  const cookieNames = new Set((creds.cookies ?? []).map((c) => c.name))
  return [...ETAX_OAUTH_CLIENTS]
    .map((client, index) => {
      let score = 0
      if (hint && hint === client.cookieName) score += 4
      if (cookieNames.has(client.cookieName)) score += 2
      if (client.key === 'mhzx') score += 1
      return { client, score, index }
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.client)
}

interface BrowserCookie {
  name?: string
  value?: string
  domain?: string
  path?: string
  secure?: boolean
  httpOnly?: boolean
}

function isEtaxCdpTarget(url: string): boolean {
  try {
    const u = new URL(url)
    return u.hostname.toLowerCase() === TAX_ETAX_HOST
  } catch {
    return false
  }
}

/**
 * 服务端 Node 直连税局授权码回调会被前置 WAF 412 拦截（网关只放行浏览器内核）。
 * 若用户/在线服务器上的项目桌面端内置浏览器正在运行（CDP 9333），让它在税局同源
 * 页面里执行一次同源 fetch 完成授权码回调，再把浏览器里新落下的 etax Cookie 取回。
 * 全程不新开浏览器、不读取用户密码、不绕验证码。
 */
export async function completeCallbackViaDesktopWebView(
  callbackUrl: string,
  creds: TaxCredentials,
): Promise<{ setCookies: string[] } | null> {
  if (!isEtaxCdpTarget(callbackUrl)) return null
  // 显式配置 TAX_DESKTOP_CDP_PORT 时只认该端口；日常运行走统一发现：
  // 读 webview-debug-port.txt + 扫描 9333-9340，不能写死 9333，
  // 否则桌面端实际使用 9335 等端口时自动重授权始终找不到页面。
  const explicitPort = Number(process.env.TAX_DESKTOP_CDP_PORT || 0)
  try {
    const targets =
      Number.isFinite(explicitPort) && explicitPort > 0 && explicitPort < 65536
        ? await listCdpTargets(explicitPort)
        : await listAllCdpTargets().catch(() => [])
    const target = targets.find((item) => item.type === 'page' && isEtaxCdpTarget(item.url))
    if (!target) return null
    const cdp = await CdpSession.open(target)
    try {
      const token = String(
        await cdp.evaluate<string>(
          "(function(){try{return localStorage.getItem('xwcj_tpass_token')||''}catch(e){return ''}})()",
          3000,
        ) ?? '',
      ).trim()
      // 防串号：页面必须已处于税局登录源且显示的业务 Cookie 名存在于本次号池凭据中。
      // 不能接受空令牌：登录页/失效页若恰好也挂着 etax 域，绝不能拿它去跑 OAuth 回调。
      if (
        !token ||
        !(creds.cookies ?? []).some((c) => c.name === token && Boolean(c.value))
      ) {
        return null
      }
      const before = await cdp.send<{ cookies?: BrowserCookie[] }>('Network.getAllCookies', {})
      const beforeMap = new Map(
        (before.cookies ?? []).map((c) => [`${c.domain}|${c.path ?? '/'}|${c.name}`, c.value ?? '']),
      )
      const result = await cdp.evaluate<string>(
        '(async function(){try{' +
          `var r=await fetch(${JSON.stringify(callbackUrl)},{credentials:'include',redirect:'follow',cache:'no-store'});` +
          'return JSON.stringify({status:r.status,url:r.url});' +
          '}catch(e){return JSON.stringify({status:0,error:String(e&&e.message||e)});}})()',
        20_000,
      )
      let parsed: { status?: unknown } = {}
      try {
        parsed = JSON.parse(String(result ?? '{}')) as { status?: unknown }
      } catch {
        return null
      }
      if (typeof parsed.status !== 'number' || parsed.status < 200 || parsed.status >= 400) {
        return null
      }
      await new Promise((resolve) => setTimeout(resolve, 80))
      const after = await cdp.send<{ cookies?: BrowserCookie[] }>('Network.getAllCookies', {})
      const changed = (after.cookies ?? []).filter((c) => {
        if (!c.name || !c.domain) return false
        const dom = c.domain.replace(/^\./, '').toLowerCase()
        if (!(TAX_ETAX_HOST === dom || TAX_ETAX_HOST.endsWith(`.${dom}`))) return false
        // 不允许浏览器旧 SSO 主票覆盖号池里的统一认证 token。
        if (c.name === 'token') return false
        // 只有真正下发或轮换后的非空业务票才算换发成功；清票不能当恢复。
        if (!String(c.value ?? '').trim()) return false
        return beforeMap.get(`${c.domain}|${c.path ?? '/'}|${c.name}`) !== (c.value ?? '')
      })
      if (!changed.length) return null
      const setCookies = changed.map((c) => {
        let line = `${c.name}=${c.value ?? ''}; Path=${c.path || '/'}`
        if (c.domain) line += `; Domain=${c.domain}`
        if (c.secure) line += '; Secure'
        if (c.httpOnly) line += '; HttpOnly'
        return line
      })
      return { setCookies }
    } finally {
      cdp.close()
    }
  } catch {
    return null
  }
}

/**
 * 用号池里托管的统一认证 SSO Cookie 尝试换发新的电子税务局业务会话。
 *
 * 返回的 updatedCreds 只是候选凭据，调用方必须再用税局真实业务接口验证有效后才能落库。
 */
export async function recoverEtaxSessionViaSso(
  creds: TaxCredentials,
  options: SsoRecoveryOptions = {},
): Promise<SsoRecoveryResult> {
  const cookies = creds.cookies ?? []
  if (!cookies.length) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: '缺少税局 Cookie，无法走统一认证恢复',
    }
  }
  const tpassCookieHeader = tpassCookieHeaderFor(cookies)
  if (!tpassCookieHeader || !hasTpassSsoToken(creds)) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: '号池中没有统一身份认证 SSO Cookie',
    }
  }

  const get = options.get ?? defaultRecoveryHttpGet
  const desktopCallback =
    options.completeViaDesktopBrowser ??
    (options.get ? null : completeCallbackViaDesktopWebView)
  const state = options.state ?? randomBytes(16).toString('hex')
  const ssoHeaders: Record<string, string> = {
    'User-Agent': TAX_UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    Referer: `${TAX_ETAX_ORIGIN}/loginb/`,
    Cookie: tpassCookieHeader,
  }
  const etaxCookieHeader = cookieHeaderFor(cookies, TAX_ETAX_HOST, '/')
  let last: SsoRecoveryResult = {
    recovered: false,
    updatedCreds: null,
    ssoAlive: false,
    reason: '未找到可用的电子税务局 OAuth 客户端配置',
  }

  for (const client of preferredOAuthClients(creds)) {
    let authorizeRes: RecoveryHttpResponse
    try {
      authorizeRes = await get(buildTpassAuthorizeUrl(state, client), ssoHeaders)
    } catch (error) {
      last = {
        recovered: false,
        updatedCreds: null,
        ssoAlive: false,
        reason: `统一认证 SSO 请求异常：${(error as Error).message}`,
      }
      continue
    }
    if (authorizeRes.error) {
      last = {
        recovered: false,
        updatedCreds: null,
        ssoAlive: false,
        reason: `统一认证 SSO 请求异常：${authorizeRes.error}`,
      }
      continue
    }
    if (authorizeRes.status < 300 || authorizeRes.status >= 400 || !authorizeRes.location) {
      last = {
        recovered: false,
        updatedCreds: null,
        ssoAlive: false,
        reason: `统一认证 SSO 未返回授权跳转（HTTP ${authorizeRes.status}）`,
      }
      continue
    }

    let callbackUrl: URL
    try {
      callbackUrl = new URL(authorizeRes.location)
    } catch {
      last = {
        recovered: false,
        updatedCreds: null,
        ssoAlive: false,
        reason: '统一认证 SSO 返回的跳转地址无法解析',
      }
      continue
    }

    // 仍停在统一认证登录页 = SSO 会话已过期，换另一个已登记客户端也再试一次，
    // 避免单客户端配置差异误判；只有全部客户端都被打回登录页才判已过期。
    if (
      callbackUrl.hostname === TAX_TPASS_HOST &&
      (callbackUrl.pathname === '/' || callbackUrl.pathname.includes('/login'))
    ) {
      last = {
        recovered: false,
        updatedCreds: null,
        ssoAlive: false,
        reason: '统一身份认证 SSO 会话已过期',
      }
      continue
    }

    if (!callbackUrl.searchParams.get('code')) {
      last = {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: '统一认证 SSO 已响应，但跳转未携带授权码',
      }
      continue
    }
    // 授权码只允许交给电子税务局自己的回调源，绝不把 code 发往第三方主机。
    // 这属于统一认证返回了异常回调地址，换另一个客户端也不会改变源站，直接终止。
    if (callbackUrl.origin !== TAX_ETAX_ORIGIN) {
      return {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: '统一认证跳转未回到电子税务局',
      }
    }

    // 统一认证在 authorize 成功时可能顺带轮换/续期 SSO 主票（token Cookie）。
    // 必须把这次响应里的 Set-Cookie 一起收回后续凭据，否则换回业务票的同时丢了新主票，
    // 下一轮继续拿旧主票探活仍会被判过期。只在这一步确认 SSO 有效后才合并，登录页/失效页不碰。
    const liveCreds: TaxCredentials = (() => {
      if (!authorizeRes.setCookies.length) return creds
      const mergedSso = mergeSetCookieHeaders(creds.cookies ?? [], authorizeRes.setCookies, {
        host: TAX_TPASS_HOST,
        defaultPath: '/',
      })
      return mergedSso.changed ? { ...creds, cookies: mergedSso.cookies } : creds
    })()

    const tryDesktopCallback = async (): Promise<SsoRecoveryResult | null> => {
      if (!desktopCallback) return null
      let viaBrowser: { setCookies: string[] } | null
      try {
        viaBrowser = await desktopCallback(callbackUrl.toString(), liveCreds)
      } catch {
        return null
      }
      if (!viaBrowser?.setCookies.length) return null
      const mergedBrowser = mergeSetCookieHeaders(liveCreds.cookies ?? [], viaBrowser.setCookies, {
        host: TAX_ETAX_HOST,
        defaultPath: '/',
      })
      if (!mergedBrowser.changed) return null
      return {
        recovered: true,
        updatedCreds: { ...liveCreds, cookies: mergedBrowser.cookies },
        ssoAlive: true,
        reason: `已通过统一身份认证 SSO 与桌面端内置浏览器回调自动换发新会话（${client.key} 客户端）`,
      }
    }

    let callbackRes: RecoveryHttpResponse
    try {
      callbackRes = await get(authorizeRes.location, {
        'User-Agent': TAX_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: `${TAX_TPASS_ORIGIN}/`,
        Cookie: etaxCookieHeader,
      })
    } catch (error) {
      const viaBrowser = await tryDesktopCallback()
      if (viaBrowser) return viaBrowser
      return {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: `统一认证授权码回调请求异常：${(error as Error).message}`,
      }
    }
    if (callbackRes.error) {
      const viaBrowser = await tryDesktopCallback()
      if (viaBrowser) return viaBrowser
      return {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: `统一认证授权码回调失败：${callbackRes.error}`,
      }
    }
    if (callbackRes.status >= 400) {
      // 生产默认链路：税局网关会拦 Node 直连回调，改由桌面端内置浏览器同源完成回调。
      const viaBrowser = await tryDesktopCallback()
      if (viaBrowser) return viaBrowser
      if (callbackRes.status === 412 || callbackRes.status === 403) {
        return {
          recovered: false,
          updatedCreds: null,
          ssoAlive: true,
          reason: `统一认证授权码回调被税局网关拦截（HTTP ${callbackRes.status}）`,
        }
      }
      return {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: `统一认证授权码回调失败（HTTP ${callbackRes.status}）`,
      }
    }
    if (!callbackRes.setCookies.length) {
      return {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: `统一认证授权码回调未下发新会话 Cookie（HTTP ${callbackRes.status}）`,
      }
    }

    const merged = mergeSetCookieHeaders(liveCreds.cookies ?? [], callbackRes.setCookies, {
      host: TAX_ETAX_HOST,
      defaultPath: '/',
    })
    if (!merged.changed) {
      return {
        recovered: false,
        updatedCreds: null,
        ssoAlive: true,
        reason: '统一认证授权码回调下发的 Cookie 与现有会话一致',
      }
    }
    return {
      recovered: true,
      updatedCreds: { ...liveCreds, cookies: merged.cookies },
      ssoAlive: true,
      reason: `已通过统一身份认证 SSO 自动换发电子税务局新会话（${client.key} 客户端）`,
    }
  }
  return last
}

/**
 * 只检查统一认证 SSO 是否仍然有效，不消费授权码。
 *
 * 调用 authorize 端点本身就会让统一认证服务端校验并触达该 SSO 会话；
 * 返回 ssoAlive=true 表示 SSO 令牌仍可用，后续若电子税务局业务票失效可随时自动换发。
 */
export async function probeTpassSso(
  creds: TaxCredentials,
  options: { get?: RecoveryHttpGet; state?: string } = {},
): Promise<{ alive: boolean; reason: string; setCookies: string[] }> {
  const cookies = creds.cookies ?? []
  const tpassCookieHeader = tpassCookieHeaderFor(cookies)
  if (!tpassCookieHeader || !hasTpassSsoToken(creds)) {
    return { alive: false, reason: '没有统一身份认证 SSO Cookie', setCookies: [] }
  }
  const get = options.get ?? defaultRecoveryHttpGet
  const state = options.state ?? randomBytes(8).toString('hex')
  let lastReason = '统一身份认证 SSO 未授权'
  for (const client of preferredOAuthClients(creds)) {
    try {
      const res = await get(buildTpassAuthorizeUrl(state, client), {
        'User-Agent': TAX_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Referer: `${TAX_ETAX_ORIGIN}/loginb/`,
        Cookie: tpassCookieHeader,
      })
      if (res.error) {
        lastReason = res.error
        continue
      }
      if (res.status >= 300 && res.status < 400 && res.location) {
        const loc = new URL(res.location)
        if (loc.searchParams.get('code') && loc.hostname === TAX_ETAX_HOST) {
          return {
            alive: true,
            reason: '统一身份认证 SSO 会话有效',
            setCookies: res.setCookies ?? [],
          }
        }
      }
      lastReason = `统一身份认证 SSO 未授权（HTTP ${res.status}）`
    } catch (error) {
      lastReason = (error as Error).message
    }
  }
  return { alive: false, reason: lastReason, setCookies: [] }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠