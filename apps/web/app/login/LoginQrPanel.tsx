'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { QrTab } from '@ihui/ui-react'
import type { ThirdPartyPlatform } from '@ihui/types'
import { QrCodeLogin } from '@/components/login/QrCodeLogin'
import { QR_PLATFORMS } from '@/components/login/LoginFormContent'
import { requestWallboardChoice } from '@/components/login/WallboardChoiceDialog'
import { resolvePostLoginLanding } from '@/lib/post-login-landing'
import { resolveSafeRedirectTarget } from '@/lib/sso-redirect-guard'
import { useAuthStore } from '@/stores/auth'

/**
 * 扫码登录面板(含平台切换):只在 /login?method=qr 时按需加载,
 * 普通 /login 软路由不再把二维码与完整登录表单打进首屏入口。
 */
export default function LoginQrPanel({
  platform,
  refreshKey,
  embed,
  redirect,
}: {
  platform: string | null
  refreshKey: number
  embed: boolean
  redirect?: string | null
}) {
  const t = useTranslations()
  const router = useRouter()
  const defaultPlatform =
    platform && QR_PLATFORMS.some((p) => p.key === platform)
      ? (platform as ThirdPartyPlatform)
      : 'wechat'

  // 独立页没有 LoginDialog 的关闭动作兜底:App 扫码确认后必须跳走,否则会停在
  // 登录页。落点与弹窗登录成功保持同一判据:显式 redirect 优先(过安全跳转判据),
  // 管理员弹「看大屏/先不用」,普通用户回首页。
  const handleAppQrSuccess = React.useCallback(() => {
    const user = useAuthStore.getState().user
    const landing = resolvePostLoginLanding(user, redirect)
    if (!redirect && landing) {
      requestWallboardChoice(landing, { stayFallback: '/' })
      return
    }
    const target = resolveSafeRedirectTarget(redirect || '/', {
      allowedOrigins: [window.location.origin],
    })
    if (target !== window.location.pathname + window.location.search) router.replace(target)
  }, [redirect, router])

  if (embed) {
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-3">
      <div className="w-full max-w-sm">
        <QrTab
          t={t}
          platforms={QR_PLATFORMS}
          defaultPlatform={defaultPlatform}
          QrComponent={({ platform: nextPlatform, refreshKey: nextRefreshKey }) => (
            <QrCodeLogin
              platform={nextPlatform}
              refreshKey={nextRefreshKey}
              onAppQrSuccess={handleAppQrSuccess}
            />
          )}
        />
      </div>
    </div>
  )
}
