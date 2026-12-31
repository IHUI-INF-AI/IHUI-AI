// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { createDateFormatter, makeDateFormatter } from '@/lib/date-format'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Settings } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Loading,
  Checkbox,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ManageRow } from './ManageRow'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'

interface DocSummary {
  id: number
  title: string
  sourceType: string
  chunkCount: number
  createdAt: string | null
}

interface BatchDeleteResult {
  success: number[]
  failed: number[]
}

export default function KnowledgeRagManagePage() {
  const t = useTranslations('knowledgeRag.manage')
  const tSource = useTranslations('knowledgeRag.list.sourceType')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthShortDay'), [locale])
  const fmtDate = makeDateFormatter(dateFmt)
  const labels: Record<string, string> = {
    text: tSource('text'),
    file: tSource('file'),
    url: tSource('url'),
  }
  const srcLabel = (s: string) => labels[s] ?? s

  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; msg: string } | null>(
    null,
  )

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['knowledgeRag', 'docs'],
    queryFn: () => apiOrThrow<DocSummary[]>('/api/knowledge/docs'),
    enabled: allow,
  })

  React.useEffect(() => {
    if (!feedback) return
    const tm = setTimeout(() => setFeedback(null), 3000)
    return () => clearTimeout(tm)
  }, [feedback])

  const docs = data ?? []
  const allSelected = docs.length > 0 && selected.size === docs.length
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(docs.map((d) => d.id)))
  const toggleOne = (id: number) =>
    setSelected((prev) => {
      return toggleSetValue(prev, id)
    })

  const singleDeleteMut = useMutation({
    mutationFn: (docId: number) =>
      apiOrThrow<{ deleted: boolean }>(`/api/knowledge/docs/${docId}`, { method: 'DELETE' }),
    onSuccess: (_d, docId) => {
      qc.invalidateQueries({ queryKey: ['knowledgeRag', 'docs'] })
      setSelected((p) => {
        const n = new Set(p)
        n.delete(docId)
        return n
      })
      setFeedback({ type: 'success', msg: t('deleteSuccess') })
    },
    onError: () => setFeedback({ type: 'error', msg: t('deleteFailed') }),
  })

  const batchDeleteMut = useMutation({
    mutationFn: (docIds: number[]) =>
      apiOrThrow<BatchDeleteResult>('/api/knowledge/docs/batch-delete', {
        method: 'POST',
        body: JSON.stringify({ docIds }),
      }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['knowledgeRag', 'docs'] })
      setSelected(new Set())
      setConfirmOpen(false)
      const failed = result.failed.length
      setFeedback({
        type: failed === 0 ? 'success' : 'error',
        msg: failed === 0 ? t('deleteSuccess') : t('partialFailed', { failed }),
      })
    },
    onError: () => setFeedback({ type: 'error', msg: t('deleteFailed') }),
  })

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <Link
        href="/knowledge-rag"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tCommon('back')}
      </Link>
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" />
          <h1 className="page-heading">{t('title')}</h1>
        </div>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>
      {feedback && (
        <div
          className={cn(
            'flex items-center gap-2 rounded-md border border-line-container px-3 py-2 text-body',
            feedback.type === 'success'
              ? 'border-line-selected bg-muted-soft text-primary'
              : 'bg-destructive-soft text-destructive',
          )}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback.msg}</span>
        </div>
      )}
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tCommon('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <>
          <div className="flex items-center justify-between rounded-md bg-muted-soft px-3 py-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-body">
              <Checkbox
                checked={allSelected}
                onCheckedChange={toggleAll}
                disabled={docs.length === 0}
                aria-label={t('selectAll')}
              />
              <span>
                {t('selectAll')} ({selected.size}/{docs.length})
              </span>
            </label>
            <RowDeleteButton
              variant="destructive"
              size="sm"
              tone="default"
              disabled={selected.size === 0 || batchDeleteMut.isPending}
              onClick={() => setConfirmOpen(true)}
              iconClassName="mr-1.5 h-4 w-4"
              loadingIconClassName="mr-1.5 h-4 w-4"
            >
              {t('batchDelete')}
            </RowDeleteButton>
          </div>
          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : error ? (
            <ErrorState
              message={tCommon('loadFailed')}
              hint={toFriendlyOr(error, undefined)}
              onRetry={() => void refetch()}
              retryLabel={tCommon('retry')}
            />
          ) : docs.length === 0 ? (
            <div className="rounded-lg p-12 text-center text-body text-muted-foreground">
              {t('empty')}
            </div>
          ) : (
            <div className="space-y-2">
              {docs.map((d) => (
                <ManageRow
                  key={d.id}
                  doc={d}
                  checked={selected.has(d.id)}
                  srcLabel={srcLabel(d.sourceType)}
                  fmtDate={fmtDate(d.createdAt)}
                  chunkLabel={t('chunkCount', { count: d.chunkCount })}
                  deleteLabel={t('singleDelete')}
                  disabled={singleDeleteMut.isPending}
                  onToggle={() => toggleOne(d.id)}
                  onDelete={() => {
                    void confirmDialog({
                      title: t('batchDelete'),
                      content: t('deleteConfirm', { count: 1 }),
                      confirmText: tCommon('delete'),
                      variant: 'danger',
                    }).then((ok) => {
                      if (ok) singleDeleteMut.mutate(d.id)
                    })
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('batchDelete')}</DialogTitle>
            <DialogDescription>{t('deleteConfirm', { count: selected.size })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setConfirmOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={batchDeleteMut.isPending}
              onClick={() => batchDeleteMut.mutate([...selected])}
            >
              {batchDeleteMut.isPending ? (
                <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
              ) : null}
              {tCommon('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
