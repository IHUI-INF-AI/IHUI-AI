// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Loader2, Plus, Users, Pencil } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'
import { PAGE_SIZE, EMPTY_FORM, api, fetchGroups, formatTime, groupToForm } from './helpers'
import { MemberGroupDialog } from './MemberGroupDialog'
import type { GroupForm, MemberGroup } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export default function AdminMemberGroupsPage() {
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<MemberGroup | null>(null)
  const [form, setForm] = React.useState<GroupForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)
  const [delId, setDelId] = React.useState<string | null>(null)

  const { data: list = [], isLoading } = useQuery({
    queryKey: ['admin', 'member-groups'],
    queryFn: () => fetchGroups(),
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
      }
      return editing
        ? api(`/api/admin/members/groups/${editing.id}`, {
            method: 'PUT',
            body: JSON.stringify(body),
          })
        : api('/api/admin/members/groups', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? '更新成功' : '创建成功')
      qc.invalidateQueries({ queryKey: ['admin', 'member-groups'] })
      close()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/members/groups/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('删除成功')
      qc.invalidateQueries({ queryKey: ['admin', 'member-groups'] })
      setDelId(null)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(item: MemberGroup) {
    openEditFormDialog({
      item: item,
      toForm: groupToForm,
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) return setErr('名称为必填项')
    saveMut.mutate()
  }

  const total = list.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const pageList = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  React.useEffect(() => {
    if (page > totalPages) setPage(1)
  }, [page, totalPages])

  const columns: Column<MemberGroup>[] = [
    {
      key: 'name',
      title: '名称',
      sortable: true,
      render: (item) => <span className="font-medium">{item.name}</span>,
    },
    {
      key: 'description',
      title: '描述',
      render: (item) => (
        <span className="block max-w-xs truncate text-muted-foreground">
          {item.description ?? '-'}
        </span>
      ),
    },
    {
      key: 'sort',
      title: '排序',
      sortable: true,
      render: (item) => <span className="tabular-nums">{item.sort}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (item) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
            item.status === 'active'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {item.status === 'active' ? '启用' : '禁用'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: '创建时间',
      sortable: true,
      render: (item) => (
        <span className="text-label text-muted-foreground">{formatTime(item.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content="编辑">
            <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
              <Pencil className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content="删除">
            <RowDeleteButton onClick={() => setDelId(item.id)} />
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          会员分组
        </AdminPageTitle>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新建分组
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={pageList}
        rowKey={(item) => item.id}
        loading={isLoading}
        emptyState={
          <div className="empty-state">
            <Users className="empty-state-icon" />
            暂无数据
          </div>
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <MemberGroupDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={close}
      />

      <Dialog open={delId !== null} onOpenChange={(o) => (o ? null : setDelId(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>确定要删除该分组吗？此操作不可撤销。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              onClick={() => setDelId(null)}
              disabled={delMut.isPending}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={delMut.isPending}
              onClick={() => delId && delMut.mutate(delId)}
            >
              {delMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
