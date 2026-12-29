// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Loading } from '@ihui/ui-react'
import { resolveApiBaseUrl } from '@/lib/api-base-url'
import { isSafeNavigationTarget, parseAllowedOrigins } from '@/lib/sso-redirect-guard'
import { buildSsoRedirectUrl } from '@ihui/shared'
import { refreshAccessTokenOnce } from '@ihui/api-client'

/**
 * A 套壳:output:export 不支持 cookies() + await fetch() + redirect() + searchParams: Promise SSR
 * 改为客户端实现:调 API(靠 httpOnly cookie 自动附带)→ router.replace
 *
 * P2-18 修复(2026-08-06):auth_token/refresh_token 已改由后端 httpOnly Set-Cookie 管理,
 * 前端 JS 读不到 cookie,不再读 document.cookie。流程改为:
 *  1. GET /api/auth/me(cookie 自动附带)确认登录态;
 *  2. 已登录 → POST /api/auth/sso/code 换一次性 code;
 *  3. 未登录 → 跳 /sso/login。
 *
 * 2026-09-22 修复桌面端 API 寻址漂移:本文件原先自带一份 detectApiBaseUrl() 复制实现
 * (Tauri 运行时 → `NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8802'`),未随
 * 2026-09-21 lib/api-base-url.ts 的寻址收口一起更新 —— 线上构建刻意把
 * NEXT_PUBLIC_API_BASE_URL 置空(浏览器同源 /api/* 反代),`||` 会把它吞掉回退到本机
 * 8802 → 桌面端薄壳窗口(加载 https://www.aizhs.top)在本页恒 ECONNREFUSED,直接跳到
 * /?reauth=1&next=…。现统一改用 @/lib/api-base-url 的权威判定(远端窗口 → '' 同源,
 * 仅本地壳才回本机 API);sso_code 附加改用共享 buildSsoRedirectUrl(幂等去重)。
 *
 * 安全说明:URL 白名单校验在客户端执行(output:export 限制),
 * 真正的安全边界由 SSO code 生成 API(apps/api)服务端保证。
 */

/**
 * 本页的落点策略:**同源相对路径** ∪ **env 白名单 origin**(`NEXT_PUBLIC_SSO_ALLOWED_ORIGINS`)。
 *
 * 2026-09-28 票 A3/G-413:原先这里自己写了一份 `url.startsWith('/') && !url.startsWith('//')` +
 * 一份 origin 比对,与 @/lib/sso-redirect-guard 是同一件事的两份实现 —— 而它漏掉的正是那份尺子
 * 同日补上的反斜杠形态:`/\evil.com` 在这里算"站内相对路径",在浏览器里却按 `https://evil.com`
 * 解析(WHATWG special-scheme 的 "authority ignore slashes" 状态把 `\` 等值当 `/`),于是带着
 * 刚落库的 sso_code 跳去外站。判据一律走共享出口(AGENTS §3:不得在端内再抄一份),
 * 本页只提供"这一档允许哪些 origin"这个策略参数。
 */
function isAllowedRedirect(url: string): boolean {
  return isSafeNavigationTarget(url, {
    allowedOrigins: parseAllowedOrigins(process.env.NEXT_PUBLIC_SSO_ALLOWED_ORIGINS),
  })
}

export default function SsoRedirectPageClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('sso.redirect')
  const [error, setError] = useState<string | null>(null)

  const targetUrl = searchParams.get('redirect') || '/'
  const clientId = searchParams.get('client_id') || 'web'

  useEffect(() => {
    if (!isAllowedRedirect(targetUrl)) {
      setError('notAllowed')
      return
    }

    let cancelled = false
    void (async () => {
      try {
        const base = resolveApiBaseUrl()
        const fetchMe = () =>
          // P2-18:登录态校验走 /auth/me(httpOnly cookie 自动附带),不读 document.cookie。
          // 不直接用 fetchApi 是为了不让通用 401 出口在这里之外再叠一层语义(见下)。
          fetch(`${base}/api/auth/me`, {
            method: 'GET',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'include',
          })

        let meRes = await fetchMe()
        // 2026-10-26:access JWT 只有 15 分钟,过期是常态而非"未登录"。旧实现把任意 401
        // 直接跳登录页 ⇒ 桌面深链 / 子项目入口隔一会儿首跳必踩。先静默续期一次再问
        // (后端 /auth/refresh 会续种 httpOnly auth_token),仍 401 才认定会话真失效。
        if (meRes.status === 401) {
          const fresh = await refreshAccessTokenOnce()
          if (fresh) meRes = await fetchMe()
        }

        if (meRes.status === 401) {
          // 未登录:跳登录页,登录成功后带回 redirect 继续 SSO 流程
          const loginRedirect = encodeURIComponent(
            `/sso/redirect?redirect=${encodeURIComponent(targetUrl)}&client_id=${clientId}`,
          )
          router.replace(`/sso/login?redirect=${loginRedirect}`)
          return
        }
        if (!meRes.ok) {
          // 非 401(网络/5xx)不是"未登录":不得甩进 reauth 弹窗,给可重试错误
          if (!cancelled) setError('unavailable')
          return
        }

        // P2-18:不拼 Bearer header,靠 httpOnly cookie 认证;
        // 状态变更方法走 cookie 认证需 X-Requested-With 满足后端 CSRF 校验
        // 0-5-f 豁免同上:SSO 认证自举链路,不走 fetchApi 的 401 自动续期。
        const resp = await fetch(`${base}/api/auth/sso/code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'include',
          body: JSON.stringify({ clientId, redirectUri: targetUrl }),
        })

        if (!resp.ok) {
          throw new Error(`SSO code generation failed: ${resp.status}`)
        }

        const data = await resp.json()
        // API 统一响应 success() = { code: 0, message, data }
        // 2026-08-01 修复:原 code !== 200 永远抛错,导致 SSO redirect 流程误判失败
        if (data.code !== 0 || !data.data?.code) {
          throw new Error(data.message || 'SSO code generation failed')
        }

        if (cancelled) return
        const ssoCode = data.data.code as string
        // 幂等附加:剥离 targetUrl 里可能残留的 sso_code 再写入(2026-09-22 去重)
        const finalUrl = buildSsoRedirectUrl(targetUrl, ssoCode)
        // Custom scheme(如 ihui://)需用 window.location.href 触发 OS deep-link handler,
        // router.replace 无法处理非 http/https 协议(2026-08-01 desktop SSO 闭环修复)
        const isCustomScheme =
          !targetUrl.startsWith('http://') &&
          !targetUrl.startsWith('https://') &&
          !targetUrl.startsWith('/')
        if (isCustomScheme) {
          window.location.href = finalUrl
        } else {
          router.replace(finalUrl)
        }
      } catch {
        if (cancelled) return
        // 网络异常同样不是"未登录":旧实现会甩到 /?reauth=1 弹登录框(误判)
        setError('unavailable')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [router, targetUrl, clientId])

  if (error === 'notAllowed') {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto">
        <div className="text-center space-y-2">
          <h1 className="text-heading font-semibold">{t('notAllowed')}</h1>
          <p className="text-muted-foreground text-body">{t('notAllowedDesc')}</p>
        </div>
      </div>
    )
  }

  if (error === 'unavailable') {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto">
        <div className="text-center space-y-2">
          <h1 className="text-heading font-semibold">{t('unavailable')}</h1>
          <p className="text-muted-foreground text-body">{t('unavailableDesc')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 flex min-h-0 flex-1 items-center justify-center overflow-y-auto">
      <div className="text-center space-y-2">
        <Loading iconOnly size="md" className="inline-block h-6 w-6 text-muted-foreground" />
        <p className="text-muted-foreground text-body">正在跳转...</p>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
