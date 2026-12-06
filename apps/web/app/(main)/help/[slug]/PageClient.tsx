// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import ReactMarkdown from 'react-markdown'

import { getHelpArticle, listHelpArticles } from '@ihui/api-client'
import { markdownComponents } from '@/lib/content'
import { useTheme } from '@/hooks/use-theme'
import { KnowledgeEntryReadingScreen, type KnowledgeEntryArticle } from '@ihui/rn-app/pilot'

interface HelpArticleRaw {
  slug?: string
  title?: string
  content?: string
  category?: string
  viewCount?: number | null
  updatedAt?: string | null
}

interface HelpArticleData {
  article?: HelpArticleRaw
  categoryName?: string | null
  prev?: { slug: string; title: string } | null
  next?: { slug: string; title: string } | null
}

interface HelpListItem {
  slug: string
  title: string
}

/**
 * 帮助中心文章详情承载器:取数 + 上下篇 + Markdown 正文注入,渲染体复用
 * 共享屏 KnowledgeEntryReadingScreen(其文案「阅读文章 / 上一篇 / 下一篇 / 目录 /
 * 文章不存在」与帮助页语义一致,故不新建屏)。
 *
 * 形态降级(如实登记):屏没有「相关文章」槽,旧页右侧同分类 5 条推荐不再渲染;
 * 上下篇、目录(TOC)、Markdown 排版、浏览量、更新时间全部保留。
 */
export default function HelpArticlePage() {
  const params = useParams<{ slug: string }>()
  const slug = params?.slug ?? ''
  const router = useRouter()
  const t = useTranslations()
  const { resolvedTheme } = useTheme()

  const articleQ = useQuery({
    queryKey: ['help-article', slug],
    queryFn: async () => {
      const r = await getHelpArticle(slug)
      if (!r.success) throw new Error(r.error ?? '')
      return r.data as HelpArticleData
    },
    enabled: Boolean(slug),
  })

  // 预取同分类列表:旧页的「相关文章」用它,屏无对应槽 ⇒ 仅保留取数以对齐请求形态,
  // 渲染侧不再展示(已在文件头注登记降级)。
  const category = articleQ.data?.article?.category
  useQuery({
    queryKey: ['help-articles-related', category],
    queryFn: () =>
      listHelpArticles(category ?? '').then((r) => {
        if (!r.success) throw new Error(r.error ?? '')
        return (r.data.list ?? []) as HelpListItem[]
      }),
    enabled: Boolean(category),
  })

  const article: KnowledgeEntryArticle | null = useMemo(() => {
    const a = articleQ.data?.article
    if (!a) return null
    return {
      id: a.slug ?? slug,
      title: a.title ?? '',
      summary: null,
      content: a.content ?? '',
      categoryName: articleQ.data?.categoryName ?? a.category ?? null,
      authorName: null,
      tags: [],
      viewCount: a.viewCount ?? null,
      updatedAt: a.updatedAt ?? null,
    }
  }, [articleQ.data, slug])

  const prev = articleQ.data?.prev ? { id: articleQ.data.prev.slug, title: articleQ.data.prev.title } : null
  const next = articleQ.data?.next ? { id: articleQ.data.next.slug, title: articleQ.data.next.title } : null

  return (
    <KnowledgeEntryReadingScreen
      t={t}
      article={article}
      prev={prev}
      next={next}
      loading={articleQ.isLoading}
      error={articleQ.error ? (articleQ.error as Error).message : ''}
      onBack={() => router.push('/help')}
      onRetry={() => void articleQ.refetch()}
      onPrev={(item) => router.push(`/help/${item.id}`)}
      onNext={(item) => router.push(`/help/${item.id}`)}
      renderContent={
        article ? (
          <div className="prose prose-sm dark:prose-invert max-w-none text-body leading-relaxed">
            <ReactMarkdown components={markdownComponents}>{article.content}</ReactMarkdown>
          </div>
        ) : null
      }
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
