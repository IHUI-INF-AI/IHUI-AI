// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Wallet,
  TrendingUp,
  Clock,
  CalendarPlus,
  Loader2,
  ShoppingCart,
  Receipt,
  Settings2,
  Banknote,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Card, CardContent, Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { formatPrice } from '@ihui/shared/utils/format'

import { OrdersTab } from './orders/OrdersTab'
import { SettlementsTab } from './settlements/SettlementsTab'
import { RulesTab } from './rules/RulesTab'
import { WithdrawalsTab } from './withdrawals/WithdrawalsTab'

interface Overview {
  totalCommission?: number
  settledCommission?: number
  pendingCommission?: number
  monthNew?: number
  availableCommission?: number
  withdrawnCommission?: number
  frozenCommission?: number
}

async function safeFetch<T>(url: string, fallback: T): Promise<T> {
  try {
    const r = await fetchApi<T>(url)
    return r.success ? r.data : fallback
  } catch {
    return fallback
  }
}

const fmtYuan = (n: number) => `¥${formatPrice(n)}`

export default function AdminDistributionPage() {
  const ovQ = useQuery({
    queryKey: ['admin', 'distribution', 'overview'],
    queryFn: () => safeFetch<Overview>('/distribution/overview', {}),
  })

  const ov = ovQ.data ?? {}
  // 统计失败时不能再把 0 当成真实佣金展示;统一显示占位符,和下方警告保持同一口径。
  const unavailable = ovQ.isError
  const loading = ovQ.isLoading && !ovQ.data
  const showValue = (value: string) => (loading || unavailable ? '—' : value)

  const stats = [
    {
      label: '总佣金',
      value: showValue(fmtYuan(ov.totalCommission ?? ov.availableCommission ?? 0)),
      icon: Wallet,
      tone: 'text-primary',
    },
    {
      label: '已结算',
      value: showValue(fmtYuan(ov.settledCommission ?? ov.withdrawnCommission ?? 0)),
      icon: TrendingUp,
      tone: 'text-emerald-600 dark:text-emerald-500',
    },
    {
      label: '待结算',
      value: showValue(fmtYuan(ov.pendingCommission ?? ov.frozenCommission ?? 0)),
      icon: Clock,
      tone: 'text-amber-600 dark:text-amber-500',
    },
    {
      label: '本月新增',
      value: showValue(fmtYuan(ov.monthNew ?? 0)),
      icon: CalendarPlus,
      tone: 'text-purple-600 dark:text-purple-500',
    },
  ]

  const tabs = [
    { key: 'orders', label: '分销订单', icon: ShoppingCart },
    { key: 'settlements', label: '结算记录', icon: Receipt },
    { key: 'rules', label: '佣金规则', icon: Settings2 },
    { key: 'withdrawals', label: '提现申请', icon: Banknote },
  ] as const

  const [tab, setTab] = React.useState<(typeof tabs)[number]['key']>('orders')

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle>分销中心</AdminPageTitle>
        <p className="page-subtitle">管理分销订单、佣金结算、规则配置与提现审核</p>
      </div>

      {ovQ.isError && (
        <Alert variant="warning" description="统计接口暂不可用，数值暂不展示，请稍后刷新" />
      )}

      <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Card key={s.label}>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-body text-muted-foreground">{s.label}</span>
                  <Icon className={`h-4 w-4 ${s.tone}`} />
                </div>
                <div className="mt-2 page-title">
                  {loading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  ) : (
                    s.value
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as (typeof tabs)[number]['key'])}>
        <TabsList variant="underline" className="flex-wrap border-b-0">
          {tabs.map((item) => {
            const Icon = item.icon
            return (
              <TabsTrigger
                key={item.key}
                value={item.key}
                className="gap-1 data-[state=active]:text-primary"
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value="orders" className="mt-4">
          <OrdersTab />
        </TabsContent>
        <TabsContent value="settlements" className="mt-4">
          <SettlementsTab />
        </TabsContent>
        <TabsContent value="rules" className="mt-4">
          <RulesTab />
        </TabsContent>
        <TabsContent value="withdrawals" className="mt-4">
          <WithdrawalsTab />
        </TabsContent>
      </Tabs>
    </AdminPageContainer>
  )
}
