// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, BarChart3, Users, Star, Phone } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createNumberFormatter } from '@/lib/format'

interface Stats {
  totalAgents?: number
  totalCalls?: number
  totalUsers?: number
  avgRating?: number
  publishedCount?: number
  pendingCount?: number
}

type StatKey = 'totalAgents' | 'published' | 'pending' | 'totalCalls' | 'totalUsers' | 'avgRating'

/** i18n 静态映射表 — 用于消除 `t(\`stat.${var}\`)` 动态拼接 */
const STAT_KEY: Record<StatKey, string> = {
  totalAgents: 'stat.totalAgents',
  published: 'stat.published',
  pending: 'stat.pending',
  totalCalls: 'stat.totalCalls',
  totalUsers: 'stat.totalUsers',
  avgRating: 'stat.avgRating',
}

export default function AgentStatsPage() {
  const locale = useLocale()
  const t = useTranslations('agentsStatsPage')
  const tc = useTranslations('common')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['agents', 'stats'],
    queryFn: () => apiOrThrow<Stats>('/api/agents/stats'),
    enabled: allow,
  })

  const numFmt = createNumberFormatter(locale)
  const stats = data ?? {}

  const cards: {
    key: StatKey
    value: number | string
    icon: typeof BarChart3
    color: string
  }[] = [
    {
      key: 'totalAgents',
      value: stats.totalAgents ?? 0,
      icon: BarChart3,
      color: 'text-primary',
    },
    {
      key: 'published',
      value: stats.publishedCount ?? 0,
      icon: Star,
      color: 'text-emerald-600 dark:text-emerald-500',
    },
    {
      key: 'pending',
      value: stats.pendingCount ?? 0,
      icon: Star,
      color: 'text-amber-600 dark:text-amber-500',
    },
    {
      key: 'totalCalls',
      value: stats.totalCalls ?? 0,
      icon: Phone,
      color: 'text-primary',
    },
    {
      key: 'totalUsers',
      value: stats.totalUsers ?? 0,
      icon: Users,
      color: 'text-primary',
    },
    {
      key: 'avgRating',
      value: stats.avgRating?.toFixed(1) ?? '0.0',
      icon: Star,
      color: 'text-amber-600 dark:text-amber-500',
    },
  ]

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href="/agents"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-heading">
          <BarChart3 className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-label text-muted-foreground">{t('subtitle')}</p>
      </div>

      {!allow ? (
        <AuthGatePrompt message={tc('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3">
          {cards.map((card) => {
            const Icon = card.icon
            return (
              <Card key={card.key}>
                <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-label text-muted-foreground">
                      {t(STAT_KEY[card.key])}
                    </span>
                    <Icon className={`h-4 w-4 ${card.color}`} />
                  </div>
                  <p className={`text-display font-bold ${card.color}`}>
                    {typeof card.value === 'number' ? numFmt.format(card.value) : card.value}
                  </p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
