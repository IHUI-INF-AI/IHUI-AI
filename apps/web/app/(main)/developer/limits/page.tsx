// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Gauge, ArrowUp } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createNumberFormatter } from '@/lib/format'

interface LimitItem {
  key: string
  label: string
  used: number
  total: number
  unit?: string
}

interface LimitsData {
  planName?: string
  items: LimitItem[]
}

function UsageBar({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0
  const color = pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
      <div className={cn('h-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export default function LimitsPage() {
  const locale = useLocale()
  const t = useTranslations('developerLimitsPage')
  const tc = useTranslations('common')
  const numFmt = createNumberFormatter(locale)

  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['developer', 'limits'],
    queryFn: () => apiOrThrow<LimitsData>('/api/developer/limits'),
    enabled: allow,
  })

  const items = data?.items ?? []

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <Gauge className="h-5 w-5 text-primary" />
            {t('title')}
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <AuthGatePrompt message={t('loginRequired')} />
      </PageShell>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <Gauge className="h-5 w-5 text-primary" />
            {t('title')}
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/purchase?tab=subscribe">
            <ArrowUp className="h-4 w-4" />
            {t('upgrade')}
          </Link>
        </Button>
      </div>

      <>
        {data?.planName && (
          <Card>
            <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
              <div>
                <p className="text-label text-muted-foreground">{t('currentPlan')}</p>
                <p className="mt-0.5 section-title">{data.planName}</p>
              </div>
              <Link
                href="/purchase?tab=subscribe"
                className="text-body text-primary hover:underline"
              >
                {t('manageSubscription')}
              </Link>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {tc('loading')}
          </div>
        ) : error ? (
          <ErrorState
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : items.length === 0 ? (
          <Empty title={t('empty')} variant="dense" />
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {items.map((item) => {
              const pct = item.total > 0 ? (item.used / item.total) * 100 : 0
              return (
                <Card key={item.key}>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-body font-medium">{item.label}</p>
                      <span
                        className={cn(
                          'text-label font-medium',
                          pct >= 90
                            ? 'text-rose-600 dark:text-rose-400'
                            : pct >= 70
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-muted-foreground',
                        )}
                      >
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <UsageBar used={item.used} total={item.total} />
                    <p className="text-label text-muted-foreground">
                      {numFmt.format(item.used)} / {numFmt.format(item.total)}
                      {item.unit ? ` ${item.unit}` : ''}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
