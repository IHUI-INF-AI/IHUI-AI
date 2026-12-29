// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { exportToExcel } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import {
  Button,
  Download,
  Edit,
  Input,
  Label,
  Plus,
  RotateCcw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data'

import {
  selectClass,
  inputSm,
  FLOW_STATUS,
  FLOW_STATUS_STYLE,
  getFlowExport,
  PAGE_SIZE,
} from './types'
import type { useWithdrawalFlow } from './useWithdrawalFlow'
import { formatDate } from '@/lib/date-utils'

type Props = ReturnType<typeof useWithdrawalFlow>

export function WithdrawalFlowTable(props: Props) {
  const {
    fSearch,
    setFSearch,
    fStatus,
    setFStatus,
    fPage,
    setFPage,
    fList,
    fTotal,
    fLoading,
    openCreateFlow,
    openEditFlow,
    handleDeleteFlow,
    handleResetFlow,
  } = props

  const t = useTranslations('admin.shop')
  const tc = useTranslations('common')

  const columns: Column<Props['fList'][number]>[] = [
    { key: 'id', title: 'ID', render: (w) => w.id },
    { key: 'userId', title: t('withdrawals.flow.table.userId'), render: (w) => w.userId },
    {
      key: 'amount',
      title: t('withdrawals.flow.table.amount'),
      render: (w) => <span className="font-medium">{w.amount}</span>,
    },
    {
      key: 'outBillNo',
      title: t('withdrawals.flow.table.outBillNo'),
      render: (w) => <span className="font-mono text-label">{w.outBillNo}</span>,
    },
    {
      key: 'status',
      title: t('withdrawals.flow.table.status'),
      render: (w) => (
        <StatusPill
          className={cn(
            'inline-flex items-center rounded-md px-2 py-0.5 text-label',
            FLOW_STATUS_STYLE[w.status] ?? 'bg-muted text-muted-foreground',
          )}
        >
          {t(FLOW_STATUS[w.status] ?? '')}
        </StatusPill>
      ),
    },
    {
      key: 'createdAt',
      title: t('withdrawals.flow.table.createdAt'),
      render: (w) => (
        <span className="text-label text-muted-foreground">
          {w.createdAt ? formatDate(w.createdAt) : '-'}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      title: t('withdrawals.flow.table.updatedAt'),
      render: (w) => (
        <span className="text-label text-muted-foreground">
          {w.updatedAt ? formatDate(w.updatedAt) : '-'}
        </span>
      ),
    },
    {
      key: 'transferDetail',
      title: t('withdrawals.flow.table.transferDetail'),
      render: (w) => <span className="block max-w-xs break-words">{w.transferDetail ?? '-'}</span>,
    },
    {
      key: 'actions',
      title: t('withdrawals.flow.table.action'),
      align: 'right',
      render: (w) => (
        <div className="flex justify-end gap-1">
          <HasPermi code="ai:withdrawal_flow:edit">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={tc('edit')}
              onClick={() => openEditFlow(w)}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </HasPermi>
          <HasPermi code="ai:withdrawal_flow:remove">
            <RowDeleteButton
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => handleDeleteFlow(w)}
              tone="default"
              iconClassName="h-4 w-4"
            />
          </HasPermi>
        </div>
      ),
    },
  ]

  function handleExport() {
    exportToExcel(
      `withdrawal_flow_${Date.now()}`,
      getFlowExport(t),
      fList as unknown as Record<string, unknown>[],
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.searchUserId')}</Label>
          <SearchInput
            value={fSearch.userId}
            onChange={(e) => setFSearch({ ...fSearch, userId: e.target.value })}
            placeholder={t('withdrawals.flow.searchUserId')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.searchAmount')}</Label>
          <Input
            className={inputSm}
            value={fSearch.amount}
            onChange={(e) => setFSearch({ ...fSearch, amount: e.target.value })}
            placeholder={t('withdrawals.flow.amountPlaceholder')}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.searchOutBillNo')}</Label>
          <SearchInput
            value={fSearch.outBillNo}
            onChange={(e) => setFSearch({ ...fSearch, outBillNo: e.target.value })}
            placeholder={t('withdrawals.flow.searchOutBillNo')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.searchCreatedAt')}</Label>
          <Input
            type="date"
            className={inputSm}
            value={fSearch.createdAt}
            onChange={(e) => setFSearch({ ...fSearch, createdAt: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.searchUpdatedAt')}</Label>
          <Input
            type="date"
            className={inputSm}
            value={fSearch.updatedAt}
            onChange={(e) => setFSearch({ ...fSearch, updatedAt: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.searchTransferDetail')}</Label>
          <SearchInput
            value={fSearch.transferDetail}
            onChange={(e) => setFSearch({ ...fSearch, transferDetail: e.target.value })}
            placeholder={t('withdrawals.flow.searchTransferDetail')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.flow.table.status')}</Label>
          <Select value={fStatus} onValueChange={setFStatus}>
            <SelectTrigger className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('withdrawals.allStatus')}</SelectItem>
              {Object.entries(FLOW_STATUS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {t(v)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" size="sm" onClick={handleResetFlow}>
          <RotateCcw className="h-4 w-4" />
          {t('withdrawals.reset')}
        </Button>
        <div className="flex-1" />
        <HasPermi code="ai:withdrawal_flow:export">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('withdrawals.export')}
          </Button>
        </HasPermi>
        <HasPermi code="ai:withdrawal_flow:add">
          <Button size="sm" onClick={openCreateFlow}>
            <Plus className="h-4 w-4" />
            {t('withdrawals.create')}
          </Button>
        </HasPermi>
      </div>

      <DataTable
        columns={columns}
        data={fList}
        rowKey={(w) => w.id}
        loading={fLoading}
        emptyState={t('withdrawals.flow.noData')}
        pagination={{ page: fPage, pageSize: PAGE_SIZE, total: fTotal }}
        onPageChange={setFPage}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
