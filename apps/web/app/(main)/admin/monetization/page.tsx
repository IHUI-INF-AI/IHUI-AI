// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import {
  formatYuan,
  formatYuanMoneyNumber,
  formatYuanMoneyNumberCount,
} from '@/lib/display-currency'

interface MarginProduct {
  id: string
  name: string
  kind: string
  priceCents: number
  pointsIncluded: number
  estimatedCostCents: number
  grossMarginBps: number
  marginFloorBps: number
  passesMarginFloor: boolean
}

interface MarginData {
  products: MarginProduct[]
  summary: {
    paidProductCount: number
    catalogRevenueCents: number
    catalogEstimatedCostCents: number
    catalogGrossMarginBps: number
    failedFloorProductIds: string[]
  }
}

const percent = (bps: number) => `${(bps / 100).toFixed(1)}%`

export default function AdminMonetizationMarginPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'monetization', 'margin'],
    queryFn: () => apiOrThrow<MarginData>('/api/admin/monetization/margin'),
  })

  const columns: Column<MarginProduct>[] = [
    { key: 'name', title: '商品', render: (product) => product.name },
    {
      key: 'priceCents',
      title: '售价',
      render: (product) => formatYuan(product.priceCents),
    },
    { key: 'pointsIncluded', title: '随赠智汇值', render: (product) => product.pointsIncluded },
    {
      key: 'estimatedCostCents',
      title: '估算成本',
      render: (product) => formatYuan(product.estimatedCostCents),
    },
    {
      key: 'grossMarginBps',
      title: '毛利率',
      render: (product) => (
        <span className={product.passesMarginFloor ? undefined : 'text-destructive'}>
          {percent(product.grossMarginBps)}
        </span>
      ),
    },
    {
      key: 'marginFloorBps',
      title: '毛利线',
      render: (product) => percent(product.marginFloorBps),
    },
  ]

  return (
    <AdminPageContainer>
      <header className="space-y-1">
        <AdminPageTitle>盈利模式毛利看板</AdminPageTitle>
        <p className="text-label text-muted-foreground">
          按价目源估算智汇值成本与人工交付成本，低于品类毛利线的商品会标红。
        </p>
      </header>

      {isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, '加载失败')}
          onRetry={() => void refetch()}
          retryLabel="重试"
        />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-label text-muted-foreground">在售商品</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0 text-heading font-bold">
                {data.summary.paidProductCount} 个
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-label text-muted-foreground">价目表年化收入</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0 text-heading font-bold">
                <MoneyNumberText
                  value={data.summary.catalogRevenueCents}
                  format={formatYuanMoneyNumber}
                  formatCount={formatYuanMoneyNumberCount}
                  tone="money"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-label text-muted-foreground">综合毛利率</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0 text-heading font-bold">
                {percent(data.summary.catalogGrossMarginBps)}
              </CardContent>
            </Card>
          </div>

          {data.summary.failedFloorProductIds.length > 0 ? (
            <div className="form-error-box">
              低于毛利线的商品：{data.summary.failedFloorProductIds.join('、')}
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">逐商品毛利</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                className="min-w-[760px]"
                columns={columns}
                data={data.products}
                rowKey={(product) => product.id}
                rowClassName="even:bg-muted/20"
              />
            </CardContent>
          </Card>
        </>
      ) : null}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
