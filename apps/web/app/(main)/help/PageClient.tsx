// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDateYmd } from '@/lib/format'

import Link from 'next/link'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { HelpCircle, BookOpen, Mail } from 'lucide-react'

import { listHelpArticles, listHelpCategories } from '@ihui/api-client'
import { Loading, Card, CardContent, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { excerptFromContent } from '@/lib/content'
import { TruncatedText, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

export default function HelpPage() {
  const t = useTranslations('help')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [active, setActive] = useState<string>('all')
  const [q, setQ] = useState('')

  const { data: cats = [] } = useQuery({
    queryKey: ['help-categories'],
    queryFn: () =>
      listHelpCategories().then((r) => {
        if (!r.success) throw new Error(r.error)
        return r.data.list ?? []
      }),
  })

  const {
    data: articles = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['help-articles'],
    queryFn: () =>
      listHelpArticles().then((r) => {
        if (!r.success) throw new Error(r.error)
        return r.data.list ?? []
      }),
  })

  const kw = q.trim().toLowerCase()
  const filtered = articles.filter((a) => {
    if (active !== 'all' && a.category !== active) return false
    if (!kw) return true
    const excerpt = a.summary ?? excerptFromContent(a.content)
    return a.title.toLowerCase().includes(kw) || excerpt.toLowerCase().includes(kw)
  })

  const catCls = (on: boolean) =>
    cn(
      'flex w-full items-center gap-2 rounded-lg border border-line-container px-3 py-2 text-sm transition-colors',
      on ? 'border-line-selected bg-primary/5 text-primary' : 'bg-card hover:bg-accent',
    )

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-6 w-6 text-primary" />
          <h1 className="page-heading">{t('title')}</h1>
        </div>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <SearchInput
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchPlaceholder')}
        wrapperClassName="max-w-md"
      />

      <div className="grid grid-cols-1 gap-6 min-[1024px]:grid-cols-[200px_1fr]">
        <nav className="space-y-1">
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => setActive('all')}
            className={catCls(active === 'all')}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">{t('allArticles')}</span>
            <span className="ml-auto shrink-0 text-label text-muted-foreground">
              {articles.length}
            </span>
          </Button>
          {cats.map((c) => (
            <Button
              variant="bare"
              size="auto"
              key={c.slug}
              type="button"
              onClick={() => setActive(c.slug)}
              className={catCls(active === c.slug)}
            >
              <HelpCircle className="h-4 w-4 shrink-0" />
              <TruncatedText value={c.name} className="min-w-0 flex-1 text-left" />
              {typeof c.articleCount === 'number' && (
                <span className="ml-auto shrink-0 text-label text-muted-foreground">
                  {c.articleCount}
                </span>
              )}
            </Button>
          ))}
        </nav>

        <div>
          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : error ? (
            <ErrorState
              message={tc('loadFailed')}
              hint={toFriendlyOr(error, undefined)}
              onRetry={() => void refetch()}
              retryLabel={tc('retry')}
            />
          ) : filtered.length > 0 ? (
            <div className="space-y-2">
              {filtered.map((a) => (
                <Link key={a.slug} href={`/help/${a.slug}`} className="block">
                  <Card className="transition-colors hover:bg-accent">
                    <CardContent className="min-[640px]:p-3 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="section-title-sm">{a.title}</h2>
                        <span className="shrink-0 text-label text-muted-foreground">
                          {formatDateYmd(a.updatedAt, locale)}
                        </span>
                      </div>
                      <p className="page-subtitle">{a.summary || excerptFromContent(a.content)}</p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
              <HelpCircle className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('empty')}</p>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center pt-2">
        <Button asChild>
          <Link href="mailto:support@aizhs.top">
            <Mail className="h-4 w-4" />
            {t('contactSupport')}
          </Link>
        </Button>
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
