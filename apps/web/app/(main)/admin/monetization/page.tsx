// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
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
  const t = useTranslations('admin.monetizationMarginPage')
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'monetization', 'margin'],
    queryFn: () => apiOrThrow<MarginData>('/api/admin/monetization/margin'),
  })

  const columns: Column<MarginProduct>[] = [
    { key: 'name', title: t('colProduct'), render: (product) => product.name },
    {
      key: 'priceCents',
      title: t('colPrice'),
      render: (product) => formatYuan(product.priceCents),
    },
    { key: 'pointsIncluded', title: t('colPoints'), render: (product) => product.pointsIncluded },
    {
      key: 'estimatedCostCents',
      title: t('colCost'),
      render: (product) => formatYuan(product.estimatedCostCents),
    },
    {
      key: 'grossMarginBps',
      title: t('colMargin'),
      render: (product) => (
        <span className={product.passesMarginFloor ? undefined : 'text-destructive'}>
          {percent(product.grossMarginBps)}
        </span>
      ),
    },
    {
      key: 'marginFloorBps',
      title: t('colFloor'),
      render: (product) => percent(product.marginFloorBps),
    },
  ]

  return (
    <AdminPageContainer>
      <header className="space-y-1">
        <AdminPageTitle>{t('title')}</AdminPageTitle>
        <p className="text-label text-muted-foreground">
          {t('desc')}
        </p>
      </header>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, t('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-label text-muted-foreground">{t('onSale')}</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0 text-heading font-bold">
                {t('count', { count: data.summary.paidProductCount })}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-label text-muted-foreground">{t('revenue')}</CardTitle>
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
                <CardTitle className="text-label text-muted-foreground">{t('overallMargin')}</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0 text-heading font-bold">
                {percent(data.summary.catalogGrossMarginBps)}
              </CardContent>
            </Card>
          </div>

          {data.summary.failedFloorProductIds.length > 0 ? (
            <div className="form-error-box">
              {t('belowFloor', { ids: data.summary.failedFloorProductIds.join('、') })}
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('perProduct')}</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <DataTable
                className="min-w-[760px]"
                columns={columns}
                data={data.products}
                rowKey={(product) => product.id}
                rowClassName="even:bg-muted-soft"
              />
            </CardContent>
          </Card>
        </>
      ) : null}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠