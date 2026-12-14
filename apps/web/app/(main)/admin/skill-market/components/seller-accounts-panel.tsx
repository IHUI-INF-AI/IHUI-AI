// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 技能市场交易后台（2026-11-28 立）。运营内部页面，文案走中文常量，不占多语言包。

import { Users } from 'lucide-react'

import { formatPrice } from '@ihui/shared/utils'
import { type SkillSellerAccountsResponse } from '@ihui/shared/skills/market'

import { FLAG_LABEL, shortId } from '../skill-market-shared'
import { DataTable, type Column } from '@/components/data/DataTable'

type SellerItem = SkillSellerAccountsResponse['items'][number]

export function SellerAccountsPanel({
  data,
  isLoading,
  error,
}: {
  data?: SkillSellerAccountsResponse
  isLoading: boolean
  error: Error | null
}) {
  const s = data?.summary
  const cards = s
    ? [
        {
          label: '卖家账户',
          value: String(s.sellers),
          detail: '钱包余额合计 ' + formatPrice(s.walletBalanceCents),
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
    : []

  const columns: Column<SellerItem>[] = [
    {
      key: 'seller',
      title: '卖家',
      render: (item) => (
        <>
          <div className="font-medium">{item.sellerNickname ?? shortId(item.sellerUserId)}</div>
          <div className="font-mono text-label text-muted-foreground" title={item.sellerUserId}>
            {shortId(item.sellerUserId)}
          </div>
        </>
      ),
    },
    {
      key: 'counts',
      title: '成交 / 退款',
      render: (item) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {item.paidCount} / {item.refundedCount}
          <span className="block text-label">净成交 {formatPrice(item.netGmvCents)}</span>
        </span>
      ),
    },
    {
      key: 'authorNetCents',
      title: '作者净分成',
      render: (item) => (
        <span className="whitespace-nowrap">
          <span className="block font-medium">{formatPrice(item.authorNetCents)}</span>
          <span className="block text-label text-muted-foreground">
            应得 {formatPrice(item.authorShareEarnedCents)} · 扣回{' '}
            {formatPrice(item.sellerClawbackCents)}
          </span>
        </span>
      ),
    },
    {
      key: 'platformBorneCents',
      title: '平台承担',
      render: (item) => (
        <span className="whitespace-nowrap">
          <span
            className={item.platformBorneCents > 0 ? 'block font-medium text-amber-700' : 'block'}
          >
            {formatPrice(item.platformBorneCents)}
          </span>
          <span className="block text-label text-muted-foreground">
            应冲 {formatPrice(item.authorShareOnRefundedCents)}
          </span>
        </span>
      ),
    },
    {
      key: 'wallet',
      title: '钱包 / 提现',
      render: (item) => (
        <span className="whitespace-nowrap">
          <span className="block font-medium">余额 {formatPrice(item.walletBalanceCents)}</span>
          <span className="block text-label text-muted-foreground">
            可提 {formatPrice(item.withdrawableCents)} · 占用{' '}
            {formatPrice(item.withdrawalOccupiedCents)}
          </span>
          <span className="block text-label text-muted-foreground">
            在途 {formatPrice(item.pendingWithdrawalCents)} · 已提{' '}
            {formatPrice(item.completedWithdrawalCents)}
          </span>
        </span>
      ),
    },
    {
      key: 'commission',
      title: '佣金核对',
      render: (item) => (
        <>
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
        </>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-title font-semibold">账期：{data?.period.month ?? '全部账期'}</div>
        <div className="text-label text-muted-foreground">
          交易按下单时间归期；余额、佣金、提现为当前快照
        </div>
      </div>

      {s && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-lg border bg-card p-4">
              <div className="text-label uppercase text-muted-foreground">{card.label}</div>
              <div className="mt-1 text-title font-semibold tabular-nums">{card.value}</div>
              <div className="mt-1 text-label text-muted-foreground">{card.detail}</div>
            </div>
          ))}
        </div>
      )}

      {s && s.mismatchCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-body text-amber-800">
          有 {s.mismatchCount}{' '}
          个卖家的有效技能佣金与作者分成存在差额，可能是佣金流水缺失或退款未冲正，请先人工核查再打款。
        </div>
      )}

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        rowKey={(item) => item.sellerUserId}
        loading={isLoading}
        errorState={error ? error.message : undefined}
        emptyState={
          <span className="inline-flex flex-col items-center gap-2">
            <Users className="h-6 w-6 opacity-40" />
            暂无可对账的卖家
          </span>
        }
      />
    </div>
  )
}
