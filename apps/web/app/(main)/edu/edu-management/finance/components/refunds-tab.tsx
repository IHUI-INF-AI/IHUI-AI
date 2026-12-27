// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { CheckCircle2, Plus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

import { paymentMethodLabelKey } from '../constants'

interface RefundRow {
  id: string
  studentName: string
  className: string
  amount: number
  refundDate: string
  refundMethod: string
  reason: string
  status: string
}

const REFUND_STATUS_KEYS = new Map<string, string>([
  ['pending', 'statusPending'],
  ['approved', 'statusApproved'],
  ['rejected', 'statusRejected'],
  ['completed', 'statusCompleted'],
  ['cancelled', 'statusCancelled'],
])

const REFUND_STATUS_COLOR_MAP = new Map<string, string>([
  ['pending', 'bg-yellow-500'],
  ['approved', 'bg-green-500'],
  ['rejected', 'bg-red-500'],
  ['completed', 'bg-blue-500'],
  ['cancelled', 'bg-gray-500'],
])

/** 退费记录页签（2026-12-11 从财务页拆出）：只渲染列表，申请与审批回页面开弹窗。 */
export function RefundsTab({
  refunds,
  isLoading,
  isError,
  onApply,
  onApprove,
}: {
  refunds: RefundRow[]
  isLoading: boolean
  isError: boolean
  onApply: () => void
  onApprove: (refund: RefundRow) => void
}) {
  const t = useTranslations('eduFinance')
  const locale = useLocale()
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <Button size="sm" onClick={onApply}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t('applyRefund')}
          </Button>
          {isLoading && (
            <div className="ml-auto flex items-center text-label text-muted-foreground">
              <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
              {t('loading')}
            </div>
          )}
        </CardContent>
      </Card>

      {isError ? (
        <ErrorState message={t('refundLoadFailed')} dense />
      ) : isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loadingRefunds')}
          </CardContent>
        </Card>
      ) : refunds.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-body text-muted-foreground">
            {t('noRefunds')}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">{t('student')}</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">{t('classLabel')}</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">{t('amount')}</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colRefundDate')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colRefundMethod')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">{t('colReason')}</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">{t('status')}</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">{t('colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-label font-medium">{r.studentName}</td>
                      <td className="px-4 py-3 text-label">{r.className}</td>
                      <td className="px-4 py-3 text-label font-medium">
                        {r.amount.toLocaleString(locale)}
                      </td>
                      <td className="px-4 py-3 text-label">{r.refundDate}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {paymentMethodLabelKey(r.refundMethod)
                          ? t(paymentMethodLabelKey(r.refundMethod)!)
                          : r.refundMethod}
                      </td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        <TruncatedText value={r.reason} className="max-w-[120px]" />
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            'text-size-badge text-white',
                            REFUND_STATUS_COLOR_MAP.get(r.status) ?? 'bg-gray-500',
                          )}
                        >
                          {REFUND_STATUS_KEYS.get(r.status) ? t(REFUND_STATUS_KEYS.get(r.status)!) : r.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.status === 'pending' && (
                          <Button
                            variant="outline"
                            size="xs"
                            className="text-label"
                            onClick={() => onApprove(r)}
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            {t('approveAction')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
