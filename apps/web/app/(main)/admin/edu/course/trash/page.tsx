// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { BookOpen, Button, ChevronLeft, RotateCcw, StatusPill } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { formatDateOnly } from '@/lib/date-utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { STAGE_KEY, AUDIT_KEY, badgeToneCls } from '../helpers'

interface Course {
  id: number
  title: string
  subtitle: string | null
  stage: string | null
  auditStatus: number
  creator: string | null
  updatedAt: string
}

const PAGE_SIZE = 10
const API = '/api/admin/zhs-legacy/courses'

export default function EduCourseTrashPage() {
  const t = useTranslations('admin.edu.course.trash')
  const tc = useTranslations('admin.edu.course.index')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'course', 'trash', debounced, page],
    queryFn: () =>
      eduApi<PageData<Course>>(
        `${API}${buildQs({ page, pageSize: PAGE_SIZE, status: 'trash', title: debounced })}`,
      ),
    retry: false,
  })

  const restoreMut = useMutation({
    mutationFn: (id: number) => eduApi(`${API}/${encodeURIComponent(String(id))}/restore`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('restoreSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const destroyMut = useMutation({
    mutationFn: (id: number) => eduApi(`${API}/${encodeURIComponent(String(id))}/purge`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('destroySuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])
  const rows = data?.list ?? []

  const columns: Column<Course>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (c) => (
        <div>
          <div className="font-medium">{c.title}</div>
          {c.subtitle && (
            <div className="max-w-xs break-words text-label text-muted-foreground">
              {c.subtitle}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'stage',
      title: tc('colStage'),
      render: (c) => (
        <StatusPill className={badgeToneCls(Number(c.stage) === 2)}>
          {tc(STAGE_KEY[Number(c.stage ?? 0)] ?? 'stage.0')}
        </StatusPill>
      ),
    },
    {
      key: 'auditStatus',
      title: tc('colAudit'),
      render: (c) => (
        <StatusPill className={badgeToneCls(c.auditStatus === 4)}>
          {tc(AUDIT_KEY[c.auditStatus] ?? 'audit.unknown')}
        </StatusPill>
      ),
    },
    { key: 'creator', title: tc('colCreator'), render: (c) => c.creator || '-' },
    {
      key: 'updatedAt',
      title: t('colDeletedAt'),
      render: (c) => (
        <span className="text-label text-muted-foreground">
          {c.updatedAt ? formatDateOnly(c.updatedAt) : '-'}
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
              <RowDeleteButton
                onClick={() => {
                  void confirmDialog({ title: t('confirmDestroy') }).then((ok) => {
                    if (ok) destroyMut.mutate(c.id)
                  })
                }}
                disabled={destroyMut.isPending}
              >
                {t('destroy')}
              </RowDeleteButton>
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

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
        rowKey={(c) => String(c.id)}
        loading={isLoading}
        // 接口报错与"回收站为空"必须分开：报错说明取不到数据，不能让人以为课程已被清空。
        emptyState={
          error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={t('retry')}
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