// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { BookOpen } from 'lucide-react'
import { getNews } from '@ihui/api-client'
import { normalizeNewsArticleList, type NewsListArticle } from '@ihui/shared/news'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { unwrapNewsResult } from '../helpers'

interface Props {
  articleId: string
  categoryId?: string | null
}

/** 资讯详情侧栏「相关阅读」：优先同分类，不足时回落到最新文章。 */
export function RelatedNewsPanel({ articleId, categoryId }: Props) {
  const { data: items = [] } = useQuery({
    queryKey: ['news', 'related', articleId, categoryId ?? 'all'],
    queryFn: async () => {
      const payload = unwrapNewsResult(
        await getNews({ categoryId: categoryId ?? undefined, pageSize: 10, sort: 'latest' }),
      )
      return normalizeNewsArticleList(payload.list)
    },
    staleTime: 60_000,
  })
  const list: NewsListArticle[] = items.filter((row) => row.id !== articleId).slice(0, 5)
  if (list.length === 0) return null

  return (
    <section className="rounded-2xl bg-card p-4 shadow-elevation-sm">
      <h2 className="inline-flex items-center gap-1.5 text-body-sm font-semibold">
        <BookOpen className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        相关阅读
      </h2>
      <ul className="mt-3 space-y-3">
        {list.map((row) => (
          <li key={row.id}>
            <Link href={`/news/${row.id}`} className="group flex items-start gap-2.5">
              {row.coverImage ? (
                <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                  <NewsCoverImage
                    fill
                    src={row.coverImage}
                    alt={row.title}
                    sizes="64px"
                    className="h-full w-full object-cover"
                  />
                </span>
              ) : null}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-caption font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
                  {row.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5 text-badge text-muted-foreground">
                  {row.aiScore !== null && row.aiScore !== undefined && (
                    <span className="rounded bg-emerald-500/12 px-1 font-semibold text-emerald-700 dark:text-emerald-300">
                      AI {Math.round(row.aiScore)}
                    </span>
                  )}
                  {row.authorName && <span className="truncate">{row.authorName}</span>}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
