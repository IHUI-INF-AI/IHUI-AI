// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useMemo } from 'react'
import dynamic from 'next/dynamic'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'

import { getHelpArticle, listHelpArticles } from '@ihui/api-client'
import { Button, Loading, Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { cn } from '@/lib/utils'
import { extractToc } from '@/lib/content'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

const MarkdownBody = dynamic(
  () => import('@/components/docs/markdown-body').then((m) => m.MarkdownBody),
  {
    loading: () => null,
  },
)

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

export default function HelpArticlePage() {
  const params = useParams<{ slug: string }>()
  const slug = params?.slug ?? ''
  const router = useRouter()
  const t = useTranslations('help')
  const locale = useLocale()

  const articleQ = useQuery({
    queryKey: ['help-article', slug],
    queryFn: async () => {
      const r = await getHelpArticle(slug)
      if (!r.success) throw new Error(r.error ?? '')
      return r.data as HelpArticleData
    },
    enabled: Boolean(slug),
  })

  const category = articleQ.data?.article?.category
  const relatedQ = useQuery({
    queryKey: ['help-articles-related', category],
    queryFn: () =>
      listHelpArticles(category ?? '').then((r) => {
        if (!r.success) throw new Error(r.error ?? '')
        return (r.data.list ?? []) as HelpListItem[]
      }),
    enabled: Boolean(category),
  })

  const article = articleQ.data?.article
  const relatedItems = useMemo(
    () => (relatedQ.data ?? []).filter((item) => item.slug !== slug).slice(0, 5),
    [relatedQ.data, slug],
  )
  const toc = useMemo(() => extractToc(article?.content ?? ''), [article?.content])

  const dateFmt = createDateFormatter(locale, 'longDate')

  if (articleQ.isLoading) {
    return (
      <PageShell back={false} className="mx-auto w-full max-w-6xl">
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      </PageShell>
    )
  }

  if (articleQ.error || !article) {
    return (
      <PageShell back={false} className="mx-auto w-full max-w-4xl">
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => router.push('/help')}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          {t('backToList')}
        </Button>
        <div className="rounded-lg bg-destructive/10 p-3 text-body text-destructive">
          {toFriendlyOr(articleQ.error, t('notFound'))}
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell back={false} className="mx-auto w-full max-w-6xl">
      <Link
        href="/help"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <header className="space-y-2">
        <h1 className="page-heading">{article.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-4 w-4" />
            {articleQ.data?.categoryName ?? article.category ?? ''}
          </span>
          <span>
            {t('updatedAt')}: {formatWithDateFormatter(article.updatedAt, dateFmt)}
          </span>
          {typeof article.viewCount === 'number' ? (
            <span className="inline-flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {t('viewCount', { count: article.viewCount })}
            </span>
          ) : null}
        </div>
      </header>

      <div className="flex flex-col gap-8 min-[1024px]:flex-row">
        <article className="min-w-0 flex-1">
          <MarkdownBody content={article.content ?? ''} />
        </article>

        {toc.length > 0 || relatedItems.length > 0 ? (
          <aside className="w-full shrink-0 space-y-4 min-[1024px]:w-56">
            <div className="space-y-4 min-[1024px]:sticky min-[1024px]:top-4">
              {toc.length > 0 ? (
                <Card>
                  <CardContent className="p-3 min-[640px]:p-3">
                    <p className="mb-3 text-label font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('toc')}
                    </p>
                    <nav className="space-y-1">
                      {toc.map((item) => (
                        <a
                          key={item.id}
                          href={`#${item.id}`}
                          className={cn(
                            'block rounded px-2 py-1 text-body text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
                            item.level === 3 && 'pl-4',
                          )}
                        >
                          {item.text}
                        </a>
                      ))}
                    </nav>
                  </CardContent>
                </Card>
              ) : null}
              {relatedItems.length > 0 ? (
                <Card>
                  <CardContent className="p-3 min-[640px]:p-3">
                    <p className="mb-3 text-label font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('related')}
                    </p>
                    <nav className="space-y-1">
                      {relatedItems.map((item) => (
                        <Link
                          key={item.slug}
                          href={`/help/${item.slug}`}
                          className="block rounded px-2 py-1 text-body text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          {item.title}
                        </Link>
                      ))}
                    </nav>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>

      {articleQ.data?.prev || articleQ.data?.next ? (
        <nav className="flex items-center justify-between pt-4">
          {articleQ.data?.prev ? (
            <Link
              href={`/help/${articleQ.data.prev.slug}`}
              className="group flex items-center gap-2 rounded-md px-3 py-2 text-body transition-colors hover:bg-accent"
            >
              <ChevronLeft className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
              <span>
                <span className="block text-label text-muted-foreground">{t('prev')}</span>
                <span className="font-medium">{articleQ.data.prev.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {articleQ.data?.next ? (
            <Link
              href={`/help/${articleQ.data.next.slug}`}
              className="group flex items-center gap-2 rounded-md px-3 py-2 text-right text-body transition-colors hover:bg-accent"
            >
              <span>
                <span className="block text-label text-muted-foreground">{t('next')}</span>
                <span className="font-medium">{articleQ.data.next.title}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </PageShell>
  )
}
