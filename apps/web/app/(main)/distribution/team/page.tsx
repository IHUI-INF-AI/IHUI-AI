// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDateTimeYmdHm } from '@/lib/format'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Users, ArrowLeft, Crown } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import {
  Loading,
  Badge,
  Card,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatYuanMoneyNumber, formatYuanMoneyNumberCount } from '@/lib/display-currency'
import { Avatar } from '@/components/data/Avatar'

interface TeamCenterData {
  totalInvitees: number
  vipInvitees: number
  monthNew: number
  commissionTotal: number
  withdrawalTotal: number
}

interface Subordinate {
  id: string
  nickname: string | null
  avatar: string | null
  isVip: number
  createdAt: string
}

interface ListData {
  items: Subordinate[]
  total: number
}

const PAGE_SIZE = 20

export default function DistributionTeamPage() {
  const t = useTranslations('distribution')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [page, setPage] = React.useState(1)
  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const teamQ = useQuery({
    queryKey: ['distribution', 'team-center'],
    queryFn: () => apiOrThrow<TeamCenterData>('/api/finance/distribution/team/center'),
    enabled: allow,
  })
  const listQ = useQuery({
    queryKey: ['distribution', 'subordinates', page],
    queryFn: () =>
      apiOrThrow<ListData>(
        `/api/finance/distribution/subordinates?page=${page}&limit=${PAGE_SIZE}`,
      ),
    enabled: allow,
  })

  const total = listQ.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = listQ.data?.items ?? []

  const stats = [
    {
      label: t('teamScale'),
      value: teamQ.error ? '—' : String(teamQ.data?.totalInvitees ?? 0),
      icon: Users,
    },
    {
      label: t('monthNew'),
      value: teamQ.error ? '—' : String(teamQ.data?.monthNew ?? 0),
      icon: Users,
    },
    {
      label: t('vipMembers'),
      value: teamQ.error ? '—' : String(teamQ.data?.vipInvitees ?? 0),
      icon: Crown,
    },
    {
      label: t('teamCommission'),
      value: teamQ.error ? '—' : undefined,
      valueCents: teamQ.error ? undefined : (teamQ.data?.commissionTotal ?? 0),
      icon: Users,
    },
  ]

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
          <Users className="h-7 w-7 text-primary" />
          {t('teamTitle')}
        </h1>
      </header>

      {/* 2026-09-30 登录态门 */}
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : allow ? (
        <>
          {teamQ.error ? (
            <ErrorState
              dense
              message={t('teamLoadFailed')}
              hint={toUserFriendlyMessage(teamQ.error)}
              onRetry={() => void teamQ.refetch()}
              retryLabel={tc('retry')}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon
              return (
                <Card key={s.label}>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-label text-muted-foreground">{s.label}</span>
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    {teamQ.isLoading ? (
                      <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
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
                          s.value
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <div className="space-y-3">
            <h2 className="section-title">{t('subordinates')}</h2>
            <div className="overflow-hidden rounded-lg border border-line-container">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="px-4 py-2.5">{t('colNickname')}</TableHead>
                    <TableHead className="px-4 py-2.5">{t('colLevel')}</TableHead>
                    <TableHead className="px-4 py-2.5">{t('colJoinedAt')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listQ.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={3} className="empty-state">
                        <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
                        {t('loading')}
                      </TableCell>
                    </TableRow>
                  ) : listQ.error ? (
                    <TableRow>
                      <TableCell colSpan={3} className="px-4 py-6">
                        <ErrorState
                          dense
                          message={t('listLoadFailed')}
                          hint={toUserFriendlyMessage(listQ.error)}
                          onRetry={() => void listQ.refetch()}
                          retryLabel={tc('retry')}
                        />
                      </TableCell>
                    </TableRow>
                  ) : items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="empty-state">
                        <Users className="empty-state-icon" />
                        {t('empty')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((it) => (
                      <TableRow key={it.id}>
                        <TableCell className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <Avatar
                              src={it.avatar ?? undefined}
                              name={it.nickname ?? undefined}
                              size="xs"
                            />
                            <span className="font-medium">{it.nickname ?? '-'}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              'h-auto border-transparent hover:bg-transparent',
                              cn(
                                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                                it.isVip >= 1
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-500'
                                  : 'bg-muted text-muted-foreground',
                              ),
                            )}
                          >
                            {it.isVip >= 1 ? t('levelVip') : t('levelNormal')}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-muted-foreground">
                          {formatDateTimeYmdHm(it.createdAt, locale)}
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
      ) : (
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
