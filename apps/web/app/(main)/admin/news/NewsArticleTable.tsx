// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Download, Edit, Newspaper, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { exportToExcel } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import {
  Badge,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'

import { PAGE_SIZE, selectClass, type Article } from './types'
import type { useNewsArticles } from './useNewsArticles'
import { formatDate } from '@/lib/date-utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'

type Props = ReturnType<typeof useNewsArticles>

export function NewsArticleTable(props: Props) {
  const t = useTranslations('admin.news')
  const {
    search,
    setSearch,
    categoryId,
    setCategoryId,
    status,
    setStatus,
    page,
    setPage,
    total,
    articles,
    isLoading,
    error,
    categories,
    openCreate,
    openEdit,
    handleDelete,
    deleteMut,
  } = props

  function handleExport() {
    const list = (articles as unknown as Record<string, unknown>[]).map((r) => ({
      ...r,
      published: (r as { isPublished?: boolean }).isPublished ? t('published') : t('unpublished'),
    }))
    exportToExcel(
      t('articlesTitle'),
      [
        { key: 'id', title: 'ID' },
        { key: 'title', title: t('colTitle') },
        { key: 'categoryName', title: t('colCategory') },
        { key: 'authorName', title: t('colAuthor') },
        { key: 'viewCount', title: t('colViewCount') },
        { key: 'published', title: t('colStatus') },
        { key: 'createdAt', title: t('colCreatedAt') },
      ],
      list,
    )
  }

  const columns: Column<Article>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (article) => (
        <div>
          <div className="flex items-center gap-2 font-medium">
            {article.isPinned ? (
              <span className="inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label font-medium text-amber-600 dark:text-amber-500">
                {t('pinned')}
              </span>
            ) : null}
            <TruncatedText value={article.title} className="block max-w-xs" />
          </div>
          {article.summary ? (
            <div className="line-clamp-2 max-w-xs break-words text-label text-muted-foreground">
              {article.summary}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'categoryName',
      title: t('colCategory'),
      render: (article) => article.categoryName ?? <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'authorName',
      title: t('colAuthor'),
      render: (article) => article.authorName ?? <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'viewCount',
      title: t('colViewCount'),
      render: (article) => article.viewCount,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (article) => {
        const published = article.isPublished
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-label font-medium',
                published
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                published ? 'bg-emerald-500' : 'bg-muted-foreground',
              )}
            />
            {published ? t('published') : t('unpublished')}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (article) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {formatDate(article.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (article) => (
        <div className="flex flex-nowrap items-center justify-end gap-1">
          <HasPermi code="system:news:edit">
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0"
                onClick={() => openEdit(article)}
              >
                <Edit className="h-4 w-4 shrink-0" />
              </Button>
            </Tooltip>
          </HasPermi>
          <HasPermi code="system:news:remove">
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  onClick={() => handleDelete(article)}
                  disabled={deleteMut.isPending}
                  className="shrink-0"
                  iconClassName="h-4 w-4 shrink-0"
                />
              </span>
            </Tooltip>
          </HasPermi>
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
          aria-label={t('search')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="w-full max-w-[180px]">
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className={selectClass} aria-label={t('allCategories')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allCategories')}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-full max-w-[160px]">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={selectClass} aria-label={t('allStatus')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allStatus')}</SelectItem>
              <SelectItem value="1">{t('published')}</SelectItem>
              <SelectItem value="0">{t('unpublished')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <HasPermi code="system:news:export">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
        </HasPermi>
        <HasPermi code="system:news:add">
          <Button onClick={openCreate} size="sm" className="ml-auto">
            <Plus className="h-4 w-4" />
            {t('create')}
          </Button>
        </HasPermi>
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : articles}
        rowKey={(article) => article.id}
        loading={isLoading}
        emptyState={
          error ? (
            <div className="text-destructive">{toUserFriendlyMessage(error)}</div>
          ) : (
            <div className="py-3">
              <Newspaper className="empty-state-icon" />
              {t('noData')}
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
