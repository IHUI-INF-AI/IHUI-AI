// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { MessageSquare, Search } from 'lucide-react'
import { Button, Input, Label, NativeSelect } from '@ihui/ui-react'

import { CommentsTable, CommentDrawer } from './CommentsTable'
import {
  PAGE_SIZE,
  STATUS_OPTIONS,
  TOPIC_TYPES,
  deleteComment,
  fetchComments,
  selectClass,
} from './helpers'
import type { CommentItem, StatusFilter, TopicType } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'

export default function AdminCommentsPage() {
  const t = useTranslations('admin.comments')
  const qc = useQueryClient()

  const [keyword, setKeyword] = React.useState('')
  const [debouncedKw, setDebouncedKw] = React.useState('')
  const [topicType, setTopicType] = React.useState<TopicType | ''>('')
  const [status, setStatus] = React.useState<StatusFilter>('normal')
  const [page, setPage] = React.useState(1)
  const [drawerId, setDrawerId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebouncedKw(keyword)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [keyword])

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'comments', debouncedKw, topicType, status, page],
    queryFn: () =>
      fetchComments({
        page,
        keyword: debouncedKw || undefined,
        topicType: topicType || undefined,
        status,
      }),
    retry: false,
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteComment(id),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'comments'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function handleDelete(item: CommentItem) {
    void confirmDialog({ title: t('deleteConfirm') }).then((ok) => {
      if (ok) deleteMut.mutate(item.id)
    })
  }

  function resetFilters() {
    setKeyword('')
    setTopicType('')
    setStatus('normal')
    setPage(1)
  }

  const total = data?.total ?? 0
  const list = data?.list ?? []
  const loadFailed = !!error && list.length === 0

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-label text-muted-foreground">{t('keywordLabel')}</Label>
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t('keywordPlaceholder')}
            className="h-9 w-56"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-label text-muted-foreground">{t('topicTypeLabel')}</Label>
          <NativeSelect
            value={topicType}
            onChange={(e) => {
              setTopicType(e.target.value as TopicType | '')
              setPage(1)
            }}
            className={selectClass}
            style={{ width: '160px' }}
          >
            <option value="">{t('topicAll')}</option>
            {TOPIC_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey as never)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label className="text-label text-muted-foreground">{t('statusLabel')}</Label>
          <NativeSelect
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as StatusFilter)
              setPage(1)
            }}
            className={selectClass}
            style={{ width: '120px' }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey as never)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button variant="outline" size="default" onClick={resetFilters} className="px-3 text-label">
          <Search className="h-4 w-4" />
          {t('reset')}
        </Button>
      </div>

      {loadFailed && (
        <div
          role="alert"
          className="rounded-md border border-stroke-danger-soft bg-red-50 px-3 py-2 text-label text-red-700 dark:bg-red-950/30 dark:text-red-400"
        >
          {t('loadFailed')}
        </div>
      )}

      <CommentsTable
        list={list}
        isLoading={isLoading}
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        onOpenDetail={setDrawerId}
        onDelete={handleDelete}
        deletePending={deleteMut.isPending}
      />

      <CommentDrawer
        open={drawerId !== null}
        commentId={drawerId}
        onClose={() => setDrawerId(null)}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
