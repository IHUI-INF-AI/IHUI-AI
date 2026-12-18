// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 技能市场交易后台（2026-11-28 立）。运营内部页面，文案走中文常量，不占多语言包。
// 后端：GET /api/admin/skills-market/purchases、POST .../:id/refund、
// GET /api/admin/skills-market/settlement、GET .../seller-accounts、
// GET .../settlement/payout-manifest（只读参考，不发起转账）。

import { Inbox } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { formatPrice } from '@ihui/shared/utils'
import {
  type AdminSkillRefundRequestItem,
  type AdminSkillRefundRequestListResponse,
} from '@ihui/shared/skills/market'

import { REFUND_REQUEST_STATUS_LABEL, shortId } from '../skill-market-shared'
import { DataTable, type Column } from '@/components/data/DataTable'

export function RefundRequestsPanel({
  data,
  isLoading,
  error,
  onReview,
}: {
  data?: AdminSkillRefundRequestListResponse
  isLoading: boolean
  error: Error | null
  onReview: (item: AdminSkillRefundRequestItem, action: 'approve' | 'reject') => void
}) {
  const dateFmt = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const columns: Column<AdminSkillRefundRequestItem>[] = [
    {
      key: 'createdAt',
      title: '申请时间',
      render: (item) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {dateFmt.format(new Date(item.createdAt))}
        </span>
      ),
    },
    {
      key: 'skillName',
      title: '技能 / 购买',
      render: (item) => (
        <>
          <div className="font-medium">{item.skillName}</div>
          <div className="font-mono text-label text-muted-foreground" title={item.purchaseId}>
            {shortId(item.purchaseId)}
          </div>
        </>
      ),
    },
    {
      key: 'buyer',
      title: '买家 / 卖家',
      render: (item) => (
        <>
          <div>{item.buyerNickname ?? shortId(item.buyerUserId)}</div>
          <div className="text-label text-muted-foreground">
            卖家：
            {item.sellerNickname ?? (item.sellerUserId ? shortId(item.sellerUserId) : '平台自营')}
          </div>
        </>
      ),
    },
    {
      key: 'priceCents',
      title: '金额',
      render: (item) => (
        <span className="whitespace-nowrap font-medium">{formatPrice(item.priceCents)}</span>
      ),
    },
    {
      key: 'reason',
      title: '申请原因',
      render: (item) => (
        <div className="max-w-64 text-label text-muted-foreground">{item.reason}</div>
      ),
    },
    {
      key: 'status',
      title: '状态',
      render: (item) => (
        <>
          <span
            className={
              'whitespace-nowrap ui-chip rounded-md px-2 py-0.5 text-label ' +
              (item.status === 'pending'
                ? 'bg-amber-50 text-amber-700'
                : item.status === 'approved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-muted text-muted-foreground')
            }
          >
            {REFUND_REQUEST_STATUS_LABEL[item.status] ?? item.status}
          </span>
          {item.reviewNote && (
            <div className="mt-1 text-label text-muted-foreground">审核：{item.reviewNote}</div>
          )}
        </>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (item) =>
        item.status === 'pending' ? (
          <div className="flex justify-end gap-1">
            <Button size="sm" onClick={() => onReview(item, 'approve')}>
              通过退款
            </Button>
            <Button variant="outline" size="sm" onClick={() => onReview(item, 'reject')}>
              拒绝
            </Button>
          </div>
        ) : (
          <span className="text-label text-muted-foreground">已处理</span>
        ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={data?.items ?? []}
      rowKey={(item) => item.id}
      loading={isLoading}
      errorState={error ? error.message : undefined}
      emptyState={
        <span className="inline-flex flex-col items-center gap-2">
          <Inbox className="h-6 w-6 opacity-40" />
          当前筛选下没有退款申请
        </span>
      }
    />
  )
}
