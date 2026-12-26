// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Award, ChevronLeft } from 'lucide-react'
import { eduApi, buildQs, selectClass, type PageData } from '@/lib/edu'
import { cn } from '@/lib/utils'
import {
  Badge,
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { formatDateOnly } from '@/lib/date-utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'

interface IssuedCert {
  id: string
  certificateNo: string
  title: string
  recipientName: string | null
  nickname: string | null
  source: string | null
  issuedAt: string | null
  status: number
  templateName: string | null
}
const PAGE_SIZE = 10

export default function EduCertificateIssuedPage() {
  const t = useTranslations('admin.edu.certificate')
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [source, setSource] = React.useState('all')

  const debounced = useDebouncedSearch(search, () => setPage(1))
  React.useEffect(() => {
    setPage(1)
  }, [source])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'cert', 'issued', debounced, source, page],
    queryFn: () =>
      eduApi<PageData<IssuedCert>>(
        `/api/admin/certificates${buildQs({ page, pageSize: PAGE_SIZE, search: debounced, status: '1', source: source === 'all' ? '' : source })}`,
      ),
    retry: false,
  })
  const {
    data: sourceCounts,
    isLoading: countsLoading,
    isError: countsError,
  } = useQuery({
    queryKey: ['edu', 'cert', 'issued', 'source-counts', debounced],
    queryFn: async () => {
      const sources = ['exam', 'learn', 'manual'] as const
      const entries = await Promise.all(
        sources.map(async (src) => {
          const d = await eduApi<PageData<IssuedCert>>(
            `/api/admin/certificates${buildQs({ page: 1, pageSize: 1, search: debounced, status: '1', source: src })}`,
          )
          return [src, d.total ?? 0] as const
        }),
      )
      return Object.fromEntries(entries) as Record<string, number>
    },
    retry: false,
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const columns: Column<IssuedCert>[] = [
    {
      key: 'certificateNo',
      title: t('colCertificateNo'),
      render: (c) => <span className="font-mono text-label">{c.certificateNo}</span>,
    },
    {
      key: 'title',
      title: t('colTitle'),
      render: (c) => <span className="font-medium">{c.title}</span>,
    },
    {
      key: 'recipient',
      title: t('colRecipient'),
      render: (c) => c.recipientName ?? c.nickname ?? '-',
    },
    {
      key: 'source',
      title: t('colSource'),
      render: (c) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              c.source === 'exam'
                ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                : c.source === 'learn'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
            ),
          )}
        >
          {c.source === 'exam'
            ? t('sourceExamShort')
            : c.source === 'learn'
              ? t('sourceLearnShort')
              : c.source === 'manual'
                ? t('sourceManualShort')
                : (c.source ?? '-')}
        </Badge>
      ),
    },
    {
      key: 'templateName',
      title: t('colTemplate'),
      render: (c) => (
        <span className="text-label text-muted-foreground">{c.templateName ?? '-'}</span>
      ),
    },
    {
      key: 'issuedAt',
      title: t('colIssuedAt'),
      render: (c) => (
        <span className="text-label text-muted-foreground">
          {c.issuedAt ? formatDateOnly(c.issuedAt) : '-'}
        </span>
      ),
    },
  ]
  const bySource = {
    exam: sourceCounts?.exam ?? 0,
    learn: sourceCounts?.learn ?? 0,
    manual: sourceCounts?.manual ?? 0,
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('issuedTitle')} subtitle={t('issuedSubtitle')} />
      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-4">
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="text-body text-muted-foreground">{t('issuedTotal')}</div>
            <div className="mt-1 text-display font-semibold">{isLoading ? '…' : error ? '—' : total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="text-body text-muted-foreground">{t('sourceExam')}</div>
            <div className="mt-1 text-display font-semibold text-sky-600">{countsLoading ? '…' : countsError ? '—' : bySource.exam}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="text-body text-muted-foreground">{t('sourceLearn')}</div>
            <div className="mt-1 text-display font-semibold text-emerald-600">{countsLoading ? '…' : countsError ? '—' : bySource.learn}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="text-body text-muted-foreground">{t('sourceManual')}</div>
            <div className="mt-1 text-display font-semibold text-amber-600">{countsLoading ? '…' : countsError ? '—' : bySource.manual}</div>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/certificate">
            <ChevronLeft className="h-4 w-4" />
            {t('backToCertificate')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="w-full max-w-[140px]">
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger className={selectClass} aria-label={t('colSource')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allSources')}</SelectItem>
              <SelectItem value="exam">{t('sourceExamShort')}</SelectItem>
              <SelectItem value="learn">{t('sourceLearnShort')}</SelectItem>
              <SelectItem value="manual">{t('sourceManualShort')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={rows}
        rowKey={(c) => c.id}
        loading={isLoading}
        emptyState={
          error ? (
            <ErrorState
              dense
              message={t('issuedLoadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={t('retry')}
            />
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <Award className="empty-state-icon" />
              {t('empty')}
            </span>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
