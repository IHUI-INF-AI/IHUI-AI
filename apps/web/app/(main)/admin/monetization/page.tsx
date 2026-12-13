// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { BackButton } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatCnyCents } from '@/lib/display-currency'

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
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'monetization', 'margin'],
    queryFn: () => apiOrThrow<MarginData>('/api/admin/monetization/margin'),
  })

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <BackButton />
      <header className="space-y-1">
        <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
          盈利模式毛利看板
        </h1>
        <p className="text-label text-muted-foreground">
          按价目源估算点数成本与人工交付成本，低于品类毛利线的商品会标红。
        </p>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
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
                {formatCnyCents(data.summary.catalogRevenueCents, { digits: 2 })}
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
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
              低于毛利线的商品：{data.summary.failedFloorProductIds.join('、')}
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">逐商品毛利</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-body">
                <thead className="text-label text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">商品</th>
                    <th className="py-2 pr-3 font-medium">售价</th>
                    <th className="py-2 pr-3 font-medium">随赠点数</th>
                    <th className="py-2 pr-3 font-medium">估算成本</th>
                    <th className="py-2 pr-3 font-medium">毛利率</th>
                    <th className="py-2 font-medium">毛利线</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((product) => (
                    <tr key={product.id} className="even:bg-muted/20">
                      <td className="py-2 pr-3">{product.name}</td>
                      <td className="py-2 pr-3">
                        {formatCnyCents(product.priceCents, { digits: 2 })}
                      </td>
                      <td className="py-2 pr-3">{product.pointsIncluded}</td>
                      <td className="py-2 pr-3">
                        {formatCnyCents(product.estimatedCostCents, { digits: 2 })}
                      </td>
                      <td
                        className={
                          product.passesMarginFloor ? 'py-2 pr-3' : 'py-2 pr-3 text-destructive'
                        }
                      >
                        {percent(product.grossMarginBps)}
                      </td>
                      <td className="py-2">{percent(product.marginFloorBps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
