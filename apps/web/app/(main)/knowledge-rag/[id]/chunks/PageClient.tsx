// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Hash, FileText } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Loading, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

interface DocSummary {
  id: number
  title: string
  sourceType: string
  chunkCount: number
  createdAt: string | null
}

interface ChunkItem {
  id: number
  chunkIndex: number
  content: string
}

const PREVIEW_LEN = 200
const PAGE_LIMIT = 20

export default function KnowledgeRagChunksPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('knowledgeRag.chunks')
  const tc = useTranslations('common')
  const [expanded, setExpanded] = React.useState<Set<number>>(new Set())

  const {
    data: doc,
    isLoading: docLoading,
    error: docError,
    refetch: refetchDoc,
  } = useQuery({
    queryKey: ['knowledgeRag', 'doc', id],
    queryFn: () => apiOrThrow<DocSummary>(`/api/knowledge/docs/${id}`),
    enabled: Boolean(id),
  })

  const {
    data: chunks,
    isLoading,
    error,
    refetch: refetchChunks,
  } = useQuery({
    queryKey: ['knowledgeRag', 'chunks', id],
    queryFn: () => apiOrThrow<ChunkItem[]>(`/api/knowledge/docs/${id}/chunks?limit=${PAGE_LIMIT}`),
    enabled: Boolean(id),
  })

  const toggle = React.useCallback((chunkId: number) => {
    setExpanded((prev) => {
      return toggleSetValue(prev, chunkId)
    })
  }, [])

  if (isLoading || docLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error || docError || !doc) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href={`/knowledge-rag/${id}`}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToDetail')}
        </Link>
        {error || docError ? (
          <ErrorState
            message={
              (error as Error | null)?.message ??
              (docError as Error | null)?.message ??
              tc('loadFailed')
            }
            onRetry={() => {
              void refetchDoc()
              void refetchChunks()
            }}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={FileText} title={t('notFound')} />
        )}
      </div>
    )
  }

  const items = chunks ?? []

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href={`/knowledge-rag/${id}`}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToDetail')}
      </Link>

      <header className="space-y-2">
        <h1 className="page-heading">{doc.title}</h1>
        <p className="text-label text-muted-foreground">
          {t('totalCount', { count: doc.chunkCount })}
        </p>
      </header>

      {items.length === 0 ? (
        <Empty icon={Hash} title={t('empty')} />
      ) : (
        <div className="space-y-3">
          {items.map((c: ChunkItem) => {
            const isExpanded = expanded.has(c.id)
            const tooLong = c.content.length > PREVIEW_LEN
            const display =
              tooLong && !isExpanded ? `${c.content.slice(0, PREVIEW_LEN)}…` : c.content
            return (
              <Card key={c.id}>
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-body font-medium">
                      <Hash className="h-4 w-4 text-muted-foreground" />
                      {t('chunkIndex', { index: c.chunkIndex + 1 })}
                    </div>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                      {t('charCount', { count: c.content.length })}
                    </span>
                  </div>
                  <pre
                    className={cn(
                      'whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-body leading-relaxed',
                      !isExpanded && 'max-h-40 overflow-hidden',
                    )}
                  >
                    {display}
                  </pre>
                  {tooLong && (
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() => toggle(c.id)}
                      className="mt-2 inline-flex items-center gap-1 text-label text-primary transition-colors hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          {t('showLess')}
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          {t('showMore')}
                        </>
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
