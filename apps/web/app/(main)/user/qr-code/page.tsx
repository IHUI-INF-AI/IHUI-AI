// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { QrCodeScreen } from '@ihui/rn-app/pilot'
import { QRCodeSVG } from 'qrcode.react'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { shareOnWeb } from '@/lib/share'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { useToast } from '@/hooks/use-toast'

interface QrCodeItem {
  content: string
  url: string
  inviteCode: string
}

/**
 * 真二维码(Web 端自绘图形,经共享屏 renderQr 槽注入)。
 *
 * 2026-12-07 修假功能:原实现用 content 的字符和当种子画 13×13 随机点阵,
 * 肉眼像二维码但任何扫码器都读不出 —— 现改用 qrcode.react 生成可扫描的 SVG。
 * 接口返回的 url/content 是站内分享路径(/share/xxx),必须补当前站点 origin 才能扫开;
 * 服务端渲染阶段拿不到 origin,先留同尺寸空框,挂载后再画,避免 hydration 不一致。
 */
function QrPlaceholder({ content }: { content: string }) {
  const [origin, setOrigin] = React.useState('')
  React.useEffect(() => setOrigin(window.location.origin), [])

  const value = React.useMemo(() => {
    if (!content) return ''
    if (/^https?:\/\//i.test(content)) return content
    if (!origin) return ''
    return `${origin}${content.startsWith('/') ? '' : '/'}${content}`
  }, [content, origin])

  if (!value) {
    return <div className="mx-auto h-56 w-56 rounded-md bg-white" aria-hidden="true" />
  }

  return (
    <span role="img" aria-label="邀请二维码" className="inline-block">
      <QRCodeSVG
        value={value}
        size={224}
        level="M"
        marginSize={3}
        bgColor="#ffffff"
        fgColor="#111111"
      />
    </span>
  )
}

/**
 * 我的二维码(web 承载器):渲染体复用 QrCodeScreen。
 *
 * 2026-12-06 收编:标题/扫码提示/邀请码标签/二维码图形四个差异全部走槽位,
 * 共享屏补了 titleText / tipText / codeLabel / renderQr;端内不再自绘卡片与按钮。
 */
export default function QrCodePage(): React.JSX.Element {
  const tRoot = useTranslations()
  const t = useTranslations('qrCode')
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const toast = useToast()

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const q = useQuery({
    queryKey: ['user', 'qr-code'],
    queryFn: () => apiOrThrow<QrCodeItem>('/user/qr-code'),
    enabled: allow,
  })

  const data = q.data

  const onShare = async () => {
    const url = data?.url
    if (!url) return
    const absoluteUrl = /^https?:\/\//i.test(url)
      ? url
      : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`
    await shareOnWeb(
      { url: absoluteUrl },
      { copiedMessage: t('copied'), failedMessage: t('copyFailed') },
    )
  }

  const onCopyCode = async () => {
    const code = data?.inviteCode
    if (!code) return
    if (await copyTextToClipboard(code)) toast.success(t('codeCopied'))
    else toast.error(t('copyFailed'))
  }

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-4">
        <AuthGatePrompt message="请先登录后查看二维码" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md px-2 py-2 min-[640px]:px-4 min-[640px]:py-4">
      <QrCodeScreen
        t={tRoot}
        info={data ?? null}
        loading={q.isLoading}
        error={q.isError ? t('loadFailed') : ''}
        onRetry={() => void q.refetch()}
        onShare={() => void onShare()}
        onCopyCode={() => void onCopyCode()}
        onBack={() => router.back()}
        titleText={t('title')}
        tipText={t('scanHint')}
        codeLabel={t('inviteCode')}
        renderQr={() => <QrPlaceholder content={data?.content ?? ''} />}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
