// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDeleteAction } from '@/components/feedback'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Plus, ChevronLeft } from 'lucide-react'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { selectClass } from '@/lib/edu'

import { EMPTY, PAGE_SIZE, STATUS_LABEL_KEY, toLocalInput } from './helpers'
import type { ClassOption, Schedule, SForm, ScheduleStatus } from './types'
import { ScheduleTable } from './ScheduleTable'
import { ScheduleDialog } from './ScheduleDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

const STATUSES: ScheduleStatus[] = ['scheduled', 'ongoing', 'completed', 'cancelled']

export default function EduClassSchedulePage() {
  const t = useTranslations('admin.eduClassSchedule')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Schedule | null>(null)
  const [form, setForm] = React.useState<SForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'class', 'schedule', debounced, status, page],
    queryFn: () =>
      eduApi<PageData<Schedule>>(
        `/api/admin/edu/classes/schedules${buildQs({
          page,
          pageSize: PAGE_SIZE,
          ...(debounced ? { search: debounced } : {}),
          ...(status !== 'all' ? { status } : {}),
        })}`,
      ),
    retry: false,
  })
  const { data: classes = [] } = useQuery({
    queryKey: ['edu', 'class', 'schedule-options'],
    queryFn: async () => {
      const res = await eduApi<{ list?: ClassOption[] }>('/api/admin/edu/classes?page=1&pageSize=100')
      return res.list ?? []
    },
    retry: false,
    staleTime: 60_000,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        classId: form.classId,
        title: form.title.trim(),
        teacherName: form.teacherName.trim() || null,
        startTime: new Date(form.startTime).toISOString(),
        endTime: form.endTime ? new Date(form.endTime).toISOString() : undefined,
        location: form.location.trim() || null,
        status: form.status,
      }
      if (editing)
        return eduApi(`/api/admin/edu/classes/schedules/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi('/api/admin/edu/classes/schedules', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'class', 'schedule'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/edu/classes/schedules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'class', 'schedule'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(s: Schedule) {
    openEditFormDialog({
      item: s,
      toForm: (row) => ({
        classId: row.classId,
        title: row.title,
        teacherName: row.teacherName ?? '',
        startTime: toLocalInput(row.startTime),
        endTime: toLocalInput(row.endTime),
        location: row.location ?? '',
        status: row.status,
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.title.trim()) return setErr(t('titleRequired'))
    if (!form.classId.trim()) return setErr(t('classIdRequired'))
    if (!form.startTime) return setErr(t('startTimeRequired'))
    const start = new Date(form.startTime)
    if (Number.isNaN(start.getTime())) return setErr(t('startTimeRequired'))
    if (form.endTime) {
      const end = new Date(form.endTime)
      if (Number.isNaN(end.getTime()) || end <= start) return setErr(t('endTimeInvalid'))
      if (end.getTime() - start.getTime() > 24 * 60 * 60 * 1000) return setErr(t('durationInvalid'))
    }
    saveMut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []
  const classOptions: ClassOption[] = editing && !classes.some((c) => c.id === editing.classId)
    ? [...classes, { id: editing.classId, name: editing.className ?? editing.classId }]
    : classes

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/class">
            <ChevronLeft className="h-4 w-4" />
            {t('backToClass')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="w-full max-w-[180px]">
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
          >
            <SelectTrigger className={selectClass} aria-label={t('fieldStatus')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allStatus')}</SelectItem>
              {STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {t(STATUS_LABEL_KEY[st])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openCreate} size="sm" className="ml-auto">
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>
      <ScheduleTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        onEdit={openEdit}
        onDelete={(s) => {
          confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(s.id))
        }}
        deletePending={deleteMut.isPending}
      />
      <ListPager
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageOf', { page, totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />
      <ScheduleDialog
        open={open}
        editing={editing}
        form={form}
        classes={classOptions}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={saveMut.isPending}
        err={err}
      />
    </AdminPageContainer>
  )
}
