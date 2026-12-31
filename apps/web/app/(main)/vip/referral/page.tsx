// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Copy, TrendingUp, Users } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatCnyCents } from '@/lib/display-currency'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'
import { SITE_ORIGIN } from '@/lib/site-origin'

interface CommissionRow {
  id: string
  referrerUserId: string
  buyerUserId: string
  orderNo: string | null
  productId: string | null
  paidCents: number
  commissionCents: number
  commissionBps: number
  status: string
  createdAt: string
}

interface CommissionSummary {
  pendingCents: number
  settledCents: number
  reversedCents: number
  pendingCount: number
  settledCount: number
  reversedCount: number
}

interface ReferralMe {
  code: string
  summary: CommissionSummary
  commissions: CommissionRow[]
}

export default function ReferralPage() {
  const t = useTranslations('vip')
  const tc = useTranslations('common')
  const locale = useLocale()
  const dateFmt = createDateFormatter(locale, 'yearMonthDay')
  const STATUS_LABEL: Record<string, string> = {
    pending: t('commissionPending'),
    settled: t('commissionSettled'),
    reversed: t('commissionReversed'),
  }
  const { ready, allow } = useAuthGate()
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['vip-referral-me'],
    queryFn: () => apiOrThrow<ReferralMe>('/api/vip/referral/me'),
    enabled: allow,
  })

  const code = data?.code ?? ''
  const summary = data?.summary
  const referralUrl = code
    ? `${SITE_ORIGIN}/vip/details?referralCode=${encodeURIComponent(code)}`
    : ''

  const copyText = useCallback(async (text: string, kind: 'code' | 'link') => {
    if (!text) return
    if (await copyTextToClipboard(text)) {
      setCopied(kind)
      setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1600)
    } else {
      setCopied(null)
    }
  }, [])

  if (!ready) {
    return (
      <div className="mx-auto flex w-full max-w-5xl items-center justify-center px-4 py-12 text-body text-[var(--color-text-secondary)]">
        <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> {tc('loading')}
      </div>
    )
  }
  if (!allow)
    return <AuthGatePrompt message={t('referralLoginRequired')} actionLabel={tc('login')} />

  return (
    <PageShell className="space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="section-title">{t('referralTitle')}</h1>
      </div>

      {isLoading ? (
        <div className="font-[weight:inherit] flex items-center gap-2 text-body text-[var(--color-text-secondary)]">
          <Loading iconOnly size="md" className="h-4 w-4" /> {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('referralLoadError')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4" /> {t('referralMyCode')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-display font-semibold tracking-widest">{code}</span>
                <Button size="sm" variant="outline" onClick={() => void copyText(code, 'code')}>
                  {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied === 'code' ? t('copiedCode') : t('copyCode')}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(referralUrl, 'link')}
                  disabled={!referralUrl}
                >
                  {copied === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied === 'link' ? t('copiedCode') : t('copyLink')}</span>
                </Button>
              </div>
              <p
                className="truncate rounded bg-muted-soft px-2 py-1 text-label text-muted-foreground"
                data-tooltip={referralUrl}
              >
                {referralUrl}
              </p>
              <p className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                {t('referralLinkHint')}
              </p>
              <p className="font-[weight:inherit] text-body text-[var(--color-text-secondary)]">
                {t('referralRule')}
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="space-y-1 p-3">
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                  {t('commissionPending')}
                </div>
                <div className="section-title">{formatCnyCents(summary?.pendingCents ?? 0)}</div>
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                  {t('countUnit', { count: summary?.pendingCount ?? 0 })}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-1 p-3">
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                  {t('commissionSettled')}
                </div>
                <div className="section-title text-green-600">
                  {formatCnyCents(summary?.settledCents ?? 0)}
                </div>
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                  {t('countUnit', { count: summary?.settledCount ?? 0 })}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-1 p-3">
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                  {t('commissionReversed')}
                </div>
                <div className="section-title text-[var(--color-text-secondary)]">
                  {formatCnyCents(summary?.reversedCents ?? 0)}
                </div>
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                  {t('countUnit', { count: summary?.reversedCount ?? 0 })}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4" /> {t('commissionDetail')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.commissions ?? []).length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-6">
                  <p className="font-[weight:inherit] text-center text-body text-[var(--color-text-secondary)]">
                    {t('commissionEmpty')}
                  </p>
                  <AiAssistButton ctx={{ channel: 'list' }} />
                </div>
              ) : (
                (data?.commissions ?? []).map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between rounded-lg px-3 py-2"
                  >
                    <div className="space-y-0.5">
                      <div className="text-body font-medium">
                        {t('dealSuffix', { amount: formatCnyCents(row.paidCents) })}
                      </div>
                      <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                        {formatWithDateFormatter(row.createdAt, dateFmt)} ·{' '}
                        {STATUS_LABEL[row.status] ?? t('commissionUnknown')}
                      </div>
                    </div>
                    <div className="section-title-sm">+{formatCnyCents(row.commissionCents)}</div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </PageShell>
  )
}
