// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Check, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { amountCls, badgeCls, fmtYuan, STATUS_LABEL } from './helpers'
import type { Withdrawal } from './types'

interface Props {
  items: Withdrawal[]
  isLoading: boolean
  reviewPending: boolean
  onReview: (id: string, action: 'approve' | 'reject') => void
  fmtDate: (v: string | null | undefined) => string
}

export function WithdrawalsTable({ items, isLoading, reviewPending, onReview, fmtDate }: Props) {
  const columns: Column<(typeof items)[number]>[] = [
    {
      key: 'c1',
      title: '用户',
      render: (it) => <>{it.userNickname ?? it.userId ?? '-'}</>,
    },
    {
      key: 'c2',
      title: '金额',
      align: 'right',
      render: (it) => <span className={amountCls(it.amount)}>{fmtYuan(it.amount)}</span>,
    },
    {
      key: 'c3',
      title: '收款账户',
      render: (it) => (
        <>
          {it.account}
          {it.accountType ? ` (${it.accountType})` : ''}
        </>
      ),
    },
    {
      key: 'c4',
      title: '状态',
      render: (it) => (
        <>
          <span className={cn('whitespace-nowrap', badgeCls(it.status))}>
            {STATUS_LABEL[it.status] ?? it.status}
          </span>
        </>
      ),
    },
    {
      key: 'c5',
      title: '申请时间',
      render: (it) => <>{fmtDate(it.createdAt)}</>,
    },
    {
      key: 'c6',
      title: '处理时间',
      render: (it) => <>{fmtDate(it.processedAt)}</>,
    },
    {
      key: 'c7',
      title: '操作',
      align: 'right',
      render: (it) => (
        <>
          {it.status === 'pending' ? (
            <div className="flex flex-nowrap justify-end gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={reviewPending}
                onClick={() => onReview(it.id, 'approve')}
                className="shrink-0 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                通过
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={reviewPending}
                onClick={() => onReview(it.id, 'reject')}
                className="shrink-0 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5 text-red-600" />
                拒绝
              </Button>
            </div>
          ) : (
            <span className="text-label text-muted-foreground">—</span>
          )}
        </>
      ),
    },
  ]

  return (
    <div className="overflow-hidden rounded-lg border border-line-container">
      <DataTable<(typeof items)[number]>
        columns={columns}
        data={items}
        rowKey={(it, index) => String(it.id ?? index)}
        loading={isLoading}
        emptyState={<>暂无提现申请</>}
        rowClassName="hover:bg-muted/30"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
