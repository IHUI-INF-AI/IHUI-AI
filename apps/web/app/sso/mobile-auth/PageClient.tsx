// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ShieldAlert } from 'lucide-react'
import { Loading } from '@ihui/ui-react'
import { SSO_CLIENT_IDS } from '@ihui/shared'
import { isSafeNavigationTarget } from '@/lib/sso-redirect-guard'

/**
 * SSO 移动端授权消费页(2026-08-27 立,App→Web 会话打通)
 *
 * 链路:移动端 App 已登录 → 调 /api/auth/sso/code 生成一次性 sso_code(30s)
 *      → WebView 打开 /sso/mobile-auth?sso_code=xxx&redirect=<目标URL>
 *      → 本页调 /api/auth/sso/exchange 消费 code → 响应自动 Set-Cookie auth_token
 *      → 跳转 redirect 目标页(免登录)
 *
 * 失败兜底:显示错误 + 返回登录页链接(code 过期/已消费/网络异常均不影响主站)
 */
export default function SsoMobileAuthPage() {
  const t = useTranslations('sso.mobileAuth')
  const searchParams = useSearchParams()
  const code = searchParams.get('sso_code') || searchParams.get('code') || ''
  const redirectUrl = searchParams.get('redirect') || '/'
  // clientId 必须与**签发端**一致(后端判不一致即 401,见下面 exchange 那段的既有注释)。
  // 原先整页烘死 mobile-rn ⇒ 新端要复用这条腿只能复制整页,而复制必然漂移(§6 单一真相源)。
  // 现按参数取,缺省仍是 mobile-rn —— 现役 RN 腿的请求体一字不变。
  const clientId = searchParams.get('client_id') || SSO_CLIENT_IDS.MOBILE_RN

  const [state, setState] = React.useState<'processing' | 'failed'>('processing')
  const [errorMsg, setErrorMsg] = React.useState('')

  React.useEffect(() => {
    if (!code) {
      setState('failed')
      setErrorMsg(t('missingCode'))
      return
    }
    let cancelled = false
    void (async () => {
      try {
        // 2026-09-09 0-5-f 豁免确认:SSO 认证自举场景——code 交换失败(过期/已消费)
        // 是最终业务结果,走 fetchApi 会触发 401 自动续期重试徒增请求;WebView 场景
        // 无既有会话,refresh 必失败;X-Requested-With 已显式满足后端 CSRF 校验。
        const res = await fetch('/api/auth/sso/exchange', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          // 2026-09-07 修复:交换 clientId 必须与**生成端**一致,否则后端判 'clientId 不匹配' → 401,
          // WebView 会话打通全链路断裂。2026-10-22:clientId 改由 ?client_id= 取(缺省仍 mobile-rn),
          // 于是本页不再是 RN 专属消费页 —— 新端(如小程序)复用同一条腿,不需要复制整页。
          body: JSON.stringify({ code, clientId }),
          credentials: 'include',
        })
        const json = (await res.json()) as { code?: number; message?: string }
        if (cancelled) return
        if (res.ok && json.code === 0) {
          // exchange 响应已由后端 Set-Cookie(auth_token/refresh_token httpOnly),直接跳转。
          // 这里的 redirect 语义是"WebView 接下来要打开的那个页面"(外部页是设计意图,
          // 所以**不套** sso/redirect 那份 origin 白名单 —— 那会砍断 App→Web 回跳),
          // 但必须先过协议闸:`javascript:`/`data:` 经 location.replace 会在**我们自己的源**里执行,
          // 带着刚 Set-Cookie 的会话 ⇒ 同源 XSS/会话窃取。不安全则回落站内首页并留一行喊话,
          // 不新增 5 语言文案(这种输入只在攻击/畸形链接场景出现),产品要显式提示时另计一票。
          if (!isSafeNavigationTarget(redirectUrl)) {
            console.warn('[sso/mobile-auth] 拒绝对不安全目标跳转,已回落站内首页:', redirectUrl)
            window.location.replace('/')
            return
          }
          window.location.replace(redirectUrl)
          return
        }
        setState('failed')
        setErrorMsg(toUserFriendlyMessage(toFriendlyOr(json, t('exchangeFailed'))))
      } catch {
        if (!cancelled) {
          setState('failed')
          setErrorMsg(t('networkError'))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [code, redirectUrl, clientId, t])

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 py-4">
      {state === 'processing' ? (
        <>
          <Loading iconOnly size="md" className="h-8 w-8 text-primary" />
          <p className="text-body text-muted-foreground">{t('processing')}</p>
        </>
      ) : (
        <>
          <ShieldAlert className="h-8 w-8 text-destructive" />
          <p className="max-w-md text-center text-body text-muted-foreground">{errorMsg}</p>
          <Link
            href="/login"
            className="text-body font-medium text-primary underline underline-offset-4"
          >
            {t('backToLogin')}
          </Link>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
