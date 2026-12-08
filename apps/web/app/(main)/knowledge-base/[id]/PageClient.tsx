// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { getKnowledgeBase, getKnowledgeBaseCategories } from '@ihui/api-client'
import { MarkdownViewer } from '@/components/media'
import { KnowledgeEntryReadingScreen } from '@ihui/rn-app/pilot'

/** 后端 `GET /api/knowledge-base/:id` 回的是 `{ item }`(裸行),不是 `{ article }` */
interface KbItem {
  id: string
  title: string
  summary?: string | null
  content?: string | null
  coverImage?: string | null
  categoryId?: string | null
  authorId?: string | null
  isPublished?: boolean
  status?: number
  viewCount?: number | null
  createdAt?: string | null
  updatedAt?: string | null
}
interface KbDetailResp {
  item: KbItem
}
interface KbCategory {
  id: string
  name: string
}

/**
 * 知识库条目阅读承载器:取数 + 归一 + 导航注入,渲染体走共享屏 KnowledgeEntryReadingScreen。
 *
 * 2026-12-06 修:后端详情只回 `{ item }`(裸行),旧页按 `{ article, prev, next }` 读
 * ⇒ `data.article` 恒 undefined ⇒ 正文区运行时崩。本承载器把 `item` 如实归一成
 * `KnowledgeEntryArticle`;`categoryName` 用分类列表按 `categoryId` 解析;`authorName` /
 * `tags` / `prev` / `next` 后端未提供,如实留空(不编造)。正文经 renderContent 注入
 * MarkdownViewer,保住 web 的 Markdown 排版。
 */
export default function KBDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()

  const detailQuery = useQuery({
    queryKey: ['kb', 'detail', id],
    queryFn: () => getKnowledgeBase<KbDetailResp>(id),
  })

  const categoriesQuery = useQuery({
    queryKey: ['kb', 'categories'],
    queryFn: () => getKnowledgeBaseCategories<KbCategory>(),
  })

  const item = detailQuery.data?.success ? (detailQuery.data.data?.item ?? null) : null
  const categoryName = useMemo(() => {
    if (!item?.categoryId) return null
    const list = categoriesQuery.data?.success ? categoriesQuery.data.data?.list : undefined
    return list?.find((c) => c.id === item.categoryId)?.name ?? null
  }, [item?.categoryId, categoriesQuery.data])

  const article = useMemo(
    () =>
      item
        ? {
            id: item.id,
            title: item.title,
            summary: item.summary ?? null,
            content: item.content ?? '',
            categoryName,
            authorName: null,
            tags: [] as string[],
            viewCount: item.viewCount ?? 0,
            updatedAt: item.updatedAt ?? null,
          }
        : null,
    [item, categoryName],
  )

  const onBack = useCallback(() => router.push('/knowledge-base'), [router])
  const onRetry = useCallback(() => void detailQuery.refetch(), [detailQuery])

  const errorText = detailQuery.error
    ? detailQuery.error instanceof Error
      ? detailQuery.error.message
      : String(detailQuery.error)
    : detailQuery.data && detailQuery.data.success === false
      ? (detailQuery.data.error ?? '')
      : ''

  return (
    <KnowledgeEntryReadingScreen
      t={t}
      article={article}
      prev={null}
      next={null}
      loading={detailQuery.isLoading}
      error={errorText}
      onBack={onBack}
      onRetry={onRetry}
      renderContent={article ? <MarkdownViewer content={article.content} /> : undefined}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
