// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2 } from 'lucide-react'
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import type { useTranslations } from 'next-intl'
import { StatusBadge } from './StatusBadge'
import { thCls, tdCls } from './helpers'
import type { InvoiceApplication } from './types'
import { ListPager } from '@/components/common'

type Translator = ReturnType<typeof useTranslations<'settings'>>

/** i18n 静态映射表 — 用于消除 billingInvoiceTypeValue.{type} 形式的动态拼接 */
const INVOICE_TYPE_KEY: Record<string, string> = {
  general: 'billingInvoiceTypeValue.general',
  special: 'billingInvoiceTypeValue.special',
  electronic: 'billingInvoiceTypeValue.electronic',
  normal: 'billingInvoiceTypeValue.normal',
  vat: 'billingInvoiceTypeValue.vat',
}

interface Props {
  t: Translator
  list: InvoiceApplication[]
  isLoading: boolean
  error: Error | null
  page: number
  total: number
  pageSize: number
  currencyFmt: Intl.NumberFormat
  dateFmt: Intl.DateTimeFormat
  onPageChange: (p: number) => void
  onRetry: () => void
  retryLabel: string
}

export function InvoicesTab({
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
  onRetry,
  retryLabel,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="table-shell">
      <table className="w-full text-body">
        <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
          <tr>
            <th className={thCls}>{t('billingInvoiceNo')}</th>
            <th className={thCls}>{t('billingInvoiceType')}</th>
            <th className={thCls}>{t('billingAmount')}</th>
            <th className={thCls}>{t('billingStatus')}</th>
            <th className={thCls}>{t('billingCreatedAt')}</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr>
              <td colSpan={5} className="empty-state">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                {t('billingLoading')}
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center">
                <p className="text-body text-destructive">
                  {errorMessageOr(error, t('billing.loadFailed'))}
                </p>
                <Button size="sm" variant="outline" className="mt-3" onClick={onRetry}>
                  {retryLabel}
                </Button>
              </td>
            </tr>
          ) : list.length === 0 ? (
            <tr>
              <td colSpan={5} className="empty-state">
                {t('billingNoData')}
              </td>
            </tr>
          ) : (
            list.map((inv) => (
              <tr key={inv.id} className="transition-colors hover:bg-muted/30">
                <td className={cn(tdCls, 'font-mono text-label')}>{inv.invoiceNo}</td>
                <td className={tdCls}>
                  {t(INVOICE_TYPE_KEY[inv.type] ?? 'billingInvoiceTypeValue.unknown')}
                </td>
                <td className={cn(tdCls, 'font-medium')}>
                  {currencyFmt.format(Number(inv.amount))}
                </td>
                <td className={tdCls}>
                  <StatusBadge status={inv.status} prefix="billingInvoiceStatus" t={t} />
                </td>
                <td className={cn(tdCls, 'text-muted-foreground')}>
                  {dateFmt.format(new Date(inv.appliedAt))}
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
