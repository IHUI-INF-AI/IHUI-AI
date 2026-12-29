// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { createDateFormatter, makeDateFormatter } from '@/lib/date-format'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { BookMarked, Search, FileText, Settings, Upload } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardHeader, CardTitle, CardContent, CardFooter, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { UploadDialog } from './UploadDialog'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface DocSummary {
  id: number
  title: string
  sourceType: string
  chunkCount: number
  createdAt: string | null
}

interface SearchHit {
  id: number
  docId: number
  content: string
  score: number
  chunkIndex: number
}

export default function KnowledgeRagPageClient() {
  const t = useTranslations('knowledgeRag.list')
  const tc = useTranslations('common')
  const tSource = useTranslations('knowledgeRag.list.sourceType')
  const tSearch = useTranslations('knowledgeRag.list.search')
  const tChunks = useTranslations('knowledgeRag.chunks')
  const locale = useLocale()
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [uploadOpen, setUploadOpen] = React.useState(false)

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(tm)
  }, [search])

  const isSearchMode = debounced.trim().length > 0

  const listQuery = useQuery({
    queryKey: ['knowledgeRag', 'docs'],
    queryFn: () => apiOrThrow<DocSummary[]>('/api/knowledge/docs'),
    enabled: !isSearchMode,
  })

  const searchQuery = useQuery({
    queryKey: ['knowledgeRag', 'search', debounced],
    queryFn: () =>
      apiOrThrow<SearchHit[]>('/api/knowledge/search', {
        method: 'POST',
        body: JSON.stringify({ query: debounced, topK: 20 }),
      }),
    enabled: isSearchMode,
  })

  const docs = listQuery.data ?? []
  const hits = searchQuery.data ?? []
  const isLoading = isSearchMode ? searchQuery.isLoading : listQuery.isLoading
  const error = isSearchMode ? searchQuery.error : listQuery.error

  const dateFmt = createDateFormatter(locale, 'yearMonthShortDay')
  const fmtDate = makeDateFormatter(dateFmt)

  const labels: Record<string, string> = {
    text: tSource('text'),
    file: tSource('file'),
    url: tSource('url'),
  }
  const sourceLabel = (s: string) => labels[s] ?? s

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookMarked className="h-6 w-6 text-primary" />
            <h1 className="page-heading">{t('title')}</h1>
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setUploadOpen(true)}>
            <Upload className="mr-1.5 h-4 w-4" />
            <span>{t('upload')}</span>
          </Button>
          <Link
            href="/knowledge-rag/manage"
            className="inline-flex items-center gap-1.5 rounded-md border border-line-container bg-background px-3 py-1.5 text-body transition-colors hover:bg-accent"
          >
            <Settings className="h-4 w-4" />
            <span>{t('manage')}</span>
          </Link>
        </div>
      </header>

      <SearchInput
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('searchPlaceholder')}
        wrapperClassName="w-full max-w-md"
      />

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={tc('loadFailed')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={() => {
            if (isSearchMode) void searchQuery.refetch()
            else void listQuery.refetch()
          }}
          retryLabel={tc('retry')}
        />
      ) : isSearchMode ? (
        hits.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
            <Search className="h-8 w-8 text-muted-foreground" />
            <p className="text-body text-muted-foreground">{tSearch('empty')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {hits.map((h) => (
              <Link
                key={h.id}
                href={`/knowledge-rag/${h.docId}`}
                className="block transition-colors"
              >
                <Card className="hover:bg-accent/50">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        {tChunks('chunkIndex', { index: h.chunkIndex + 1 })}
                      </CardTitle>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                        {(h.score * 100).toFixed(1)}%
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="text-body text-muted-foreground">
                    <p className="line-clamp-3 whitespace-pre-wrap">{h.content}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )
      ) : docs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          {docs.map((d) => (
            <Link key={d.id} href={`/knowledge-rag/${d.id}`} className="block">
              <Card className="h-full transition-colors hover:bg-accent/50">
                <CardHeader className="pb-2">
                  <CardTitle className="line-clamp-2 text-base">{d.title}</CardTitle>
                </CardHeader>
                <CardFooter className="justify-between gap-2 text-label text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-muted px-1.5 py-0.5">
                      {sourceLabel(d.sourceType)}
                    </span>
                    <span>{t('chunkCount', { count: d.chunkCount })}</span>
                  </div>
                  <span>{fmtDate(d.createdAt)}</span>
                </CardFooter>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
