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

const PAGE_SIZE = 20

const STATUS_LABEL: Record<string, string> = {
  paid: '在购',
  refunded: '已退款',
}

const FLAG_LABEL: Record<SkillSellerAccountFlag, string> = {
  platform_borne: '平台承担',
  clawback_missing: '扣回未记录',
  negative_wallet: '余额为负',
  commission_mismatch: '佣金缺口',
}

const PAYOUT_STATUS_LABEL: Record<SkillPayoutManifestStatus, string> = {
  ready: '可进入人工复核',
  no_net: '本月无净额',
  not_withdrawable: '暂无可提现',
  already_withdrawn: '本月已提/无需再付',
  needs_review: '需先核查',
}

const PAYOUT_STATUS_CLASS: Record<SkillPayoutManifestStatus, string> = {
  ready: 'bg-emerald-50 text-emerald-700',
  no_net: 'bg-muted text-muted-foreground',
  not_withdrawable: 'bg-muted text-muted-foreground',
  already_withdrawn: 'bg-sky-50 text-sky-700',
  needs_review: 'bg-amber-50 text-amber-700',
}

const PAYOUT_FLAG_LABEL: Record<SkillPayoutManifestFlag, string> = {
  ...FLAG_LABEL,
  month_negative: '本月负净额',
  capped_by_withdrawable: '被可提现截断',
}

const REFUND_REQUEST_STATUS_LABEL: Record<string, string> = {
  pending: '待审核',
  approved: '已退款',
  rejected: '已拒绝',
  cancelled: '已撤回',
}

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id
}

function SettlementPanel({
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
                    实扣 {formatPrice(item.sellerClawbackCents)} · 平台担 {formatPrice(item.platformBorneCents)}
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

function RefundRequestsPanel({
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
            <tr key={item.id} className="border-t transition-colors hover:bg-muted/30">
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
              <td className="whitespace-nowrap px-4 py-3 font-medium">{formatPrice(item.priceCents)}</td>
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

function SellerAccountsPanel({
  data,
  isLoading,
  error,
}: {
  data?: SkillSellerAccountsResponse
  isLoading: boolean
  error: Error | null
}) {
  if (isLoading) {
    return (
      <div className="rounded-xl border px-4 py-12 text-center text-muted-foreground">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        正在核对卖家账户…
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
        <Users className="mx-auto mb-2 h-8 w-8 opacity-40" />
        暂无可对账的卖家
      </div>
    )
  }

  const s = data.summary
  const cards = [
    {
      label: '卖家账户',
      value: String(s.sellers),
      detail: `钱包余额合计 ${formatPrice(s.walletBalanceCents)}`,
    },
    {
      label: '平台已承担',
      value: formatPrice(s.platformBorneCents),
      detail: '退款时卖家余额不足，平台兜底的部分',
    },
    {
      label: '可提现合计',
      value: formatPrice(s.withdrawableCents),
      detail: '已扣除在途与已完成提现占用',
    },
    {
      label: '佣金缺口账户',
      value: String(s.mismatchCount),
      detail: '有效技能佣金与作者分成对不上',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-title font-semibold">账期：{data.period.month ?? '全部账期'}</div>
        <div className="text-label text-muted-foreground">
          交易按下单时间归期；余额、佣金、提现为当前快照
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

      {s.mismatchCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-body text-amber-800">
          有 {s.mismatchCount}{' '}
          个卖家的有效技能佣金与作者分成存在差额，可能是佣金流水缺失或退款未冲正，请先人工核查再打款。
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">卖家</th>
              <th className="px-4 py-2.5 font-medium">成交 / 退款</th>
              <th className="px-4 py-2.5 font-medium">作者净分成</th>
              <th className="px-4 py-2.5 font-medium">平台承担</th>
              <th className="px-4 py-2.5 font-medium">钱包 / 提现</th>
              <th className="px-4 py-2.5 font-medium">佣金核对</th>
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
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                  {item.paidCount} / {item.refundedCount}
                  <div className="text-label">净成交 {formatPrice(item.netGmvCents)}</div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <div className="font-medium">{formatPrice(item.authorNetCents)}</div>
                  <div className="text-label text-muted-foreground">
                    应得 {formatPrice(item.authorShareEarnedCents)} · 扣回 {formatPrice(item.sellerClawbackCents)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <div className={item.platformBorneCents > 0 ? 'font-medium text-amber-700' : ''}>
                    {formatPrice(item.platformBorneCents)}
                  </div>
                  <div className="text-label text-muted-foreground">
                    应冲 {formatPrice(item.authorShareOnRefundedCents)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <div className="font-medium">余额 {formatPrice(item.walletBalanceCents)}</div>
                  <div className="text-label text-muted-foreground">
                    可提 {formatPrice(item.withdrawableCents)} · 占用 {formatPrice(item.withdrawalOccupiedCents)}
                  </div>
                  <div className="text-label text-muted-foreground">
                    在途 {formatPrice(item.pendingWithdrawalCents)} · 已提{' '}
                    {formatPrice(item.completedWithdrawalCents)}
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="font-medium">
                    有效技能佣金 {formatPrice(item.skillActiveCommissionCents)}
                  </div>
                  <div className="text-label text-muted-foreground">
                    缺口 {formatPrice(item.commissionGapCents)} · 已冲正{' '}
                    {formatPrice(item.skillInvalidCommissionCents)}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {item.flags.length === 0 ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-label text-emerald-700">
                        已对上
                      </span>
                    ) : (
                      item.flags.map((flag) => (
                        <span
                          key={flag}
                          className="rounded bg-amber-50 px-1.5 py-0.5 text-label text-amber-700"
                        >
                          {FLAG_LABEL[flag]}
                        </span>
                      ))
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function PayoutManifestPanel({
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
                  <div className="text-muted-foreground">{formatPrice(item.monthWithdrawnCents)}</div>
                  <div className="text-label font-medium">
                    剩余 {formatPrice(item.remainingMonthNetCents)}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">{formatPrice(item.withdrawableCents)}</td>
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

export default function AdminSkillMarketPage() {
  const qc = useQueryClient()
  const [view, setView] = React.useState<
    'purchases' | 'settlement' | 'sellerAccounts' | 'payoutManifest' | 'refundRequests'
  >('purchases')
  const [month, setMonth] = React.useState('')
  const [exporting, setExporting] = React.useState(false)
  const [exportError, setExportError] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState<'all' | 'paid' | 'refunded'>('all')
  const [keywordInput, setKeywordInput] = React.useState('')
  const [keyword, setKeyword] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [requestStatus, setRequestStatus] = React.useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('pending')
  const [requestPage, setRequestPage] = React.useState(1)
  const [reviewTarget, setReviewTarget] = React.useState<AdminSkillRefundRequestItem | null>(null)
  const [reviewAction, setReviewAction] = React.useState<'approve' | 'reject'>('approve')
  const [reviewNote, setReviewNote] = React.useState('')
  const [reviewError, setReviewError] = React.useState<string | null>(null)
  const [target, setTarget] = React.useState<SkillMarketPurchaseAdminItem | null>(null)
  const [reason, setReason] = React.useState('')
  const [banner, setBanner] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'purchases', status, page, keyword],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      if (keyword) qs.set('keyword', keyword)
      return apiOrThrow<SkillMarketPurchaseAdminListResponse>(
        `/api/admin/skills-market/purchases?${qs.toString()}`,
      )
    },
  })

  const settlementQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'settlement', month],
    queryFn: () => {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      return apiOrThrow<SkillMarketSettlementResponse>(`/api/admin/skills-market/settlement${qs}`)
    },
    enabled: view === 'settlement',
  })

  const sellerAccountsQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'seller-accounts', month],
    queryFn: () => {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      return apiOrThrow<SkillSellerAccountsResponse>(
        `/api/admin/skills-market/seller-accounts${qs}`,
      )
    },
    enabled: view === 'sellerAccounts',
  })

  const payoutManifestQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'payout-manifest', month],
    queryFn: () => {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      return apiOrThrow<SkillPayoutManifestResponse>(
        `/api/admin/skills-market/settlement/payout-manifest${qs}`,
      )
    },
    enabled: view === 'payoutManifest',
  })

  const refundRequestsQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'refund-requests', requestStatus, requestPage],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(requestPage),
        pageSize: String(PAGE_SIZE),
      })
      if (requestStatus !== 'all') qs.set('status', requestStatus)
      return apiOrThrow<AdminSkillRefundRequestListResponse>(
        `/api/admin/skills-market/refund-requests?${qs.toString()}`,
      )
    },
    enabled: view === 'refundRequests',
  })

  const reviewMutation = useMutation({
    mutationFn: async (input: { id: string; action: 'approve' | 'reject'; note: string }) =>
      apiOrThrow<AdminSkillRefundRequestReviewResponse>(
        `/api/admin/skills-market/refund-requests/${input.id}/${input.action}`,
        {
          method: 'POST',
          body: JSON.stringify({ note: input.note.trim() || undefined }),
        },
      ),
    onSuccess: (result, input) => {
      setReviewTarget(null)
      setReviewNote('')
      setReviewError(null)
      setBanner(
        result.alreadyReviewed
          ? '该申请此前已处理，本次未重复执行。'
          : input.action === 'approve'
            ? `退款申请已通过：退回买家 ${formatPrice(result.refundedAmountCents)}，从卖家扣回 ${formatPrice(result.sellerClawbackCents)}。`
            : '退款申请已拒绝，未改动买家余额与购买状态。',
      )
      void qc.invalidateQueries({ queryKey: ['admin', 'skill-market'] })
      void qc.invalidateQueries({ queryKey: ['skills-market', 'my-purchases'] })
    },
    onError: (e: Error) => setReviewError(e.message),
  })

  const exportSettlement = async () => {
    setExporting(true)
    setExportError(null)
    try {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      const blob = await fetchRaw(`/api/admin/skills-market/settlement/export${qs}`)
      const filename = month
        ? `skill-market-settlement-${month}.csv`
        : `skill-market-settlement-all-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      link.click()
      URL.revokeObjectURL(objectUrl)
    } catch (err) {
      setExportError((err as Error).message || '结算单导出失败')
    } finally {
      setExporting(false)
    }
  }

  const exportPayoutManifest = async () => {
    setExporting(true)
    setExportError(null)
    try {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      const blob = await fetchRaw(`/api/admin/skills-market/settlement/payout-manifest/export${qs}`)
      const filename = month
        ? `skill-market-payout-manifest-${month}.csv`
        : `skill-market-payout-manifest-all-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      link.click()
      URL.revokeObjectURL(objectUrl)
    } catch (err) {
      setExportError((err as Error).message || '出款参考清单导出失败')
    } finally {
      setExporting(false)
    }
  }

  const refundMutation = useMutation({
    mutationFn: async (input: { id: string; reason: string }) =>
      apiOrThrow<SkillPurchaseRefundResponse>(
        `/api/admin/skills-market/purchases/${input.id}/refund`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: input.reason.trim() || undefined }),
        },
      ),
    onSuccess: (result) => {
      setTarget(null)
      setReason('')
      setError(null)
      setBanner(
        result.alreadyRefunded
          ? '该笔交易此前已退款，本次未重复退钱。'
          : `已退款 ${formatPrice(result.refundedAmountCents)}；从卖家扣回 ${formatPrice(result.sellerClawbackCents)}，买家余额 ${result.buyerBalanceAfter === null ? '未知' : formatPrice(result.buyerBalanceAfter)}。`,
      )
      void qc.invalidateQueries({ queryKey: ['admin', 'skill-market'] })
    },
    onError: (e: Error) => setError(e.message),
  })

  const total = listQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = listQuery.data?.items ?? []
  const requestTotal = refundRequestsQuery.data?.total ?? 0
  const requestTotalPages = Math.max(1, Math.ceil(requestTotal / PAGE_SIZE))
  const dateFmt = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  function submitSearch(e: React.FormEvent) {
    e.preventDefault()
    setKeyword(keywordInput.trim())
    setPage(1)
  }

  function openRefund(item: SkillMarketPurchaseAdminItem) {
    setTarget(item)
    setReason('')
    setError(null)
    setBanner(null)
  }

  return (
    <div className="space-y-4 px-4 py-6">
      <div>
        <h1 className="text-display font-bold tracking-tight">技能市场交易</h1>
        <p className="mt-1 text-body text-muted-foreground">
          查看单次买断流水、作者分成与退款状态；退款会回收买家的安装资格。
        </p>
      </div>

      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-body text-emerald-800">
          {banner}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <Button
          variant={view === 'purchases' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('purchases')}
        >
          <List className="mr-1 h-4 w-4" />
          交易流水
        </Button>
        <Button
          variant={view === 'settlement' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('settlement')}
        >
          <BarChart3 className="mr-1 h-4 w-4" />
          结算汇总
        </Button>
        <Button
          variant={view === 'sellerAccounts' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('sellerAccounts')}
        >
          <Wallet className="mr-1 h-4 w-4" />
          卖家账户
        </Button>
        <Button
          variant={view === 'payoutManifest' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('payoutManifest')}
        >
          <FileText className="mr-1 h-4 w-4" />
          出款参考
        </Button>
        <Button
          variant={view === 'refundRequests' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('refundRequests')}
        >
          <Inbox className="mr-1 h-4 w-4" />
          退款申请
        </Button>
      </div>

      {(view === 'settlement' || view === 'sellerAccounts' || view === 'payoutManifest') && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-body text-muted-foreground" htmlFor="settlement-month">
            账期
          </label>
          <input
            id="settlement-month"
            type="month"
            className="h-9 rounded-md border bg-background px-3 text-body"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value)
              setExportError(null)
            }}
          />
          {month && (
            <Button variant="outline" size="sm" onClick={() => setMonth('')}>
              全部账期
            </Button>
          )}
          {view === 'settlement' && (
            <Button size="sm" onClick={() => void exportSettlement()} disabled={exporting}>
              {exporting ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1 h-4 w-4" />
              )}
              导出 CSV
            </Button>
          )}
          {view === 'payoutManifest' && (
            <Button size="sm" onClick={() => void exportPayoutManifest()} disabled={exporting}>
              {exporting ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1 h-4 w-4" />
              )}
              导出参考清单
            </Button>
          )}
          {exportError && <span className="text-body text-destructive">{exportError}</span>}
          <span className="text-label text-muted-foreground">
            {month ? '按下单时间归期' : '全部账期'}
          </span>
        </div>
      )}

      {view === 'settlement' ? (
        <SettlementPanel
          data={settlementQuery.data}
          isLoading={settlementQuery.isLoading}
          error={settlementQuery.error as Error | null}
        />
      ) : view === 'sellerAccounts' ? (
        <SellerAccountsPanel
          data={sellerAccountsQuery.data}
          isLoading={sellerAccountsQuery.isLoading}
          error={sellerAccountsQuery.error as Error | null}
        />
      ) : view === 'payoutManifest' ? (
        <PayoutManifestPanel
          data={payoutManifestQuery.data}
          isLoading={payoutManifestQuery.isLoading}
          error={payoutManifestQuery.error as Error | null}
        />
      ) : view === 'refundRequests' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-9 rounded-md border bg-background px-3 text-body"
              value={requestStatus}
              onChange={(e) => {
                setRequestStatus(e.target.value as 'all' | 'pending' | 'approved' | 'rejected')
                setRequestPage(1)
              }}
            >
              <option value="all">全部状态</option>
              <option value="pending">待审核</option>
              <option value="approved">已退款</option>
              <option value="rejected">已拒绝</option>
            </select>
            <span className="text-body text-muted-foreground">共 {requestTotal} 条</span>
          </div>

          <RefundRequestsPanel
            data={refundRequestsQuery.data}
            isLoading={refundRequestsQuery.isLoading}
            error={refundRequestsQuery.error as Error | null}
            onReview={(item, action) => {
              setReviewTarget(item)
              setReviewAction(action)
              setReviewNote('')
              setReviewError(null)
              setBanner(null)
            }}
          />

          <div className="flex items-center justify-between">
            <span className="text-body text-muted-foreground">
              第 {requestPage} / {requestTotalPages} 页
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={requestPage <= 1}
                onClick={() => setRequestPage(Math.max(1, requestPage - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={requestPage >= requestTotalPages}
                onClick={() => setRequestPage(requestPage + 1)}
              >
                下一页
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-9 rounded-md border bg-background px-3 text-body"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as 'all' | 'paid' | 'refunded')
                setPage(1)
              }}
            >
              <option value="all">全部状态</option>
              <option value="paid">在购</option>
              <option value="refunded">已退款</option>
            </select>
            <form className="flex items-center gap-2" onSubmit={submitSearch}>
              <input
                className="h-9 w-64 rounded-md border bg-background px-3 text-body"
                placeholder="购买 ID / 技能名 / 买家 / 卖家"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
              />
              <Button type="submit" variant="outline" size="sm">
                <Search className="mr-1 h-4 w-4" />
                搜索
              </Button>
            </form>
            <span className="text-body text-muted-foreground">共 {total} 笔</span>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-body">
              <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">时间</th>
                  <th className="px-4 py-2.5 font-medium">技能</th>
                  <th className="px-4 py-2.5 font-medium">买家 / 卖家</th>
                  <th className="px-4 py-2.5 font-medium">金额</th>
                  <th className="px-4 py-2.5 font-medium">分成</th>
                  <th className="px-4 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {listQuery.isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                      加载中…
                    </td>
                  </tr>
                ) : listQuery.error ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-destructive">
                      {(listQuery.error as Error).message}
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      <RotateCcw className="mx-auto mb-2 h-8 w-8 opacity-40" />
                      暂无交易记录
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-muted/30">
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {dateFmt.format(new Date(item.createdAt))}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{item.skillName}</div>
                        <div className="font-mono text-label text-muted-foreground" title={item.id}>
                          {shortId(item.id)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div>{item.buyerNickname ?? shortId(item.buyerUserId)}</div>
                        <div className="text-label text-muted-foreground">
                          卖家：
                          {item.sellerNickname ??
                            (item.sellerUserId ? shortId(item.sellerUserId) : '平台自营')}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                        {formatPrice(item.priceCents)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        作者 {formatPrice(item.authorShareCents)} / 平台 {formatPrice(item.platformShareCents)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div>{STATUS_LABEL[item.status] ?? item.status}</div>
                        {item.status === 'refunded' && item.refundedAt && (
                          <div className="text-label text-muted-foreground">
                            退 {formatPrice(item.refundAmountCents)} · 扣回{' '}
                            {item.sellerClawbackCents === null
                              ? '未记录'
                              : formatPrice(item.sellerClawbackCents)}{' '}
                            · {dateFmt.format(new Date(item.refundedAt))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {item.status === 'paid' ? (
                          <Button variant="outline" size="sm" onClick={() => openRefund(item)}>
                            <Undo2 className="mr-1 h-4 w-4" />
                            退款
                          </Button>
                        ) : (
                          <span className="text-label text-muted-foreground">已退款</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-body text-muted-foreground">
              第 {page} / {totalPages} 页
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(Math.max(1, page - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                下一页
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      {target && (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border bg-background p-5 shadow-elevation-xl">
            <h2 className="text-title font-semibold">确认退款</h2>
            <p className="mt-2 text-body text-muted-foreground">
              技能「{target.skillName}」将全额退回 {formatPrice(target.priceCents)}；卖家已到账的{' '}
              {formatPrice(target.authorShareCents)} 会尽量扣回，余额不足部分由平台承担。
            </p>
            <p className="mt-2 text-label text-muted-foreground">
              买家 {target.buyerNickname ?? shortId(target.buyerUserId)} · 购买 {shortId(target.id)}
            </p>
            <textarea
              className="mt-3 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-body"
              placeholder="退款原因（可选，最多 255 字）"
              maxLength={255}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            {error && <p className="mt-2 text-body text-destructive">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={refundMutation.isPending}
                onClick={() => {
                  setTarget(null)
                  setError(null)
                }}
              >
                取消
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={refundMutation.isPending}
                onClick={() => refundMutation.mutate({ id: target.id, reason })}
              >
                {refundMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                确认退款
              </Button>
            </div>
          </div>
        </div>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border bg-background p-5 shadow-elevation-xl">
            <h2 className="text-title font-semibold">
              {reviewAction === 'approve' ? '通过退款申请' : '拒绝退款申请'}
            </h2>
            <p className="mt-2 text-body text-muted-foreground">
              {reviewAction === 'approve'
                ? `批准后立即退回买家 ${formatPrice(reviewTarget.priceCents)}；卖家已到账分成会尽量扣回，余额不足部分由平台承担。`
                : '拒绝只改申请状态，不改买家余额与购买状态。'}
            </p>
            <p className="mt-2 text-label text-muted-foreground">
              技能「{reviewTarget.skillName}」· 买家{' '}
              {reviewTarget.buyerNickname ?? shortId(reviewTarget.buyerUserId)} · 申请{' '}
              {shortId(reviewTarget.id)}
            </p>
            <div className="mt-2 rounded-md bg-muted/40 px-3 py-2 text-label text-muted-foreground">
              申请原因：{reviewTarget.reason}
            </div>
            <textarea
              className="mt-3 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-body"
              placeholder="审核说明（可选，最多 500 字，会展示给买家）"
              maxLength={500}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
            {reviewError && <p className="mt-2 text-body text-destructive">{reviewError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={reviewMutation.isPending}
                onClick={() => {
                  setReviewTarget(null)
                  setReviewError(null)
                }}
              >
                取消
              </Button>
              <Button
                variant={reviewAction === 'approve' ? 'destructive' : 'outline'}
                size="sm"
                disabled={reviewMutation.isPending}
                onClick={() =>
                  reviewMutation.mutate({
                    id: reviewTarget.id,
                    action: reviewAction,
                    note: reviewNote,
                  })
                }
              >
                {reviewMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                {reviewAction === 'approve' ? '确认退款' : '确认拒绝'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
