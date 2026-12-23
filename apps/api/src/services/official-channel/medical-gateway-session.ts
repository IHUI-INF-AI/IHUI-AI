// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 吉林省医保官方网关的服务端会话工具。
 *
 * 把原先散落在保活逻辑里的官方网关地址、Cookie 识别、票据解码与信封重试判定收敛到这里，
 * 供「医保会话保活」和「医保数据接口服务端直调」共用，避免两套规则漂移。
 */
import { bestMedicalTokenCookie, type OfficialSessionPayload } from './official-session-vault.js'

export const MEDICAL_GATEWAY_SUCCESS_CODES = new Set(['0', '200', '0000', '000000'])
export const MEDICAL_GATEWAY_ORIGIN = 'https://wt.hs.ybj.jl.gov.cn:18443'
export const MEDICAL_COOKIE_DOMAIN_RE = /(?:^|\.)ybj\.jl\.gov\.cn$/i
export const MEDICAL_FETCH_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0'

export interface MedicalGatewayAttemptResult {
  ok: boolean
  code?: string | number
  message?: string
}

/** 只有协议/网关异常才用另一种信封重发，业务错误和登录失效不重试 */
export function shouldRetryMedicalGatewayEnvelope(result: MedicalGatewayAttemptResult): boolean {
  if (result.ok) return false
  if (result.code === 'decrypt-error' || result.code === 'bad-response') return true
  if (result.code === '-1') return true
  return /调用目标服务异常|目标服务异常|网关异常/.test(result.message ?? '')
}

/** 医保 Cookie 里的 accessToken 带 URL 编码,官方网关要求解码后的原始票据 */
export function decodeMedicalCookieToken(value: string): string {
  if (!value || !value.includes('%')) return value
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export interface MedicalServerCookieAuth {
  refreshToken: string
  accessToken: string
  cookieHeader: string
}

/** 从加密号池快照组装官方网关要求的 Cookie 头与访问/刷新票据 */
export function buildMedicalServerCookieAuth(
  payload: OfficialSessionPayload,
): MedicalServerCookieAuth {
  const refreshCookie = bestMedicalTokenCookie(payload.cookies, 'refresh', (cookie) =>
    MEDICAL_COOKIE_DOMAIN_RE.test(cookie.domain),
  )
  const accessCookie = bestMedicalTokenCookie(payload.cookies, 'access', (cookie) =>
    MEDICAL_COOKIE_DOMAIN_RE.test(cookie.domain),
  )
  return {
    refreshToken: decodeMedicalCookieToken(refreshCookie?.value ?? ''),
    accessToken: decodeMedicalCookieToken(accessCookie?.value ?? ''),
    cookieHeader: payload.cookies
      .filter((cookie) => MEDICAL_COOKIE_DOMAIN_RE.test(cookie.domain))
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join('; '),
  }
}
