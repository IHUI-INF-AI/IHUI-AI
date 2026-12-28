// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { FileClock } from 'lucide-react'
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

import { JobLogsFilter } from './JobLogsFilter'
import { JobLogsTable } from './JobLogsTable'
import { JobLogDetailDialog } from './JobLogDetailDialog'
import { PAGE_SIZE, EMPTY_SEARCH, fetchJobLogs, clearJobLogs, deleteJobLog } from './helpers'
import type { JobLog, JobLogSearch } from './types'
import { ListPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { confirmDialog } from '@/components/feedback'

export default function JobLogsPage() {
  const t = useTranslations('admin.scheduleLogs')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [search, setSearch] = React.useState<JobLogSearch>(EMPTY_SEARCH)
  const [page, setPage] = React.useState(1)
  const [detail, setDetail] = React.useState<JobLog | null>(null)
  const [clearOpen, setClearOpen] = React.useState(false)

  const filter = React.useMemo(() => ({ ...search, page, pageSize: PAGE_SIZE }), [search, page])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'job-logs', filter],
    queryFn: () => fetchJobLogs(filter),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const clearMut = useMutation({
    mutationFn: () => clearJobLogs(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'job-logs'] })
      toast.success(t('clearSuccess'))
      setClearOpen(false)
      setPage(1)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: (id: string | number) => deleteJobLog(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'job-logs'] })
      toast.success(t('deleteSuccess'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function handleSearchChange(patch: Partial<JobLogSearch>) {
    setSearch((prev) => ({ ...prev, ...patch }))
  }
  function handleReset() {
    setSearch(EMPTY_SEARCH)
    setPage(1)
  }
  function handleDelete(item: JobLog) {
    void confirmDialog({
      title: tc('delete'),
      content: tc('confirmIrreversibleDesc'),
      confirmText: tc('delete'),
      variant: 'danger',
    }).then((ok) => {
      if (ok) delMut.mutate(item.jobLogId)
    })
  }

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <FileClock className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <RowDeleteButton
          variant="outline"
          size="sm"
          onClick={() => setClearOpen(true)}
          tone="default"
          iconClassName="h-4 w-4"
        >
          {t('clearLogs')}
        </RowDeleteButton>
      </div>

      <JobLogsFilter
        search={search}
        onSearchChange={handleSearchChange}
        onReset={handleReset}
        onQuery={() => setPage(1)}
      />

      <JobLogsTable
        list={list}
        isLoading={isLoading}
        onDetail={setDetail}
        onDelete={handleDelete}
      />

      {total > 0 && (
        <ListPager
          summary={t('total', { total, page, totalPages })}
          page={page}
          totalPages={totalPages}
          prevLabel={t('prev')}
          nextLabel={t('next')}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <JobLogDetailDialog open={detail !== null} log={detail} onClose={() => setDetail(null)} />

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmClearTitle')}</DialogTitle>
            <DialogDescription>{t('confirmClearDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              onClick={() => setClearOpen(false)}
              disabled={clearMut.isPending}
            >
              {t('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={clearMut.isPending}
              onClick={() => clearMut.mutate()}
            >
              {clearMut.isPending && <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />}
              {t('confirmClear')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
