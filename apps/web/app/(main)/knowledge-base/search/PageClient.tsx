// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Search, FileText, ArrowLeft } from 'lucide-react'

import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { withPageLoadingSuspense } from '@/components/common/PageSuspense'
import { searchKnowledgeBase } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { Loading, Card, CardHeader, CardTitle, CardDescription, CardFooter } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

interface KBArticle {
  id: string
  title: string
  summary?: string | null
  categoryName?: string | null
  updatedAt: string
}

interface KBSearchData {
  list: KBArticle[]
  total: number
}

const PAGE_SIZE = 20

function Highlight({ text, kw }: { text: string; kw: string }) {
  if (!kw.trim()) return <>{text}</>
  const parts = text.split(new RegExp(`(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === kw.toLowerCase() ? (
          <mark key={i} className="rounded bg-yellow-200/70 px-0.5 dark:bg-yellow-500/30">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const locale = useLocale()
  const t = useTranslations('knowledgeBase.search')
  const tKb = useTranslations('knowledgeBase')
  const tCommon = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()
  const q = searchParams.get('q') ?? ''
  const category = searchParams.get('category') ?? 'all'
  const rawPage = Number(searchParams.get('page') ?? '1')
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
  const [input, setInput] = React.useState(q)

  React.useEffect(() => setInput(q), [q])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['kb', 'search', q, category, page],
    queryFn: async (): Promise<KBSearchData> => {
      const res = await searchKnowledgeBase<KBSearchData>(
        q,
        category !== 'all'
          ? { categoryId: category, page, pageSize: PAGE_SIZE }
          : { page, pageSize: PAGE_SIZE },
      )
      if (!res.success) throw new Error(res.error || tCommon('loadFailed'))
      return res.data
    },
    enabled: allow && q.trim().length > 0,
  })

  const dateFmt = createDateFormatter(locale, 'monthShortDay')

  const items = data?.list ?? []
  const total = data?.total ?? 0

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function goToPage(nextPage: number) {
    const params = new URLSearchParams()
    params.set('q', q.trim())
    if (category !== 'all') params.set('category', category)
    if (nextPage > 1) params.set('page', String(nextPage))
    router.push(`/knowledge-base/search?${params.toString()}`)
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    const kw = input.trim()
    if (!kw) return
    const params = new URLSearchParams({ q: kw })
    if (category !== 'all') params.set('category', category)
    router.push(`/knowledge-base/search?${params.toString()}`)
  }

  return (
    <div className="py-4 mx-auto w-full max-w-5xl space-y-5 px-4">
      <Link
        href="/knowledge-base"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t('backToKb')}</span>
      </Link>

      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Search className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        {q && (
          <p className="text-label text-muted-foreground">
            {t('resultSummary', { q, count: total })}
          </p>
        )}
      </header>

      <form onSubmit={handleSearch} className="w-full max-w-md">
        <SearchInput
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={tKb('searchPlaceholder')}
          aria-label={tKb('searchPlaceholder')}
          wrapperClassName="w-full"
        />
      </form>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tCommon('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : !q ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <Search className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('inputKeyword')}</p>
        </div>
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('searching')}
        </div>
      ) : error ? (
        <ErrorState
          message={tCommon('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tCommon('retry')}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('noResult')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link key={item.id} href={`/knowledge-base/${item.id}`} className="block">
              <Card className={cn('transition-colors hover:bg-accent/50')}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    <Highlight text={item.title} kw={q} />
                  </CardTitle>
                  {item.summary && (
                    <CardDescription className="line-clamp-2">
                      <Highlight text={item.summary} kw={q} />
                    </CardDescription>
                  )}
                </CardHeader>
                <CardFooter className="justify-between text-label text-muted-foreground">
                  {item.categoryName && (
                    <span className="rounded bg-muted px-1.5 py-0.5">{item.categoryName}</span>
                  )}
                  <span>{formatWithDateFormatter(item.updatedAt, dateFmt)}</span>
                </CardFooter>
              </Card>
            </Link>
          ))}
          {total > PAGE_SIZE ? (
            <ListPager
              summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
              page={page}
              totalPages={totalPages}
              onPrev={() => goToPage(Math.max(1, page - 1))}
              onNext={() => goToPage(Math.min(totalPages, page + 1))}
              prevLabel={tdt('prevPageAriaLabel')}
              nextLabel={tdt('nextPageAriaLabel')}
            />
          ) : null}
        </div>
      )}
    </div>
  )
}

const KBSearchPage = withPageLoadingSuspense(SearchContent)
export default KBSearchPage
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
