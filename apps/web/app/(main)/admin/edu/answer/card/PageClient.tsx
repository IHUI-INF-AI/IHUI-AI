// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CheckCircle2, ChevronLeft, Circle, ClipboardList } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Loading, Badge, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column } from '@/components/data/DataTable'
import type { PageData } from '@ihui/api-client'
import { eduApi, buildQs } from '@/lib/edu'
import { formatDateTime } from '@/lib/format'
import { ErrorState } from '@/components/common/ErrorState'
import { useRouter, useSearchParams } from 'next/navigation'
import { ListPager, PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useDebounce } from '@/hooks/use-debounce'

interface AnswerRecord {
  id: string
  paperId: string
  paperTitle?: string | null
  userId: string
  nickname?: string | null
  score: string
  isPassed: boolean
  status: string
  startedAt: string
  submittedAt: string | null
  duration: number
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  pending: { label: 'pending', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  submitted: { label: 'submitted', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  graded: { label: 'graded', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<string, string> = {
  pending: 'status.pending',
  submitted: 'status.submitted',
  graded: 'status.graded',
}

const PAGE_SIZE = 10

function CardContent2() {
  const t = useTranslations('admin.edu.answer.card')
  const router = useRouter()
  const sp = useSearchParams()
  const [searchInput, setSearchInput] = React.useState(() => sp.get('search') ?? '')
  const debouncedSearch = useDebounce(searchInput.trim(), 300)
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
    queryKey: ['edu', 'answer', 'card', 'records', page, debouncedSearch],
    queryFn: (): Promise<
      PageData<AnswerRecord> & { stats?: { submitted: number; graded: number; passed: number } }
    > =>
      eduApi<PageData<AnswerRecord> & { stats?: { submitted: number; graded: number; passed: number } }>(
        `/api/admin/exam/records${buildQs({
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch || undefined,
        })}`,
      ),
    retry: false,
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const records = data?.list ?? []
  const stats = data?.stats ?? { submitted: 0, graded: 0, passed: 0 }

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const columns: Column<(typeof records)[number]>[] = [
    {
      key: 'c1',
      title: t('colRecord'),
      render: (r) => <>{r.id.slice(0, 8)}…</>,
    },
    {
      key: 'c8',
      title: t('colUser'),
      render: (r) => <>{r.nickname ?? `${r.userId.slice(0, 8)}…`}</>,
    },
    {
      key: 'c9',
      title: t('colPaper'),
      render: (r) => <>{r.paperTitle ?? '-'}</>,
    },
    {
      key: 'c2',
      title: t('colStatus'),
      render: (r) => {
        const st = STATUS_MAP[r.status] ?? {
          label: '',
          cls: 'bg-muted text-muted-foreground',
        }
        const submitted = r.status !== 'pending'
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  st.cls,
                ),
              )}
            >
              {submitted ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
              {st.label ? t(STATUS_KEY[st.label] ?? 'status.unknown') : r.status}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c3',
      title: t('colScore'),
      render: (r) => <>{Number(r.score)}</>,
    },
    {
      key: 'c4',
      title: t('colPassed'),
      render: (r) => <>{r.isPassed ? t('passed') : '-'}</>,
    },
    {
      key: 'c5',
      title: t('colStartedAt'),
      render: (r) => <>{formatDateTime(r.startedAt)}</>,
    },
    {
      key: 'c6',
      title: t('colSubmittedAt'),
      render: (r) => <>{r.submittedAt ? formatDateTime(r.submittedAt) : '-'}</>,
    },
    {
      key: 'c7',
      title: t('colDuration'),
      render: (r) => (
        <>
          {t('durationFormat', {
            minutes: Math.floor(r.duration / 60),
            seconds: r.duration % 60,
          })}
        </>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu">
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
        <div className="rounded-lg p-3">
          <div className="text-label text-muted-foreground">{t('statTotal')}</div>
          <div className="mt-1 text-display font-semibold">{isLoading ? '…' : error ? '—' : total}</div>
        </div>
        <div className="rounded-lg p-3">
          <div className="text-label text-muted-foreground">{t('statSubmitted')}</div>
          <div className="mt-1 text-display font-semibold text-primary">
            {isLoading ? '…' : error ? '—' : stats.submitted}
          </div>
        </div>
        <div className="rounded-lg p-3">
          <div className="text-label text-muted-foreground">{t('statGraded')}</div>
          <div className="mt-1 text-display font-semibold text-emerald-600">
            {isLoading ? '…' : error ? '—' : stats.graded}
          </div>
        </div>
        <div className="rounded-lg p-3">
          <div className="text-label text-muted-foreground">{t('statPassed')}</div>
          <div className="mt-1 text-display font-semibold text-emerald-600">
            {isLoading ? '…' : error ? '—' : stats.passed}
          </div>
        </div>
      </div>

      {error ? (
        <ErrorState
          dense
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      ) : (
      <DataTable<(typeof records)[number]>
        columns={columns}
        data={records}
        rowKey={(r, index) => String(r.id ?? index)}
        loading={isLoading}
        emptyState={
          <>
            <ClipboardList className="empty-state-icon" />
            {t('noRecords')}
          </>
        }
        rowClassName="hover:bg-muted/30"
      />
      )}

      <ListPager
        summary={t('totalItems', { count: total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageInfo', { page, totalPages })}
        prevLabel={t('prevPage')}
        nextLabel={t('nextPage')}
        extraRight={
          <SearchInput
            value={searchInput}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setSearchInput(e.target.value)
            }
            placeholder={t('searchPlaceholder')}
            size="lg"
            wrapperClassName="w-48"
          />
        }
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />
    </PageShell>
  )
}

export default function EduAnswerCardPage() {
  const t = useTranslations('admin.edu.answer.card')
  return (
    <React.Suspense
      fallback={
        <div role="status" className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      }
    >
      <CardContent2 />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
