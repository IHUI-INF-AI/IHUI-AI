// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Eye, Pin, FileText } from 'lucide-react'
import { Card, CardContent } from '@ihui/ui-react'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import type { NewsListArticle } from '@ihui/shared/news'
import { NEWS_PAGE_SIZE } from '@ihui/shared/news'
import { fmtDate } from './helpers'
import { ListPager, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Props {
  items: NewsListArticle[]
  isLoading: boolean
  error: Error | null
  page: number
  totalPages: number
  total: number
  onPageChange: (p: number) => void
  onRetry?: () => void
  /** 已读文章 id(与 RN 共用 useNewsReadIds 的同一份存储口径) */
  readIds?: readonly string[]
  /** 点击文章时标记已读 */
  onItemOpen?: (id: string) => void
}

export function NewsList({
  items,
  isLoading,
  error,
  page,
  totalPages,
  total,
  onPageChange,
  onRetry,
  readIds = [],
  onItemOpen,
}: Props) {
  const t = useTranslations('news')
  const tc = useTranslations('common')

  return (
    <div className="min-w-0 space-y-4">
      {isLoading ? (
        <div className="space-y-3" role="status" aria-label={t('loading')}>
          {[0, 1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 min-[640px]:p-4">
                <div className="animate-pulse space-y-2.5">
                  <div className="h-4 w-3/4 rounded-md bg-muted" />
                  <div className="h-3.5 w-full rounded-md bg-muted/80" />
                  <div className="h-3.5 w-2/3 rounded-md bg-muted/80" />
                  <div className="flex gap-3 pt-1">
                    <div className="h-3 w-16 rounded-md bg-muted/70" />
                    <div className="h-3 w-24 rounded-md bg-muted/70" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          message={(error as Error).message || tc('loadFailed')}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <Empty icon={FileText} title={t('empty')} />
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const read = readIds.includes(item.id)
            return (
              <Link
                key={item.id}
                href={`/news/${item.id}`}
                className="group block"
                onClick={() => onItemOpen?.(item.id)}
              >
                <Card
                  className={`overflow-hidden transition-colors hover:bg-accent/40${read ? ' opacity-60' : ''}`}
                >
                  <CardContent className="flex gap-4 p-4 min-[640px]:p-4">
                    {item.coverImage ? (
                      <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-muted @[520px]:h-[88px] @[520px]:w-[132px]">
                        <NewsCoverImage
                          fill
                          src={item.coverImage}
                          alt={item.title}
                          // 首条新闻封面是列表 LCP,加 priority 预加载;其余懒加载
                          priority={idx === 0 && page === 1}
                          loading={idx === 0 && page === 1 ? 'eager' : 'lazy'}
                          sizes="(max-width: 640px) 112px, 132px"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start gap-2">
                        {item.isPinned && (
                          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-label font-medium leading-none text-primary">
                            <Pin className="h-3 w-3" />
                            {t('pinned')}
                          </span>
                        )}
                        <h2
                          className={`min-w-0 flex-1 text-title transition-colors group-hover:text-primary${read ? ' text-muted-foreground' : ''}`}
                        >
                          <span className="line-clamp-2">{item.title}</span>
                        </h2>
                      </div>
                      {item.summary && (
                        <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-3 text-label text-muted-foreground">
                        {item.authorName && (
                          <>
                            <span className="font-medium text-foreground/75">
                              {item.authorName}
                            </span>
                            <span aria-hidden className="text-muted-foreground/40">
                              ·
                            </span>
                          </>
                        )}
                        <span>{t('publishedAt', { date: fmtDate(item.publishedAt) })}</span>
                        <span aria-hidden className="text-muted-foreground/40">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye className="h-3.5 w-3.5" />
                          {t('viewCount', { count: item.viewCount })}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}

      {total > NEWS_PAGE_SIZE && (
        <ListPager
          summary={t('total', { total })}
          page={page}
          totalPages={totalPages}
          pageLabel={`${page} / ${totalPages}`}
          prevLabel={t('prev')}
          nextLabel={t('next')}
          onPrev={() => onPageChange(Math.max(1, page - 1))}
          onNext={() => onPageChange(page + 1)}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
