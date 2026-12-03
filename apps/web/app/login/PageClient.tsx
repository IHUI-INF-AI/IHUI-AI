// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@/stores/auth'
import { QrTab } from '@ihui/ui-react'
import type { ThirdPartyPlatform } from '@ihui/types'
import { QrCodeLogin } from '@/components/login/QrCodeLogin'
import { LoginFormContent, QR_PLATFORMS } from '@/components/login/LoginFormContent'
import { resolveSafeRedirectTarget } from '@/lib/sso-redirect-guard'

/**
 * /login 软路由客户端(2026-07-31 立,2026-08-04 加嵌入式二维码模式)。
 *
 * 三种模式:
 *
 * 1. 正常模式(无 method 参数):
 *    - 渲染独立登录页(带完整登录表单),直链 /login 不再被重定向到营销首页
 *    - 侧栏/顶栏的「登录」入口仍走全局 LoginDialog 弹窗,不经过本页
 *    - 已登录访问本页时直接跳 redirect 目标或首页
 *
 * 2. 嵌入式二维码面板模式(?method=qr&platform=wechat):
 *    - 渲染带平台切换 tab 的完整二维码面板(QrTab + QrCodeLogin)
 *    - 供用户直接访问 /login?method=qr 完成扫码登录
 *    - platform 参数自动选中对应平台
 *
 * 3. 纯二维码嵌入模式(?method=qr&platform=wechat&embed=true):
 *    - 只渲染 QrCodeLogin 组件(280x280),无外层容器、无平台切换 tab
 *    - 供 mobile-rn WebView / iframe 嵌入显示真实二维码
 *    - mobile-rn 端已有自己的平台切换 tab,iframe 内不需要重复
 *
 * 兼容场景:
 * - account-deletion 注销账号后 window.location.href='/login' → 独立登录页
 * - 站内 ai-assist「去登录」链接 → 独立登录页
 * - mobile-rn WebView 加载 /login?method=qr&platform=wechat&embed=true → 纯二维码面板
 */
export default function LoginPageClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect')
  const method = searchParams.get('method')
  const isQrMode = method === 'qr'
  const embed = searchParams.get('embed') === 'true'
  const refreshKeyParam = searchParams.get('refreshKey')
  const refreshKey = refreshKeyParam ? Number(refreshKeyParam) || 0 : 0
  const t = useTranslations()

  // QR 模式:从 URL 参数读取初始平台
  const platformParam = searchParams.get('platform') as ThirdPartyPlatform | null
  const defaultPlatform =
    platformParam && QR_PLATFORMS.some((p) => p.key === platformParam) ? platformParam : 'wechat'

  useEffect(() => {
    // QR 嵌入模式:不打开弹窗,直接渲染页面内容
    // 双重检查:isQrMode(来自 useSearchParams) + window.location.search(直接读取)
    // 避免 useSearchParams() 在客户端首次渲染时返回空对象导致 isQrMode 为 false,
    // 误触发 router.back()/replace() 把 /login?method=qr&embed=true 页面重定向到首页
    if (isQrMode) return
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.get('method') === 'qr') return
    }

    // 2026-12-03: /login 改成真正的独立登录页,不再「先弹窗再回退」。
    // 原实现直链会 replace('/') 把用户带到营销首页,登录页永远看不见。

    // 已登录访问 /login:直接回目标页;未登录则停留在本页展示登录表单。
    if (useAuthStore.getState().isAuthenticated) {
      router.replace(
        resolveSafeRedirectTarget(redirect || '/', {
          allowedOrigins: [window.location.origin],
        }),
      )
    }
  }, [router, redirect, isQrMode])

  // 纯二维码嵌入模式:只渲染 QrCodeLogin(280x280),无外层容器、无平台切换 tab
  // 供 mobile-rn WebView / iframe 嵌入,mobile-rn 端已有自己的平台切换 tab
  if (isQrMode && embed) {
    return (
      <div
        style={{
          margin: 0,
          padding: 0,
          width: 280,
          height: 280,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
        }}
      >
        <QrCodeLogin platform={defaultPlatform} refreshKey={refreshKey} embed />
      </div>
    )
  }

  // QR 完整模式:渲染带平台切换 tab 的二维码面板
  if (isQrMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-3">
        <div className="w-full max-w-sm">
          <QrTab
            t={t}
            platforms={QR_PLATFORMS}
            defaultPlatform={defaultPlatform}
            QrComponent={({ platform, refreshKey }) => (
              <QrCodeLogin platform={platform} refreshKey={refreshKey} />
            )}
          />
          <p className="mt-3 text-center text-label text-muted-foreground">
            {t('auth.qrFallbackHint')}{' '}
            <Link href="/login" className="font-medium text-primary hover:underline">
              {t('auth.qrSwitchToAccount')}
            </Link>
          </p>
        </div>
      </div>
    )
  }

  // 独立登录页(2026-12-03):直链 /login 现在能看到完整登录表单,
  // 不再落到营销首页;侧栏「登录」仍走全局弹窗,两条路径都可用。
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <p className="text-2xl font-semibold text-foreground">{t('auth.loginTitle')}</p>
          <p className="mt-1 text-body text-muted-foreground">{t('auth.loginSubtitle')}</p>
        </div>
        <div className="rounded-xl border border-border bg-shell-panel p-6 shadow-elevation-md">
          <LoginFormContent
            onSuccess={() => {
              router.replace(
                resolveSafeRedirectTarget(redirect || '/', {
                  allowedOrigins: [window.location.origin],
                }),
              )
            }}
          />
        </div>
        <p className="mt-4 text-center text-body text-muted-foreground">
          <Link href="/" className="text-brand-accent-deep hover:underline">
            {t('auth.backToHome')}
          </Link>
        </p>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠