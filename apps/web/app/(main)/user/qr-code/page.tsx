// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { QrCodeScreen } from '@ihui/rn-app/pilot'

import { apiOrThrow } from '@/lib/api'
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
 * 极简二维码占位(生产可换 qrcode 库渲染 content)。
 *
 * 这是 Web 端自绘的图形,经共享屏 renderQr 槽注入 —— 移动端没有 DOM,走默认占位。
 * 接口返回的 url 是邀请落地页路径(分享时拼 origin),不是图片地址,所以不能当图片源。
 */
function QrPlaceholder({ content }: { content: string }) {
  const dots = React.useMemo(() => {
    const seed = content.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
    return Array.from({ length: 169 }, (_, i) => {
      const v = (seed * (i + 7) * 31) % 100
      return v < 55
    })
  }, [content])
  return (
    <div className="mx-auto grid w-56 grid-cols-[13] gap-0.5 rounded-md border border-border bg-white p-3">
      {dots.map((on, i) => (
        <div
          key={i}
          className={on ? 'bg-neutral-900' : 'bg-transparent'}
          style={{ aspectRatio: '1' }}
        />
      ))}
    </div>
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
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${url}`)
      toast.success(t('copied'))
    } catch {
      toast.error(t('copyFailed'))
    }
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
