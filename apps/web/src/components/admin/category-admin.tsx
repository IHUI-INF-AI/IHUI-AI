// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 管理后台分类管理共享组件（Table + Dialog + 整页）。
 *
 * 2026-12-12 收口：learn/live/news/resources 四个分类管理页原为同一套复制粘贴，
 * 本文件成为唯一事实来源；各域页面退化为一行配置，类型/表单/确认框不再各写一份。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { closeFormDialog, createRequiredFormSubmit, openFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { ChevronLeft, Edit, FolderTree, Plus } from 'lucide-react'
import {
  Loading,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch,
  TreeSelect,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import type { TreeNode } from '@ihui/ui-react'

import { PageShell, AdminPageTitle } from '@/components/common'
import { ConfirmDialog, Tooltip } from '@/components/feedback'
import { apiOrThrow } from '@/lib/api'
import { formatDate } from '@/lib/date-utils'
import { useTreeSelectLabels } from '@/hooks/use-tree-select-labels'
import { cn } from '@/lib/utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface AdminCategory {
  id: string
  name: string
  pid?: string | null
  sort: number
  status: number
  createdAt?: string
}

interface AdminCategoryForm {
  pid: string
  name: string
  sort: string
  status: boolean
}

interface CategoryTableLabels {
  colName: string
  colSort: string
  colStatus: string
  colActions: string
  loading: string
  noData: string
  enabled: string
  disabled: string
  edit: string
  delete: string
  confirmTitle: string
  confirmAction: string
  confirmCancel: string
}

interface CategoryDialogLabels {
  editTitle: string
  createTitle: string
  fieldParent: string
  rootCategory: string
  fieldName: string
  namePlaceholder: string
  fieldSort: string
  fieldStatus: string
  enabled: string
  disabled: string
  cancel: string
  save: string
}

interface AdminCategoryTableProps<T extends AdminCategory> {
  list: T[]
  isLoading: boolean
  error: Error | null
  deletePending: boolean
  onEdit: (item: T) => void
  onDelete: (item: T) => void
  labels: CategoryTableLabels
  showCreatedAt?: boolean
  createdAtLabel?: string
}

export function AdminCategoryTable<T extends AdminCategory>({
  list,
  isLoading,
  error,
  deletePending,
  onEdit,
  onDelete,
  labels,
  showCreatedAt = false,
  createdAtLabel,
}: AdminCategoryTableProps<T>) {
  const tc = useTranslations('common')
  const [pendingDelete, setPendingDelete] = React.useState<T | null>(null)
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: labels.colName,
      render: (cat) => <>{cat.name}</>,
    },
    {
      key: 'c2',
      title: labels.colSort,
      render: (cat) => <>{cat.sort}</>,
    },
    {
      key: 'c3',
      title: labels.colStatus,
      render: (cat) => {
        const enabled = cat.status === 1
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  enabled
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                    : 'bg-muted text-muted-foreground',
                ),
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  enabled ? 'bg-emerald-500' : 'bg-muted-foreground',
                )}
              />
              {enabled ? labels.enabled : labels.disabled}
            </Badge>
          </>
        )
      },
    },
    ...(showCreatedAt
      ? ([
          {
            key: 'c4',
            title: createdAtLabel ?? tc('createdAt'),
            render: (cat: (typeof list)[number]) => (
              <>{cat.createdAt ? formatDate(cat.createdAt) : '-'}</>
            ),
          },
        ] as Column<(typeof list)[number]>[])
      : []),
    {
      key: 'c5',
      title: labels.colActions,
      align: 'right',
      render: (cat) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={labels.edit}>
              <Button variant="ghost" size="icon-sm" onClick={() => onEdit(cat)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={labels.delete}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => setPendingDelete(cat)} disabled={deletePending} />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <>
      <DataTable<(typeof list)[number]>
        columns={columns}
        data={list}
        rowKey={(cat, index) => String(cat.id ?? index)}
        loading={isLoading}
        errorState={error ? <>{toUserFriendlyMessage(error)}</> : undefined}
        emptyState={
          <>
            <FolderTree className="empty-state-icon" />
            {labels.noData}
          </>
        }
        rowClassName="hover:bg-muted/30"
      />
      <ConfirmDialog
        open={pendingDelete !== null}
        title={labels.confirmTitle}
        variant="danger"
        confirmText={labels.confirmAction}
        cancelText={labels.confirmCancel}
        onConfirm={() => {
          if (pendingDelete) onDelete(pendingDelete)
          setPendingDelete(null)
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}

interface AdminCategoryDialogProps {
  open: boolean
  editing: AdminCategory | null
  form: AdminCategoryForm
  setForm: React.Dispatch<React.SetStateAction<AdminCategoryForm>>
  err: string | null
  savePending: boolean
  onSubmit: (e: React.FormEvent) => void
  onClose: () => void
  categories: AdminCategory[]
  labels: CategoryDialogLabels
  showParent?: boolean
}

export function AdminCategoryDialog({
  open,
  editing,
  form,
  setForm,
  err,
  savePending,
  onSubmit,
  onClose,
  categories,
  labels,
  showParent = true,
}: AdminCategoryDialogProps) {
  const tsLabels = useTreeSelectLabels()
  const treeData = React.useMemo<TreeNode[]>(
    () => categories.map((c) => ({ id: c.id, label: c.name, pid: c.pid ?? null })),
    [categories],
  )
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? labels.editTitle : labels.createTitle}</DialogTitle>
          </DialogHeader>
          {err && <div className="form-error">{err}</div>}
          {showParent && (
            <div className="space-y-2">
              <Label>{labels.fieldParent}</Label>
              <TreeSelect
                value={form.pid || null}
                onChange={(v) => setForm({ ...form, pid: v ?? '' })}
                data={treeData}
                placeholder={labels.rootCategory}
                labels={tsLabels}
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="cat-name">{labels.fieldName}</Label>
            <Input
              id="cat-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={labels.namePlaceholder}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="cat-sort">{labels.fieldSort}</Label>
              <Input
                id="cat-sort"
                type="number"
                min="0"
                value={form.sort}
                onChange={(e) => setForm({ ...form, sort: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cat-status">{labels.fieldStatus}</Label>
              <div className="flex h-9 items-center gap-2">
                <Switch
                  id="cat-status"
                  checked={form.status}
                  onCheckedChange={(v) => setForm({ ...form, status: v })}
                />
                <span className="text-body text-muted-foreground">
                  {form.status ? labels.enabled : labels.disabled}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={onClose} disabled={savePending}>
              {labels.cancel}
            </Button>
            <Button type="submit" disabled={savePending}>
              {savePending && <Loading iconOnly size="md" className="h-4 w-4" />}
              {labels.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface AdminCategoryPageProps {
  namespace: string
  apiBase: string
  /** 是否有上级分类（news 无） */
  hasParent?: boolean
  /** 是否展示创建时间列（news 有） */
  showCreatedAt?: boolean
  backHref?: string
  backLabel?: string
}

/**
 * 整页共享实现：取数、保存、删除、弹窗、空态与错误态一次收口。
 * 各域页面只传 namespace/apiBase，不再复制 CRUD 逻辑。
 */
export function AdminCategoryPage({
  namespace,
  apiBase,
  hasParent = true,
  showCreatedAt = false,
  backHref,
  backLabel,
}: AdminCategoryPageProps) {
  const t = useTranslations(namespace)
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AdminCategory | null>(null)
  const [form, setForm] = React.useState<AdminCategoryForm>({
    pid: '',
    name: '',
    sort: '0',
    status: true,
  })
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: [namespace, 'categories', 'all'],
    queryFn: () => apiOrThrow<{ list: AdminCategory[] }>(apiBase).then((d) => d.list ?? []),
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        name: form.name.trim(),
        sort: Number(form.sort) || 0,
        status: form.status ? 1 : 0,
      }
      if (hasParent) body.pid = form.pid || null
      return editing
        ? apiOrThrow<{ category: AdminCategory }>(`${apiBase}/${editing.id}`, {
            method: 'PUT',
            body: JSON.stringify(body),
          })
        : apiOrThrow<{ category: AdminCategory }>(apiBase, {
            method: 'POST',
            body: JSON.stringify(body),
          })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: [namespace, 'categories'] })
      closeFormDialog({ pending: saveMut.isPending, setOpen, setEditing, setErr })
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`${apiBase}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: [namespace, 'categories'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openCreate() {
    openFormDialog({
      setEditing,
      setForm,
      form: { pid: '', name: '', sort: '0', status: true },
      setErr,
      setOpen,
    })
  }

  function openEdit(cat: AdminCategory) {
    setEditing(cat)
    setForm({
      pid: cat.pid ?? '',
      name: cat.name,
      sort: String(cat.sort),
      status: cat.status === 1,
    })
    setErr(null)
    setOpen(true)
  }

  const submit = createRequiredFormSubmit({
    setErr,
    requiredValue: form.name,
    requiredMessage: t('nameRequired'),
    onSubmit: () => saveMut.mutate(),
  })

  return (
    <PageShell adminSurface back={!(backHref && backLabel)} className="space-y-4">
      {backHref && backLabel ? (
        <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
          <Link href={backHref}>
            <ChevronLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        </Button>
      ) : null}
      <div>
        <AdminPageTitle>{t('categoriesTitle')}</AdminPageTitle>
        <p className="page-subtitle">{t('categoriesSubtitle')}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={openCreate} size="sm" className="ml-auto">
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <AdminCategoryTable
        list={data ?? []}
        isLoading={isLoading}
        error={error as Error | null}
        deletePending={deleteMut.isPending}
        onEdit={openEdit}
        onDelete={(cat) => deleteMut.mutate(cat.id)}
        showCreatedAt={showCreatedAt}
        createdAtLabel={showCreatedAt ? t('colCreatedAt') : undefined}
        labels={{
          colName: t('colName'),
          colSort: t('colSort'),
          colStatus: t('colStatus'),
          colActions: t('colActions'),
          loading: t('loading'),
          noData: t('noData'),
          enabled: t('enabled'),
          disabled: t('disabled'),
          edit: t('edit'),
          delete: t('delete'),
          confirmTitle: t('deleteConfirm'),
          confirmAction: t('delete'),
          confirmCancel: t('cancel'),
        }}
      />

      <AdminCategoryDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={() => closeFormDialog({ pending: saveMut.isPending, setOpen, setEditing, setErr })}
        categories={data ?? []}
        showParent={hasParent}
        labels={{
          editTitle: t('editTitle'),
          createTitle: t('createTitle'),
          fieldParent: hasParent ? t('fieldParent') : '',
          rootCategory: hasParent ? t('rootCategory') : '',
          fieldName: t('fieldName'),
          namePlaceholder: t('namePlaceholder'),
          fieldSort: t('fieldSort'),
          fieldStatus: t('fieldStatus'),
          enabled: t('enabled'),
          disabled: t('disabled'),
          cancel: t('cancel'),
          save: t('save'),
        }}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
