// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { RotateCcw, Check, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { REFUND_STATUS_CFG, REFUND_TYPE_KEY, STATUS_KEY } from './helpers'
import type { EduRefund } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface RefundTableProps {
  refunds: EduRefund[]
  isLoading: boolean
  error: Error | null
  dateFmt: Intl.DateTimeFormat
  currencyFmt: Intl.NumberFormat
  onAudit: (r: EduRefund) => void
  onReject: (r: EduRefund) => void
}

export function RefundTable({
  refunds,
  isLoading,
  error,
  dateFmt,
  currencyFmt,
  onAudit,
  onReject,
}: RefundTableProps) {
  const t = useTranslations('admin.refund')
  const columns: Column<EduRefund>[] = [
    {
      key: 'orderNo',
      title: t('orderNo'),
      render: (r) => (
        <Link href={'/admin/refund/' + r.id} className="font-mono text-label hover:underline">
          {r.orderNo}
        </Link>
      ),
    },
    {
      key: 'refundAmount',
      title: t('refundAmount'),
      render: (r) => (
        <span className="font-medium">{currencyFmt.format(Number(r.refundAmount))}</span>
      ),
    },
    {
      key: 'refundType',
      title: t('refundType'),
      render: (r) => (
        <span className="text-muted-foreground">
          {t(REFUND_TYPE_KEY[r.refundType] ?? 'refundType_unknown')}
        </span>
      ),
    },
    {
      key: 'reason',
      title: t('reason'),
      render: (r) => <span className="break-words text-muted-foreground">{r.reason ?? '-'}</span>,
    },
    {
      key: 'status',
      title: t('status'),
      render: (r) => {
        const sc = REFUND_STATUS_CFG[r.status]
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                sc.cls,
              ),
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', sc.dot)} />
            {t(STATUS_KEY[r.status] ?? 'status_unknown')}
          </Badge>
        )
      },
    },
    {
      key: 'applyTime',
      title: t('applyTime'),
      render: (r) => (
        <span className="text-muted-foreground">
          {r.applyTime ? dateFmt.format(new Date(r.applyTime)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          {r.status === 'pending' && (
            <>
              <Button size="sm" variant="outline" onClick={() => onAudit(r)}>
                <Check className="mr-1 h-3.5 w-3.5" />
                {t('approve')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onReject(r)}>
                <X className="mr-1 h-3.5 w-3.5" />
                {t('reject')}
              </Button>
            </>
          )}
          <Link href={'/admin/refund/' + r.id}>
            <Button size="sm" variant="ghost">
              {t('view')}
            </Button>
          </Link>
        </div>
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={refunds}
      rowKey={(r) => r.id}
      loading={isLoading}
      errorState={error ? toUserFriendlyMessage(error) : undefined}
      emptyState={
        <span className="inline-flex flex-col items-center gap-2">
          <RotateCcw className="h-6 w-6 opacity-40" />
          {t('noData')}
        </span>
      }
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
