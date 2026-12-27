// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler } from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { NativeSelect } from '@ihui/ui-react'

import { confirmDialog, confirmDeleteAction } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { AsksFilter } from './AsksFilter'
import { AsksTable } from './AsksTable'
import { AskDialog } from './AskDialog'
import { api, PAGE_SIZE, askToForm, fetchAsks, parseTags, selectClass } from './helpers'
import type { AskForm, AskItem } from './types'
import { EMPTY_ASK_FORM, type AskFormValues } from '@/lib/form-schemas/ask'
import { AdminPageContainer } from '@/components/common'
import {
  useClientTable,
  useSortedData,
  type ColumnDef,
  type SortingState,
} from '@/hooks/use-react-table'

// 列定义:与 AsksTable 列 ID 对齐,用于 react-table 排序/列状态管理
const askColumns: ColumnDef<AskItem>[] = [
  { id: 'title', accessorKey: 'title' },
  { id: 'user', accessorKey: 'userName' },
  { id: 'answerCount', accessorKey: 'answerCount' },
  { id: 'isResolved', accessorKey: 'isResolved' },
  { id: 'status', accessorKey: 'status' },
  { id: 'createdAt', accessorKey: 'createdAt' },
  { id: 'actions', enableSorting: false },
]

// 默认排序选项 → SortingState 映射
type SortKey = 'sortDefault' | 'sortNewest' | 'sortOldest' | 'sortMostAnswers' | 'sortFewestAnswers'
const SORT_OPTIONS: { value: string; labelKey: SortKey; state: SortingState }[] = [
  { value: '', labelKey: 'sortDefault', state: [] },
  { value: 'createdAt-desc', labelKey: 'sortNewest', state: [{ id: 'createdAt', desc: true }] },
  { value: 'createdAt-asc', labelKey: 'sortOldest', state: [{ id: 'createdAt', desc: false }] },
  { value: 'answerCount-desc', labelKey: 'sortMostAnswers', state: [{ id: 'answerCount', desc: true }] },
  { value: 'answerCount-asc', labelKey: 'sortFewestAnswers', state: [{ id: 'answerCount', desc: false }] },
]

export default function AdminAsksPage() {
  const t = useTranslations('admin.asks')
  const qc = useQueryClient()

  const tf = t as unknown as (key: string) => string
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(PAGE_SIZE)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AskItem | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'asks', debounced, page, pageSize],
    queryFn: () => fetchAsks({ page, pageSize, search: debounced }),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: (input: AskForm) => {
      const body = {
        title: input.title.trim(),
        content: input.content.trim(),
        tags: parseTags(input.tags),
        status: input.status,
        isResolved: input.isResolved,
      }
      return editing
        ? api(`/api/admin/asks/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : api('/api/admin/asks', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'asks'] })
      closeDialog()
    },
  })

  const auditMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/asks/${id}/audit`, { method: 'PUT' }),
    onSuccess: () => {
      toast.success(t('auditSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'asks'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/asks/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'asks'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setOpen })
  function openEdit(item: AskItem) {
    setEditing(item)
    setOpen(true)
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing })
  function onValid(values: AskForm) {
    saveMut.mutate(values)
  }
  function handleAudit(item: AskItem) {
    void confirmDialog({ title: t('auditConfirm') }).then((ok) => {
      if (ok) auditMut.mutate(item.id)
    })
  }
  function handleDelete(item: AskItem) {
    confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(item.id))
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const list = data?.list ?? []
  const loadFailed = !!error && list.length === 0

  // react-table 客户端实例:排序持久化 + 列可见性/固定/宽状态管理
  const { table, sorting, setSorting } = useClientTable<AskItem>({
    data: list,
    columns: askColumns,
    storageKey: 'admin-asks-table',
    enableSorting: true,
    enableColumnVisibility: true,
    enableColumnPinning: true,
    enableColumnResize: true,
    enableRowExpansion: true,
  })
  const sortedList = useSortedData(table, list, sorting)

  // 排序选择器当前值
  const sortValue = React.useMemo(() => {
    const s = sorting[0]
    return s ? `${s.id}-${s.desc ? 'desc' : 'asc'}` : ''
  }, [sorting])
  const onSortChange = React.useCallback(
    (v: string) => {
      const opt = SORT_OPTIONS.find((o) => o.value === v)
      setSorting(opt ? opt.state : [])
    },
    [setSorting],
  )

  const askDefault: AskFormValues = editing
    ? (() => {
        const f = askToForm(editing)
        return {
          ...f,
          status: (f.status === 0 || f.status === 1 || f.status === -1 ? f.status : 1) as
            0 | 1 | -1,
        }
      })()
    : EMPTY_ASK_FORM

  return (
    <AdminPageContainer>
      <AsksFilter
        search={search}
        setSearch={setSearch}
        onCreate={openCreate}
        loadFailed={loadFailed}
      />
      <div className="flex items-center gap-2 text-body">
        <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
        <span className="text-muted-foreground">{tf('defaultSort')}</span>
        <NativeSelect
          value={sortValue}
          onChange={(e) => onSortChange(e.target.value)}
          className={selectClass}
          aria-label={tf('defaultSort')}
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {tf(opt.labelKey)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <AsksTable
        list={sortedList}
        isLoading={isLoading}
        error={error}
        auditPending={auditMut.isPending}
        deletePending={deleteMut.isPending}
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s)
          setPage(1)
        }}
        onEdit={openEdit}
        onAudit={handleAudit}
        onDelete={handleDelete}
      />
      <AskDialog
        open={open}
        editing={editing}
        defaultValues={askDefault}
        savePending={saveMut.isPending}
        onValid={onValid}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠