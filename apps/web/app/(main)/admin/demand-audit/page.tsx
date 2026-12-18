// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ClipboardCheck, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DemandAuditFilter } from './DemandAuditFilter'
import { DemandAuditTable } from './DemandAuditTable'
import { DemandAuditEditDialog } from './DemandAuditEditDialog'
import { DemandAuditApprovalDialog } from './DemandAuditApprovalDialog'
import { apiOrThrow } from '@/lib/api'
import type { DemandRow, ListData } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

export default function DemandAuditPage() {
  const t = useTranslations('admin.demandAudit')
  const qc = useQueryClient()
  const [search, setSearch] = React.useState<Record<string, string>>({})
  const [page, setPage] = React.useState(1)
  const [editOpen, setEditOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState<Record<string, string>>({})
  const [editId, setEditId] = React.useState<string | null>(null)
  const [approvalOpen, setApprovalOpen] = React.useState(false)
  const [approvalRow, setApprovalRow] = React.useState<DemandRow | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'demand-audit', search, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: '20' })
      Object.entries(search)
        .filter(([, v]) => v)
        .forEach(([k, v]) => qs.set(k, v))
      return apiOrThrow<ListData>(`/api/admin/examine?${qs}`)
    },
  })

  const editMut = useMutation({
    mutationFn: () =>
      editId
        ? apiOrThrow(`/api/admin/examine/${editId}`, {
            method: 'PUT',
            body: JSON.stringify(editForm),
          })
        : apiOrThrow('/api/admin/examine', { method: 'POST', body: JSON.stringify(editForm) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'demand-audit'] })
      setEditOpen(false)
    },
  })
  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/admin/examine/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'demand-audit'] }),
  })

  function openEdit(row?: DemandRow) {
    setEditId(row?.id ?? null)
    setEditForm(row ? ({ ...row } as Record<string, string>) : {})
    setEditOpen(true)
  }
  function openApproval(row: DemandRow) {
    setApprovalRow(row)
    setApprovalOpen(true)
  }

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <div>
          <AdminPageTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 text-primary" />
            {t('title')}
          </AdminPageTitle>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Button size="sm" onClick={() => openEdit()}>
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <DemandAuditFilter
        value={search}
        onChange={(v) => {
          setSearch(v)
          setPage(1)
        }}
      />

      {error ? (
        <ErrorState
          message="需求审核列表加载失败"
          hint={(error as Error).message}
          onRetry={() => void refetch()}
        />
      ) : (
        <DemandAuditTable
          list={data?.list ?? []}
          isLoading={isLoading}
          page={page}
          total={data?.total ?? 0}
          onPageChange={setPage}
          onApproval={openApproval}
          onEdit={openEdit}
          onDelete={(id) => delMut.mutate(id)}
        />
      )}

      <DemandAuditEditDialog
        open={editOpen}
        editId={editId}
        form={editForm}
        isPending={editMut.isPending}
        onFormChange={setEditForm}
        onClose={() => setEditOpen(false)}
        onSubmit={() => editMut.mutate()}
      />

      <DemandAuditApprovalDialog
        open={approvalOpen}
        row={approvalRow}
        onClose={() => setApprovalOpen(false)}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
