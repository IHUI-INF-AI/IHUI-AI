// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Pin,
  FileText,
  FolderOpen,
} from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'

import { getNews, getNewsCategories } from '@ihui/api-client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  buildNewsArticlesQuery,
  NEWS_PAGE_SIZE,
  normalizeNewsArticleList,
  normalizeNewsCategories,
} from '@ihui/shared/news'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { formatDateOnly } from '@/lib/date-utils'
import { unwrapNewsResult } from '../../helpers'

const PAGE_SIZE = NEWS_PAGE_SIZE

export default function NewsCategoryPageClient() {
  const { id } = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const t = useTranslations('news')
  const tCommon = useTranslations('common')

  const categoriesQuery = useQuery({
    queryKey: ['news', 'categories'],
    queryFn: async () => normalizeNewsCategories(unwrapNewsResult(await getNewsCategories()).list),
  })

  const category = React.useMemo(
    () => categoriesQuery.data?.find((c) => c.id === id) ?? null,
    [categoriesQuery.data, id],
  )

  // 请求参数由共享构造器统一生成（与首页/RN/扩展同一出口，不再手拼接口地址）。
  const query = React.useMemo(
    () => buildNewsArticlesQuery({ page, pageSize: PAGE_SIZE, categoryId: id }),
    [id, page],
  )
  const articlesQuery = useQuery({
    queryKey: ['news', 'articles', 'category', query],
    queryFn: async () => unwrapNewsResult(await getNews(query)),
  })

  const data = articlesQuery.data ?? null
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = React.useMemo(() => normalizeNewsArticleList(data?.list), [data])

  const fmtDate = (v?: string | null) => formatDateOnly(v)

  if (categoriesQuery.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl items-center justify-center py-12">
        <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
      </div>
    )
  }

  if (categoriesQuery.error) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 py-12 text-center">
        <FolderOpen className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="text-body text-destructive">{toUserFriendlyMessage(categoriesQuery.error)}</p>
        <div className="flex items-center justify-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void categoriesQuery.refetch()}>
            {tCommon('retry')}
          </Button>
          <Link
            href="/news"
            className="inline-flex items-center gap-1 text-body text-primary transition-colors hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('backToList')}
          </Link>
        </div>
      </div>
    )
  }

  if (!category) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 py-12 text-center">
        <FolderOpen className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('notFound')}</p>
        <Link
          href="/news"
          className="inline-flex items-center gap-1 text-body text-primary transition-colors hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <Link
        href="/news"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-6 w-6 text-primary" />
          <h1 className="page-heading">{category.name}</h1>
        </div>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {articlesQuery.isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
        </div>
      ) : articlesQuery.error ? (
        <div className="form-error-box flex flex-wrap items-center justify-between gap-2">
          <span>{toUserFriendlyMessage(articlesQuery.error)}</span>
          <Button size="sm" variant="outline" onClick={() => void articlesQuery.refetch()}>
            {tCommon('retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link key={item.id} href={`/news/${item.id}`} className="group block">
              <Card className="overflow-hidden transition-colors hover:bg-accent">
                <CardContent className="min-[640px]:p-3 flex gap-4 p-3">
                  <div className="relative h-24 w-40 shrink-0 overflow-hidden rounded-md bg-muted">
                    <NewsCoverImage
                      fill
                      src={item.coverImage}
                      alt={item.title}
                      sizes="160px"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-center gap-2">
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-label font-medium text-primary">
                          <Pin className="h-3 w-3" />
                          {t('pinned')}
                        </span>
                      )}
                      <h2 className="font-medium transition-colors group-hover:text-primary">
                        {item.title}
                      </h2>
                    </div>
                    {item.summary && <p className="page-subtitle">{item.summary}</p>}
                    <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-label text-muted-foreground">
                      {item.authorName && <span>{item.authorName}</span>}
                      <span>{t('publishedAt', { date: fmtDate(item.publishedAt) })}</span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {t('viewCount', { count: item.viewCount })}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <span className="text-body text-muted-foreground">{t('total', { total })}</span>
          <div className="flex items-center gap-2">
            {page <= 1 ? (
              <span className="inline-flex h-9 cursor-not-allowed items-center gap-1 rounded-md border border-line-container bg-background px-3 text-body opacity-50">
                <ChevronLeft className="h-4 w-4" />
                {t('prev')}
              </span>
            ) : (
              <Link
                href={`/news/category/${id}?page=${page - 1}`}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-line-container bg-background px-3 text-body transition-colors hover:bg-accent"
              >
                <ChevronLeft className="h-4 w-4" />
                {t('prev')}
              </Link>
            )}
            <span className="text-body text-muted-foreground">
              {page} / {totalPages}
            </span>
            {page >= totalPages ? (
              <span className="inline-flex h-9 cursor-not-allowed items-center gap-1 rounded-md border border-line-container bg-background px-3 text-body opacity-50">
                {t('next')}
                <ChevronRight className="h-4 w-4" />
              </span>
            ) : (
              <Link
                href={`/news/category/${id}?page=${page + 1}`}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-line-container bg-background px-3 text-body transition-colors hover:bg-accent"
              >
                {t('next')}
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
