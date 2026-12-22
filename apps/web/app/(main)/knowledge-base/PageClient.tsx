// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { BookOpen, Search, FileText, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'

import { getKnowledgeBaseCategories, listKnowledgeBases } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { Card, CardHeader, CardTitle, CardDescription, CardFooter, Input } from '@ihui/ui-react'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

interface KBCategory {
  id: string
  name: string
  count?: number
}

interface KBArticle {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
  categoryName?: string | null
  authorName?: string | null
  viewCount: number
  updatedAt: string
}

interface KBListData {
  list: KBArticle[]
  total: number
}

const PAGE_SIZE = 10

export default function KnowledgeBasePageClient() {
  const locale = useLocale()
  const t = useTranslations('knowledgeBase.list')
  const tKb = useTranslations('knowledgeBase')
  const tCommon = useTranslations('common')
  // 2026-10-15 登录态门(与 /chat/favorites、签到助手同型):未就绪/未登录不发注定 401 的查询
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()
  const [search, setSearch] = React.useState('')
  const [categoryId, setCategoryId] = React.useState<string>('all')
  const [page, setPage] = React.useState(1)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data: categories = [] } = useQuery({
    queryKey: ['kb', 'categories'],
    enabled: allow,
    queryFn: async () => {
      const res = await getKnowledgeBaseCategories<KBCategory>()
      if (!res.success) throw new Error(res.error || tCommon('loadFailed'))
      return res.data.list ?? []
    },
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ['kb', 'list', debounced, categoryId, page],
    enabled: allow,
    queryFn: async (): Promise<KBListData> => {
      const res = await listKnowledgeBases({
        page,
        pageSize: PAGE_SIZE,
        ...(categoryId !== 'all' ? { categoryId } : {}),
        ...(debounced ? { search: debounced } : {}),
      })
      if (!res.success) throw new Error(res.error || tCommon('loadFailed'))
      return res.data
    },
  })

  const dateFmt = createDateFormatter(locale, 'monthShortDay')

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = data?.list ?? []

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" />
          <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            {t('title')}
          </h1>
        </div>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="flex flex-col gap-6 min-[1024px]:flex-row">
        <aside className="w-full shrink-0 min-[1024px]:w-52">
          <div className="space-y-1 rounded-lg border p-2">
            <button
              type="button"
              onClick={() => {
                setCategoryId('all')
                setPage(1)
              }}
              className={cn(
                'flex w-full items-center justify-between rounded-md px-3 py-2 text-body transition-colors',
                categoryId === 'all'
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <span>{t('allCategories')}</span>
              <span className="text-label opacity-70">{total}</span>
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategoryId(c.id)
                  setPage(1)
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-3 py-2 text-body transition-colors',
                  categoryId === c.id
                    ? 'bg-primary/10 font-medium text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <span className="truncate">{c.name}</span>
                {typeof c.count === 'number' && (
                  <span className="text-label opacity-70">{c.count}</span>
                )}
              </button>
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1 space-y-4">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tKb('searchPlaceholder')}
              className="h-9 pl-8"
            />
          </div>

          {!ready ? (
            // 登录态确认中 ≠ 未登录:bootstrap 静默刷新还没跑完时就显「请先登录」,
            // 已登录用户会误判被踢出(与签到助手 HEAD 三态同型,2026-10-15 改判)。
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {tCommon('loading')}
            </div>
          ) : !allow ? (
            <AuthGatePrompt message={tGate('loginRequired')} />
          ) : isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {tCommon('loading')}
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
              {toUserFriendlyMessage(error)}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
              <FileText className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('empty')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <Link key={item.id} href={`/knowledge-base/${item.id}`} className="block">
                  <Card className="transition-colors hover:bg-accent/50">
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      {item.coverImage && (
                        <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:h-24 sm:w-40">
                          <Image
                            src={item.coverImage}
                            alt={item.title}
                            fill
                            loading="eager"
                            sizes="(max-width: 640px) 100vw, 160px"
                            className="object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-2">
                        <CardHeader className="p-0">
                          <CardTitle className="text-base">{item.title}</CardTitle>
                          {item.summary && (
                            <CardDescription className="line-clamp-2">
                              {item.summary}
                            </CardDescription>
                          )}
                        </CardHeader>
                        <CardFooter className="justify-between p-0 text-label text-muted-foreground">
                          <div className="flex items-center gap-3">
                            {item.categoryName && (
                              <span className="rounded bg-muted px-1.5 py-0.5">
                                {item.categoryName}
                              </span>
                            )}
                            {item.authorName && <span>{item.authorName}</span>}
                          </div>
                          <span>{formatWithDateFormatter(item.updatedAt, dateFmt)}</span>
                        </CardFooter>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center rounded-md border border-input px-2.5 py-1 text-body transition-colors hover:bg-accent disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-body text-muted-foreground">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="inline-flex items-center rounded-md border border-input px-2.5 py-1 text-body transition-colors hover:bg-accent disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
