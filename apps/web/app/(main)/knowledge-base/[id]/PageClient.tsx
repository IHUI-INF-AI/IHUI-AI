// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'

import { getKnowledgeBase, getKnowledgeBaseCategories } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { extractToc } from '@/lib/content'
import { Loading, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

/** 正文 Markdown 渲染栈直接按需取单文件，避免经媒体组件总入口把其它查看器一并带入。 */
const MarkdownViewer = dynamic(
  () => import('@/components/media/MarkdownViewer').then((m) => m.MarkdownViewer),
  { loading: () => null },
)

interface KBArticle {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
  content: string
  categoryId?: string | null
  categoryName?: string | null
  authorName?: string | null
  tags?: string[]
  viewCount: number
  updatedAt: string
}

interface KBDetailData {
  article: KBArticle
  prev?: { id: string; title: string }
  next?: { id: string; title: string }
}

interface KBDetailPayload {
  article?: KBArticle | null
  item?: KBArticle | null
  prev?: { id: string; title: string } | null
  next?: { id: string; title: string } | null
}

export default function KBDetailPage() {
  const { id } = useParams<{ id: string }>()
  const locale = useLocale()
  const t = useTranslations('knowledgeBase.detail')
  const tKb = useTranslations('knowledgeBase')
  const tCommon = useTranslations('common')

  const { data, isLoading, error } = useQuery({
    queryKey: ['kb', 'detail', id],
    queryFn: async (): Promise<KBDetailData> => {
      const res = await getKnowledgeBase<KBDetailPayload>(id)
      if (!res.success) throw new Error(res.error || tCommon('loadFailed'))
      const raw = res.data
      const article = raw.article ?? raw.item ?? null
      if (!article) throw new Error(t('notFound'))
      return {
        article,
        prev: raw.prev ?? undefined,
        next: raw.next ?? undefined,
      }
    },
  })

  const dateFmt = createDateFormatter(locale, 'longDate')
  const categoryId = data?.article.categoryId
  const needCategoryName = Boolean(categoryId && !data?.article.categoryName)
  const categoriesQ = useQuery({
    queryKey: ['kb', 'categories'],
    queryFn: async () => {
      const res = await getKnowledgeBaseCategories()
      return res.success ? (res.data.list ?? []) : []
    },
    enabled: needCategoryName,
    staleTime: 5 * 60 * 1000,
  })

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tCommon('loading')}
      </div>
    )

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <Link
          href="/knowledge-base"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{tKb('backToList')}</span>
        </Link>
        <div className="form-error-box">{toUserFriendlyMessage(error) ?? t('notFound')}</div>
      </div>
    )

  const article = data.article
  const resolvedCategoryName =
    article.categoryName ?? categoriesQ.data?.find((c) => c.id === categoryId)?.name ?? null
  const toc = extractToc(article.content)

  return (
    <div className="py-4 mx-auto w-full max-w-6xl space-y-4 px-4">
      <Link
        href="/knowledge-base"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{tKb('backToList')}</span>
      </Link>

      <header className="space-y-2">
        <h1 className="page-heading">{article.title}</h1>
        {article.summary && <p className="text-label text-muted-foreground">{article.summary}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-muted-foreground">
          {article.authorName && <span>{article.authorName}</span>}
          {resolvedCategoryName && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-label">
              {resolvedCategoryName}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            {formatWithDateFormatter(article.updatedAt, dateFmt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-4 w-4" />
            {t('viewCount', { count: article.viewCount })}
          </span>
        </div>
        {article.tags && article.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {article.tags.map((tag: string) => (
              <StatusPill
                key={tag}
                className="rounded-md bg-primary/10 px-2 py-0.5 text-label text-primary"
              >
                {tag}
              </StatusPill>
            ))}
          </div>
        )}
      </header>

      {article.coverImage && (
        <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl bg-muted">
          <Image
            src={article.coverImage}
            alt={article.title}
            fill
            sizes="(max-width: 1152px) 100vw, 1152px"
            className="object-cover"
            priority
          />
        </div>
      )}

      <div className="flex flex-col gap-8 min-[1024px]:flex-row">
        <article className="min-w-0 flex-1">
          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <MarkdownViewer content={article.content} />
            </CardContent>
          </Card>
        </article>

        {toc.length > 0 && (
          <aside className="w-full shrink-0 min-[1024px]:w-56">
            <div className="min-[1024px]:sticky min-[1024px]:top-4">
              <Card>
                <CardContent className="min-[640px]:p-3 p-3">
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
            </div>
          </aside>
        )}
      </div>

      <nav className="flex items-center justify-between mt-4 pt-4">
        {data.prev ? (
          <Link
            href={`/knowledge-base/${data.prev.id}`}
            className="group flex items-center gap-2 rounded-md px-3 py-2 text-body transition-colors hover:bg-accent"
          >
            <ChevronLeft className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
            <span>
              <span className="block text-label text-muted-foreground">{t('prev')}</span>
              <span className="font-medium">{data.prev.title}</span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {data.next ? (
          <Link
            href={`/knowledge-base/${data.next.id}`}
            className="group flex items-center gap-2 rounded-md px-3 py-2 text-right text-body transition-colors hover:bg-accent"
          >
            <span>
              <span className="block text-label text-muted-foreground">{t('next')}</span>
              <span className="font-medium">{data.next.title}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
