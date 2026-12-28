// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronLeft, Trophy } from 'lucide-react'
import { eduApi, buildQs, fetchAllAdminExamPapers, selectClass } from '@/lib/edu'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/format'
import { AdminPageContainer, ListPager } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import {
  Button,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'

interface Paper {
  id: string
  title: string
  isPublished: boolean
}
interface Record {
  id: string
  paperId: string
  userId: string
  nickname?: string | null
  score: string
  isPassed: boolean
  status: string
  submittedAt: string | null
}

const RANK_BADGE = [
  'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  'bg-muted text-muted-foreground',
  'bg-orange-700/15 text-orange-700 dark:text-orange-400',
]

const PAGE_SIZE = 20

export default function EduExamRankingPage() {
  const t = useTranslations('admin.edu.exam.ranking')
  const tdt = useTranslations('dataTable')
  const [paperId, setPaperId] = React.useState('')
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => setPage(1))
  const [page, setPage] = React.useState(1)

  const { data: papersData, error: papersError, refetch: refetchPapers } = useQuery({
    queryKey: ['edu', 'exam', 'papers', 'all'],
    queryFn: () => fetchAllAdminExamPapers<Paper>().then((list) => ({ list })),
    retry: false,
  })
  const papers = papersData?.list ?? []

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exam', 'records', 'rank', paperId, debounced, page],
    queryFn: () =>
      eduApi<{ list: Record[]; total: number }>(
        `/api/admin/exam/records${buildQs({ ranked: 1, page, pageSize: PAGE_SIZE, paperId, search: debounced || undefined })}`,
      ).then((d) => ({ list: d.list ?? [], total: d.total ?? 0 })),
    enabled: !!paperId,
    retry: false,
  })

  const ranked = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const columns: Column<(typeof ranked)[number]>[] = [
    {
      key: 'c1',
      title: t('colRank'),
      render: (_r, idx) => {
        const rank = (page - 1) * PAGE_SIZE + idx + 1
        return (
          <>
            {rank <= 3 ? (
              <span
                className={cn(
                  'inline-flex h-7 w-7 items-center justify-center rounded-md text-label font-bold',
                  RANK_BADGE[rank - 1],
                )}
              >
                {rank}
              </span>
            ) : (
              <span className="text-body text-muted-foreground">{rank}</span>
            )}
          </>
        )
      },
    },
    {
      key: 'c2',
      title: t('colUser'),
      render: (r) => <>{r.nickname ?? `${r.userId.slice(0, 8)}…`}</>,
    },
    {
      key: 'c3',
      title: t('colScore'),
      render: (r) => <>{Number(r.score)}</>,
    },
    {
      key: 'c4',
      title: t('colPassed'),
      render: (r) => <>{r.isPassed ? t('passed') : t('notPassed')}</>,
    },
    {
      key: 'c5',
      title: t('colSubmittedAt'),
      render: (r) => <>{formatDateTime(r.submittedAt) || '-'}</>,
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/exam">
            <ChevronLeft className="h-4 w-4" />
            {t('backToExam')}
          </Link>
        </Button>
        <div className="w-full max-w-sm">
          <Select
            value={paperId}
            onValueChange={(value) => {
              setPaperId(value)
              setPage(1)
            }}
          >
            <SelectTrigger className={selectClass} aria-label={t('selectPaper')}>
              <SelectValue placeholder={t('paperPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {papers.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="w-full max-w-xs"
        />
      </div>

      <DataTable<(typeof ranked)[number]>
        columns={columns}
        data={ranked}
        rowKey={(r, index) => String(r.id ?? index)}
        loading={isLoading}
        emptyState={
          papersError && !paperId ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(papersError)}
              onRetry={() => void refetchPapers()}
              retryLabel={t('retry')}
            />
          ) : error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={t('retry')}
            />
          ) : !paperId ? (
            <>
              <Trophy className="empty-state-icon" />
              {t('selectPaperFirst')}
            </>
          ) : ranked.length === 0 ? (
            <>
              <Trophy className="empty-state-icon" />
              {t('noRecords')}
            </>
          ) : null
        }
        rowClassName="hover:bg-muted/30"
      />
      {paperId && total > 0 ? (
        <ListPager
          summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
          page={page}
          totalPages={totalPages}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          prevLabel={tdt('prevPage')}
          nextLabel={tdt('nextPage')}
        />
      ) : null}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
