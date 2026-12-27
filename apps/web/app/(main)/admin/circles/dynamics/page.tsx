// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'

import { DynamicsFilter } from './DynamicsFilter'
import { DynamicsTable } from './DynamicsTable'
import { CommentsDialog } from './CommentsDialog'
import { PAGE_SIZE, auditDynamic, deleteDynamic, fetchDynamics } from './helpers'
import { EMPTY_FILTER, type CirclePost, type PostFilter } from './types'
import { AdminPageContainer } from '@/components/common'

export default function AdminCirclesDynamicsPage() {
  const t = useTranslations('admin.circlesDynamics')
  const qc = useQueryClient()

  const [filter, setFilter] = React.useState<PostFilter>(EMPTY_FILTER)
  const [applied, setApplied] = React.useState<PostFilter>(EMPTY_FILTER)
  const [deleteTarget, setDeleteTarget] = React.useState<CirclePost | null>(null)
  const [commentsTarget, setCommentsTarget] = React.useState<CirclePost | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'circlesDynamics', applied],
    queryFn: () => fetchDynamics(applied),
    retry: false,
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteDynamic(id),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'circlesDynamics'] })
      setDeleteTarget(null)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const auditMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'published' | 'pending' | 'rejected' }) =>
      auditDynamic(id, status),
    onSuccess: (_data, { status }) => {
      toast.success(status === 'published' ? t('auditPublishSuccess') : t('auditRejectSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'circlesDynamics'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function handleSearch() {
    setApplied({ ...filter, page: 1 })
  }
  function handleReset() {
    const reset = { ...EMPTY_FILTER }
    setFilter(reset)
    setApplied(reset)
  }
  function handleComments(item: CirclePost) {
    setCommentsTarget(item)
  }
  function handleAudit(item: CirclePost, status: 'published' | 'pending' | 'rejected') {
    auditMut.mutate({ id: item.id, status })
  }
  function confirmDelete() {
    if (deleteTarget) deleteMut.mutate(deleteTarget.id)
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const list = data?.list ?? []

  return (
    <AdminPageContainer>
      <DynamicsFilter
        filter={filter}
        onFilterChange={setFilter}
        onSearch={handleSearch}
        onReset={handleReset}
      />
      <DynamicsTable
        list={list}
        isLoading={isLoading}
        deletePending={deleteMut.isPending}
        auditPending={auditMut.isPending}
        onComments={handleComments}
        onDelete={setDeleteTarget}
        onAudit={handleAudit}
      />
      <div className="flex items-center justify-between">
        <span className="text-body text-muted-foreground">{t('total', { total })}</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={applied.page <= 1}
            onClick={() => setApplied({ ...applied, page: Math.max(1, applied.page - 1) })}
          >
            <ChevronLeft className="h-4 w-4" />
            {t('prev')}
          </Button>
          <span className="text-body text-muted-foreground">
            {t('pageOf', { page: applied.page, totalPages })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={applied.page >= totalPages}
            onClick={() => setApplied({ ...applied, page: applied.page + 1 })}
          >
            {t('next')}
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <Dialog open={deleteTarget !== null} onOpenChange={(o) => (o ? null : setDeleteTarget(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteTitle')}</DialogTitle>
            <DialogDescription>{t('deleteConfirm')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMut.isPending}
            >
              {t('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteMut.isPending}
            >
              {deleteMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CommentsDialog post={commentsTarget} onClose={() => setCommentsTarget(null)} />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
