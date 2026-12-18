// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ErrorState } from '@/components/common/ErrorState'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { CheckCircle2, ClipboardList, Hourglass, LayoutGrid, XCircle } from 'lucide-react'

import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { Textarea } from '@/components/form'
import { AdminPageContainer } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { StatCard } from '@/components/data/StatCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'

import {
  PAGE_SIZE,
  STATUS_CLASS,
  STATUS_KEY,
  STATUS_OPTIONS,
  STAT_KEY,
  fetchDemands,
  fmtDate,
  fmtPrice,
  selectClass,
} from './helpers'
import type { DemandRow, DemandStats } from './types'

export default function AdminDemandSquarePage() {
  const t = useTranslations('admin.demandSquare')
  const tc = useTranslations('common')
  const qc = useQueryClient()

  const [status, setStatus] = React.useState('all')
  const [search, setSearch] = React.useState('')
  const [keyword, setKeyword] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [rejectTarget, setRejectTarget] = React.useState<DemandRow | null>(null)
  const [reason, setReason] = React.useState('')

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['admin', 'demandSquare', 'stats'],
    queryFn: () => apiOrThrow<{ stats: DemandStats }>('/api/admin/demand-square/stats'),
  })

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'demandSquare', status, keyword, page],
    queryFn: () => fetchDemands({ page, status, search: keyword }),
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'demandSquare'] })
  }

  const reviewMut = useMutation({
    mutationFn: (payload: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      apiOrThrow(`/api/admin/demand-square/${payload.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          action: payload.action,
          ...(payload.action === 'reject' ? { reason: payload.reason } : {}),
        }),
      }),
    onSuccess: (_data, variables) => {
      toast.success(variables.action === 'approve' ? t('approveSuccess') : t('rejectSuccess'))
      setRejectTarget(null)
      setReason('')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const submitReject = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectTarget) return
    if (!reason.trim()) {
      toast.error(t('reasonRequired'))
      return
    }
    reviewMut.mutate({ id: rejectTarget.id, action: 'reject', reason: reason.trim() })
  }

  const stats = statsData?.stats
  const rows = data?.list ?? []
  const total = data?.total ?? 0

  const statCards = [
    { key: 'total', value: stats?.total ?? 0, icon: ClipboardList },
    { key: 'pending', value: stats?.pending ?? 0, icon: Hourglass },
    { key: 'approved', value: stats?.approved ?? 0, icon: CheckCircle2 },
    { key: 'rejected', value: stats?.rejected ?? 0, icon: XCircle },
    { key: 'offline', value: stats?.offline ?? 0, icon: XCircle },
    { key: 'featured', value: stats?.featured ?? 0, icon: LayoutGrid },
  ]

  const columns: Column<DemandRow>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (row) => (
        <Link
          href={`/admin/demand-square/${row.id}`}
          className="font-medium text-primary hover:underline"
        >
          {row.title}
        </Link>
      ),
    },
    { key: 'type', title: t('colType'), render: (row) => row.type || '-' },
    {
      key: 'submitter',
      title: t('colSubmitter'),
      render: (row) => (
        <span className="font-[weight:inherit] font-mono text-label">{row.userId || '-'}</span>
      ),
    },
    {
      key: 'price',
      title: t('colPrice'),
      render: (row) => fmtPrice(row.lowestPrice, row.peakPrice),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => (
        <Badge className={cn('border-0', STATUS_CLASS[row.status] ?? 'bg-muted')}>
          {t(STATUS_KEY[row.status] ?? 'statusPending')}
        </Badge>
      ),
    },
    { key: 'createdAt', title: t('colCreatedAt'), render: (row) => fmtDate(row.createdAt) },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex items-center gap-1">
          {row.status === 'pending' && (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={reviewMut.isPending}
                onClick={() => reviewMut.mutate({ id: row.id, action: 'approve' })}
              >
                {t('approve')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => {
                  setRejectTarget(row)
                  setReason('')
                }}
              >
                {t('reject')}
              </Button>
            </>
          )}
          <Button asChild size="sm" variant="ghost">
            <Link href={`/admin/demand-square/${row.id}`}>{t('detail')}</Link>
          </Button>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[1024px]:grid-cols-6">
        {statCards.map((s) => (
          <StatCard
            key={s.key}
            title={t(STAT_KEY[s.key] ?? 'statTotal')}
            value={s.value}
            icon={s.icon}
            loading={statsLoading}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setPage(1)
              setKeyword(search)
            }
          }}
          placeholder={t('searchPlaceholder')}
          className="font-[weight:inherit] h-8 w-full max-w-xs text-label"
          aria-label={t('searchPlaceholder')}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setPage(1)
            setKeyword(search)
          }}
        >
          {tc('search')}
        </Button>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={t('colStatus')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatus')}</SelectItem>
            {STATUS_OPTIONS.map((s) => (
              <SelectItem key={s} value={s}>
                {t(STATUS_KEY[s] ?? 'statusPending')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {rejectTarget && (
        <form
          onSubmit={submitReject}
          className="space-y-2 rounded-lg border border-stroke-danger-soft bg-destructive/5 p-3"
        >
          <p className="text-body font-medium">
            {t('rejectTitle')}：{rejectTarget.title}
          </p>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('reasonPlaceholder')}
            rows={2}
            maxLength={500}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setRejectTarget(null)
                setReason('')
              }}
            >
              {tc('cancel')}
            </Button>
            <Button type="submit" size="sm" variant="destructive" disabled={reviewMut.isPending}>
              {t('reject')}
            </Button>
          </div>
        </form>
      )}

      {error ? (
        <ErrorState
          message={error.message}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : null}

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        loading={isLoading}
        emptyState={t('empty')}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
