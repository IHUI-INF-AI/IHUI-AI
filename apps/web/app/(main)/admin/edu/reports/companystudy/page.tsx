// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { eduApi, buildQs } from '@/lib/edu'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  Loading,
  Building2,
  Button,
  Card,
  CardContent,
  CheckCircle,
  ChevronLeft,
  Clock,
  Input,
  TrendingUp,
  Users,
} from '@ihui/ui-react'

interface CompanyStudySummary {
  totalLessons: number
  totalSignups: number
  completedCount: number
  activeCount: number
  refundedCount: number
  avgProgress: number
  activeMembers: number
}

interface TrendRow {
  date: string
  signups: number
  completed: number
}

interface CompanyStudyResponse {
  summary: CompanyStudySummary
  trend: TrendRow[]
}

export default function EduReportsCompanyStudyPage() {
  const t = useTranslations('admin.companyStudyReportPage')
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => undefined)
  const [startInput, setStartInput] = React.useState('')
  const [endInput, setEndInput] = React.useState('')
  const [range, setRange] = React.useState({ startDate: '', endDate: '' })
  const [rangeError, setRangeError] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'reports', 'companystudy', range.startDate, range.endDate, debounced],
    queryFn: () =>
      eduApi<CompanyStudyResponse>(
        `/api/admin/learn/reports/company-study${buildQs({
          startDate: range.startDate || undefined,
          endDate: range.endDate || undefined,
          search: debounced || undefined,
        })}`,
      ),
    retry: false,
  })

  function applyFilter(e: React.FormEvent) {
    e.preventDefault()
    if (Boolean(startInput) !== Boolean(endInput)) {
      setRangeError(t('rangeBothRequired'))
      return
    }
    if (startInput && endInput && startInput > endInput) {
      setRangeError(t('invalidRange'))
      return
    }
    setRangeError(null)
    setRange({ startDate: startInput, endDate: endInput })
  }

  function resetFilter() {
    setSearch('')
    setStartInput('')
    setEndInput('')
    setRangeError(null)
    setRange({ startDate: '', endDate: '' })
  }

  const summary = data?.summary
  const trend = data?.trend ?? []
  const hasRange = Boolean(range.startDate && range.endDate)

  const cards = [
    {
      label: t('totalLessons'),
      value: summary?.totalLessons ?? 0,
      icon: Building2,
      color: 'bg-primary/10 text-primary',
    },
    {
      label: t('totalSignups'),
      value: summary?.totalSignups ?? 0,
      icon: Users,
      color: 'bg-sky-500/10 text-sky-600',
    },
    {
      label: t('completed'),
      value: summary?.completedCount ?? 0,
      icon: CheckCircle,
      color: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      label: t('activeMembers'),
      value: summary?.activeMembers ?? 0,
      icon: TrendingUp,
      color: 'bg-indigo-500/10 text-indigo-600',
    },
    {
      label: t('avgProgress'),
      value: `${summary?.avgProgress ?? 0}%`,
      icon: Clock,
      color: 'bg-amber-500/10 text-amber-600',
    },
    {
      label: t('refundedCount'),
      value: summary?.refundedCount ?? 0,
      icon: RotateCcw,
      color: 'bg-rose-500/10 text-rose-600',
    },
  ]

  const trendColumns: Column<TrendRow>[] = [
    { key: 'date', title: t('colDate'), render: (r) => r.date },
    { key: 'signups', title: t('colSignups'), render: (r) => r.signups },
    { key: 'completed', title: t('colCompleted'), render: (r) => r.completed },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu">
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="w-full max-w-xs"
        />
      </div>

      <form onSubmit={applyFilter} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-label text-muted-foreground">
          {t('startDate')}
          <Input
            type="date"
            value={startInput}
            onChange={(e) => setStartInput(e.target.value)}
            className="h-9 w-auto"
          />
        </label>
        <label className="flex flex-col gap-1 text-label text-muted-foreground">
          {t('endDate')}
          <Input
            type="date"
            value={endInput}
            onChange={(e) => setEndInput(e.target.value)}
            className="h-9 w-auto"
          />
        </label>
        <Button type="submit" size="sm">
          {t('apply')}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={resetFilter}
          disabled={!search && !startInput && !endInput && !range.startDate && !range.endDate}
        >
          {t('reset')}
        </Button>
        {rangeError && (
          <p role="alert" className="w-full text-label text-destructive">
            {rangeError}
          </p>
        )}
      </form>

      {isLoading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 rounded-lg py-10 text-muted-foreground"
        >
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          dense
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${c.color}`}>
                    <c.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-body text-muted-foreground">{c.label}</div>
                    <div className="mt-0.5 text-heading font-semibold">{c.value}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {hasRange && (
            <div>
              <h2 className="mb-3 section-title">{t('trendTitle')}</h2>
              <DataTable<TrendRow>
                columns={trendColumns}
                data={trend}
                rowKey={(r) => r.date}
                emptyState={
                  <span className="text-body text-muted-foreground">{t('noTrend')}</span>
                }
              />
            </div>
          )}
        </>
      )}
    </AdminPageContainer>
  )
}