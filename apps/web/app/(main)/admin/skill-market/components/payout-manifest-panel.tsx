// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 技能市场交易后台（2026-11-28 立）。运营内部页面，文案走中文常量，不占多语言包。

import { FileText } from 'lucide-react'
import { Empty } from '@/components/common/Empty'

import { formatPrice } from '@ihui/shared/utils'
import { type SkillPayoutManifestResponse } from '@ihui/shared/skills/market'

import {
  PAYOUT_STATUS_LABEL,
  PAYOUT_STATUS_CLASS,
  PAYOUT_FLAG_LABEL,
  shortId,
} from '../skill-market-shared'
import { DataTable, type Column } from '@/components/data/DataTable'

type ManifestItem = SkillPayoutManifestResponse['items'][number]

export function PayoutManifestPanel({
  data,
  isLoading,
  error,
}: {
  data?: SkillPayoutManifestResponse
  isLoading: boolean
  error: Error | null
}) {
  const s = data?.summary
  const cards = s
    ? [
        {
          label: '本月卖家净分成',
          value: formatPrice(s.monthAuthorNetCents),
          detail: s.sellers + ' 个卖家，本月已提/在途 ' + formatPrice(s.monthWithdrawnCents),
        },
        {
          label: '参考出款上限',
          value: formatPrice(s.suggestedPayoutCents),
          detail: '先扣本月已提/在途，再看当前可提现',
        },
        {
          label: '可进入人工复核',
          value: String(s.readyCount),
          detail: '本月已提/无需再付 ' + s.alreadyWithdrawnCount + ' 个',
        },
        {
          label: '核查 / 暂不可提',
          value: s.needsReviewCount + ' / ' + s.notWithdrawableCount,
          detail: '需先处理佣金缺口或余额不足',
        },
      ]
    : []

  const columns: Column<ManifestItem>[] = [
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
      key: 'monthAuthorNetCents',
      title: '本月净分成',
      render: (item) => (
        <span
          className={
            'whitespace-nowrap ' +
            (item.monthAuthorNetCents < 0 ? 'font-medium text-destructive' : '')
          }
        >
          {formatPrice(item.monthAuthorNetCents)}
        </span>
      ),
    },
    {
      key: 'monthWithdrawnCents',
      title: '本月已提 / 剩余',
      render: (item) => (
        <span className="whitespace-nowrap">
          <span className="block text-muted-foreground">
            {formatPrice(item.monthWithdrawnCents)}
          </span>
          <span className="block text-label font-medium">
            剩余 {formatPrice(item.remainingMonthNetCents)}
          </span>
        </span>
      ),
    },
    {
      key: 'withdrawableCents',
      title: '当前可提现',
      render: (item) => (
        <span className="whitespace-nowrap">{formatPrice(item.withdrawableCents)}</span>
      ),
    },
    {
      key: 'withdrawals',
      title: '在途 / 已提',
      render: (item) => (
        <span className="whitespace-nowrap text-muted-foreground">
          在途 {formatPrice(item.pendingWithdrawalCents)} · 已提{' '}
          {formatPrice(item.completedWithdrawalCents)}
        </span>
      ),
    },
    {
      key: 'suggestedPayoutCents',
      title: '参考上限',
      render: (item) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatPrice(item.suggestedPayoutCents)}
        </span>
      ),
    },
    {
      key: 'status',
      title: '状态 / 标记',
      render: (item) => (
        <>
          <span
            className={
              'ui-chip rounded-md px-1.5 py-0.5 text-label ' + PAYOUT_STATUS_CLASS[item.status]
            }
          >
            {PAYOUT_STATUS_LABEL[item.status]}
          </span>
          {item.flags.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-1">
              {item.flags.map((flag) => (
                <span
                  key={flag}
                  className="rounded bg-amber-50 px-1.5 py-0.5 text-label text-amber-700"
                >
                  {PAYOUT_FLAG_LABEL[flag]}
                </span>
              ))}
            </span>
          )}
        </>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-title font-semibold">账期：{data?.period.month ?? '全部账期'}</div>
        <div className="text-label text-muted-foreground">
          交易按下单时间归期；可提现为当前账户快照
        </div>
      </div>

      {data && (
        <div className="rounded-lg border border-stroke-info bg-sky-50 px-4 py-3 text-body text-sky-800">
          {data.disclaimer}
        </div>
      )}

      {s && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-lg border border-stroke-default bg-card p-4">
              <div className="text-label uppercase text-muted-foreground">{card.label}</div>
              <div className="mt-1 text-title font-semibold tabular-nums">{card.value}</div>
              <div className="mt-1 text-label text-muted-foreground">{card.detail}</div>
            </div>
          ))}
        </div>
      )}

      {s && (s.needsReviewCount > 0 || s.notWithdrawableCount > 0) && (
        <div className="rounded-lg border border-stroke-warning bg-amber-50 px-4 py-3 text-body text-amber-800">
          有 {s.needsReviewCount} 个卖家需先核查佣金/扣回，{s.notWithdrawableCount}{' '}
          个卖家当前无可提现余额；这些行不应直接进入打款。
        </div>
      )}

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        rowKey={(item) => item.sellerUserId}
        loading={isLoading}
        errorState={error ? error.message : undefined}
        emptyState={<Empty variant="bare" icon={FileText} title="暂无可出款参考的卖家" />}
      />
    </div>
  )
}
