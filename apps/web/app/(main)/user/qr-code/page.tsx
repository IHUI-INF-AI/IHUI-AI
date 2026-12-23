// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Copy, Loader2, RotateCw, Share2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { toast } from '@/components/common/Toaster'

interface QrCodeItem {
  content: string
  url: string
  inviteCode: string
  qrSvg: string
}

/** 渲染服务端下发的真二维码，与移动端/小程序保持同一份二维码内容 */
function QrImage({ svg, label }: { svg: string; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="mx-auto flex w-56 items-center justify-center rounded-md border border-border bg-white p-2 [&_svg]:h-full [&_svg]:w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

export default function QrCodePage() {
  const t = useTranslations('qrCode')

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const q = useQuery({
    queryKey: ['user', 'qr-code'],
    queryFn: () => apiOrThrow<QrCodeItem>('/user/qr-code'),
    enabled: allow,
  })

  const onShare = async () => {
    const url = q.data?.url
    if (!url) return
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${url}`)
      toast.success(t('copied'))
    } catch {
      toast.error(t('copyFailed'))
    }
  }

  const onCopyCode = async () => {
    const code = q.data?.inviteCode
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      toast.success(t('codeCopied'))
    } catch {
      toast.error(t('copyFailed'))
    }
  }

  return (
    <div className="px-4 mx-auto w-full max-w-md py-4">
      <div className="mb-4 flex items-center justify-between">
        <BackButton fallbackHref="/settings" />
        <h1 className="text-lg font-medium">{t('title')}</h1>
        <div className="w-10" />
      </div>

      {!allow ? (
        <AuthGatePrompt />
      ) : q.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span>{t('loading')}</span>
        </div>
      ) : q.isError ? (
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <p className="mb-3 text-body text-muted-foreground">{t('loadFailed')}</p>
          <Button variant="outline" size="sm" onClick={() => void q.refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            {t('retry')}
          </Button>
        </div>
      ) : q.data ? (
        <Card>
          <CardContent className="min-[640px]:p-3 flex flex-col items-center p-3 text-center">
            <QrImage svg={q.data.qrSvg} label={t('scanTip')} />
            <p className="mt-4 text-body text-muted-foreground">{t('scanHint')}</p>
            <div className="mt-1 flex items-center gap-2 text-label text-muted-foreground">
              <span>
                {t('inviteCode')}: {q.data.inviteCode}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onCopyCode()}
                aria-label={t('copyCode')}
              >
                <Copy className="mr-1 h-3.5 w-3.5" />
                {t('copyCode')}
              </Button>
            </div>
            <Button className="mt-4" onClick={() => void onShare()}>
              <Share2 className="mr-2 h-4 w-4" />
              {t('share')}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
