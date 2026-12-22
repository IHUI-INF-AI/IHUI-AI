'use client'

import { useTranslations } from 'next-intl'
import { QrTab } from '@ihui/ui-react'
import type { ThirdPartyPlatform } from '@ihui/types'
import { QrCodeLogin } from '@/components/login/QrCodeLogin'
import { QR_PLATFORMS } from '@/components/login/LoginFormContent'

/**
 * 扫码登录面板(含平台切换):只在 /login?method=qr 时按需加载,
 * 普通 /login 软路由不再把二维码与完整登录表单打进首屏入口。
 */
export default function LoginQrPanel({
  platform,
  refreshKey,
  embed,
}: {
  platform: string | null
  refreshKey: number
  embed: boolean
}) {
  const t = useTranslations()
  const defaultPlatform =
    platform && QR_PLATFORMS.some((p) => p.key === platform)
      ? (platform as ThirdPartyPlatform)
      : 'wechat'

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
            <QrCodeLogin platform={nextPlatform} refreshKey={nextRefreshKey} />
          )}
        />
      </div>
    </div>
  )
}
