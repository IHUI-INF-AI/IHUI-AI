// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDateTimeYmdHm } from '@/lib/format'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { DollarSign, ArrowLeft } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'

import {
  Loading,
  Card,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  StatusPill,
} from '@ihui/ui-react'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  formatYuanMoneyNumber,
  formatYuanMoneyNumberCount,
  formatYuan as fmtYuan,
} from '@/lib/display-currency'

interface CommissionSummaryData {
  totalAmount: number
  totalToken: number
  commissionDay: number
}

interface AvailableData {
  available: number
}

interface WithdrawalSummaryData {
  totalWithdrawn: number
  pendingAmount: number
}

interface CommissionFlow {
  id: string
  beneficiaryId: string
  invitedUserId: string | null
  orderId: string | null
  amount: number
  token: number
  type: number
  status: number
  remark: string | null
  createdAt: string
}

interface ListData {
  items: CommissionFlow[]
  total: number
}

const PAGE_SIZE = 20

const TYPE_KEY: Record<number, string> = {
  0: 'commissionType0',
  1: 'commissionType1',
  2: 'commissionType2',
}

export default function MyCommissionPage() {
  const t = useTranslations('distribution')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()
  const summaryQ = useQuery({
    queryKey: ['distribution', 'commission-summary'],
    queryFn: () => apiOrThrow<CommissionSummaryData>('/api/finance/commission/summary'),
    enabled: allow,
  })
  const availableQ = useQuery({
    queryKey: ['distribution', 'withdrawal-available'],
    queryFn: () => apiOrThrow<AvailableData>('/api/finance/withdrawal/available'),
    enabled: allow,
  })
  const withdrawnQ = useQuery({
    queryKey: ['distribution', 'withdrawal-summary'],
    queryFn: () => apiOrThrow<WithdrawalSummaryData>('/api/finance/withdrawal/summary'),
    enabled: allow,
  })
  const listQ = useQuery({
    queryKey: ['distribution', 'commission-list', page],
    queryFn: () =>
      apiOrThrow<ListData>(`/api/finance/commission/list?page=${page}&limit=${PAGE_SIZE}`),
    enabled: allow,
  })

  const total = listQ.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = listQ.data?.items ?? []

  const stats = [
    {
      label: t('totalAmount'),
      value: summaryQ.error ? '—' : undefined,
      valueCents: summaryQ.error ? undefined : (summaryQ.data?.totalAmount ?? 0),
      loading: summaryQ.isLoading,
    },
    {
      label: t('availableAmount'),
      value: availableQ.error ? '—' : undefined,
      valueCents: availableQ.error ? undefined : (availableQ.data?.available ?? 0),
      loading: availableQ.isLoading,
    },
    {
      label: t('withdrawnAmount'),
      value: withdrawnQ.error ? '—' : undefined,
      valueCents: withdrawnQ.error ? undefined : (withdrawnQ.data?.totalWithdrawn ?? 0),
      loading: withdrawnQ.isLoading,
    },
  ]
  const statError = summaryQ.error ?? availableQ.error ?? withdrawnQ.error
  const retryStats = () => {
    if (summaryQ.error) void summaryQ.refetch()
    if (availableQ.error) void availableQ.refetch()
    if (withdrawnQ.error) void withdrawnQ.refetch()
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <Link
        href="/distribution"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Link>

      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <DollarSign className="h-7 w-7 text-primary" />
          {t('commissionTitle')}
        </h1>
      </header>

      {/* 2026-09-30 登录态门；2026-12-11 文案走词库（原先英文态直接露中文） */}
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      ) : (
        <>
          {statError ? (
            <ErrorState
              message={tc('loadFailed')}
              hint={toFriendlyOr(statError, tc('loadFailed'))}
              onRetry={retryStats}
              retryLabel={tc('retry')}
            />
          ) : null}
          <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-3">
            {stats.map((s) => (
              <Card key={s.label}>
                <CardContent className="min-[640px]:p-3 space-y-1 p-3">
                  <div className="text-label text-muted-foreground">{s.label}</div>
                  {s.loading ? (
                    <Loading iconOnly size="md" className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <div className="page-heading">
                      {s.valueCents !== undefined ? (
                        <MoneyNumberText
                          value={s.valueCents}
                          format={formatYuanMoneyNumber}
                          formatCount={formatYuanMoneyNumberCount}
                          tone="money"
                        />
                      ) : (
                        (s.value ?? '—')
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="space-y-3">
            <h2 className="section-title">{t('commissionFlows')}</h2>
            <div className="overflow-hidden rounded-lg border border-line-container">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="px-4 py-2.5">{t('colType')}</TableHead>
                    <TableHead className="px-4 py-2.5 text-right">{t('colAmount')}</TableHead>
                    <TableHead className="px-4 py-2.5 text-right">{t('colToken')}</TableHead>
                    <TableHead className="px-4 py-2.5">{t('colStatus')}</TableHead>
                    <TableHead className="px-4 py-2.5">{t('colTime')}</TableHead>
                    <TableHead className="px-4 py-2.5">{t('colRemark')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listQ.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="empty-state">
                        <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
                        {t('loading')}
                      </TableCell>
                    </TableRow>
                  ) : listQ.error ? (
                    <TableRow>
                      <TableCell colSpan={6} className="px-4 py-6">
                        <ErrorState
                          dense
                          message={t('listLoadFailed')}
                          hint={toFriendlyOr(listQ.error, tc('loadFailed'))}
                          onRetry={() => void listQ.refetch()}
                          retryLabel={tc('retry')}
                        />
                      </TableCell>
                    </TableRow>
                  ) : items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="empty-state">
                        <DollarSign className="empty-state-icon" />
                        {t('empty')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((it) => (
                      <TableRow key={it.id}>
                        <TableCell className="px-4 py-2.5 font-medium">
                          {t(TYPE_KEY[it.type] ?? 'commissionType0')}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                          {fmtYuan(it.amount)}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-right text-muted-foreground">
                          {it.token}
                        </TableCell>
                        <TableCell className="px-4 py-2.5">
                          <StatusPill className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600 dark:text-emerald-400">
                            {it.status === 1 ? t('commissionActive') : t('commissionInvalid')}
                          </StatusPill>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-muted-foreground">
                          {formatDateTimeYmdHm(it.createdAt, locale)}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-muted-foreground">
                          {it.remark ?? '-'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {total > PAGE_SIZE && (
              <ListPager
                summary={t('totalOf', { total })}
                page={page}
                totalPages={totalPages}
                pageLabel={`${page} / ${totalPages}`}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
