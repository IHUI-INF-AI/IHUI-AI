// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ListOrdered } from 'lucide-react'
import { eduApi, buildQs, selectClass, type PageData } from '@/lib/edu'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
interface LearnRecord {
  id: string
  userId: string
  userName: string | null
  type: string
  title: string
  description: string | null
  occurredAt: string
  hours: number
}
const TYPES = ['study', 'exam', 'live', 'offline', 'other']
const TYPE_KEY: Record<string, string> = {
  study: 'type.study',
  exam: 'type.exam',
  live: 'type.live',
  offline: 'type.offline',
  other: 'type.other',
}
const PAGE_SIZE = 10

export default function EduLearnRecordsPage() {
  const t = useTranslations('admin.edu.learn.records')
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [typeFilter, setTypeFilter] = React.useState('all')

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])
  React.useEffect(() => {
    setPage(1)
  }, [typeFilter])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'learn', 'records', debounced, typeFilter, page],
    queryFn: () =>
      eduApi<PageData<LearnRecord>>(
        `/api/admin/edu/offline-records/list${buildQs({ page, pageSize: PAGE_SIZE, search: debounced, type: typeFilter === 'all' ? '' : typeFilter })}`,
      ),
  })

  const total = data?.total ?? 0
  const rows = data?.list ?? []

  const columns: Column<LearnRecord>[] = [
    {
      key: 'student',
      title: t('colStudent'),
      render: (r) => (
        <span className="font-medium">{r.userName ?? r.userId.slice(0, 8)}</span>
      ),
    },
    {
      key: 'type',
      title: t('colType'),
      render: (r) => (
        <span className="inline-flex items-center rounded-md bg-sky-500/10 px-2 py-0.5 text-label font-medium text-sky-600 dark:text-sky-400">
          {TYPES.includes(r.type) ? t(TYPE_KEY[r.type] ?? 'type.unknown') : r.type}
        </span>
      ),
    },
    {
      key: 'title',
      title: t('colTitle'),
      render: (r) => (
        <div>
          <div className="font-medium">{r.title}</div>
          {r.description && (
            <div className="max-w-xs break-words text-label text-muted-foreground">
              {r.description}
            </div>
          )}
        </div>
      ),
    },
    { key: 'hours', title: t('colDuration'), render: (r) => t('hours', { count: r.hours }) },
    {
      key: 'occurredAt',
      title: t('colTime'),
      render: (r) => <span className="text-label text-muted-foreground">{r.occurredAt}</span>,
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle>{t('title')}</AdminPageTitle>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/learn">
            <ChevronLeft className="h-4 w-4" />
            {t('backToLearn')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="w-full max-w-[160px]">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className={selectClass} aria-label={t('type.label')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allTypes')}</SelectItem>
              {TYPES.map((k) => (
                <SelectItem key={k} value={k}>
                  {t(TYPE_KEY[k] ?? 'type.unknown')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.id}
        loading={isLoading}
        // 报错与“没有记录”分开：取不到数据不能显示成学员没学习。
        emptyState={
          error ? (
            <ErrorState
              dense
              message="学习记录加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <ListOrdered className="empty-state-icon" />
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
