// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import {
  Wallet,
  TrendingUp,
  Clock,
  CalendarPlus,
  Loader2,
  ArrowRight,
  ShoppingCart,
  Receipt,
  Settings2,
  Banknote,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Card, CardContent } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { BackButton } from '@/components/common'
import { formatPrice } from '@ihui/shared/utils/format'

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

  const entries = [
    {
      href: '/admin/distribution/orders',
      label: '分销订单',
      desc: '查看佣金订单明细与状态',
      icon: ShoppingCart,
    },
    {
      href: '/admin/distribution/settlements',
      label: '结算记录',
      desc: '佣金结算单与周期记录',
      icon: Receipt,
    },
    {
      href: '/admin/distribution/rules',
      label: '佣金规则',
      desc: '配置分级佣金比例',
      icon: Settings2,
    },
    {
      href: '/admin/distribution/withdrawals',
      label: '提现申请',
      desc: '审核用户提现请求',
      icon: Banknote,
    },
  ]

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="text-display font-bold tracking-tight">分销中心</h1>
        <p className="mt-1 text-body text-muted-foreground">
          管理分销订单、佣金结算、规则配置与提现审核
        </p>
      </div>

      {ovQ.isError && <Alert variant="warning" description="统计接口暂不可用，数值暂不展示，请稍后刷新" />}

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
                <div className="mt-2 text-display font-bold tracking-tight">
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

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">快捷入口</h2>
        <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2">
          {entries.map((e) => {
            const Icon = e.icon
            return (
              <Link key={e.href} href={e.href}>
                <Card className="transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{e.label}</div>
                        <div className="mt-0.5 text-label text-muted-foreground">{e.desc}</div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
