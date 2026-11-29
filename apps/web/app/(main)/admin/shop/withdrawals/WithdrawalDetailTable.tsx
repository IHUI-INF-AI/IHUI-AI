// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { exportToExcel } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import {
  Button,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit,
  Input,
  Label,
  Loader2,
  Plus,
  RotateCcw,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Trash2,
  X,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'

import {
  selectClass,
  inputSm,
  CHANNEL_LABEL,
  STATUS_LABEL,
  STATUS_STYLE,
  getDetailExport,
} from './types'
import type { useWithdrawalDetail } from './useWithdrawalDetail'
import { formatDate } from '@/lib/date-utils'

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
    dTotalPages,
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

      <div className="overflow-x-auto ui-card rounded-lg border">
        <table className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.user')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.amount')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.channel')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.account')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.paymentNo')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.status')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.reviewer')}</th>
              <th className="px-4 py-2.5 font-medium">{t('withdrawals.detail.table.createdAt')}</th>
              <th className="px-4 py-2.5 text-right font-medium">
                {t('withdrawals.detail.table.action')}
              </th>
            </tr>
          </thead>
          <tbody>
            {dLoading ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                </td>
              </tr>
            ) : dList.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                  {t('withdrawals.detail.noData')}
                </td>
              </tr>
            ) : (
              dList.map((w) => (
                <tr key={w.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5 font-medium">{w.user ?? w.userName ?? '-'}</td>
                  <td className="px-4 py-2.5 font-medium">¥{(w.amount / 100).toFixed(2)}</td>
                  <td className="px-4 py-2.5">{t(CHANNEL_LABEL[w.channel] ?? '')}</td>
                  <td className="px-4 py-2.5 font-mono text-label text-muted-foreground">
                    {w.account}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-label text-muted-foreground">
                    {w.paymentNo ?? '-'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
                        STATUS_STYLE[w.status],
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {t(STATUS_LABEL[w.status])}
                    </span>
                    {(w.status === 'failed' || w.status === 'rejected') && w.notes && (
                      <p
                        className="mt-1 max-w-[180px] truncate text-label text-muted-foreground"
                        title={w.notes}
                      >
                        {w.notes}
                      </p>
                    )}
                    {w.returnReference && (
                      <p
                        className="mt-1 max-w-[180px] truncate text-label text-muted-foreground"
                        title={w.returnReference}
                      >
                        {t('withdrawals.detail.fail.returnReference')}: {w.returnReference}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {w.reviewer ?? '-'}
                    {w.failedAt ? (
                      <div className="text-label text-muted-foreground">
                        {formatDate(w.failedAt)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-label text-muted-foreground">
                    {formatDate(w.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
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
                        <Button size="sm" variant="ghost" onClick={() => openEditDetail(w)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      </HasPermi>
                      <HasPermi code="ai:withdrawaldetail:remove">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => handleDeleteDetail(w)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </HasPermi>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {dTotalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-body text-muted-foreground">
            {t('withdrawals.total', { total: dTotal, page: dPage, totalPages: dTotalPages })}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDPage((p) => Math.max(1, p - 1))}
              disabled={dPage <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              {t('withdrawals.prev')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDPage((p) => Math.min(dTotalPages, p + 1))}
              disabled={dPage >= dTotalPages}
            >
              {t('withdrawals.next')}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
