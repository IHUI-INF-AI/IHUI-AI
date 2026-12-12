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

interface NewsCategory {
  id: string
  name: string
  sort: number
  status: number
}

interface NewsArticle {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
  authorName?: string | null
  categoryId?: string | null
  viewCount: number
  publishedAt?: string | null
  isPinned?: boolean
}

interface ArticlesData {
  list: NewsArticle[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * 资讯分类页承载器:分类解析 + 文章分页取数 + 导航注入,渲染体走共享屏 NewsCategoryScreen。
 * web 有地址栏,分页维持 `?page=` 语义(屏的 page/totalPages/onPageChange 槽位);
 * 触底追加(hasMore/onLoadMore)不接,与移动端形态互斥。
 */
export default function NewsCategoryPageClient() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations()

  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const categoriesQuery = useQuery({
    queryKey: ['news', 'categories'],
    queryFn: () => apiOrThrow<{ list: NewsCategory[] }>(`/api/news/categories`),
  })

  const category = useMemo(
    () => categoriesQuery.data?.list?.find((c) => c.id === id) ?? null,
    [categoriesQuery.data, id],
  )

  const articlesQuery = useQuery({
    queryKey: ['news', 'articles', 'category', id, page],
    queryFn: () =>
      apiOrThrow<ArticlesData>(
        `/api/news/articles?${new URLSearchParams({
          page: String(page),
          pageSize: String(PAGE_SIZE),
          categoryId: id,
        }).toString()}`,
      ),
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
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const articlesError = articlesQuery.error

  return (
    <NewsCategoryScreen
      t={t}
      categoryName={category?.name ?? null}
      items={articlesQuery.data?.list ?? []}
      total={total}
      loading={categoriesQuery.isLoading || articlesQuery.isLoading}
      error={articlesError ? messageOf(articlesError) : ''}
      onBack={onBack}
      onRefresh={onRefresh}
      onRetry={() => { onRefresh() }}
      onSelect={onSelect}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
