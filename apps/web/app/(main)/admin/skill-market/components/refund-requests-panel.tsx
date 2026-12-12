// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 技能市场交易后台（2026-11-28 立）。运营内部页面，文案走中文常量，不占多语言包。
// 后端：GET /api/admin/skills-market/purchases、POST .../:id/refund、
// GET /api/admin/skills-market/settlement、GET .../seller-accounts、
// GET .../settlement/payout-manifest（只读参考，不发起转账）。
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Inbox,
  List,
  Loader2,
  RotateCcw,
  Search,
  Undo2,
  Wallet,
  Users,
} from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { formatPrice } from '@ihui/shared/utils'
import type {
  AdminSkillRefundRequestItem,
  AdminSkillRefundRequestListResponse,
  AdminSkillRefundRequestReviewResponse,
  SkillMarketPurchaseAdminItem,
  SkillMarketPurchaseAdminListResponse,
  SkillMarketSettlementResponse,
  SkillPayoutManifestFlag,
  SkillPayoutManifestResponse,
  SkillPayoutManifestStatus,
  SkillPurchaseRefundResponse,
  SkillSellerAccountFlag,
  SkillSellerAccountsResponse,
} from '@ihui/shared/skills/market'
import { apiOrThrow, fetchRaw } from '@/lib/api'
import { ListPager } from '@/components/common'
import {
  REFUND_REQUEST_STATUS_LABEL,
  shortId,
} from '../skill-market-shared'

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

  if (isLoading) {
    return (
      <div className="rounded-xl border px-4 py-12 text-center text-muted-foreground">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        正在加载退款申请…
      </div>
    )
  }
  if (error) {
    return (
      <div className="rounded-xl border px-4 py-12 text-center text-destructive">
        {error.message}
      </div>
    )
  }
  if (!data || data.items.length === 0) {
    return (
      <div className="rounded-xl border px-4 py-12 text-center text-muted-foreground">
        <Inbox className="mx-auto mb-2 h-8 w-8 opacity-40" />
        当前筛选下没有退款申请
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-body">
        <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">申请时间</th>
            <th className="px-4 py-2.5 font-medium">技能 / 购买</th>
            <th className="px-4 py-2.5 font-medium">买家 / 卖家</th>
            <th className="px-4 py-2.5 font-medium">金额</th>
            <th className="px-4 py-2.5 font-medium">申请原因</th>
            <th className="px-4 py-2.5 font-medium">状态</th>
            <th className="px-4 py-2.5 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.id} className="transition-colors hover:bg-muted/30 even:bg-muted/20">
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                {dateFmt.format(new Date(item.createdAt))}
              </td>
              <td className="px-4 py-3">
                <div className="font-medium">{item.skillName}</div>
                <div className="font-mono text-label text-muted-foreground" title={item.purchaseId}>
                  {shortId(item.purchaseId)}
                </div>
              </td>
              <td className="px-4 py-3">
                <div>{item.buyerNickname ?? shortId(item.buyerUserId)}</div>
                <div className="text-label text-muted-foreground">
                  卖家：
                  {item.sellerNickname ??
                    (item.sellerUserId ? shortId(item.sellerUserId) : '平台自营')}
                </div>
              </td>
              <td className="whitespace-nowrap px-4 py-3 font-medium">
                {formatPrice(item.priceCents)}
              </td>
              <td className="max-w-64 px-4 py-3">
                <div className="text-label text-muted-foreground">{item.reason}</div>
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                <span
                  className={
                    item.status === 'pending'
                      ? 'rounded bg-amber-50 px-2 py-0.5 text-label text-amber-700'
                      : item.status === 'approved'
                        ? 'rounded bg-emerald-50 px-2 py-0.5 text-label text-emerald-700'
                        : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
                  }
                >
                  {REFUND_REQUEST_STATUS_LABEL[item.status] ?? item.status}
                </span>
                {item.reviewNote && (
                  <div className="mt-1 text-label text-muted-foreground">
                    审核：{item.reviewNote}
                  </div>
                )}
              </td>
              <td className="px-4 py-3 text-right">
                {item.status === 'pending' ? (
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
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
