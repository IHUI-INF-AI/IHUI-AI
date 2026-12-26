// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { Zap, Key, Activity, Coins, TrendingUp, Loader2, ArrowRight, Bot } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { Badge, Card, CardContent, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createDateFormatter } from '@/lib/date-format'
import { createNumberFormatter } from '@/lib/format'

interface RelayKey {
  id: string
  name: string
  key: string
  permissions: string[]
  status: string
  rateLimit: number
  tokenBalance: number
  costBalanceCents: number
  tokenUsedTotal: number
  costUsedTotalCents: number
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

interface UsageSummary {
  groupBy: string
  rows: unknown[]
  summary: { totalCalls: number; totalTokens: number; totalCostCents: number }
}

interface KeysData {
  list: RelayKey[]
}

type RelayTranslate = (key: string, values?: Record<string, string | number>) => string

function formatBalance(cents: number, t: RelayTranslate): string {
  if (cents === -1) return t('infinite')
  return t('amountYuan', { amount: (cents / 100).toFixed(2) })
}

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 p-3">
        <div className="flex items-center gap-1.5 text-label text-muted-foreground">
          {icon}
          <span>{label}</span>
        </div>
        <p className="mt-1 section-title tabular-nums">{value}</p>
        {hint && <p className="text-label text-amber-600 dark:text-amber-400">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function RelayOverviewPage() {
  const t = useTranslations('devRelay')
  const tc = useTranslations('common')
  const locale = useLocale()
  const dateFmt = createDateFormatter(locale, 'shortDateTime')
  const num = createNumberFormatter(locale)

  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const {
    data: keysData,
    isLoading: keysLoading,
    error: keysError,
    refetch: refetchKeys,
  } = useQuery({
    queryKey: ['developer', 'relay', 'keys'],
    queryFn: () => apiOrThrow<KeysData>('/api/developer/relay/keys'),
    enabled: allow,
  })
  const {
    data: usageData,
    isLoading: usageLoading,
    error: usageError,
    refetch: refetchUsage,
  } = useQuery({
    queryKey: ['developer', 'relay', 'usage', 'overview'],
    queryFn: () => apiOrThrow<UsageSummary>('/api/developer/relay/usage?groupBy=model'),
    enabled: allow,
  })

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <h1 className="flex items-center gap-2 page-title">
          <Zap className="h-6 w-6 text-primary" />
          {t('overview')}
        </h1>
        <AuthGatePrompt message={t('authPrompt')} />
      </PageShell>
    )
  }

  const list = keysData?.list ?? []
  const summary = usageData?.summary
  const totalBalanceCents = list.reduce(
    (s, k) => s + (k.costBalanceCents > 0 ? k.costBalanceCents : 0),
    0,
  )
  const hasInfinite = list.some((k) => k.costBalanceCents === -1)
  const activeCount = list.filter((k) => k.status === 'active').length

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Zap className="h-6 w-6 text-primary" />
          {t('overview')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      {keysError && (
        <ErrorState
          message={t('keysLoadFailed')}
          hint={toUserFriendlyMessage(keysError)}
          onRetry={() => void refetchKeys()}
          retryLabel={t('retry')}
        />
      )}

      {usageError && (
        <ErrorState
          message={t('usageLoadFailed')}
          hint={toUserFriendlyMessage(usageError)}
          onRetry={() => void refetchUsage()}
          retryLabel={t('retry')}
          dense
        />
      )}

      <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
        <StatCard
          icon={<Key className="h-3.5 w-3.5" />}
          label="API Key"
          value={keysLoading ? '—' : `${activeCount} / ${list.length}`}
        />
        <StatCard
          icon={<Coins className="h-3.5 w-3.5" />}
          label={t('availableBalance')}
          value={keysLoading ? '—' : formatBalance(totalBalanceCents, t)}
          hint={hasInfinite ? t('includesInfinite') : undefined}
        />
        <StatCard
          icon={<Activity className="h-3.5 w-3.5" />}
          label={t('calls30d')}
          value={usageLoading || !summary ? '—' : num.format(summary.totalCalls)}
        />
        <StatCard
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label={t('cost30d')}
          value={usageLoading || !summary ? '—' : formatBalance(summary.totalCostCents, t)}
        />
      </div>

      <Card className="bg-muted/50">
        <CardContent className="min-[640px]:p-3 flex items-center justify-between gap-3 p-3">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <div className="rounded-md bg-background p-1.5">
              <Bot className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-label font-medium">{t('byokTitle')}</p>
              <p className="mt-0.5 text-size-caption text-muted-foreground">{t('byokDesc')}</p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/settings/llm">
              {t('configureByok')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="section-title-sm">{t('myKeys')}</h2>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/developer/relay/keys">
              {t('manageKeys')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/developer/relay/usage">
              {t('usageDetails')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="rounded-lg bg-card">
        {keysLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : list.length === 0 ? (
          <Empty title={t('noData')} variant="dense" />
        ) : (
          <div className="space-y-2 p-3">
            {list.map((k) => (
              <div key={k.id} className="flex items-center gap-3 rounded-md bg-muted/40 p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-body font-medium">{k.name}</p>
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-auto border-transparent hover:bg-transparent',
                        cn(
                          'rounded-md px-2 py-0.5 text-label font-medium',
                          k.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                        ),
                      )}
                    >
                      {k.status === 'active' ? t('statusActive') : t('statusRevoked')}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {t('keyLine', {
                      balance: formatBalance(k.costBalanceCents, t),
                      used: num.format(k.tokenUsedTotal),
                    })}
                    {k.lastUsedAt && ` · ${dateFmt.format(new Date(k.lastUsedAt))}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
