// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { NewsCategoryScreen } from '@ihui/rn-app/pilot'
import {
  buildNewsArticlesQuery,
  NEWS_PAGE_SIZE,
  newsArticlesQueryString,
  normalizeNewsArticleList,
  normalizeNewsCategories,
  toNewsCategoryArticle,
  type NewsArticlesPage,
  type NewsCategorySourceRow,
} from '@ihui/shared/news'

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * 资讯分类页承载器:分类解析 + 文章分页取数 + 导航注入,渲染体走共享屏 NewsCategoryScreen。
 * web 有地址栏,分页维持 `?page=` 语义(屏的 page/totalPages/onPageChange 槽位);
 * 触底追加(hasMore/onLoadMore)不接,与移动端形态互斥。
 * 分类归一/请求参数/条目映射统一来自 `@ihui/shared/news`(与 RN NewsCategoryScreen 同一份)。
 */
export default function NewsCategoryPageClient() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations()

  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const categoriesQuery = useQuery({
    queryKey: ['news', 'categories'],
    queryFn: () => apiOrThrow<{ list: NewsCategorySourceRow[] }>(`/api/news/categories`),
  })

  const category = useMemo(
    () => normalizeNewsCategories(categoriesQuery.data?.list).find((c) => c.id === id) ?? null,
    [categoriesQuery.data, id],
  )

  const articlesQuery = useQuery({
    queryKey: ['news', 'articles', 'category', id, page],
    queryFn: () => {
      const query = buildNewsArticlesQuery({ page, categoryId: id })
      return apiOrThrow<NewsArticlesPage>(`/api/news/articles?${newsArticlesQueryString(query)}`)
    },
  })

  const onBack = useCallback(() => router.push('/news'), [router])
  const onRefresh = useCallback(() => void articlesQuery.refetch(), [articlesQuery])
  const onSelect = useCallback((articleId: string) => router.push(`/news/${articleId}`), [router])
  const onPageChange = useCallback(
    (next: number) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('page', String(next))
      router.push(`/news/category/${id}?${params.toString()}`)
    },
    [router, searchParams, id],
  )

  const total = articlesQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE))
  const items = useMemo(
    () =>
      normalizeNewsArticleList(articlesQuery.data?.list).map((article) =>
        toNewsCategoryArticle(article),
      ),
    [articlesQuery.data],
  )
  const articlesError = articlesQuery.error

  return (
    <NewsCategoryScreen
      t={t}
      categoryName={category?.name ?? null}
      items={items}
      total={total}
      loading={categoriesQuery.isLoading || articlesQuery.isLoading}
      error={articlesError ? messageOf(articlesError) : ''}
      onBack={onBack}
      onRefresh={onRefresh}
      onRetry={() => {
        onRefresh()
      }}
      onSelect={onSelect}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
    />
  )
}
