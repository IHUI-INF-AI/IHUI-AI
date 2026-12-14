// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 技能市场交易后台（2026-11-28 立）。运营内部页面，文案走中文常量，不占多语言包。
// 后端：GET /api/admin/skills-market/purchases、POST .../:id/refund、
// GET /api/admin/skills-market/settlement、GET .../seller-accounts、
// GET .../settlement/payout-manifest（只读参考，不发起转账）。

import { BarChart3 } from 'lucide-react'

import { formatPrice } from '@ihui/shared/utils'
import { type SkillMarketSettlementResponse } from '@ihui/shared/skills/market'

import { shortId } from '../skill-market-shared'
import { DataTable, type Column } from '@/components/data/DataTable'

type SettleItem = SkillMarketSettlementResponse['items'][number]

export function SettlementPanel({
  data,
  isLoading,
  error,
}: {
  data?: SkillMarketSettlementResponse
  isLoading: boolean
  error: Error | null
}) {
  const s = data?.summary
  const cards = s
    ? [
        {
          label: '净成交额',
          value: formatPrice(s.netGmvCents),
          detail:
            '累计成交 ' +
            formatPrice(s.grossSalesCents) +
            ' · 退款 ' +
            formatPrice(s.refundedGrossCents),
        },
        {
          label: '作者净分成',
          value: formatPrice(s.authorNetCents),
          detail:
            '销售应得 ' +
            formatPrice(s.authorShareEarnedCents) +
            ' · 已扣回 ' +
            formatPrice(s.sellerClawbackCents),
        },
        {
          label: '平台净收益',
          value: formatPrice(s.platformNetCents),
          detail:
            '销售留存 ' +
            formatPrice(s.platformShareEarnedCents) +
            ' · 平台承担 ' +
            formatPrice(s.platformBorneCents),
        },
        {
          label: '交易 / 退款',
          value: s.paidCount + ' / ' + s.refundedCount,
          detail:
            '在购作者分成 ' +
            formatPrice(s.authorShareActiveCents) +
            ' · 在购平台留存 ' +
            formatPrice(s.platformShareActiveCents),
        },
      ]
    : []

  const columns: Column<SettleItem>[] = [
    {
      key: 'skillName',
      title: '技能 / 卖家',
      render: (item) => (
        <>
          <div className="font-medium">{item.skillName}</div>
          <div className="text-label text-muted-foreground">
            {item.sellerNickname ?? (item.sellerUserId ? shortId(item.sellerUserId) : '平台自营')}
          </div>
        </>
      ),
    },
    {
      key: 'counts',
      title: '在购 / 退款',
      render: (item) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {item.paidCount} / {item.refundedCount}
        </span>
      ),
    },
    {
      key: 'netGmvCents',
      title: '净成交',
      render: (item) => (
        <span className="whitespace-nowrap font-medium">{formatPrice(item.netGmvCents)}</span>
      ),
    },
    {
      key: 'authorNetCents',
      title: '作者净分成',
      render: (item) => (
        <span className="whitespace-nowrap">
          {formatPrice(item.authorNetCents)}
          <span className="block text-label text-muted-foreground">
            应得 {formatPrice(item.authorShareEarnedCents)}
          </span>
        </span>
      ),
    },
    {
      key: 'clawback',
      title: '退款冲正',
      render: (item) => (
        <span className="whitespace-nowrap text-muted-foreground">
          应冲 {formatPrice(item.authorShareOnRefundedCents)}
          <span className="block text-label">
            实扣 {formatPrice(item.sellerClawbackCents)} · 平台担{' '}
            {formatPrice(item.platformBorneCents)}
          </span>
        </span>
      ),
    },
    {
      key: 'platformNetCents',
      title: '平台净收益',
      render: (item) => (
        <span className="whitespace-nowrap font-medium">{formatPrice(item.platformNetCents)}</span>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-title font-semibold">账期：{data?.period.month ?? '全部账期'}</div>
        <div className="text-label text-muted-foreground">
          {data?.period.month ? '按下单时间归期（Asia/Shanghai 自然月）' : '累计全部账期'}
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

      {s && s.clawbackMissingCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-body text-amber-800">
          有 {s.clawbackMissingCount}{' '}
          笔历史退款未记录卖家扣回金额，平台承担额需按原始余额流水人工复核。
        </div>
      )}

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        rowKey={(item) => item.skillName + ':' + (item.sellerUserId ?? 'platform')}
        loading={isLoading}
        errorState={error ? error.message : undefined}
        emptyState={
          <span className="inline-flex flex-col items-center gap-2">
            <BarChart3 className="h-6 w-6 opacity-40" />
            暂无可结算的交易
          </span>
        }
      />
    </div>
  )
}
