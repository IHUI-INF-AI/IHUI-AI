// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { useTranslations } from 'next-intl'
import { StatusBadge } from './StatusBadge'
import { thCls, tdCls } from './helpers'
import type { Order } from '@ihui/api-client'
import { ListPager } from '@/components/common'

type Translator = ReturnType<typeof useTranslations<'settings'>>

interface Props {
  t: Translator
  list: Order[]
  isLoading: boolean
  error: Error | null
  page: number
  total: number
  pageSize: number
  currencyFmt: Intl.NumberFormat
  dateFmt: Intl.DateTimeFormat
  onPageChange: (p: number) => void
}

export function OrdersTab({
  t,
  list,
  isLoading,
  error,
  page,
  total,
  pageSize,
  currencyFmt,
  dateFmt,
  onPageChange,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-body">
        <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
          <tr>
            <th className={thCls}>{t('billingOrderNo')}</th>
            <th className={thCls}>{t('billingAmount')}</th>
            <th className={thCls}>{t('billingStatus')}</th>
            <th className={thCls}>{t('billingCreatedAt')}</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr>
              <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                {t('billingLoading')}
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={4} className="px-4 py-10 text-center text-destructive">
                {error.message}
              </td>
            </tr>
          ) : list.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                {t('billingNoData')}
              </td>
            </tr>
          ) : (
            list.map((o) => (
              <tr key={o.id} className="transition-colors hover:bg-muted/30">
                <td className={cn(tdCls, 'font-mono text-label')}>{o.orderNo}</td>
                <td className={cn(tdCls, 'font-medium')}>
                  {currencyFmt.format(Number(o.payAmount))}
                </td>
                <td className={tdCls}>
                  <StatusBadge status={o.status} prefix="billingOrderStatus" t={t} />
                </td>
                <td className={cn(tdCls, 'text-muted-foreground')}>
                  {dateFmt.format(new Date(o.createdAt))}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <ListPager
        summary={t('billingTotal', { count: total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('billingPageInfo', { page, totalPages })}
        prevLabel={t('billingPrev')}
        nextLabel={t('billingNext')}
        onPrev={() => onPageChange(Math.max(1, page - 1))}
        onNext={() => onPageChange(page + 1)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
