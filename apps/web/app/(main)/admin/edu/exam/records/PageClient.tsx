// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { eduApi, buildQs, fetchAllAdminExamPapers, selectClass } from '@/lib/edu'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/format'
import {
  Badge,
  Button,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Loading,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  XCircle,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { type PageData } from '@ihui/api-client'
import { ListPager, PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useDebounce } from '@/hooks/use-debounce'

interface ExamRecord {
  id: string
  paperId: string
  paperTitle?: string | null
  userId: string
  nickname?: string | null
  score: string
  isPassed: boolean
  status: string
  submittedAt: string | null
}
interface Paper {
  id: string
  title: string
}

const PAGE_SIZE = 10

const STATUS_CLS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  submitted: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  graded: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<string, string> = {
  pending: 'status.pending',
  submitted: 'status.submitted',
  graded: 'status.graded',
}

function RecordsContent() {
  const t = useTranslations('admin.edu.exam.records')
  const router = useRouter()
  const sp = useSearchParams()
  const [searchInput, setSearchInput] = React.useState(() => sp.get('search') ?? '')
  const debouncedSearch = useDebounce(searchInput.trim(), 300)
  const [paperId, setPaperId] = React.useState('all')
  const [status, setStatus] = React.useState('all')
  const [page, setPage] = React.useState(1)

  // 输入防抖 300ms 后再写回地址栏，避免每敲一个字都路由替换并重发列表请求。
  React.useEffect(() => {
    setPage(1)
    const p = new URLSearchParams(window.location.search)
    if (debouncedSearch) p.set('search', debouncedSearch)
    else p.delete('search')
    const next = p.toString()
    const current = window.location.search.replace(/^\?/, '')
    if (next !== current) {
      router.replace(next ? `${window.location.pathname}?${next}` : window.location.pathname)
    }
  }, [debouncedSearch, router])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exam', 'records', page, debouncedSearch, paperId, status],
    queryFn: () =>
      eduApi<PageData<ExamRecord>>(
        `/api/admin/exam/records${buildQs({
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch || undefined,
          paperId: paperId === 'all' ? undefined : paperId,
          status: status === 'all' ? undefined : status,
        })}`,
      ),
    retry: false,
  })
  const { data: papersData } = useQuery({
    queryKey: ['edu', 'exam', 'papers', 'all'],
    queryFn: () => fetchAllAdminExamPapers<Paper>().then((list) => ({ list })),
    retry: false,
  })
  const paperMap = React.useMemo(() => {
    const m = new Map<string, string>()
    for (const p of papersData?.list ?? []) m.set(p.id, p.title)
    return m
  }, [papersData])

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const records = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const columns: Column<(typeof records)[number]>[] = [
    {
      key: 'c1',
      title: t('colUser'),
      render: (r) => <>{r.nickname ?? `${r.userId.slice(0, 8)}…`}</>,
    },
    {
      key: 'c2',
      title: t('colPaper'),
      render: (r) => <>{r.paperTitle ?? paperMap.get(r.paperId) ?? t('unknownPaper')}</>,
    },
    {
      key: 'c3',
      title: t('colScore'),
      render: (r) => <>{Number(r.score)}</>,
    },
    {
      key: 'c4',
      title: t('colPassed'),
      render: (r) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                r.isPassed
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-500',
              ),
            )}
          >
            {r.isPassed ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
            {r.isPassed ? t('passed') : t('notPassed')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (r) => {
        const cls = STATUS_CLS[r.status] ?? 'bg-muted text-muted-foreground'
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn('inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium', cls),
              )}
            >
              {t(STATUS_KEY[r.status] ?? 'status.unknown')}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c6',
      title: t('colSubmittedAt'),
      render: (r) => <>{formatDateTime(r.submittedAt) || '-'}</>,
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/exam">
            <ChevronLeft className="h-4 w-4" />
            {t('backToExam')}
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/edu/exam/grades">{t('gradesReview')}</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/edu/exam/ranking">{t('ranking')}</Link>
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={paperId} onValueChange={(v) => { setPaperId(v); setPage(1) }}>
          <SelectTrigger className={`${selectClass} w-48`} aria-label={t('fieldPaper')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allPapers')}</SelectItem>
            {(papersData?.list ?? []).map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
          <SelectTrigger className={`${selectClass} w-36`} aria-label={t('fieldStatus')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatuses')}</SelectItem>
            <SelectItem value="pending">{t('status.pending')}</SelectItem>
            <SelectItem value="submitted">{t('status.submitted')}</SelectItem>
            <SelectItem value="graded">{t('status.graded')}</SelectItem>
          </SelectContent>
        </Select>
        <SearchInput
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="w-full max-w-xs"
        />
      </div>

      <DataTable<(typeof records)[number]>
        columns={columns}
        data={records}
        rowKey={(r, index) => String(r.id ?? index)}
        loading={isLoading}
        emptyState={
          error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={t('retry')}
            />
          ) : records.length === 0 ? (
            <>
              <ClipboardList className="empty-state-icon" />
              {t('noRecords')}
            </>
          ) : null
        }
        rowClassName="hover:bg-muted/30"
      />

      <ListPager
        summary={t('totalItems', { count: total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageInfo', { page, totalPages })}
        prevLabel={t('prevPage')}
        nextLabel={t('nextPage')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />
    </PageShell>
  )
}

export default function EduExamRecordsPage() {
  const t = useTranslations('admin.edu.exam.records')
  return (
    <React.Suspense
      fallback={
        <div role="status" className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      }
    >
      <RecordsContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
