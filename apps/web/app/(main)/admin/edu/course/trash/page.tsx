// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { cn } from '@/lib/utils'
import { BookOpen, Button, ChevronLeft, RotateCcw, Trash2 } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { formatDateOnly } from '@/lib/date-utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'

interface Course {
  id: string
  title: string
  intro: string | null
  categoryName: string | null
  lecturerName: string | null
  price: string
  isFree: boolean
  deletedAt: string | null
}

const PAGE_SIZE = 10

export default function EduCourseTrashPage() {
  const t = useTranslations('admin.edu.course.trash')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'course', 'trash', debounced, page],
    queryFn: () =>
      eduApi<PageData<Course>>(
        `/api/admin/courses${buildQs({ page, pageSize: PAGE_SIZE, status: 'trash', search: debounced })}`,
      ),
  })

  const restoreMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/courses/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('restoreSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course', 'trash'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const destroyMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/courses/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('destroySuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course', 'trash'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const total = data?.total ?? 0
  const rows = data?.list ?? []

  const columns: Column<Course>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (c) => (
        <div>
          <div className="font-medium">{c.title}</div>
          {c.intro && (
            <div className="max-w-xs break-words text-label text-muted-foreground">{c.intro}</div>
          )}
        </div>
      ),
    },
    { key: 'categoryName', title: t('colCategory'), render: (c) => c.categoryName ?? '-' },
    { key: 'lecturerName', title: t('colLecturer'), render: (c) => c.lecturerName ?? '-' },
    {
      key: 'price',
      title: t('colPrice'),
      render: (c) => (
        <span
          className={cn(
            'text-label font-medium',
            c.isFree ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400',
          )}
        >
          {c.isFree ? t('free') : c.price}
        </span>
      ),
    },
    {
      key: 'deletedAt',
      title: t('colDeletedAt'),
      render: (c) => (
        <span className="text-label text-muted-foreground">
          {c.deletedAt ? formatDateOnly(c.deletedAt) : '-'}
        </span>
      ),
    },
    {
      key: 'action',
      title: t('colAction'),
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('restore')}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => restoreMut.mutate(c.id)}
                disabled={restoreMut.isPending}
              >
                <RotateCcw className="h-4 w-4" />
                {t('restore')}
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('destroy')}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void confirmDialog({ title: t('confirmDestroy') }).then((ok) => {
                    if (ok) destroyMut.mutate(c.id)
                  })
                }}
                className="text-destructive hover:text-destructive"
                disabled={destroyMut.isPending}
              >
                <Trash2 className="h-4 w-4" />
                {t('destroy')}
              </Button>
            </span>
          </Tooltip>
        </div>
      ),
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
          <Link href="/admin/edu/course">
            <ChevronLeft className="h-4 w-4" />
            {t('backToCourse')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(c) => c.id}
        loading={isLoading}
        // 接口报错与"回收站为空"必须分开：报错说明取不到数据，不能让人以为课程已被清空。
        emptyState={
          error ? (
            <ErrorState
              dense
              message="回收站课程加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <BookOpen className="empty-state-icon" />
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
