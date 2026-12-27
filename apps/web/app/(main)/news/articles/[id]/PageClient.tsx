// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Newspaper } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'
import * as React from 'react'

import { getNewsById, recordBrowseVisit } from '@ihui/api-client'
import { useAuthStore } from '@/stores/auth'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { Empty, SafeHtml } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { formatLocaleDate } from '@/lib/format'

interface ArticleDetail {
  id: string
  title: string
  summary?: string | null
  content: string
  coverImage?: string | null
  authorName?: string | null
  categoryId?: string | null
  categoryName?: string | null
  viewCount: number
  publishedAt?: string | null
  isPinned?: boolean
}

interface DetailResponse {
  article: ArticleDetail
}

export default function ArticleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('articles')
  const tc = useTranslations('common')
  const locale = useLocale()
  const isAuthed = useAuthStore((s) => s.isAuthenticated)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['articles', 'detail', id],
    queryFn: async (): Promise<DetailResponse> => {
      // 公开详情页走匿名可读的 /api/news/articles/:id，禁止调用需登录的 /api/article/detail/:id
      const { article } = unwrapApiResult(await getNewsById(id))
      return {
        article: {
          id: article.id,
          title: article.title,
          summary: article.summary ?? null,
          content: article.content ?? '',
          coverImage: article.coverImage ?? null,
          authorName: article.authorName ?? null,
          categoryId: article.categoryId ?? null,
          categoryName: article.categoryName ?? null,
          viewCount: article.viewCount ?? 0,
          publishedAt: article.publishedAt ?? null,
          isPinned: Boolean(article.isPinned),
        },
      }
    },
  })

  // 浏览历史上报(2026-10-04,/member/history 页的写入侧):进详情页即记一条。
  // 口径与取舍:
  //   · fire-and-forget —— 上报失败绝不能打断阅读,故只吞错不重试、不弹提示。
  //   · **只在登录态发** —— /api/browse-history/visit 走 authenticate,匿名发会 401;
  //     而 fetchApi 对非 GET 的 401 会弹登录框(见 lib/api.ts requestLoginDialogForUnauthorized),
  //     那等于"匿名读一篇文章被弹登录框"。门控在 isAuthenticated 上就不存在这个副作用。
  //   · 依赖 article?.title —— 标题拿到才上报,列表页显示的是 title,空标题的行没意义。
  //   · article?.id 而非路由 id —— 后端认的是 news_articles.id。
  React.useEffect(() => {
    if (!isAuthed || !data?.article?.id) return
    void recordBrowseVisit({
      targetType: 'post',
      targetId: data.article.id,
      title: data.article.title,
    }).catch(() => {})
  }, [isAuthed, data?.article?.id, data?.article?.title])


  // 公开详情页写入文章标题，避免动态路由回落成工作区默认标题。
  const articleTitle = data?.article?.title
  React.useEffect(() => {
    if (!articleTitle) return
    const prev = document.title
    document.title = `${articleTitle} — 智汇 AI`
    return () => {
      document.title = prev
    }
  }, [articleTitle])

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href="/news/articles"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Newspaper} title={t('notFound')} />
        )}
      </div>
    )

  const article = data.article

  // 2026-08-02 P0-5 GEO 强化:Article JSON-LD 注入(客户端渲染,Googlebot 2024+ 可解析)
  const articleJsonLd = generateArticleSchema({
    headline: article.title,
    description: article.summary || article.title,
    url: `https://www.aizhs.top/articles/${article.id}`,
    datePublished: article.publishedAt || new Date().toISOString(),
    authorName: article.authorName || '智汇 AI',
    keywords: article.categoryName ? [article.categoryName] : ['IHUI AI'],
    articleBody: article.content.replace(/<[^>]*>/g, '').slice(0, 5000),
    articleSection: article.categoryName || '文章',
    imageUrl: article.coverImage || undefined,
    inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
  })

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:走唯一出口 jsonLdHtml(`<` → \u003c);裸 JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本导致 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(articleJsonLd) }}
      />
      <Link
        href="/news/articles"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <header className="space-y-3">
        <h1 className="page-heading">{article.title}</h1>
        {article.summary && <p className="text-label text-muted-foreground">{article.summary}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-muted-foreground">
          {article.authorName && <span>{article.authorName}</span>}
          {article.categoryName && <span>{article.categoryName}</span>}
          <span>{t('publishedAt', { date: formatLocaleDate(article.publishedAt, { locale }) })}</span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-4 w-4" />
            {t('viewCount', { count: article.viewCount })}
          </span>
        </div>
      </header>

      {article.coverImage && (
        <div className="overflow-hidden rounded-lg">
          <NewsCoverImage
            src={article.coverImage}
            alt={article.title}
            width={1200}
            height={630}
            priority
            className="max-h-[420px] w-full object-cover"
            style={{ width: '100%', height: 'auto' }}
          />
        </div>
      )}

      <Card>
        <CardContent className="min-[640px]:p-3 p-3">
          <SafeHtml
            html={article.content}
            className="prose prose-sm max-w-none dark:prose-invert"
          />
        </CardContent>
      </Card>

      <div className="flex items-center justify-center pt-2 text-muted-foreground">
        <Newspaper className="mr-2 h-4 w-4" />
        <span className="text-body">{article.authorName ?? ''}</span>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
