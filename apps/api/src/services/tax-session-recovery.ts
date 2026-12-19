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
import https from 'node:https'
import { randomBytes } from 'node:crypto'

import { cookieHeaderFor } from './fin-accounting/etax-pull.js'
import { mergeSetCookieHeaders } from './tax-session-renewal.js'
import type { TaxCredentials } from './tax-session-vault.js'

export const TAX_TPASS_HOST = 'tpass.jilin.chinatax.gov.cn'
export const TAX_TPASS_PORT = 8443
export const TAX_ETAX_HOST = 'etax.jilin.chinatax.gov.cn'
export const TAX_ETAX_ORIGIN = 'https://etax.jilin.chinatax.gov.cn:8443'
export const TAX_TPASS_ORIGIN = 'https://tpass.jilin.chinatax.gov.cn:8443'

/** 电子税务局作为 OAuth2 客户端在统一身份认证平台登记的公开参数（从已登录页面抓包核对）。 */
export const ETAX_OAUTH_CLIENT_ID = 'g6x9dxdrx94847xr9556584ab65rg5bb'
export const ETAX_OAUTH_CALLBACK = `${TAX_ETAX_ORIGIN}/szc/szzh/sjswszzh/tpass/code`
export const TPASS_OAUTH_LOGIN_PATH = '/api/v1.0/auth/oauth2/login'

export const TAX_UA =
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

export interface SsoRecoveryResult {
  /** 是否从统一认证 SSO 换回了新的电子税务局业务会话。 */
  recovered: boolean
  /** 合并后的新凭据；未恢复时为 null。 */
  updatedCreds: TaxCredentials | null
  /** 统一认证 SSO 当前是否仍有效（无论回调是否成功）。 */
  ssoAlive: boolean
  reason: string
}

/** 默认 HTTP GET：不跟随跳转，原样取回 302 的 Location 与 Set-Cookie。 */
export function defaultRecoveryHttpGet(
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

export function buildTpassAuthorizeUrl(state: string): string {
  const query = new URLSearchParams({
    redirect_uri: ETAX_OAUTH_CALLBACK,
    client_id: ETAX_OAUTH_CLIENT_ID,
    response_type: 'code',
    state,
  })
  return `${TAX_TPASS_ORIGIN}${TPASS_OAUTH_LOGIN_PATH}?${query.toString()}`
}

/**
 * 用号池里托管的统一认证 SSO Cookie 尝试换发新的电子税务局业务会话。
 *
 * 返回的 updatedCreds 只是候选凭据，调用方必须再用税局真实业务接口验证有效后才能落库。
 */
export async function recoverEtaxSessionViaSso(
  creds: TaxCredentials,
  options: { get?: RecoveryHttpGet; state?: string } = {},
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
  const tpassCookieHeader = cookieHeaderFor(cookies, TAX_TPASS_HOST, '/')
  if (!tpassCookieHeader || !hasTpassSsoToken(creds)) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: '号池中没有统一身份认证 SSO Cookie',
    }
  }

  const get = options.get ?? defaultRecoveryHttpGet
  const state = options.state ?? randomBytes(16).toString('hex')
  const authorizeUrl = buildTpassAuthorizeUrl(state)
  const ssoHeaders: Record<string, string> = {
    'User-Agent': TAX_UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    Referer: `${TAX_ETAX_ORIGIN}/loginb/`,
    Cookie: tpassCookieHeader,
  }

  let authorizeRes: RecoveryHttpResponse
  try {
    authorizeRes = await get(authorizeUrl, ssoHeaders)
  } catch (error) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: `统一认证 SSO 请求异常：${(error as Error).message}`,
    }
  }
  if (authorizeRes.error) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: `统一认证 SSO 请求异常：${authorizeRes.error}`,
    }
  }
  if (authorizeRes.status < 300 || authorizeRes.status >= 400 || !authorizeRes.location) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: `统一认证 SSO 未返回授权跳转（HTTP ${authorizeRes.status}）`,
    }
  }

  let callbackUrl: URL
  try {
    callbackUrl = new URL(authorizeRes.location)
  } catch {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: '统一认证 SSO 返回的跳转地址无法解析',
    }
  }

  // 仍停在统一认证登录页 = SSO 会话已过期，必须保留原凭据等下一次重试/其他恢复源。
  if (
    callbackUrl.hostname === TAX_TPASS_HOST &&
    (callbackUrl.pathname === '/' || callbackUrl.pathname.includes('/login'))
  ) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: false,
      reason: '统一身份认证 SSO 会话已过期',
    }
  }

  if (!callbackUrl.searchParams.get('code')) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: true,
      reason: '统一认证 SSO 已响应，但跳转未携带授权码',
    }
  }

  const etaxCookieHeader = cookieHeaderFor(cookies, TAX_ETAX_HOST, '/')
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
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: true,
      reason: `统一认证授权码回调请求异常：${(error as Error).message}`,
    }
  }
  if (callbackRes.error) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: true,
      reason: `统一认证授权码回调失败：${callbackRes.error}`,
    }
  }
  if (callbackRes.status === 412 || callbackRes.status === 403) {
    return {
      recovered: false,
      updatedCreds: null,
      ssoAlive: true,
      reason: `统一认证授权码回调被税局网关拦截（HTTP ${callbackRes.status}）`,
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

  const merged = mergeSetCookieHeaders(cookies, callbackRes.setCookies, {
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
    updatedCreds: { ...creds, cookies: merged.cookies },
    ssoAlive: true,
    reason: '已通过统一身份认证 SSO 自动换发电子税务局新会话',
  }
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
  const tpassCookieHeader = cookieHeaderFor(cookies, TAX_TPASS_HOST, '/')
  if (!tpassCookieHeader || !hasTpassSsoToken(creds)) {
    return { alive: false, reason: '没有统一身份认证 SSO Cookie', setCookies: [] }
  }
  const get = options.get ?? defaultRecoveryHttpGet
  const state = options.state ?? randomBytes(8).toString('hex')
  try {
    const res = await get(buildTpassAuthorizeUrl(state), {
      'User-Agent': TAX_UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      Referer: `${TAX_ETAX_ORIGIN}/loginb/`,
      Cookie: tpassCookieHeader,
    })
    const ssoCookies = res.setCookies ?? []
    if (res.error) return { alive: false, reason: res.error, setCookies: ssoCookies }
    if (res.status >= 300 && res.status < 400 && res.location) {
      const loc = new URL(res.location)
      if (loc.searchParams.get('code') && loc.hostname === TAX_ETAX_HOST) {
        return { alive: true, reason: '统一身份认证 SSO 会话有效', setCookies: ssoCookies }
      }
    }
    return {
      alive: false,
      reason: `统一身份认证 SSO 未授权（HTTP ${res.status}）`,
      setCookies: ssoCookies,
    }
  } catch (error) {
    return { alive: false, reason: (error as Error).message, setCookies: [] }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
