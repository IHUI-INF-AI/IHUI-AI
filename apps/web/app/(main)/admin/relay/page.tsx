// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Server, Package, KeyRound, Activity, Coins, ArrowRight } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from '@ihui/ui-react'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ADMIN_RELAY_SUB_TABS } from '@/components/layout/admin-workspace-tabs-data'
import { createNumberFormatter } from '@/lib/format'

interface ProviderDist {
  providerCode: string
  count: number
}

interface RelayStats {
  totalModels: number
  publicModels: number
  privateModels: number
  providerDistribution: ProviderDist[]
  last30dCalls: number
  last30dTokens: number
}

const STATS = [
  { key: 'totalModels' as const, labelKey: 'totalModels' as const, icon: Package, color: 'text-primary' },
  {
    key: 'publicModels' as const,
    labelKey: 'publicModels' as const,
    icon: Server,
    color: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    key: 'privateModels' as const,
    labelKey: 'privateModels' as const,
    icon: Server,
    color: 'text-muted-foreground',
  },
  {
    key: 'last30dCalls' as const,
    labelKey: 'last30dCalls' as const,
    icon: Activity,
    color: 'text-amber-600 dark:text-amber-400',
  },
]

export default function AdminRelayOverviewPage() {
  const locale = useLocale()
  const t = useTranslations('adminWorkspace')
  const tp = useTranslations('admin.relayPage')
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'stats'],
    queryFn: async () => {
      const r = await fetchApi<RelayStats>('/api/admin/relay/models/stats')
      return unwrapApiResult(r)
    },
  })

  const numFmt = createNumberFormatter(locale)
  const stats = data ?? {
    totalModels: 0,
    publicModels: 0,
    privateModels: 0,
    providerDistribution: [],
    last30dCalls: 0,
    last30dTokens: 0,
  }
  const maxProviderCount = Math.max(1, ...stats.providerDistribution.map((p) => p.count))

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Server}
        titleClassName="flex items-center gap-2"
        title={tp('title')}
        subtitle={tp('subtitle')}
      />

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {STATS.map((s) => (
          <Card key={s.key}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
                <span className="min-w-0 truncate">{tp(s.labelKey)}</span>
                <s.icon className={`h-4 w-4 shrink-0 ${s.color}`} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                <div className={`text-display font-bold tabular-nums ${s.color}`}>
                  {numFmt.format(stats[s.key])}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 min-[1024px]:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-body">
              <Coins className="h-4 w-4 text-amber-600" />{tp('tokenUsage')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-32" />
            ) : (
              <div className="text-display font-bold tabular-nums">
                {numFmt.format(stats.last30dTokens)}
              </div>
            )}
            <p className="mt-1 text-label text-muted-foreground">{tp('tokenHint')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body">{tp('providerDist')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <Skeleton variant="list" rows={3} />
            ) : stats.providerDistribution.length === 0 ? (
              <p className="py-4 text-center text-body text-muted-foreground">{tp('noData')}</p>
            ) : (
              stats.providerDistribution.map((p) => (
                <div key={p.providerCode} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-label text-muted-foreground">
                    {p.providerCode}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-xs bg-muted">
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${(p.count / maxProviderCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-label tabular-nums">{p.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body">{tp('allSections')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {ADMIN_RELAY_SUB_TABS.map((s) => (
            <Button key={s.href} asChild variant="outline" size="sm">
              <Link href={s.href}>{t(s.labelKey)}</Link>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between gap-2 text-body">
            <span>{tp('byokTitle')}</span>
            <Badge variant="secondary">{tp('feeBadge')}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-label text-muted-foreground">
            {tp('byokDesc')}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {[
          {
            href: '/admin/relay/models',
            label: tp('models'),
            desc: tp('modelsDesc'),
            icon: Package,
          },
          {
            href: '/admin/relay/key-pool',
            label: tp('keyPool'),
            desc: tp('keyPoolDesc'),
            icon: KeyRound,
          },
          {
            href: '/admin/relay/discovery',
            label: tp('discovery'),
            desc: tp('discoveryDesc'),
            icon: Activity,
          },
          {
            href: '/admin/relay/logs',
            label: tp('logs'),
            desc: tp('logsDesc'),
            icon: Coins,
          },
        ].map((entry) => (
          <Link
            key={entry.href}
            href={entry.href}
            className="group flex items-center justify-between rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-muted/50"
          >
            <div className="flex items-center gap-2">
              <entry.icon className="h-5 w-5 text-primary" />
              <div>
                <div className="text-body font-medium">{entry.label}</div>
                <div className="text-label text-muted-foreground">{entry.desc}</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠