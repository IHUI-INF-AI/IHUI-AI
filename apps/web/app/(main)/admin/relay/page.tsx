// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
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
  { key: 'totalModels' as const, label: '模型总数', icon: Package, color: 'text-primary' },
  {
    key: 'publicModels' as const,
    label: '已上架',
    icon: Server,
    color: 'text-emerald-600 dark:text-emerald-400',
  },
  { key: 'privateModels' as const, label: '未上架', icon: Server, color: 'text-muted-foreground' },
  {
    key: 'last30dCalls' as const,
    label: '近 30 天调用',
    icon: Activity,
    color: 'text-amber-600 dark:text-amber-400',
  },
]

/** 网关全部分区:此前枢纽页只链了 4 个子页,其余 15 个只能手输地址。 */
const RELAY_SUB_PAGES = [
  { href: '/admin/relay/channels', label: '渠道' },
  { href: '/admin/relay/models', label: '模型' },
  { href: '/admin/relay/key-pool', label: '密钥池' },
  { href: '/admin/relay/key-scheduling', label: '密钥调度' },
  { href: '/admin/relay/account-pool', label: '账号池' },
  { href: '/admin/relay/auth-sessions', label: '授权会话' },
  { href: '/admin/relay/discovery', label: '模型发现' },
  { href: '/admin/relay/capacity', label: '容量' },
  { href: '/admin/relay/peak-pricing', label: '峰谷定价' },
  { href: '/admin/relay/alert-rules', label: '告警规则' },
  { href: '/admin/relay/error-rules', label: '错误规则' },
  { href: '/admin/relay/data-management', label: '数据管理' },
  { href: '/admin/relay/plugins', label: '插件' },
  { href: '/admin/relay/prompt-audit', label: '提示词审计' },
  { href: '/admin/relay/tasks', label: '任务' },
  { href: '/admin/relay/user-attributes', label: '用户属性' },
  { href: '/admin/relay/enterprise', label: '企业版' },
  { href: '/admin/relay/insights', label: '洞察' },
  { href: '/admin/relay/logs', label: '日志' },
]

export default function AdminRelayOverviewPage() {
  const locale = useLocale()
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
        title="模型网关"
        subtitle="统一管理上游厂商模型上架、Key 池调度、动态发现审批与调用日志"
      />

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {STATS.map((s) => (
          <Card key={s.key}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
                <span className="min-w-0 truncate">{s.label}</span>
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
              <Coins className="h-4 w-4 text-amber-600" />近 30 天 Token 用量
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
            <p className="mt-1 text-label text-muted-foreground">累计 prompt + completion tokens</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body">厂商分布(已上架)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <Skeleton variant="list" rows={3} />
            ) : stats.providerDistribution.length === 0 ? (
              <p className="py-4 text-center text-body text-muted-foreground">暂无数据</p>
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
          <CardTitle className="text-body">全部分区</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {RELAY_SUB_PAGES.map((s) => (
            <Button key={s.href} asChild variant="outline" size="sm">
              <Link href={s.href}>{s.label}</Link>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between gap-2 text-body">
            <span>自带密钥计费策略</span>
            <Badge variant="secondary">平台手续费 0</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-label text-muted-foreground">
            用户自带密钥调用时，费用由用户直接向模型厂商结算，平台不收取任何手续费；后台不再提供抽成配置。
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {[
          {
            href: '/admin/relay/models',
            label: '模型管理',
            desc: '上下架 / 定价 / 排序',
            icon: Package,
          },
          {
            href: '/admin/relay/key-pool',
            label: 'Key 池',
            desc: '调度 / 健康检查',
            icon: KeyRound,
          },
          {
            href: '/admin/relay/discovery',
            label: '动态发现',
            desc: '上游模型审批',
            icon: Activity,
          },
          {
            href: '/admin/relay/logs',
            label: '调用日志',
            desc: '请求 / Token / 错误',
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
