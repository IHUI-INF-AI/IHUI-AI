// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations, useLocale } from 'next-intl'
import { Star, Coins } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { PointsState } from './PointsState'
import { formatZhihui, formatZhihuiSigned } from './format'
import { TX_ICON } from './types'
import { createDateFmt } from './helpers'
import type { Transaction } from './types'

interface Props {
  isLoading: boolean
  error: unknown
  data: Transaction[] | undefined
}

export function PointsTransactionList({ isLoading, error, data }: Props) {
  const t = useTranslations('points')
  const locale = useLocale()
  const fmt = createDateFmt(locale)

  if (isLoading) return <PointsState kind="loading" text={t('loading')} />
  if (error) return <PointsState kind="error" text={toUserFriendlyMessage(error)} />
  if (!data || data.length === 0) return <PointsState kind="empty" icon={Coins} text={t('empty')} />

  return (
    <div className="space-y-2">
      <p className="px-1 text-label text-muted-foreground">{t('ledgerNote')}</p>
      <div className="overflow-hidden rounded-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="bg-muted/40 text-label text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left font-medium">{t('source')}</th>
                <th className="px-4 py-2 text-right font-medium">{t('amount')}</th>
                <th className="hidden px-4 py-2 text-right font-medium min-[640px]:table-cell">
                  {t('balance')}
                </th>
                <th className="hidden px-4 py-2 text-left font-medium min-[768px]:table-cell">
                  {t('description')}
                </th>
                <th className="px-4 py-2 text-right font-medium">{t('time')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((tx) => {
                const Icon = TX_ICON[tx.type] ?? Star
                const positive = tx.amount >= 0
                return (
                  <tr key={tx.id} className="transition-colors hover:bg-accent/50">
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <TruncatedText value={tx.source} className="max-w-[180px] font-medium" />
                      </div>
                    </td>
                    <td
                      className={cn(
                        'px-4 py-2 text-right font-medium tabular-nums',
                        positive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400',
                      )}
                    >
                      {formatZhihuiSigned(tx.amount)}
                    </td>
                    <td className="hidden px-4 py-2 text-right tabular-nums text-muted-foreground min-[640px]:table-cell">
                      {formatZhihui(tx.balanceAfter)}
                    </td>
                    <td className="hidden px-4 py-2 text-muted-foreground min-[768px]:table-cell">
                      {tx.description ?? '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right text-label tabular-nums text-muted-foreground">
                      {fmt(tx.createdAt)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
