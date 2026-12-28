// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Newspaper, ArrowLeft } from 'lucide-react'
import { Eye, Flame } from '@/components/icons/lucide-safe'

import { getNews } from '@ihui/api-client'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { Empty, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { formatLocaleDate } from '@/lib/format'

const PAGE_SIZE = 20

export default function HotArticlesPage() {
  const t = useTranslations('articles')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [page, setPage] = React.useState(1)

  // 客户端热榜页补齐浏览器标题，避免继承工作区默认标题。
  const hotTitle = t('hotTitle')
  React.useEffect(() => {
    const prev = document.title
    document.title = `${hotTitle} — 智汇 AI`
    return () => {
      document.title = prev
    }
  }, [hotTitle])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['articles', 'hot', page],
    queryFn: async () => {
      // 匿名可读热榜：复用公开资讯分页接口的 score 排序（与 /api/news/hot 同口径），禁止调用需登录的 /api/article/hot
      const r = await getNews({ page, pageSize: PAGE_SIZE, sort: 'score' })
      return unwrapApiResult(r)
    },
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = data?.list ?? []


  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Flame className="h-6 w-6 text-orange-500" />
          <h1 className="page-heading">{t('hotTitle')}</h1>
        </div>
        <p className="text-label text-muted-foreground">{t('hotSubtitle')}</p>
      </header>

      <Link
        href="/news/articles"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <Empty icon={Flame} title={t('empty')} />
      ) : (
        <>
          <div className="space-y-3">
            {items.map((item, idx) => (
              <Link key={item.id} href={`/news/articles/${item.id}`} className="block">
                <Card className="overflow-hidden transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-body font-bold ${
                        idx < 3
                          ? 'bg-orange-500/10 text-orange-500'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h2 className="font-medium transition-colors group-hover:text-primary">
                        {item.title}
                      </h2>
                      {item.summary && (
                        <p className="mt-0.5 text-body text-muted-foreground">{item.summary}</p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-label text-muted-foreground">
                        {item.authorName && <span>{item.authorName}</span>}
                        <span>{t('publishedAt', { date: formatLocaleDate(item.publishedAt, { locale }) })}</span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" />
                          {t('viewCount', { count: item.viewCount })}
                        </span>
                      </div>
                    </div>
                    {item.coverImage && (
                      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
                        <NewsCoverImage
                          fill
                          src={item.coverImage}
                          alt={item.title}
                          sizes="96px"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <ListPager
              summary={t('total', { total })}
              page={page}
              totalPages={totalPages}
              pageLabel={`${page} / ${totalPages}`}
              prevLabel={t('prev')}
              nextLabel={t('next')}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          )}
        </>
      )}

      <div className="flex items-center justify-center pt-2 text-muted-foreground">
        <Newspaper className="mr-2 h-4 w-4" />
        <span className="text-body">{t('hotFooter')}</span>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
