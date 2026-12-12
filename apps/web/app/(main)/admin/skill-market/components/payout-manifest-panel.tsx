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
  PAYOUT_STATUS_LABEL,
  PAYOUT_STATUS_CLASS,
  PAYOUT_FLAG_LABEL,
  shortId,
} from '../skill-market-shared'

export function PayoutManifestPanel({
  data,
  isLoading,
  error,
}: {
  data?: SkillPayoutManifestResponse
  isLoading: boolean
  error: Error | null
}) {
  if (isLoading) {
    return (
      <div className="rounded-lg border px-4 py-12 text-center text-muted-foreground">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        正在生成出款参考清单…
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
        <FileText className="mx-auto mb-2 h-8 w-8 opacity-40" />
        暂无可出款参考的卖家
      </div>
    )
  }

  const s = data.summary
  const cards = [
    {
      label: '本月卖家净分成',
      value: formatPrice(s.monthAuthorNetCents),
      detail: `${s.sellers} 个卖家，本月已提/在途 ${formatPrice(s.monthWithdrawnCents)}`,
    },
    {
      label: '参考出款上限',
      value: formatPrice(s.suggestedPayoutCents),
      detail: '先扣本月已提/在途，再看当前可提现',
    },
    {
      label: '可进入人工复核',
      value: String(s.readyCount),
      detail: `本月已提/无需再付 ${s.alreadyWithdrawnCount} 个`,
    },
    {
      label: '核查 / 暂不可提',
      value: `${s.needsReviewCount} / ${s.notWithdrawableCount}`,
      detail: '需先处理佣金缺口或余额不足',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-title font-semibold">账期：{data.period.month ?? '全部账期'}</div>
        <div className="text-label text-muted-foreground">
          交易按下单时间归期；可提现为当前账户快照
        </div>
      </div>

      <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-body text-sky-800">
        {data.disclaimer}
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

      {(s.needsReviewCount > 0 || s.notWithdrawableCount > 0) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-body text-amber-800">
          有 {s.needsReviewCount} 个卖家需先核查佣金/扣回，{s.notWithdrawableCount}{' '}
          个卖家当前无可提现余额；这些行不应直接进入打款。
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">卖家</th>
              <th className="px-4 py-2.5 font-medium">本月净分成</th>
              <th className="px-4 py-2.5 font-medium">本月已提 / 剩余</th>
              <th className="px-4 py-2.5 font-medium">当前可提现</th>
              <th className="px-4 py-2.5 font-medium">在途 / 已提</th>
              <th className="px-4 py-2.5 font-medium">参考上限</th>
              <th className="px-4 py-2.5 font-medium">状态 / 标记</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={item.sellerUserId} className="transition-colors hover:bg-muted/30">
                <td className="px-4 py-2.5">
                  <div className="font-medium">
                    {item.sellerNickname ?? shortId(item.sellerUserId)}
                  </div>
                  <div
                    className="font-mono text-label text-muted-foreground"
                    title={item.sellerUserId}
                  >
                    {shortId(item.sellerUserId)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <span
                    className={item.monthAuthorNetCents < 0 ? 'font-medium text-destructive' : ''}
                  >
                    {formatPrice(item.monthAuthorNetCents)}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <div className="text-muted-foreground">
                    {formatPrice(item.monthWithdrawnCents)}
                  </div>
                  <div className="text-label font-medium">
                    剩余 {formatPrice(item.remainingMonthNetCents)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  {formatPrice(item.withdrawableCents)}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                  在途 {formatPrice(item.pendingWithdrawalCents)} · 已提{' '}
                  {formatPrice(item.completedWithdrawalCents)}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums">
                  {formatPrice(item.suggestedPayoutCents)}
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded px-1.5 py-0.5 text-label ${PAYOUT_STATUS_CLASS[item.status]}`}
                  >
                    {PAYOUT_STATUS_LABEL[item.status]}
                  </span>
                  {item.flags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {item.flags.map((flag) => (
                        <span
                          key={flag}
                          className="rounded bg-amber-50 px-1.5 py-0.5 text-label text-amber-700"
                        >
                          {PAYOUT_FLAG_LABEL[flag]}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
