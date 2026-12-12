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
  shortId,
} from '../skill-market-shared'

export function SettlementPanel({
  data,
  isLoading,
  error,
}: {
  data?: SkillMarketSettlementResponse
  isLoading: boolean
  error: Error | null
}) {
  if (isLoading) {
    return (
      <div className="rounded-xl border px-4 py-12 text-center text-muted-foreground">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        正在汇总结算…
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
        <BarChart3 className="mx-auto mb-2 h-8 w-8 opacity-40" />
        暂无可结算的交易
      </div>
    )
  }

  const s = data.summary
  const cards = [
    {
      label: '净成交额',
      value: formatPrice(s.netGmvCents),
      detail: `累计成交 ${formatPrice(s.grossSalesCents)} · 退款 ${formatPrice(s.refundedGrossCents)}`,
    },
    {
      label: '作者净分成',
      value: formatPrice(s.authorNetCents),
      detail: `销售应得 ${formatPrice(s.authorShareEarnedCents)} · 已扣回 ${formatPrice(s.sellerClawbackCents)}`,
    },
    {
      label: '平台净收益',
      value: formatPrice(s.platformNetCents),
      detail: `销售留存 ${formatPrice(s.platformShareEarnedCents)} · 平台承担 ${formatPrice(s.platformBorneCents)}`,
    },
    {
      label: '交易 / 退款',
      value: `${s.paidCount} / ${s.refundedCount}`,
      detail: `在购作者分成 ${formatPrice(s.authorShareActiveCents)} · 在购平台留存 ${formatPrice(s.platformShareActiveCents)}`,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-title font-semibold">账期：{data.period.month ?? '全部账期'}</div>
        <div className="text-label text-muted-foreground">
          {data.period.month ? '按下单时间归期（Asia/Shanghai 自然月）' : '累计全部账期'}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border bg-card p-4">
            <div className="text-label uppercase text-muted-foreground">{card.label}</div>
            <div className="mt-1 text-title font-semibold tabular-nums">{card.value}</div>
            <div className="mt-1 text-label text-muted-foreground">{card.detail}</div>
          </div>
        ))}
      </div>

      {s.clawbackMissingCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-body text-amber-800">
          有 {s.clawbackMissingCount}{' '}
          笔历史退款未记录卖家扣回金额，平台承担额需按原始余额流水人工复核。
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">技能 / 卖家</th>
              <th className="px-4 py-2.5 font-medium">在购 / 退款</th>
              <th className="px-4 py-2.5 font-medium">净成交</th>
              <th className="px-4 py-2.5 font-medium">作者净分成</th>
              <th className="px-4 py-2.5 font-medium">退款冲正</th>
              <th className="px-4 py-2.5 font-medium">平台净收益</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr
                key={`${item.skillName}:${item.sellerUserId ?? 'platform'}`}
                className="transition-colors hover:bg-muted/30"
              >
                <td className="px-4 py-2.5">
                  <div className="font-medium">{item.skillName}</div>
                  <div className="text-label text-muted-foreground">
                    {item.sellerNickname ??
                      (item.sellerUserId ? shortId(item.sellerUserId) : '平台自营')}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                  {item.paidCount} / {item.refundedCount}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                  {formatPrice(item.netGmvCents)}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  {formatPrice(item.authorNetCents)}
                  <div className="text-label text-muted-foreground">
                    应得 {formatPrice(item.authorShareEarnedCents)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                  应冲 {formatPrice(item.authorShareOnRefundedCents)}
                  <div className="text-label">
                    实扣 {formatPrice(item.sellerClawbackCents)} · 平台担{' '}
                    {formatPrice(item.platformBorneCents)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                  {formatPrice(item.platformNetCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
