// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils'
import { useEffect, useState, type CSSProperties } from 'react'
import dynamic from 'next/dynamic'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ChevronRight, Heart, MessageSquare, Newspaper } from 'lucide-react'

import { getNewsById } from '@ihui/api-client'
import { useNewsFavorites } from '@ihui/shared/hooks/use-news-favorites'
import {
  NEWS_READING_PREFERENCES_DEFAULT,
  normalizeNewsArticleDetail,
  normalizeNewsStoryContext,
  isAggregatorNewsCover,
  sanitizeNewsArticleContent,
  type NewsReadingPreferences,
} from '@ihui/shared/news'
import { SITE_ORIGIN } from '@ihui/shared/share'
import { ArticleInsightPanel } from './ArticleInsightPanel'
import {
  NEWS_READER_BODY_ID,
  NEWS_READER_COMMENTS_ID,
  NEWS_READER_RELATED_ID,
  NEWS_READER_STORY_ID,
  NEWS_READER_SUMMARY_ID,
  loadNewsReaderPreferences,
  readerFontStyle,
  saveNewsReaderPreferences,
} from './news-reader'
import { NewsFavoriteButton } from '@/components/news/NewsFavoriteButton'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { NEWS_WEB_STORAGE } from '../news-storage'
import { useAuthStore } from '@/stores/auth'
import { StoryTracePanel } from './StoryTracePanel'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { Badge } from '@/components/data'
import { PageShell, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Breadcrumb } from '@/components/layout'
import { HotNews } from '@/components/operation/HotNews'
import { NewsInteraction } from '@/components/news/NewsInteraction'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { NewsComments } from '@/components/news/NewsComments'
import { RelatedNewsPanel } from './RelatedNewsPanel'
import { formatDateOnly as fmtDate } from '@/lib/date-utils'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { unwrapNewsResult } from '../helpers'
import { decodeNewsHtmlEntities } from '@ihui/shared/news/reading'

/** 阅读工具条(批注/海报/大纲/设置)与 DOMPurify 正文渲染按需加载,新闻详情入口不再预打包整套阅读器。 */
const NewsReaderBar = dynamic(() => import('./NewsReaderBar').then((m) => m.NewsReaderBar), {
  loading: () => null,
})
const SafeHtml = dynamic(() => import('@/components/common/SafeHtml').then((m) => m.SafeHtml), {
  loading: () => null,
})

/** 纯文本归一：用于判断正文是否只是摘要的 HTML 包装，避免详情页同一段话重复展示。 */
function plainTextOf(html: string): string {
  return decodeNewsHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

export default function NewsDetailPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('news')
  const tc = useTranslations('common')
  const authUserId = useAuthStore((s) => s.user?.id ?? null)
  const [readerPrefs, setReaderPrefs] = useState<NewsReadingPreferences>({
    ...NEWS_READING_PREFERENCES_DEFAULT,
  })
  const [focusMode, setFocusMode] = useState(false)
  useEffect(() => {
    setReaderPrefs(loadNewsReaderPreferences())
  }, [])
  const handleReaderPrefsChange = (next: NewsReadingPreferences) => {
    setReaderPrefs(next)
    saveNewsReaderPreferences(next)
  }
  const { favoriteIds, toggleFavorite } = useNewsFavorites(NEWS_WEB_STORAGE, {
    accountId: authUserId,
  })

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['news', 'article', id],
    // 详情取数/裸行归一/标签拆分统一走 api-client + @ihui/shared/news,与 RN 详情屏同一份实现。
    queryFn: async () => {
      const payload = unwrapNewsResult(await getNewsById(id))
      return {
        article: normalizeNewsArticleDetail(payload.article),
        story: normalizeNewsStoryContext(payload.story),
      }
    },
  })
  const article = data?.article ?? null
  const story = data?.story ?? null

  useEffect(() => {
    if (!article?.title) return
    const previous = document.title
    document.title = `${article.title} — 智汇 AI`
    return () => {
      if (document.title !== previous) document.title = previous
    }
  }, [article?.title])

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error || !data || !article)
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
        <Link
          href="/news"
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

  const tags = article.tags
  const likeCount = article.likeCount
  const favoriteCount = article.favoriteCount
  const commentCount = article.commentCount
  const summaryText = (article.summary || '').trim()
  const contentHtml = sanitizeNewsArticleContent(article.content ?? '')
  const readerArticle =
    contentHtml === article.content ? article : { ...article, content: contentHtml }
  const contentRepeatsSummary = summaryText.length > 0 && plainTextOf(contentHtml) === summaryText
  const hasFullBody = Boolean(contentHtml.trim()) && !contentRepeatsSummary
  const readingHtml = hasFullBody ? contentHtml : article.summary || contentHtml
  const readerStyle = readerFontStyle(readerPrefs, focusMode)

  // 2026-08-02 P0-5 GEO 强化:Article JSON-LD 注入(客户端渲染,Googlebot 2024+ 可解析)
  const articleJsonLd = generateArticleSchema({
    headline: article.title,
    description: article.summary || article.title,
    url: `${SITE_ORIGIN}/news/${article.id}`,
    datePublished: article.originalPublishedAt || article.publishedAt || new Date().toISOString(),
    authorName: article.authorName || '智汇 AI',
    keywords: tags.length > 0 ? tags : ['IHUI AI', 'AI 资讯'],
    articleBody: plainTextOf(contentHtml).slice(0, 5000),
    articleSection: 'AI 资讯',
    imageUrl: isAggregatorNewsCover(article.coverImage)
      ? `${SITE_ORIGIN}/news-cover?title=${encodeURIComponent(article.title)}&v=2`
      : article.coverImage || undefined,
    inLanguage: 'zh-CN',
  })

  return (
    <PageShell
      backFallbackHref="/news"
      className={`news-desk mx-auto w-full ${focusMode ? 'max-w-4xl' : 'max-w-6xl'} space-y-4`}
    >
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的输入会提前闭合脚本标签导致 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(articleJsonLd) }}
      />
      <Breadcrumb
        items={[{ label: t('title'), href: '/news' }, { label: t('detail') }]}
        separator={<ChevronRight className="h-3.5 w-3.5" />}
      />

      <div
        className={focusMode ? undefined : 'news-split'}
        style={{ '--news-aside-w': '292px' } as CSSProperties}
      >
        <div className="news-detail-main min-w-0 space-y-5">
          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <header className="space-y-3 pb-4">
                <h1 className="page-title">{article.title}</h1>
                {article.summary && hasFullBody && (
                  <p id={NEWS_READER_SUMMARY_ID} className="text-label text-muted-foreground">
                    <span>{article.summary}</span>
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
                  {article.authorName && (
                    <span className="font-medium text-foreground">{article.authorName}</span>
                  )}
                  <span>
                    {t('publishedAt', {
                      date: fmtDate(article.originalPublishedAt ?? article.publishedAt),
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {t('viewCount', { count: article.viewCount })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <NewsFavoriteButton
                      articleId={article.id}
                      favorited={favoriteIds.includes(article.id)}
                      onToggle={toggleFavorite}
                      showLabel
                      className="-my-1"
                    />
                    {typeof favoriteCount === 'number' && favoriteCount > 0 && (
                      <span className="tabular-nums">{favoriteCount}</span>
                    )}
                  </span>
                  {typeof likeCount === 'number' && (
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5" />
                      {likeCount} {t('interaction.like')}
                    </span>
                  )}
                  {typeof commentCount === 'number' && (
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {commentCount} {t('comments.title')}
                    </span>
                  )}
                </div>
              </header>

              <ArticleInsightPanel article={article} />

              {article.coverImage && (
                <div className="my-4 overflow-hidden rounded-lg">
                  <NewsCoverImage
                    src={article.coverImage}
                    alt={article.title}
                    width={1200}
                    height={630}
                    className="max-h-[420px] w-full object-cover"
                    style={{ width: '100%', height: 'auto' }}
                  />
                </div>
              )}

              <NewsReaderBar
                article={readerArticle}
                readingHtml={readingHtml}
                focusMode={focusMode}
                onFocusModeChange={setFocusMode}
                prefs={readerPrefs}
                onPrefsChange={handleReaderPrefsChange}
              />

              <div
                id={NEWS_READER_BODY_ID}
                className="mx-auto w-full scroll-mt-20"
                style={{
                  fontSize: `${readerStyle.fontSize}px`,
                  lineHeight: readerStyle.lineHeight,
                  maxWidth: `${readerStyle.maxWidth}px`,
                }}
              >
                {hasFullBody ? (
                  <SafeHtml
                    html={contentHtml}
                    className="prose max-w-none pt-2 dark:prose-invert"
                    style={{ fontSize: 'inherit', lineHeight: 'inherit' }}
                  />
                ) : readingHtml ? (
                  <p className="whitespace-pre-line pb-2 text-foreground/90">
                    {article.summary || plainTextOf(contentHtml)}
                  </p>
                ) : (
                  <div className="space-y-3 rounded-xl bg-muted-soft p-4 text-body-sm text-muted-foreground">
                    <p>当前资讯暂无正文摘要，可点击上方「查看原文」阅读原始内容。</p>
                    <AiAssistButton ctx={{ channel: 'list', errorCode: 'news.reader.no_summary' }} />
                  </div>
                )}
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-4">
                  <span className="text-label text-muted-foreground">{t('tags')}</span>
                  {tags.map((tag: string) => (
                    <Badge key={tag} variant="primary">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end mt-4 pt-4">
                <NewsInteraction likeCount={likeCount ?? 0} favoriteCount={favoriteCount ?? 0} />
              </div>
            </CardContent>
          </Card>

          {story && (
            <div id={NEWS_READER_STORY_ID} className="scroll-mt-20">
              <StoryTracePanel story={story} />
            </div>
          )}

          {!focusMode && (
            <div id={NEWS_READER_COMMENTS_ID} className="scroll-mt-20">
              <NewsComments articleId={id} />
            </div>
          )}
        </div>

        {!focusMode && (
          <aside className="news-detail-aside min-w-0">
            <div id={NEWS_READER_RELATED_ID} className="sticky top-4 z-10 scroll-mt-20 space-y-4">
              <RelatedNewsPanel articleId={article.id} categoryId={article.categoryId} />
              <HotNews limit={5} />
            </div>
          </aside>
        )}
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
