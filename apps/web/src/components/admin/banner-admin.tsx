// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { closeFormDialog, openFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { Download, Edit, Plus, type LucideIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column } from '@/components/data/DataTable'

import { HasPermi } from '@/components/auth/HasPermi'
import { ListPager, PageShell, AdminPageTitle } from '@/components/common'
import { confirmDialog, Tooltip } from '@/components/feedback'
import { ImageUpload } from '@/components/form/ImageUpload'
import { apiOrThrow } from '@/lib/api'
import { formatDateOnly } from '@/lib/date-utils'
import { exportToExcel } from '@/lib/export-utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'

const PAGE_SIZE = 10

interface BannerItem {
  id: string
  title: string
  position?: string | null
  imageUrl?: string | null
  linkUrl?: string | null
  sort: number
  status: number
  createdAt?: string
}

interface BannerForm {
  title: string
  position?: string
  imageUrl: string
  linkUrl: string
  sort: string
  status: boolean
}

export interface BannerExportColumn {
  key: string
  title: string
  formatter?: (value: unknown) => string
}

interface BannerCopy {
  title: string
  exportLabel: string
  addLabel: string
  searchPlaceholder: string
  total: (total: number) => string
  prev: string
  next: string
  colTitle: string
  colPosition?: string
  colImage: string
  colLink?: string
  colSort: string
  colStatus: string
  colCreatedAt?: string
  colActions: string
  loading: string
  noData: string
  enabled: string
  disabled: string
  edit: string
  delete: string
  deleteConfirm: (name: string) => string
  titleRequired: string
  editTitle: string
  createTitle: string
  labelTitle: string
  placeholderTitle: string
  labelPosition?: string
  placeholderPosition?: string
  labelImage: string
  labelLink: string
  placeholderLink: string
  labelSort: string
  labelEnabled: string
  cancel: string
  save: string
  createSuccess: string
  updateSuccess: string
  deleteSuccess: string
}

interface BannerAdminPageProps {
  /** 查询缓存分区，通常与业务名一致 */
  queryKey: string
  apiBase: string
  /** 权限码前缀：ai:${permissionPrefix}:add/edit/remove */
  permissionPrefix: string
  hasPosition?: boolean
  showLinkColumn?: boolean
  showCreatedAt?: boolean
  imageClassName?: string
  emptyIcon: LucideIcon
  exportColumns: BannerExportColumn[]
  copy: BannerCopy
}

function makeEmptyForm(hasPosition: boolean): BannerForm {
  return {
    title: '',
    ...(hasPosition ? { position: '' } : {}),
    imageUrl: '',
    linkUrl: '',
    sort: '0',
    status: true,
  }
}

/**
 * 广告投放 / 轮播图后台共用的整页 CRUD。
 *
 * 两者只有「位置字段、链接列、创建时间列、缩略图尺寸」四处差异，其余取数、分页、
 * 导出、保存、删除确认、权限与空态完全同构；差异全部走参数，不再复制第二套。
 */
export function BannerAdminPage({
  queryKey,
  apiBase,
  permissionPrefix,
  hasPosition = false,
  showLinkColumn = false,
  showCreatedAt = false,
  imageClassName = 'h-10 w-10',
  emptyIcon: EmptyIcon,
  exportColumns,
  copy,
}: BannerAdminPageProps) {
  const qc = useQueryClient()
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<BannerItem | null>(null)
  const [form, setForm] = React.useState<BannerForm>(() => makeEmptyForm(hasPosition))
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading } = useQuery({
    queryKey: ['admin', queryKey, debounced, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (debounced) qs.set('title', debounced)
      return apiOrThrow<{ list: BannerItem[]; total: number }>(`${apiBase}?${qs.toString()}`)
    },
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        title: form.title.trim(),
        imageUrl: form.imageUrl || undefined,
        linkUrl: form.linkUrl || undefined,
        sort: Number(form.sort) || 0,
        status: form.status ? 1 : 0,
      }
      if (hasPosition) body.position = (form.position ?? '').trim()
      return editing
        ? apiOrThrow(`${apiBase}/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : apiOrThrow(apiBase, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? copy.updateSuccess : copy.createSuccess)
      qc.invalidateQueries({ queryKey: ['admin', queryKey] })
      closeFormDialog({ pending: saveMut.isPending, setOpen, setEditing, setErr })
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`${apiBase}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(copy.deleteSuccess)
      qc.invalidateQueries({ queryKey: ['admin', queryKey] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openCreate() {
    openFormDialog({
      setEditing,
      setForm,
      form: makeEmptyForm(hasPosition),
      setErr,
      setOpen,
    })
  }

  function openEdit(item: BannerItem) {
    setEditing(item)
    setForm({
      title: item.title,
      ...(hasPosition ? { position: item.position ?? '' } : {}),
      imageUrl: item.imageUrl ?? '',
      linkUrl: item.linkUrl ?? '',
      sort: String(item.sort),
      status: item.status === 1,
    })
    setErr(null)
    setOpen(true)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.title.trim()) {
      setErr(copy.titleRequired)
      return
    }
    saveMut.mutate()
  }

  function handleDelete(item: BannerItem) {
    void confirmDialog({ title: copy.deleteConfirm(item.title) }).then((ok) => {
      if (ok) deleteMut.mutate(item.id)
    })
  }

  function handleExport() {
    exportToExcel(
      copy.title,
      exportColumns,
      (data?.list ?? []) as unknown as Record<string, unknown>[],
    )
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: copy.colTitle,
      render: (item) => <>{item.title}</>,
    },
    ...(hasPosition
      ? ([
          {
            key: 'c1p',
            title: copy.colPosition,
            render: (item: (typeof list)[number]) => <>{item.position || '-'}</>,
          },
        ] as Column<(typeof list)[number]>[])
      : []),
    {
      key: 'c2',
      title: copy.colImage,
      render: (item) => (
        <>
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.title || copy.colImage}
              className={`${imageClassName} rounded object-cover`}
            />
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </>
      ),
    },
    ...(showLinkColumn
      ? ([
          {
            key: 'c2l',
            title: copy.colLink,
            render: (item: (typeof list)[number]) => (
              <span className="block max-w-[200px] truncate text-muted-foreground">
                {item.linkUrl || '-'}
              </span>
            ),
          },
        ] as Column<(typeof list)[number]>[])
      : []),
    {
      key: 'c3',
      title: copy.colSort,
      render: (item) => <>{item.sort}</>,
    },
    {
      key: 'c4',
      title: copy.colStatus,
      render: (item) => (
        <>
          <StatusPill
            className={
              item.status === 1
                ? 'inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600'
                : 'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium text-muted-foreground'
            }
          >
            {item.status === 1 ? copy.enabled : copy.disabled}
          </StatusPill>
        </>
      ),
    },
    ...(showCreatedAt
      ? ([
          {
            key: 'c4c',
            title: copy.colCreatedAt,
            render: (item: (typeof list)[number]) => (
              <span className="text-muted-foreground">
                {item.createdAt ? formatDateOnly(item.createdAt) : '-'}
              </span>
            ),
          },
        ] as Column<(typeof list)[number]>[])
      : []),
    {
      key: 'c5',
      title: copy.colActions,
      align: 'right',
      render: (item) => (
        <>
          <div className="flex justify-end gap-1">
            <HasPermi code={`ai:${permissionPrefix}:edit`}>
              <Tooltip content={copy.edit}>
                <Button variant="ghost" size="icon-sm" onClick={() => openEdit(item)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code={`ai:${permissionPrefix}:remove`}>
              <Tooltip content={copy.delete}>
                <RowDeleteButton onClick={() => handleDelete(item)} />
              </Tooltip>
            </HasPermi>
          </div>
        </>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-4">
      <div className="flex items-center justify-between">
        <AdminPageTitle>{copy.title}</AdminPageTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {copy.exportLabel}
          </Button>
          <HasPermi code={`ai:${permissionPrefix}:add`}>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {copy.addLabel}
            </Button>
          </HasPermi>
        </div>
      </div>

      <SearchInput
        value={search}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
        placeholder={copy.searchPlaceholder}
        size="lg"
        wrapperClassName="w-full max-w-xs"
      />

      <DataTable<(typeof list)[number]>
        columns={columns}
        data={list}
        rowKey={(item, index) => String(item.id ?? index)}
        loading={isLoading}
        emptyState={
          <>
            <EmptyIcon className="empty-state-icon" />
            {copy.noData}
          </>
        }
        rowClassName="hover:bg-muted/30"
      />

      <ListPager
        summary={copy.total(total)}
        page={page}
        totalPages={totalPages}
        pageLabel={`${page} / ${totalPages}`}
        prevLabel={copy.prev}
        nextLabel={copy.next}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <Dialog
        open={open}
        onOpenChange={(o: boolean) =>
          !o && closeFormDialog({ pending: saveMut.isPending, setOpen, setEditing, setErr })
        }
      >
        <DialogContent className="max-w-lg">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editing ? copy.editTitle : copy.createTitle}</DialogTitle>
            </DialogHeader>
            {err && <div className="form-error">{err}</div>}
            <div className="space-y-2">
              <Label>{copy.labelTitle}</Label>
              <Input
                value={form.title}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, title: e.target.value })
                }
                placeholder={copy.placeholderTitle}
              />
            </div>
            {hasPosition && (
              <div className="space-y-2">
                <Label>{copy.labelPosition}</Label>
                <Input
                  value={form.position ?? ''}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setForm({ ...form, position: e.target.value })
                  }
                  placeholder={copy.placeholderPosition}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>{copy.labelImage}</Label>
              <ImageUpload
                value={form.imageUrl}
                onChange={(v) => setForm({ ...form, imageUrl: v as string })}
              />
            </div>
            <div className="space-y-2">
              <Label>{copy.labelLink}</Label>
              <Input
                value={form.linkUrl}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, linkUrl: e.target.value })
                }
                placeholder={copy.placeholderLink}
              />
            </div>
            <div className="flex items-center gap-4">
              <div className="space-y-2">
                <Label>{copy.labelSort}</Label>
                <Input
                  type="number"
                  value={form.sort}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setForm({ ...form, sort: e.target.value })
                  }
                />
              </div>
              <div className="flex items-center gap-2 pt-[calc(var(--spacing-2xl)_+_var(--spacing-xs))]">
                <Switch
                  checked={form.status}
                  onCheckedChange={(v: boolean) => setForm({ ...form, status: v })}
                />
                <Label>{copy.labelEnabled}</Label>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                onClick={() =>
                  closeFormDialog({ pending: saveMut.isPending, setOpen, setEditing, setErr })
                }
                disabled={saveMut.isPending}
              >
                {copy.cancel}
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                {copy.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
