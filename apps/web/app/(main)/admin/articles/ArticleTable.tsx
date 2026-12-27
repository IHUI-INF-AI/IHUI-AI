// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useLocale, useTranslations } from 'next-intl'
import { formatLocalDateTime } from '@/lib/date-utils'
import { Button, Edit, FileText, Plus, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'

import { PAGE_SIZE, type Article, type ArticleStatus } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface ArticleTableProps {
  search: string
  setSearch: (v: string) => void
  status: 'all' | ArticleStatus
  setStatus: (v: 'all' | ArticleStatus) => void
  page: number
  setPage: (v: number | ((p: number) => number)) => void
  total: number
  articles: Article[]
  isLoading: boolean
  error: Error | null
  togglePending: boolean
  deletePending: boolean
  onToggle: (a: Article) => void
  onDelete: (a: Article) => void
  onEdit: (a: Article) => void
  onCreate: () => void
}

export function ArticleTable(props: ArticleTableProps) {
  const t = useTranslations('admin.articleTable')
  const locale = useLocale()
  const {
    search,
    setSearch,
    status,
    setStatus,
    page,
    setPage,
    total,
    articles,
    isLoading,
    error,
    togglePending,
    deletePending,
    onToggle,
    onDelete,
    onEdit,
    onCreate,
  } = props

  const columns: Column<Article>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (a) => <span className="font-medium">{a.title}</span>,
    },
    {
      key: 'authorName',
      title: t('colAuthor'),
      render: (a) => <span className="text-muted-foreground">{a.authorName ?? '—'}</span>,
    },
    {
      key: 'categoryName',
      title: t('colCategory'),
      render: (a) => <span className="text-muted-foreground">{a.categoryName ?? '—'}</span>,
    },
    { key: 'viewCount', title: t('colViews'), render: (a) => a.viewCount },
    {
      key: 'status',
      title: t('colStatus'),
      render: (a) => {
        const published = a.status === 'published'
        return (
          <Button
            variant="bare"
            onClick={() => onToggle(a)}
            disabled={togglePending}
            className={cn(
              'h-auto',
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium transition-colors',
              published
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500/20'
                : 'bg-muted text-muted-foreground hover:bg-muted/70',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-md',
                published ? 'bg-emerald-500' : 'bg-muted-foreground',
              )}
            />
            {published ? t('published') : t('draft')}
          </Button>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (a) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {formatLocalDateTime(a.createdAt, locale)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (a) => (
        <div className="flex flex-nowrap items-center justify-end gap-1">
          <Tooltip content={t('edit')}>
            <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => onEdit(a)}>
              <Edit className="h-4 w-4 shrink-0" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                onClick={() => onDelete(a)}
                disabled={deletePending}
                className="shrink-0"
                iconClassName="h-4 w-4 shrink-0"
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="flex gap-1 rounded-lg bg-muted/30 p-1">
          {(['all', 'draft', 'published'] as const).map((s) => (
            <TapTarget
              key={s}
              onClick={() => setStatus(s)}
              className={cn(
                'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
                status === s
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s === 'all' ? t('all') : s === 'draft' ? t('draft') : t('published')}
            </TapTarget>
          ))}
        </div>
        <Button onClick={onCreate} size="sm" className="ml-auto">
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : articles}
        rowKey={(a) => a.id}
        loading={isLoading}
        emptyState={
          error ? (
            <div className="text-destructive">{toUserFriendlyMessage(error)}</div>
          ) : (
            <div className="py-3">
              <FileText className="empty-state-icon" />
              {t('empty')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
