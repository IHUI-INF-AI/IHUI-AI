// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库文档：入库、列出、检索、删除。
 */

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Search } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

import type { WechatKnowledgeDocView, WechatKnowledgeHit } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { formatWechatMonthDayTime } from './format-time'
import { AiAlert } from '@/components/ai/ai-assist'
import { RowDeleteButton } from '@/components/common/row-delete-button'

function DocRow({
  doc,
  deleting,
  onDelete,
}: {
  doc: WechatKnowledgeDocView
  deleting: boolean
  onDelete: () => void
}) {
  const t = useTranslations('admin.wechatKnowledgeDocs')
  return (
    <div className="flex items-center justify-between gap-3 rounded-md px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-body font-medium">{doc.title}</p>
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          {t('chunkCount', { count: doc.chunkCount })}
          {doc.createdAt ? ` · ${formatWechatMonthDayTime(doc.createdAt)}` : ''}
        </p>
      </div>
      <RowDeleteButton
        aria-label={t('loading')}
        size="icon-sm"
        tone="default"
        onClick={onDelete}
        disabled={deleting}
        loading={deleting}
        iconClassName="h-4 w-4"
      />
    </div>
  )
}

export default function KnowledgeDocsCard({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatKnowledgeDocs')
  const qc = useQueryClient()
  const [title, setTitle] = React.useState('')
  const [text, setText] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [hits, setHits] = React.useState<WechatKnowledgeHit[] | null>(null)

  const docsQuery = useQuery({
    queryKey: ['wechat-hub', 'knowledge', accountId],
    queryFn: () => wechatHubApi.knowledge(accountId),
  })
  const docs = docsQuery.data ?? []

  const ingestMutation = useMutation({
    mutationFn: () => wechatHubApi.ingestKnowledge(accountId, { title: title.trim(), text }),
    onSuccess: () => {
      setTitle('')
      setText('')
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'knowledge', accountId] })
    },
  })
  const searchMutation = useMutation({
    mutationFn: () => wechatHubApi.searchKnowledge(accountId, query.trim(), 5),
    onSuccess: (data) => setHits(data),
  })
  const deleteMutation = useMutation({
    mutationFn: (docId: number) => wechatHubApi.deleteKnowledge(accountId, docId),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'knowledge', accountId] })
    },
  })

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-body">
          <BookOpen className="h-4 w-4" />
          <span>{t('title')}</span>
        </CardTitle>
        <CardDescription>
          {t('descBefore')}
          <code className="mx-1 rounded-md bg-muted px-1">{'{{knowledge}}'}</code>
          {t('descAfter')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="wechat-kb-title">{t('docTitle')}</Label>
          <Input
            id="wechat-kb-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('titlePlaceholder')}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="wechat-kb-text">{t('body')}</Label>
          <Textarea
            id="wechat-kb-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
            placeholder={t('bodyPlaceholder')}
          />
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {text.length} / 200000
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => ingestMutation.mutate()}
            disabled={ingestMutation.isPending || !title.trim() || !text.trim()}
          >
            {ingestMutation.isPending ? <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> : null}
            <span>{t('ingest')}</span>
          </Button>
          {ingestMutation.data ? (
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              {t('ingested', { count: ingestMutation.data.chunkCount })}
            </span>
          ) : null}
        </div>
        {ingestMutation.isError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('ingestFailed')}
            description={toFriendlyOr(ingestMutation.error, t('unknownError'))}
          />
        ) : null}

        <div className="space-y-2">
          {docsQuery.isLoading ? (
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              {t('docsLoading')}
            </p>
          ) : docs.length === 0 ? (
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              {t('docsEmpty')}
            </p>
          ) : (
            docs.map((doc) => (
              <DocRow
                key={doc.id}
                doc={doc}
                deleting={deleteMutation.isPending && deleteMutation.variables === doc.id}
                onDelete={() => deleteMutation.mutate(doc.id)}
              />
            ))
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 min-[700px]:grid-cols-[1fr_auto]">
          <SearchInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            wrapperClassName="w-full"
          />
          <Button
            variant="outline"
            onClick={() => searchMutation.mutate()}
            disabled={searchMutation.isPending || !query.trim()}
          >
            {searchMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            ) : (
              <Search className="mr-2 h-4 w-4" />
            )}
            <span>{t('search')}</span>
          </Button>
        </div>
        {hits ? (
          hits.length === 0 ? (
            <p className="font-[weight:inherit] text-body text-muted-foreground">{t('noHits')}</p>
          ) : (
            <div className="space-y-2">
              {hits.map((hit) => (
                <div
                  key={`${hit.docId}-${hit.chunkIndex}`}
                  className="font-[weight:inherit] rounded-md p-3 text-body"
                >
                  <p className="whitespace-pre-wrap">{hit.content}</p>
                  <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                    {t('hitMeta', {
                      docId: hit.docId,
                      chunkIndex: hit.chunkIndex,
                      score: hit.score.toFixed(3),
                    })}
                  </p>
                </div>
              ))}
            </div>
          )
        ) : null}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
