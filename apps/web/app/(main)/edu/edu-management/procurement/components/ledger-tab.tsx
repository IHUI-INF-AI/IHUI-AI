// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Search, RotateCcw, Pencil, Ban, CheckCircle2, Receipt } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { toast } from '@/components/common'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Label,
} from '@ihui/ui-react'
import { ConfirmDialog, Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'
import type { ProcurementRow, SupplierOption, Paged } from '../types'
import {
  CONFIRM_DESC_KEYS,
  CONFIRM_TITLE_KEYS,
  OPT_KEY,
  PAGE_SIZE,
  PROC_KEY,
  STATUS_OPTIONS,
} from '../constants'
import { buildQuery, fmtAmount, selAll } from '../helpers'
import { StatusBadge } from './status-badge'
import { ReceiptDetailDialog } from './receipt-detail-dialog'
import { ProcurementEditDialog } from './procurement-edit-dialog'

/* ═══════════════════════ Tab 2 · 采购台账 ═══════════════════════ */

interface LedgerFilters {
  startDate: string
  endDate: string
  status: string
  supplierId: string
  keyword: string
}

const emptyFilters: LedgerFilters = {
  startDate: '',
  endDate: '',
  status: 'all',
  supplierId: 'all',
  keyword: '',
}

export function LedgerTab({ focusId }: { focusId: string | null }) {
  const t = useTranslations('eduProcurement')
  const [filters, setFilters] = React.useState<LedgerFilters>(emptyFilters)
  const [applied, setApplied] = React.useState<LedgerFilters>(emptyFilters)
  const [page, setPage] = React.useState(1)
  const [detailId, setDetailId] = React.useState<string | null>(null)
  const [editId, setEditId] = React.useState<string | null>(null)
  const [confirmAction, setConfirmAction] = React.useState<{
    kind: 'confirm' | 'void' | 'delete'
    row: ProcurementRow
  } | null>(null)
  // 登录态门:未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()

  // AI 录入完成后从"在台账中处理"跳转:自动打开详情
  React.useEffect(() => {
    if (focusId) setDetailId(focusId)
  }, [focusId])

  const supplierOptions = useQuery({
    queryKey: [OPT_KEY],
    enabled: allow,
    queryFn: () => apiOrThrow<{ options: SupplierOption[] }>('/api/edu-canteen/supplier/options'),
    staleTime: 60_000,
  })

  const listQuery = useQuery({
    queryKey: [PROC_KEY, 'list', applied, page],
    enabled: allow,
    queryFn: () =>
      apiOrThrow<Paged<ProcurementRow>>(
        `/api/edu-canteen/procurement${buildQuery({
          startDate: applied.startDate || undefined,
          endDate: applied.endDate || undefined,
          status: selAll(applied.status),
          supplierId: selAll(applied.supplierId),
          keyword: applied.keyword.trim() || undefined,
          page,
          pageSize: PAGE_SIZE,
        })}`,
      ),
    placeholderData: (prev) => prev,
  })

  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [PROC_KEY] })
  }

  const actionMut = useMutation({
    mutationFn: async ({
      kind,
      row,
    }: {
      kind: 'confirm' | 'void' | 'delete'
      row: ProcurementRow
    }): Promise<'confirm' | 'void' | 'delete'> => {
      if (kind === 'delete') {
        await apiOrThrow<{ deleted: boolean }>(`/api/edu-canteen/procurement/${row.id}`, {
          method: 'DELETE',
        })
        return kind
      }
      await apiOrThrow<{ procurement: ProcurementRow }>(
        `/api/edu-canteen/procurement/${row.id}/${kind}`,
        {
          method: 'POST',
        },
      )
      return kind
    },
    onSuccess: (done) => {
      toast.success(
        done === 'delete'
          ? t('toast.deleted')
          : done === 'confirm'
            ? t('toast.confirmSuccess')
            : t('toast.voidSuccess'),
      )
      invalidate()
      setConfirmAction(null)
      setDetailId(null)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const applyFilters = () => {
    setPage(1)
    setApplied(filters)
  }

  const resetFilters = () => {
    setFilters(emptyFilters)
    setApplied(emptyFilters)
    setPage(1)
  }

  const update = (key: keyof LedgerFilters, value: string) =>
    setFilters((prev) => ({ ...prev, [key]: value }))

  const data = listQuery.data
  const rows = data?.list ?? []

  const columns: Column<ProcurementRow>[] = [
    { key: 'procurementDate', title: t('col.date'), width: 'w-28' },
    {
      key: 'supplierName',
      title: t('col.supplier'),
      render: (r) => r.supplierName ?? '—',
    },
    { key: 'receiptNo', title: t('col.receiptNo'), render: (r) => r.receiptNo ?? '—' },
    {
      key: 'totalAmount',
      title: t('col.total'),
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{fmtAmount(r.totalAmount)}</span>,
    },
    { key: 'itemCount', title: t('col.items'), align: 'center' },
    {
      key: 'status',
      title: t('col.status'),
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'aiRounds',
      title: t('col.aiRounds'),
      align: 'center',
      render: (r) => (
        <span className="tabular-nums">
          {t('unit.rounds', { rounds: String(r.aiRounds) })}
          {r.aiConfidence !== null && r.aiConfidence !== undefined && (
            <span className="ml-1 text-label text-muted-foreground">
              {Math.round(r.aiConfidence)}%
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('col.actions'),
      align: 'center',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <Tooltip content={t('action.detail')}>
            <Button variant="ghost" size="icon-xs" onClick={() => setDetailId(r.id)}>
              <Eye className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
          {r.status !== 'confirmed' && r.status !== 'voided' && (
            <Tooltip content={t('action.edit')}>
              <Button variant="ghost" size="icon-xs" onClick={() => setEditId(r.id)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
          )}
          {r.status !== 'confirmed' && r.status !== 'voided' && (
            <Tooltip content={t('action.confirm')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setConfirmAction({ kind: 'confirm', row: r })}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              </Button>
            </Tooltip>
          )}
          {r.status !== 'voided' && r.status !== 'confirmed' && (
            <Tooltip content={t('action.void')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setConfirmAction({ kind: 'void', row: r })}
              >
                <Ban className="h-3.5 w-3.5 text-amber-600" />
              </Button>
            </Tooltip>
          )}
          <Tooltip content={t('action.delete')}>
            <RowDeleteButton
              variant="ghost"
              size="icon-xs"
              onClick={() => setConfirmAction({ kind: 'delete', row: r })}
              tone="default"
              iconClassName="h-3.5 w-3.5 text-destructive"
            />
          </Tooltip>
        </div>
      ),
    },
  ]

  const confirmTitle = confirmAction ? t(CONFIRM_TITLE_KEYS[confirmAction.kind]) : ''
  const confirmContent = !confirmAction
    ? null
    : confirmAction.kind === 'confirm'
      ? t('confirm.descConfirm', { amount: fmtAmount(confirmAction.row.totalAmount) })
      : t(CONFIRM_DESC_KEYS[confirmAction.kind])

  return (
    <div className="space-y-4">
      {/* 筛选栏 */}
      <Card>
        <CardContent className="grid gap-3 py-4 md:grid-cols-3 lg:grid-cols-6">
          <div className="grid gap-1.5">
            <Label>{t('common.startDate')}</Label>
            <Input
              type="date"
              value={filters.startDate}
              onChange={(e) => update('startDate', e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('common.endDate')}</Label>
            <Input
              type="date"
              value={filters.endDate}
              onChange={(e) => update('endDate', e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('col.status')}</Label>
            <Select value={filters.status} onValueChange={(v) => update('status', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {t(s.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('col.supplier')}</Label>
            <Select value={filters.supplierId} onValueChange={(v) => update('supplierId', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('filter.allSuppliers')}</SelectItem>
                {(supplierOptions.data?.options ?? []).map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('filter.keyword')}</Label>
            <Input
              value={filters.keyword}
              placeholder={t('filter.keywordPlaceholder')}
              onChange={(e) => update('keyword', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyFilters()
              }}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={applyFilters} className="flex-1">
              <Search className="h-4 w-4" />
              {t('common.query')}
            </Button>
            <Button variant="outline" onClick={resetFilters}>
              <RotateCcw className="h-4 w-4" />
              {t('common.reset')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 台账表 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4" />
            {t('tabs.ledger')}
            {data && (
              <span className="text-label font-normal text-muted-foreground">
                {t('ledger.totalCount', { total: String(data.total) })}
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
            pagination={
              data && {
                page: data.page,
                pageSize: data.pageSize,
                total: data.total,
              }
            }
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {/* 详情 Dialog */}
      {detailId && (
        <ReceiptDetailDialog
          id={detailId}
          open
          onOpenChange={(v) => {
            if (!v) setDetailId(null)
          }}
          onEdit={(id) => {
            setDetailId(null)
            setEditId(id)
          }}
          onAction={(kind, row) => {
            setDetailId(null)
            setConfirmAction({ kind, row })
          }}
        />
      )}

      {/* 编辑 Dialog */}
      {editId && (
        <ProcurementEditDialog
          id={editId}
          open
          onOpenChange={(v) => {
            if (!v) setEditId(null)
          }}
        />
      )}

      {/* 记账/作废/删除确认 */}
      <ConfirmDialog
        open={!!confirmAction}
        title={confirmTitle}
        content={confirmContent}
        confirmText={t('common.confirm')}
        variant={confirmAction?.kind === 'delete' ? 'danger' : 'default'}
        loading={actionMut.isPending}
        onConfirm={() => {
          if (confirmAction) actionMut.mutate(confirmAction)
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  )
}

/* ─── 台账详情 Dialog(含核对全记录 + 小票图) ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
