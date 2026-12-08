// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OAuth 工具函数
 *
 * 等价自旧架构 client/src/features/third-party-login/utils/oauth.ts，
 * 适配新架构并扩展：state 生成、存储、校验与授权 URL 构造。
 */

import type { ThirdPartyPlatform } from '@/types/third-party'
import { recordOAuthConsent, type OAuthPlatform } from '@ihui/api-client'

/** sessionStorage 中保存 OAuth state 的 key 前缀 */
const OAUTH_STATE_KEY_PREFIX = 'oauth_state_'

/**
 * 生成随机 state 参数，用于防止 CSRF 攻击。
 * 强制使用 Web Crypto API(crypto.getRandomValues),保证密码学强度;
 * 不可用时抛错(不允许降级到 Math.random — 那是 CWE-330 可预测随机漏洞)。
 * @returns 随机 state 字符串(32 hex chars = 128 bits entropy)
 */
export function generateState(): string {
  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    throw new Error('Web Crypto API 不可用,无法生成密码学安全随机数,拒绝降级到 Math.random()')
  }
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * 二维码扫码登录的发起期同意记录。
 *
 * 2026-12-04 线上故障根因:微信/企微/钉钉/飞书四个二维码面板都自己 generateState()
 * 后直接 new Sdk()，**从未调用 `/auth/oauth/consent`**；而后端统一回调
 * `POST /auth/:platform/callback` 对 state 是 fail-closed 闸，没有发起期同意记录一律
 * 403 OAUTH_AGREEMENT_REQUIRED。表现为：二维码能扫、扫完回调页直接"请先同意用户协议"。
 *
 * 与图标按钮路径（use-third-party-auth.startLogin）对齐：先落同意记录，成功才允许
 * 继续加载二维码；失败抛错，面板显示错误，不把用户送去一个必然失败的回调。
 */
export async function ensureOAuthConsentRecorded(
  platform: OAuthPlatform,
  state: string,
): Promise<void> {
  const result = await recordOAuthConsent(platform, state, true)
  if (!result.success) {
    throw new Error(result.error || '用户协议同意记录写入失败')
  }
} /**
 * 构造 OAuth 授权 URL。
 *
 * @param baseUrl 授权端点基础地址
 * @param params 查询参数
 * @returns 完整授权 URL（已编码）
 */
export function buildAuthUrl(baseUrl: string, params: Record<string, string>): string {
  const search = new URLSearchParams(params).toString()
  return search ? `${baseUrl}?${search}` : baseUrl
}

/**
 * 在 sessionStorage 中保存指定平台的 OAuth state。
 * 用于回调时与第三方回传的 state 做比对，防止 CSRF。
 */
export function saveOAuthState(platform: ThirdPartyPlatform, state: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(OAUTH_STATE_KEY_PREFIX + platform, state)
  } catch {
    // sessionStorage 不可用时静默失败
  }
}

/**
 * 读取指定平台保存的 OAuth state。
 * @returns 已保存的 state；未保存或不可用时返回 null
 */
export function getOAuthState(platform: ThirdPartyPlatform): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(OAUTH_STATE_KEY_PREFIX + platform)
  } catch {
    return null
  }
}

/**
 * 校验第三方回传的 state 是否与本地保存的一致。
 * @returns true 表示校验通过
 */
export function validateOAuthState(platform: ThirdPartyPlatform, state: string): boolean {
  const saved = getOAuthState(platform)
  if (!saved || !state) return false
  return saved === state
}

/**
 * 清除指定平台保存的 OAuth state。通常在回调处理完成后调用。
 */
export function clearOAuthState(platform: ThirdPartyPlatform): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(OAUTH_STATE_KEY_PREFIX + platform)
  } catch {
    // 静默失败
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
