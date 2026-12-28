// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { TrendingUp, ArrowLeft, RefreshCw } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatYuan as fmtYuan } from '@/lib/display-currency'
import { createDateFormatter, makeDateFormatter } from '@/lib/date-format'
import { ORDER_STATUS_KEYS, resolveOrderStatusView } from '../../orders/helpers'
import type { OrderStatus } from '../../orders/types'

interface DistributionOrder {
  id: string
  orderId: string
  orderNo: string
  product: string | null
  amount: number
  commission: number
  status: string
  orderType: string | null
  createdAt: string
  paidAt: string | null
}

interface ListData {
  list: DistributionOrder[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20
const STATUS_OPTIONS = Object.keys(ORDER_STATUS_KEYS) as OrderStatus[]

export default function CommissionOrdersPage() {
  const t = useTranslations('distribution')
  const to = useTranslations('orders')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState<string>('all')

  const { ready, allow } = useAuthGate()
  const listQ = useQuery({
    queryKey: ['distribution', 'orders', page, status],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<ListData>(`/api/distribution/orders?${qs.toString()}`)
    },
    enabled: allow,
  })

  const total = listQ.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = listQ.data?.list ?? []

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')
  const fmtDate = makeDateFormatter(dateFmt)

  const onStatusChange = (v: string) => {
    setStatus(v)
    setPage(1)
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <Link
        href="/distribution"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Link>

      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <TrendingUp className="h-7 w-7 text-primary" />
          {t('commissionOrders')}
        </h1>
      </header>

      {!ready ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('ordersLoginRequired')} actionLabel={tc('login')} />
      ) : (
        <>
          <Card>
            <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
              <span className="text-body text-muted-foreground">{t('colStatus')}</span>
              <Select value={status} onValueChange={onStatusChange}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('statusAll')}</SelectItem>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {to(ORDER_STATUS_KEYS[s])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <div className="overflow-hidden rounded-lg">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="px-4 py-2.5">{t('colOrderNo')}</TableHead>
                  <TableHead className="px-4 py-2.5">{t('colProduct')}</TableHead>
                  <TableHead className="px-4 py-2.5 text-right">{t('colAmount')}</TableHead>
                  <TableHead className="px-4 py-2.5 text-right">{t('colCommission')}</TableHead>
                  <TableHead className="px-4 py-2.5">{t('colStatus')}</TableHead>
                  <TableHead className="px-4 py-2.5">{t('colTime')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listQ.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="empty-state">
                      <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
                      {t('loading')}
                    </TableCell>
                  </TableRow>
                ) : listQ.error ? (
                  <TableRow>
                    <TableCell colSpan={6} className="px-4 py-10 text-center">
                      <p className="mb-3 text-body text-destructive">{t('ordersLoadFailed')}</p>
                      <Button variant="outline" size="sm" onClick={() => void listQ.refetch()}>
                        <RefreshCw className="h-3.5 w-3.5" />
                        {tc('retry')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="empty-state">
                      <TrendingUp className="empty-state-icon" />
                      {t('empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((it) => {
                    const view = resolveOrderStatusView(it.status)
                    const Icon = view.icon
                    return (
                      <TableRow key={it.id}>
                        <TableCell className="px-4 py-2.5 font-medium">
                          <Link
                            href={`/orders/${it.orderId}`}
                            className="text-primary hover:underline"
                          >
                            {it.orderNo}
                          </Link>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-muted-foreground">
                          {it.product || it.orderType || '—'}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-right font-medium">
                          {fmtYuan(it.amount)}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                          +{fmtYuan(it.commission)}
                        </TableCell>
                        <TableCell className="px-4 py-2.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              'h-auto border-transparent hover:bg-transparent',
                              cn(
                                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                                view.cls,
                              ),
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {to(view.key)}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-muted-foreground">
                          {fmtDate(it.paidAt ?? it.createdAt)}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {total > PAGE_SIZE && (
            <ListPager
              summary={t('totalOf', { total })}
              page={page}
              totalPages={totalPages}
              pageLabel={`${page} / ${totalPages}`}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          )}
        </>
      )}
    </div>
  )
}
