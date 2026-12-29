// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 报销审批 tab(2026-11-24 九波):管理端视图——列表 + 审批/付款/入账/作废。
 * 提单在员工自助端(/my/submit),此处不代提;权限与流转判定在后端服务层,
 * 前端只展示动作,被 403/409 拒时如实弹原因。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { Button, NativeSelect, Input } from '@ihui/ui-react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { RefreshCw, Check, X, Banknote, Link2, CircleSlash, ClipboardList } from 'lucide-react'

import { api, rowsOf } from './types'
import { Card, Empty, Badge, field, btnGhost } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

const EXP = '/api/hr-expense'

type Row = Record<string, unknown>
export function ExpenseTab() {
  const t = useTranslations('hrGap')
  const tHr = useTranslations('hrLifecycle')
  const qc = useQueryClient()
  const [status, setStatus] = React.useState('')
  const [comment, setComment] = React.useState('')
  const [expanded, setExpanded] = React.useState<string | null>(null)

  const listQ = useQuery({
    queryKey: ['hrx', 'list', status],
    queryFn: () => api<unknown>(`${EXP}/${status ? `?status=${status}` : ''}`),
  })
  const rows = rowsOf(listQ.data)
  const invalidate = () => qc.invalidateQueries({ queryKey: ['hrx'] })

  const decide = useMutation({
    mutationFn: (input: { id: string; action: 'approve' | 'reject' }) =>
      api(`${EXP}/${input.id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ action: input.action, comment: comment.trim() || undefined }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const pay = useMutation({
    mutationFn: (input: { id: string; method: string }) =>
      api(`${EXP}/${input.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method: input.method }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const link = useMutation({
    mutationFn: (id: string) =>
      api<{ voucherNo?: string }>(`${EXP}/${id}/link-voucher`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: (r: { voucherNo?: string }) => {
      toast.success(r?.voucherNo ?? t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const voidOne = useMutation({
    mutationFn: (id: string) =>
      api(`${EXP}/${id}/void`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const chainOf = (r: Row) => {
    const chain = (r.approverChain ?? []) as string[]
    return chain
  }
  const currentApprover = (r: Row) => {
    const chain = chainOf(r)
    const cur = String(chain[Number(r.currentStep ?? 0)] ?? '-')
    return r.status === 'submitted' ? cur.slice(0, 8) : '-'
  }
  const vouchersOf = (r: Row) => (r.vouchers ?? []) as Array<{ name?: string }>

  const columns: Column<Row>[] = [
    { key: 'employeeId', title: t('expEmployee'), render: (r) => String(r.employeeId).slice(0, 8) },
    {
      key: 'title',
      title: t('titleText'),
      render: (r) => (
        <Button
          variant="bare"
          size="auto"
          className={btnGhost}
          onClick={() => setExpanded(expanded === String(r.id) ? null : String(r.id))}
        >
          <ClipboardList className="h-3 w-3" />
          {String(r.title)}
        </Button>
      ),
    },
    { key: 'category', title: t('expCategory'), render: (r) => String(r.category) },
    {
      key: 'amount',
      title: t('expAmount'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{String(r.amount)}</span>,
    },
    { key: 'reviewer', title: t('expReviewer'), render: (r) => currentApprover(r) },
    {
      key: 'status',
      title: t('colStatus'),
      render: (r) => (
        <>
          <Badge status={String(r.status)} />
          {r.voucherNo ? (
            <span className="ml-1 text-size-badge text-muted-foreground">
              {String(r.voucherNo)}
            </span>
          ) : null}
        </>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (r) => (
        <div className="flex flex-wrap gap-0.5">
          {r.status === 'submitted' ? (
            <>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={decide.isPending}
                onClick={() => decide.mutate({ id: String(r.id), action: 'approve' })}
              >
                <Check className="h-3 w-3" />
                {t('expApprove')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={decide.isPending}
                onClick={() => decide.mutate({ id: String(r.id), action: 'reject' })}
              >
                <X className="h-3 w-3" />
                {t('expReject')}
              </Button>
            </>
          ) : null}
          {r.status === 'approved' ? (
            <>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={pay.isPending}
                onClick={() => pay.mutate({ id: String(r.id), method: 'bank' })}
              >
                <Banknote className="h-3 w-3" />
                {t('expPay')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={voidOne.isPending}
                onClick={() => voidOne.mutate(String(r.id))}
              >
                <CircleSlash className="h-3 w-3" />
                {t('expVoid')}
              </Button>
            </>
          ) : null}
          {r.status === 'paid' && r.ledgerId && !r.voucherId ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              disabled={link.isPending}
              onClick={() => link.mutate(String(r.id))}
            >
              <Link2 className="h-3 w-3" />
              {t('expLinkVoucher')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('expTitle')}
        actions={
          <div className="flex items-center gap-1">
            <NativeSelect
              className={field}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">{tHr('allStatus')}</option>
              {['submitted', 'approved', 'rejected', 'paid', 'voided'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
            <Button variant="bare" size="auto" className={btnGhost} onClick={() => listQ.refetch()}>
              <RefreshCw className="h-3 w-3" />
              {t('refresh')}
            </Button>
          </div>
        }
      >
        <div className="mb-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('gradeReason')}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>
        <DataTable<Row>
          columns={columns}
          data={rows}
          rowKey={(r) => String(r.id)}
          loading={listQ.isLoading}
          emptyState={<Empty text={t('noData')} />}
          rowClassName="even:bg-muted/30"
          expandedKeys={expanded ? new Set([expanded]) : undefined}
          renderExpanded={(r) => (
            <>
              <p className="text-size-caption">{`${t('uploadHint')}: ${
                vouchersOf(r)
                  .map((v) => v.name ?? '')
                  .join(', ') || '-'
              }`}</p>
              <p className="text-size-caption text-muted-foreground">{String(r.note ?? '')}</p>
            </>
          )}
        />
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
