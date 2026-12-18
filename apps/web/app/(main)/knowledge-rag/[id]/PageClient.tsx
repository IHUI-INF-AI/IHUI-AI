// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowLeft,
  Loader2,
  ListTree,
  Search,
  Calendar,
  FileText,
  ChevronRight,
  Hash,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface DocDetail {
  id: number
  title: string
  sourceType: string
  sourcePath: string | null
  contentHash: string | null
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

export default function KnowledgeRagDetailPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('knowledgeRag.detail')
  const tSource = useTranslations('knowledgeRag.list.sourceType')
  const tList = useTranslations('knowledgeRag.list')
  const tc = useTranslations('common')
  const locale = useLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['knowledgeRag', 'doc', id],
    queryFn: () => apiOrThrow<DocDetail>(`/api/knowledge/docs/${id}`),
    enabled: Boolean(id),
  })

  const {
    data: hits,
    isLoading: hitsLoading,
    error: hitsError,
    refetch: refetchHits,
  } = useQuery({
    queryKey: ['knowledgeRag', 'related', id, data?.title],
    queryFn: () =>
      apiOrThrow<SearchHit[]>('/api/knowledge/search', {
        method: 'POST',
        body: JSON.stringify({ query: data?.title ?? '', topK: 6 }),
      }),
    enabled: Boolean(data?.title),
    select: (list: SearchHit[]) => list.filter((h) => String(h.docId) !== String(id)).slice(0, 5),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const fmtDate = (v?: string | null) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const labels: Record<string, string> = {
    text: tSource('text'),
    file: tSource('file'),
    url: tSource('url'),
  }
  const sourceLabel = (s: string) => labels[s] ?? s

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href="/knowledge-rag"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={(error as Error).message || tc('loadFailed')}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={FileText} title={t('notFound')} />
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
      <Link
        href="/knowledge-rag"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <header className="space-y-3">
        <h1 className="page-heading">{data.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <FileText className="h-4 w-4" />
            {t('sourceType')}: {sourceLabel(data.sourceType)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Hash className="h-4 w-4" />
            {t('chunkCount')}: {data.chunkCount}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            {t('createdAt')}: {fmtDate(data.createdAt)}
          </span>
        </div>
        <div>
          <Button asChild variant="outline" size="sm">
            <Link href={`/knowledge-rag/${data.id}/chunks`}>
              <ListTree className="mr-1.5 h-4 w-4" />
              {t('viewChunks')}
            </Link>
          </Button>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="flex items-center gap-1.5 section-title-sm text-muted-foreground">
          <Search className="h-4 w-4" />
          {t('related')}
        </h2>
        {hitsLoading ? (
          <div className="flex justify-center py-3">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : hitsError ? (
          <ErrorState
            dense
            message={(hitsError as Error).message || tc('loadFailed')}
            onRetry={() => void refetchHits()}
            retryLabel={tc('retry')}
          />
        ) : hits && hits.length > 0 ? (
          <div className="space-y-2">
            {hits.map((h: SearchHit) => (
              <Link
                key={h.id}
                href={`/knowledge-rag/${h.docId}`}
                className="block rounded-lg border border-stroke-default bg-card p-3 text-body transition-colors hover:bg-accent/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {tList('chunkCount', { count: h.chunkIndex + 1 })}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                    {(h.score * 100).toFixed(1)}%
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-muted-foreground">
                  {h.content}
                </p>
                <div className="mt-1 inline-flex items-center text-label text-primary">
                  <ChevronRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty variant="bare" title={t('relatedEmpty')} />
        )}
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
