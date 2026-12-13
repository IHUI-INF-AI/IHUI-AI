// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Download, Loader2, Plus, Search, type LucideIcon } from 'lucide-react'

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@ihui/ui-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { ListPager, PageShell, AdminTable, AdminPageTitle } from '@/components/common'
import { DatePicker } from '@/components/form/DatePicker'
import { RolePermissionDialog } from '@/components/admin/role-permission-dialog'
import { apiOrThrow as api } from '@/lib/api'
import { exportFromApi, type ExportColumn } from '@/lib/export-utils'

export interface AuthGrantItem {
  id: string
  userId: string
  createdAt?: string
  [key: string]: unknown
}

interface AuthGrantForm {
  userId: string
  value: string
  createdAt: string
}

const EMPTY: AuthGrantForm = { userId: '', value: '', createdAt: '' }
const th = 'px-4 py-2.5 font-medium'

export interface AuthGrantPageProps {
  namespace: string
  queryKey: string
  resource: string
  /** 权限码前缀，如 auth:auth_dept */
  perm: string
  /** 关联字段名：deptId / roleId */
  valueKey: 'deptId' | 'roleId'
  /** 表头文案键：colDeptId / colRoleId */
  valueColKey: 'colDeptId' | 'colRoleId'
  icon: LucideIcon
  exportCols: ExportColumn[]
  /** 角色页独有的权限点配置入口 */
  showPermissionConfig?: boolean
}

/**
 * 用户部门关联 / 用户角色关联共用整页。
 *
 * 两页除「关联字段名、表头、图标、权限配置入口」外完全同构；原先各复制一套
 * page/Filter/Table/Dialog/helpers/types，现收口为一份，差异全部参数化。
 */
export function AuthGrantPage({
  namespace,
  queryKey,
  resource,
  perm,
  valueKey,
  valueColKey,
  icon: Icon,
  exportCols,
  showPermissionConfig = false,
}: AuthGrantPageProps) {
  const t = useTranslations(namespace)
  const qc = useQueryClient()
  const [search, setSearch] = React.useState({ userId: '' })
  const [page, setPage] = React.useState(1)
  const [pageSize] = React.useState(10)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AuthGrantItem | null>(null)
  const [form, setForm] = React.useState<AuthGrantForm>(EMPTY)
  const [delId, setDelId] = React.useState<string | null>(null)
  const [permRoleId, setPermRoleId] = React.useState<string | null>(null)

  const params = React.useMemo(() => {
    const p: Record<string, string> = { pageNum: String(page), pageSize: String(pageSize) }
    if (search.userId.trim()) p.userId = search.userId.trim()
    return p
  }, [search.userId, page, pageSize])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', queryKey, params],
    queryFn: () =>
      api<{ list: AuthGrantItem[]; total: number }>(`${resource}?${new URLSearchParams(params)}`),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        userId: form.userId.trim(),
        [valueKey]: form.value.trim(),
        createdAt: form.createdAt,
      }
      return editing
        ? api(`${resource}/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : api(resource, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', queryKey] })
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      close()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => api(`${resource}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', queryKey] })
      toast.success(t('deleteSuccess'))
      setDelId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function openCreate() {
    setEditing(null)
    setForm(EMPTY)
    setOpen(true)
  }

  function openEdit(item: AuthGrantItem) {
    setEditing(item)
    setForm({
      userId: item.userId ?? '',
      value: String(item[valueKey] ?? ''),
      createdAt: item.createdAt ?? '',
    })
    setOpen(true)
  }

  function close() {
    if (saveMut.isPending) return
    setOpen(false)
    setEditing(null)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.userId.trim() || !form.value.trim()) {
      toast.error(t('validateRequired'))
      return
    }
    saveMut.mutate()
  }

  function handleReset() {
    setSearch({ userId: '' })
    setPage(1)
  }

  async function handleExport() {
    const ok = await exportFromApi(
      `${resource}?${new URLSearchParams(params)}`,
      t('exportName'),
      exportCols,
    )
    if (!ok) toast.error(t('exportFailed'))
  }

  return (
    <PageShell adminSurface className="space-y-4">
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2 page-title">
          <Icon className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <div className="flex gap-2">
          <HasPermi code={`${perm}:export`}>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              {t('export')}
            </Button>
          </HasPermi>
          <HasPermi code={`${perm}:add`}>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {t('add')}
            </Button>
          </HasPermi>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border p-3">
        <div className="space-y-1">
          <Label className="text-label">{t('labelUserId')}</Label>
          <Input
            className="h-9 w-48"
            value={search.userId}
            onChange={(e) => setSearch({ userId: e.target.value })}
            placeholder={t('phUserId')}
          />
        </div>
        <Button size="sm" onClick={() => setPage(1)}>
          <Search className="h-4 w-4" />
          {t('search')}
        </Button>
        <Button variant="outline" size="sm" onClick={handleReset}>
          {t('reset')}
        </Button>
      </div>

      <div className="table-shell">
        <AdminTable className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className={th}>ID</th>
              <th className={th}>{t('colUserId')}</th>
              <th className={th}>{t(valueColKey)}</th>
              <th className={th}>{t('colCreatedAt')}</th>
              <th className={th}>{t('colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="empty-state">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  {t('loading')}
                </td>
              </tr>
            ) : list.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty-state">
                  <Icon className="empty-state-icon" />
                  {t('noData')}
                </td>
              </tr>
            ) : (
              list.map((item) => {
                const value = String(item[valueKey] ?? '')
                return (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5">{item.id}</td>
                    <td className="px-4 py-2.5 font-medium">{item.userId}</td>
                    <td className="px-4 py-2.5">{value}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{item.createdAt ?? '-'}</td>
                    <td className="px-4 py-2.5 space-x-2">
                      {showPermissionConfig && (
                        <button
                          className="text-primary hover:underline"
                          onClick={() => setPermRoleId(value)}
                        >
                          权限配置
                        </button>
                      )}
                      <HasPermi code={`${perm}:edit`}>
                        <button
                          className="text-primary hover:underline"
                          onClick={() => openEdit(item)}
                        >
                          {t('edit')}
                        </button>
                      </HasPermi>
                      <HasPermi code={`${perm}:remove`}>
                        <button
                          className="text-destructive hover:underline"
                          onClick={() => setDelId(item.id)}
                        >
                          {t('delete')}
                        </button>
                      </HasPermi>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </AdminTable>
      </div>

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

      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
              <DialogDescription>{editing ? t('editDesc') : t('createDesc')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t('userId')}</Label>
                <Input
                  value={form.userId}
                  onChange={(e) => setForm({ ...form, userId: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t(valueKey)}</Label>
                <Input
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                />
              </div>
              <DatePicker
                label={t('createdAt')}
                value={form.createdAt}
                onChange={(v) => setForm({ ...form, createdAt: v })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close} disabled={saveMut.isPending}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={delId !== null} onOpenChange={(o) => !o && setDelId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteTitle')}</DialogTitle>
            <DialogDescription>{t('deleteDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDelId(null)}
              disabled={delMut.isPending}
            >
              {t('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={delMut.isPending}
              onClick={() => delId && delMut.mutate(delId)}
            >
              {delMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {t('delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showPermissionConfig && permRoleId && (
        <RolePermissionDialog
          key={permRoleId}
          roleId={permRoleId}
          onClose={() => setPermRoleId(null)}
        />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
