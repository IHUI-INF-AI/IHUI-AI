// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { Loading, Button, Input } from '@ihui/ui-react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, CalendarDays, Receipt, Undo2, Wallet } from 'lucide-react'

import type { SkillEarningsResponse } from '@ihui/shared/skills/market'
import { Badge } from '@/components/data'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { fetchMySkillSettlement, fetchSkillEarnings } from '@/lib/skills-market-api'
import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatPrice, toFriendlyOr } from '@ihui/shared/utils'
import { moneyNumberFormatMoney, moneyNumberFormatMoneyCount } from '@ihui/shared/ui'
import { createDateFormatter } from '@/lib/date-format'

/** 技能收益页沿用原无货币符号口径（金额卡只展示数值，单位由页面语义承接）。 */
const formatEarningsValue = (cents: number | undefined) =>
  moneyNumberFormatMoney(cents, { currency: false })
const formatEarningsCount = (cents: number) =>
  moneyNumberFormatMoneyCount(cents, { currency: false })

function shanghaiMonth(): string {
  return createDateFormatter('en-CA', 'yearMonth', { timeZone: 'Asia/Shanghai' }).format(new Date())
}

export default function SkillEarningsPage() {
  const t = useTranslations('skillMarket')
  const tWallet = useTranslations('wallet')
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [settlementMonth, setSettlementMonth] = React.useState(shanghaiMonth)

  const query = useQuery({
    queryKey: ['skills-market', 'earnings'],
    queryFn: () => fetchSkillEarnings(),
    enabled: allow,
  })

  const settlementQuery = useQuery({
    queryKey: ['skills-market', 'settlement-me', settlementMonth],
    queryFn: () => fetchMySkillSettlement(settlementMonth || undefined),
    enabled: allow,
  })

  // 可提现额度是账户级口径（包含技能分成与其他有效佣金），
  // 与提现页共用同一 queryKey，避免两个页面各自缓存出不同数字。
  const availableQuery = useQuery({
    queryKey: ['wallet', 'withdrawal', 'available'],
    queryFn: () => apiOrThrow<{ available: number }>('/api/finance/withdrawal/available'),
    enabled: allow,
  })

  const data: SkillEarningsResponse | undefined = query.data
  const dateFmt = createDateFormatter('zh-CN', 'yearMonthDayTime')

  // 新旧接口滚动期兼容：旧接口没有净值/退款字段，缺省时按“毛额=净额”显示，
  // 不把 undefined 折成 NaN；退款状态缺省按在购处理（旧接口只返回 paid）。
  const gross = Number(data?.totalAuthorShareCents ?? 0)
  const clawback = Number(data?.sellerClawbackCents ?? 0)
  const net = Number(data?.netAuthorShareCents ?? gross - clawback)
  const legacyRecords = (data as (SkillEarningsResponse & { records?: number }) | undefined)
    ?.records
  const paidCount = Number(data?.paidCount ?? legacyRecords ?? 0)
  const refundedCount = Number(data?.refundedCount ?? 0)
  const items = (data?.items ?? []).map((item) => {
    const sellerClawbackCents = item.sellerClawbackCents ?? null
    return {
      ...item,
      status: item.status === 'refunded' ? ('refunded' as const) : ('paid' as const),
      sellerClawbackCents,
      netAuthorShareCents:
        item.netAuthorShareCents ?? item.authorShareCents - (sellerClawbackCents ?? 0),
    }
  })
  const availableCents = Math.max(0, Number(availableQuery.data?.available ?? 0))
  const settlementRow = settlementQuery.data?.items[0] ?? null
  const settlementStatus = settlementRow?.status
  const settlementStatusLabel = settlementStatus
    ? {
        ready: t('settlementStatusReady'),
        no_net: t('settlementStatusNoNet'),
        not_withdrawable: t('settlementStatusNotWithdrawable'),
        needs_review: t('settlementStatusNeedsReview'),
        already_withdrawn: t('settlementStatusAlreadyWithdrawn'),
      }[settlementStatus]
    : ''
  const settlementFlags = (settlementRow?.flags ?? []).filter(
    (flag) => flag === 'capped_by_withdrawable' || flag === 'month_negative',
  )
  const settlementFlagLabel = (flag: string): string =>
    flag === 'capped_by_withdrawable' ? t('settlementFlagCapped') : t('settlementFlagNegative')
  const settlementCard = (
    <div className="rounded-lg bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <div className="text-title font-semibold">{t('settlementTitle')}</div>
            <div className="text-label text-muted-foreground">
              {settlementQuery.data?.period.month ?? t('settlementAllPeriods')}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-label text-muted-foreground" htmlFor="settlement-month">
            {t('settlementMonth')}
          </label>
          <Input
            id="settlement-month"
            type="month"
            className="h-9 rounded-md border border-line-container bg-background px-3 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            value={settlementMonth}
            onChange={(event) => setSettlementMonth(event.target.value)}
          />
          {settlementMonth && (
            <Button
              variant="outline"
              type="button"
              className="inline-flex items-center rounded-md border border-line-container px-3 text-label font-medium hover:bg-muted/40"
              onClick={() => setSettlementMonth('')}
            >
              {t('settlementAllPeriods')}
            </Button>
          )}
        </div>
      </div>

      {settlementQuery.isLoading ? (
        <div className="mt-4 flex items-center gap-2 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('loading')}
        </div>
      ) : settlementQuery.error ? (
        <ErrorState
          message={toFriendlyOr(settlementQuery.error, t('loadFailed'))}
          onRetry={() => void settlementQuery.refetch()}
          retryLabel="重试"
        />
      ) : !settlementRow ? (
        <div className="mt-4 rounded-md px-3 py-4 text-body text-muted-foreground">
          {t('settlementNoActivity')}
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-md bg-muted/30 p-3">
              <div className="text-label text-muted-foreground">{t('earningsNet')}</div>
              <div className="mt-1 text-title font-semibold tabular-nums">
                <MoneyNumberText
                  value={settlementRow.monthAuthorNetCents}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  tone="money"
                />
              </div>
            </div>
            <div className="rounded-md bg-muted/30 p-3">
              <div className="text-label text-muted-foreground">{t('settlementWithdrawn')}</div>
              <div className="mt-1 text-title font-semibold tabular-nums">
                <MoneyNumberText
                  value={settlementRow.monthWithdrawnCents}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  tone="money"
                />
              </div>
              <div className="mt-0.5 text-label text-muted-foreground">
                {t('settlementRemaining')} {formatPrice(settlementRow.remainingMonthNetCents)}
              </div>
            </div>
            <div className="rounded-md bg-muted/30 p-3">
              <div className="text-label text-muted-foreground">{tWallet('availableAmount')}</div>
              <div className="mt-1 text-title font-semibold tabular-nums">
                <MoneyNumberText
                  value={settlementRow.withdrawableCents}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  tone="money"
                />
              </div>
            </div>
            <div className="rounded-md bg-primary/5 p-3">
              <div className="text-label text-muted-foreground">{t('settlementSuggested')}</div>
              <div className="mt-1 text-title font-semibold tabular-nums text-primary">
                <MoneyNumberText
                  value={settlementRow.suggestedPayoutCents}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  tone="money"
                />
              </div>
            </div>
            <div className="rounded-md bg-muted/30 p-3">
              <div className="text-label text-muted-foreground">{t('settlementStatus')}</div>
              <div className="mt-1 text-body font-medium">{settlementStatusLabel}</div>
            </div>
          </div>
          {settlementFlags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {settlementFlags.map((flag) => (
                <span
                  key={flag}
                  className="rounded bg-amber-50 px-1.5 py-0.5 text-label text-amber-700"
                >
                  {settlementFlagLabel(flag)}
                </span>
              ))}
            </div>
          )}
          <p className="mt-3 text-label text-muted-foreground">
            {settlementQuery.data?.disclaimer}
          </p>
        </>
      )}
    </div>
  )

  return (
    <PageShell className="mx-auto w-full max-w-5xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Receipt className="h-6 w-6 text-primary" />
            <h1 className="page-title">{t('earningsTitle')}</h1>
          </div>
          <p className="text-label text-muted-foreground">{t('earningsSubtitle')}</p>
        </div>
        <Link
          href="/skills/market"
          className="inline-flex items-center gap-1 text-label text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('backToMarket')}
        </Link>
      </header>

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : query.isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg py-12 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('loading')}
        </div>
      ) : query.error ? (
        <ErrorState
          message={toFriendlyOr(query.error, t('loadFailed'))}
          onRetry={() => void query.refetch()}
          retryLabel="重试"
        />
      ) : !data || items.length === 0 ? (
        <>
          <div className="rounded-lg p-10 text-center">
            <Receipt className="mx-auto mb-2 h-10 w-10 opacity-30" />
            <p className="text-body font-medium">{t('earningsEmpty')}</p>
            <p className="mt-1 text-label text-muted-foreground">{t('earningsEmptyHint')}</p>
            <Link
              href="/skills/market"
              className="mt-4 inline-flex items-center gap-1 text-label text-primary hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('backToMarket')}
            </Link>
          </div>
          {settlementCard}
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label={t('earningsNet')}
              valueCents={net}
              detail={`${t('earningsGross')} ${formatPrice(gross)}`}
              tone="primary"
            />
            <SummaryCard
              label={t('earningsClawback')}
              valueCents={clawback}
              detail={`${t('earningsRefundedCount')} ${refundedCount}`}
            />
            <SummaryCard
              label={t('earningsPaidCount')}
              value={String(paidCount)}
              detail={data.lastEarnedAt ? dateFmt.format(new Date(data.lastEarnedAt)) : '—'}
            />
            <SummaryCard
              label={t('earningsRefundedCount')}
              value={String(refundedCount)}
              detail={`${formatPrice(net)} ${t('earningsNet')}`}
            />
          </div>

          {settlementCard}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <div className="text-label text-muted-foreground">{tWallet('availableAmount')}</div>
                <div className="text-title font-semibold tabular-nums">
                  {availableQuery.isLoading ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : availableQuery.error ? (
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() => void availableQuery.refetch()}
                      className="text-label text-destructive underline-offset-2 hover:underline"
                    >
                      重试
                    </Button>
                  ) : (
                    <MoneyNumberText
                      value={availableCents}
                      format={formatEarningsValue}
                      formatCount={formatEarningsCount}
                      tone="money"
                    />
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/assets?tab=fiat"
                className="inline-flex items-center gap-1 rounded-md bg-cta px-4 py-2 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90"
              >
                {tWallet('withdrawBtn')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="rounded-lg bg-muted/30 px-4 py-3 text-label text-muted-foreground">
            {t('earningsNote')}
          </div>

          <div className="table-shell">
            <table className="w-full text-body">
              <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t('earningsTableTime')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('earningsTableSkill')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('earningsTablePrice')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('earningsTableAuthor')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('earningsTableStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {dateFmt.format(new Date(item.createdAt))}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{item.skillName}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {formatPrice(item.priceCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <div className="font-medium">{formatPrice(item.netAuthorShareCents)}</div>
                      <div className="text-label text-muted-foreground">
                        {t('earningsTableAuthor')} {formatPrice(item.authorShareCents)}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      {item.status === 'paid' ? (
                        <Badge variant="primary">{t('earningsStatusPaid')}</Badge>
                      ) : (
                        <div className="space-y-1">
                          <Badge variant="default" className="inline-flex items-center gap-1">
                            <Undo2 className="h-3 w-3" />
                            {t('earningsStatusRefunded')}
                          </Badge>
                          <div className="text-label text-muted-foreground">
                            {item.sellerClawbackCents === null
                              ? t('earningsClawbackMissing')
                              : t('earningsRefundDetail', {
                                  refund: formatPrice(item.priceCents),
                                  clawback: formatPrice(item.sellerClawbackCents),
                                })}
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PageShell>
  )
}

function SummaryCard({
  label,
  value,
  valueCents,
  detail,
  tone,
}: {
  label: string
  value?: string
  valueCents?: number
  detail: string
  tone?: 'primary'
}) {
  return (
    <div className="rounded-lg bg-card p-4">
      <div className="text-label uppercase text-muted-foreground">{label}</div>
      <div
        className={
          tone === 'primary'
            ? 'mt-1 text-title font-semibold tabular-nums text-primary'
            : 'mt-1 text-title font-semibold tabular-nums'
        }
      >
        {valueCents !== undefined ? (
          <MoneyNumberText
            value={valueCents}
            format={formatEarningsValue}
            formatCount={formatEarningsCount}
            tone="money"
          />
        ) : (
          value
        )}
      </div>
      <div className="mt-1 truncate text-label text-muted-foreground">{detail}</div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
