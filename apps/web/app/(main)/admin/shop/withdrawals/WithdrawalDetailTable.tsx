// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {} from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { exportToExcel } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import {
  Button,
  Check,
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
  X,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data'

import {
  selectClass,
  inputSm,
  CHANNEL_LABEL,
  STATUS_LABEL,
  STATUS_STYLE,
  getDetailExport,
  PAGE_SIZE,
} from './types'
import type { useWithdrawalDetail } from './useWithdrawalDetail'
import { formatDate } from '@/lib/date-utils'
import { Tooltip } from '@/components/feedback'

type Props = ReturnType<typeof useWithdrawalDetail>

export function WithdrawalDetailTable(props: Props) {
  const {
    dStatus,
    setDStatus,
    dSearch,
    setDSearch,
    dAmountRange,
    setDAmountRange,
    dPage,
    setDPage,
    dList,
    dTotal,
    dLoading,
    auditMut,
    completeMut,
    failMut,
    openCreateDetail,
    openEditDetail,
    handleDeleteDetail,
    openReview,
    openComplete,
    openFail,
    handleResetDetail,
  } = props

  const t = useTranslations('admin.shop')
  const tc = useTranslations('common')

  const columns: Column<Props['dList'][number]>[] = [
    {
      key: 'user',
      title: t('withdrawals.detail.table.user'),
      render: (w) => <span className="font-medium">{w.user ?? w.userName ?? '-'}</span>,
    },
    {
      key: 'amount',
      title: t('withdrawals.detail.table.amount'),
      render: (w) => <span className="font-medium">¥{(w.amount / 100).toFixed(2)}</span>,
    },
    {
      key: 'channel',
      title: t('withdrawals.detail.table.channel'),
      render: (w) => t(CHANNEL_LABEL[w.channel] ?? ''),
    },
    {
      key: 'account',
      title: t('withdrawals.detail.table.account'),
      render: (w) => (
        <span className="font-mono text-label text-muted-foreground">{w.account}</span>
      ),
    },
    {
      key: 'paymentNo',
      title: t('withdrawals.detail.table.paymentNo'),
      render: (w) => (
        <span className="font-mono text-label text-muted-foreground">{w.paymentNo ?? '-'}</span>
      ),
    },
    {
      key: 'status',
      title: t('withdrawals.detail.table.status'),
      render: (w) => (
        <>
          <StatusPill
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              STATUS_STYLE[w.status],
            )}
          >
            <span className="h-1.5 w-1.5 rounded-xs bg-current" />
            {t(STATUS_LABEL[w.status])}
          </StatusPill>
          {(w.status === 'failed' || w.status === 'rejected') && w.notes && (
            <Tooltip content={w.notes}>
              <p className="mt-1 max-w-[180px] truncate text-label text-muted-foreground">
                {w.notes}
              </p>
            </Tooltip>
          )}
          {w.returnReference && (
            <Tooltip content={w.returnReference}>
              <p className="mt-1 max-w-[180px] truncate text-label text-muted-foreground">
                {t('withdrawals.detail.fail.returnReference')}: {w.returnReference}
              </p>
            </Tooltip>
          )}
        </>
      ),
    },
    {
      key: 'reviewer',
      title: t('withdrawals.detail.table.reviewer'),
      render: (w) => (
        <>
          {w.reviewer ?? '-'}
          {w.failedAt ? (
            <div className="text-label text-muted-foreground">{formatDate(w.failedAt)}</div>
          ) : null}
        </>
      ),
    },
    {
      key: 'createdAt',
      title: t('withdrawals.detail.table.createdAt'),
      render: (w) => (
        <span className="text-label text-muted-foreground">{formatDate(w.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      title: t('withdrawals.detail.table.action'),
      align: 'right',
      render: (w) => (
        <div className="flex justify-end gap-1">
          {w.status === 'approved' && (
            <HasPermi code="ai:withdrawaldetail:edit">
              <Button
                size="sm"
                variant="ghost"
                disabled={completeMut.isPending || failMut.isPending}
                onClick={() => openComplete(w)}
              >
                <Check className="h-3.5 w-3.5 text-sky-600" />
                {t('withdrawals.detail.complete.action')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                disabled={completeMut.isPending || failMut.isPending}
                onClick={() => openFail(w)}
              >
                <X className="h-3.5 w-3.5" />
                {t('withdrawals.detail.fail.action')}
              </Button>
            </HasPermi>
          )}
          {w.status === 'pending' && (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={auditMut.isPending}
                onClick={() => auditMut.mutate({ id: w.id, action: 'approve' })}
              >
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                {t('withdrawals.detail.approve')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={auditMut.isPending}
                onClick={() => auditMut.mutate({ id: w.id, action: 'reject' })}
              >
                <X className="h-3.5 w-3.5 text-red-600" />
                {t('withdrawals.detail.reject')}
              </Button>
              <HasPermi code="ai:withdrawaldetail:edit">
                <Button size="sm" variant="ghost" onClick={() => openReview(w)}>
                  {t('withdrawals.detail.review')}
                </Button>
              </HasPermi>
            </>
          )}
          <HasPermi code="ai:withdrawaldetail:edit">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={tc('edit')}
              onClick={() => openEditDetail(w)}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </HasPermi>
          <HasPermi code="ai:withdrawaldetail:remove">
            <RowDeleteButton
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => handleDeleteDetail(w)}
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
      `withdrawals_${Date.now()}`,
      getDetailExport(t),
      dList as unknown as Record<string, unknown>[],
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.detail.searchUser')}</Label>
          <SearchInput
            value={dSearch.user}
            onChange={(e) => setDSearch({ ...dSearch, user: e.target.value })}
            placeholder={t('withdrawals.detail.searchUser')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.detail.searchUserName')}</Label>
          <SearchInput
            value={dSearch.userName}
            onChange={(e) => setDSearch({ ...dSearch, userName: e.target.value })}
            placeholder={t('withdrawals.detail.searchUserName')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.detail.searchOutBillNo')}</Label>
          <SearchInput
            value={dSearch.outBillNo}
            onChange={(e) => setDSearch({ ...dSearch, outBillNo: e.target.value })}
            placeholder={t('withdrawals.detail.searchOutBillNo')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.detail.searchReviewer')}</Label>
          <SearchInput
            value={dSearch.reviewer}
            onChange={(e) => setDSearch({ ...dSearch, reviewer: e.target.value })}
            placeholder={t('withdrawals.detail.searchReviewer')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.detail.amountRange')}</Label>
          <div className="flex items-center gap-1">
            <Input
              className={inputSm}
              value={dAmountRange.min}
              onChange={(e) => setDAmountRange({ ...dAmountRange, min: e.target.value })}
              placeholder={t('withdrawals.detail.amountMin')}
            />
            <span>-</span>
            <Input
              className={inputSm}
              value={dAmountRange.max}
              onChange={(e) => setDAmountRange({ ...dAmountRange, max: e.target.value })}
              placeholder={t('withdrawals.detail.amountMax')}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.detail.table.status')}</Label>
          <Select value={dStatus} onValueChange={setDStatus}>
            <SelectTrigger className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('withdrawals.allStatus')}</SelectItem>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {t(v)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" size="sm" onClick={handleResetDetail}>
          <RotateCcw className="h-4 w-4" />
          {t('withdrawals.reset')}
        </Button>
        <div className="flex-1" />
        <HasPermi code="ai:withdrawaldetail:export">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('withdrawals.export')}
          </Button>
        </HasPermi>
        <HasPermi code="ai:withdrawaldetail:add">
          <Button size="sm" onClick={openCreateDetail}>
            <Plus className="h-4 w-4" />
            {t('withdrawals.create')}
          </Button>
        </HasPermi>
      </div>

      <DataTable
        columns={columns}
        data={dList}
        rowKey={(w) => w.id}
        loading={dLoading}
        emptyState={t('withdrawals.detail.noData')}
        pagination={{ page: dPage, pageSize: PAGE_SIZE, total: dTotal }}
        onPageChange={setDPage}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
