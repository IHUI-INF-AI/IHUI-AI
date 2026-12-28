// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Search, RotateCcw, Plus, Pencil, Truck } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { toast } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle, Button, Label, Badge } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { ConfirmDialog, Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'
import type { Paged, SupplierRow } from '../types'
import { OPT_KEY, PAGE_SIZE, SUP_KEY } from '../constants'
import { buildQuery } from '../helpers'
import { SupplierEditDialog } from './supplier-edit-dialog'

/* ═══════════════════════ Tab 3 · 供应商 ═══════════════════════ */

export function SupplierTab() {
  const t = useTranslations('eduProcurement')
  const [keyword, setKeyword] = React.useState('')
  const [applied, setApplied] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [editing, setEditing] = React.useState<SupplierRow | 'new' | null>(null)
  const [deleting, setDeleting] = React.useState<SupplierRow | null>(null)
  // 登录态门:未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()

  const listQuery = useQuery({
    queryKey: [SUP_KEY, 'list', applied, page],
    enabled: allow,
    queryFn: () =>
      apiOrThrow<Paged<SupplierRow>>(
        `/api/edu-canteen/supplier${buildQuery({
          keyword: applied || undefined,
          page,
          pageSize: PAGE_SIZE,
        })}`,
      ),
    placeholderData: (prev) => prev,
  })

  const qc = useQueryClient()

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow<{ deleted: boolean }>(`/api/edu-canteen/supplier/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('toast.supplierDeleted'))
      setDeleting(null)
      qc.invalidateQueries({ queryKey: [SUP_KEY] })
      qc.invalidateQueries({ queryKey: [OPT_KEY] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const data = listQuery.data
  const rows = data?.list ?? []

  const columns: Column<SupplierRow>[] = [
    { key: 'name', title: t('supplier.colName') },
    { key: 'category', title: t('supplier.colCategory'), render: (r) => r.category ?? '—' },
    {
      key: 'contactPerson',
      title: t('supplier.colContact'),
      render: (r) => r.contactPerson ?? '—',
    },
    { key: 'phone', title: t('supplier.colPhone'), render: (r) => r.phone ?? '—' },
    {
      key: 'status',
      title: t('col.status'),
      render: (r) =>
        r.status === 'active' ? (
          <Badge className="bg-emerald-600">{t('supplier.active')}</Badge>
        ) : (
          <Badge variant="secondary">{t('supplier.inactive')}</Badge>
        ),
    },
    {
      key: 'actions',
      title: t('col.actions'),
      align: 'center',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <Tooltip content={t('action.edit')}>
            <Button variant="ghost" size="icon-xs" onClick={() => setEditing(r)}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
          <Tooltip content={t('action.delete')}>
            <RowDeleteButton
              variant="ghost"
              size="icon-xs"
              onClick={() => setDeleting(r)}
              tone="default"
              iconClassName="h-3.5 w-3.5 text-destructive"
            />
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 py-4">
          <div className="grid w-64 gap-1.5">
            <Label>{t('supplier.searchLabel')}</Label>
            <SearchInput
              value={keyword}
              placeholder={t('supplier.searchPlaceholder')}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setPage(1)
                  setApplied(keyword.trim())
                }
              }}
              wrapperClassName="w-full"
            />
          </div>
          <Button
            onClick={() => {
              setPage(1)
              setApplied(keyword.trim())
            }}
          >
            <Search className="h-4 w-4" />
            {t('common.query')}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setKeyword('')
              setApplied('')
              setPage(1)
            }}
          >
            <RotateCcw className="h-4 w-4" />
            {t('common.reset')}
          </Button>
          <Button className="ml-auto" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" />
            {t('supplier.create')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Truck className="h-4 w-4" />
            {t('supplier.profile')}
            {data && (
              <span className="text-label font-normal text-muted-foreground">
                {t('supplier.totalCount', { total: String(data.total) })}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={rows}
            rowKey={(r) => r.id}
            loading={listQuery.isLoading}
            pagination={data && { page: data.page, pageSize: data.pageSize, total: data.total }}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {editing && (
        <SupplierEditDialog
          initial={editing === 'new' ? null : editing}
          open
          onOpenChange={(v) => {
            if (!v) setEditing(null)
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title={t('supplier.deleteTitle')}
        variant="danger"
        content={deleting ? t('supplier.deleteConfirm', { name: deleting.name }) : null}
        loading={deleteMut.isPending}
        onConfirm={() => {
          if (deleting) deleteMut.mutate(deleting.id)
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
