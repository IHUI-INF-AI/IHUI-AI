// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 用系统浏览器打开自有 Web 页时带登录态（SSO 换票）。
 *
 * 2026-12-16 补：App 内 `openExternal(`${WEB_BASE_URL}/...`)` 直接把用户丢给系统浏览器，
 * 浏览器里没有 App 的会话 Cookie —— 像「互联账号绑定」「公司详情」这类有登录门的页面
 * 会停在登录墙或注册引导上。这里与 WebViewScreen 同源：先调 `/api/auth/sso/code`
 * 拿 30 秒一次性授权码，改开 `/sso/mobile-auth?sso_code=…&redirect=<原地址>`，
 * 由 Web 侧换会话 Cookie 后跳回原页。未登录 / 换票失败 / 非自有同源地址一律直开原地址。
 */
import { generateSsoCode } from '@ihui/api-client'
import { openExternal } from '@ihui/ui-native'
import { useAuthStore } from '../stores/auth-store'
import { ensureFreshToken } from './token'
import { WEB_BASE_URL, toSsoRedirectUri } from './webview-portal-config'

function isSameWebOrigin(url: string): boolean {
  try {
    return new URL(url).origin === new URL(WEB_BASE_URL).origin
  } catch {
    return false
  }
}

/** 纯函数形态：给定目标 URL 返回最终要交给系统浏览器的 URL（测试可直接钉住） */
export async function resolveWebSsoUrl(url: string): Promise<string> {
  if (!isSameWebOrigin(url)) return url
  try {
    await ensureFreshToken()
    const token = useAuthStore.getState().token
    if (!token) return url
    const res = await generateSsoCode('mobile-rn', toSsoRedirectUri(url))
    if (!res.success || !res.data?.code) return url
    const origin = new URL(url).origin
    return `${origin}/sso/mobile-auth?sso_code=${encodeURIComponent(res.data.code)}&redirect=${encodeURIComponent(url)}`
  } catch {
    return url
  }
}

/** 用系统浏览器打开自有 Web 页（已登录时自动带上 Web 会话）；返回是否成功唤起浏览器 */
export async function openWebWithSso(url: string): Promise<boolean> {
  const target = await resolveWebSsoUrl(url)
  return openExternal(target)
}
