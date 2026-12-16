// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 绑定错误兜底文案(服务端未返回 error 时使用),内容体系中文单语 until 2027-06-30

/**
 * 已登录用户端内绑定第三方账号(微信 / GitHub / Google)。
 *
 * 流程与登录态 OAuth 不同:
 * 1. 调 POST /api/auth/bindings/oauth/start 拿服务端签发的授权地址(含签名 state);
 * 2. expo-web-browser 打开系统授权页(无需用户手动复制链接去外部浏览器);
 * 3. 回调页(web /callback 或 /google/callback)识别 bind state 后跳 ihui:// 深链回 App;
 * 4. App 校验回传 state 一致,再调 POST /api/auth/bindings/oauth/complete 落绑定。
 *
 * 平台特有:依赖 expo-web-browser 与 RN 平台 API,不进共享层。
 */

import { fetchApi } from '@ihui/api-client'
import { WebBrowser } from '@/platform/linking'
import { WEB_BASE_URL } from './config'
import { OAUTH_APP_RETURN_URI } from './oauth-redirect'

export type ConnectedBindPlatform = 'wechat' | 'github' | 'google'

export interface ConnectedBindResult {
  success: boolean
  /** 用户关闭/取消授权页(非错误,不弹失败提示) */
  cancelled?: boolean
  error?: string
  alreadyBound?: boolean
}

function parseCallbackUrl(url: string): { code?: string; state?: string; error?: string } {
  try {
    const u = new URL(url)
    const p = u.searchParams
    return {
      code: p.get('code') ?? p.get('auth_code') ?? undefined,
      state: p.get('state') ?? undefined,
      error: p.get('error') ?? undefined,
    }
  } catch {
    return {}
  }
}

export async function bindConnectedAccount(
  platform: ConnectedBindPlatform,
): Promise<ConnectedBindResult> {
  let authUrl = ''
  let issuedState = ''
  try {
    const start = await fetchApi<{ authUrl?: string; state?: string }>(
      '/auth/bindings/oauth/start',
      {
        method: 'POST',
        body: JSON.stringify({ platform, client: 'mobile-rn', origin: WEB_BASE_URL }),
      },
    )
    if (!start.success || !start.data?.authUrl || !start.data?.state) {
      return { success: false, error: start.error || '无法发起账号绑定，请稍后重试' }
    }
    authUrl = start.data.authUrl
    issuedState = start.data.state
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : '无法发起账号绑定，请稍后重试',
    }
  }

  let session: WebBrowser.WebBrowserAuthSessionResult
  try {
    session = await WebBrowser.openAuthSessionAsync(authUrl, OAUTH_APP_RETURN_URI)
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '授权页打开失败' }
  }
  if (session.type !== 'success') {
    return { success: false, cancelled: true }
  }
  if (!session.url) {
    return { success: false, error: '授权回调未返回结果，请重试' }
  }
  const { code, state, error } = parseCallbackUrl(session.url)
  if (error) return { success: false, error: `授权失败：${error}` }
  if (!code) return { success: false, error: '授权回调缺少授权码，请重试' }
  if (state !== issuedState) return { success: false, error: '授权校验失败，请重新发起绑定' }

  try {
    const done = await fetchApi<{ bound?: boolean; alreadyBound?: boolean }>(
      '/auth/bindings/oauth/complete',
      { method: 'POST', body: JSON.stringify({ platform, code, state }) },
    )
    if (!done.success || !done.data?.bound) {
      return { success: false, error: done.error || '绑定失败，请稍后重试' }
    }
    return { success: true, alreadyBound: done.data.alreadyBound === true }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '绑定失败，请稍后重试' }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
