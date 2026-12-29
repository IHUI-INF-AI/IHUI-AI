// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 申报表级复核(2026-11-23 立)。
 *
 * 一次申报常有多张表(主表 + 附表)。之前"任务 submitted"只说明有人点了按钮,
 * 表上谁编/谁审/过没过全无记录。这里按表看板:
 *   生成草稿(从申报任务取计税依据/应纳税额) → 提审 → 通过/驳回(驳回必写理由)。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { FileCheck2 } from 'lucide-react'

import { api, FIN_RESOURCE, type FinClient } from './types'
import { Card, Empty, StatusBadge, field } from './tabs'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'

interface ReturnRow {
  id: string
  taskId: string
  clientId: string
  taxType: string
  period: string
  formCode: string
  formName: string
  status: string
  version: number
  taxAmount: string | null
  reviewRemark: string | null
  submittedAt: string | null
  reviewedAt: string | null
}

interface Summary {
  total: number
  draft: number
  submitted: number
  approved: number
  rejected: number
  filed: number
  pendingReview: number
  allApproved: boolean
}

interface FilingTask {
  id: string
  taxType: string
  period: string
  status: string
  dueDate: string
}

export function FilingReturnReview({
  clients,
  initialClientId,
}: {
  clients: FinClient[]
  initialClientId?: string
}) {
  const t = useTranslations('finAccounting')
  const qc = useQueryClient()
  const [clientId, setClientId] = React.useState(initialClientId ?? '')
  const [taskId, setTaskId] = React.useState('')
  const [formCode, setFormCode] = React.useState('')
  const [rejecting, setRejecting] = React.useState<string | null>(null)
  const [remark, setRemark] = React.useState('')

  const tasksQ = useQuery({
    queryKey: ['fin', 'filingTasks', clientId],
    queryFn: () =>
      api<{ list: FilingTask[]; total: number }>(
        `${FIN_RESOURCE}/filing-tasks?clientId=${clientId}&limit=100`,
      ),
    enabled: clientId !== '',
  })
  const tasks = tasksQ.data?.list ?? []

  const returnsQ = useQuery({
    queryKey: ['fin', 'filingReturns', clientId],
    queryFn: () =>
      api<{ list: ReturnRow[]; total: number }>(
        `${FIN_RESOURCE}/filing/returns?clientId=${clientId}&limit=100`,
      ),
    enabled: clientId !== '',
  })
  const rows = returnsQ.data?.list ?? []

  const summaryQ = useQuery({
    queryKey: ['fin', 'filingReturnsSummary', clientId],
    queryFn: () => api<Summary>(`${FIN_RESOURCE}/filing/returns/summary?clientId=${clientId}`),
    enabled: clientId !== '',
  })
  const summary = summaryQ.data

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns', clientId] })
    void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary', clientId] })
  }

  const generateMut = useMutation({
    mutationFn: () => {
      if (!taskId) throw new Error(t('filingPickTask'))
      return api(`${FIN_RESOURCE}/filing/returns/generate`, {
        method: 'POST',
        body: JSON.stringify({
          taskId,
          ...(formCode.trim() ? { formCode: formCode.trim() } : {}),
        }),
      })
    },
    onSuccess: () => {
      toast.success(t('filingGenerated'))
      setFormCode('')
      refresh()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const submitMut = useMutation({
    mutationFn: (id: string) =>
      api(`${FIN_RESOURCE}/filing/returns/${id}/submit`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('filingSubmittedOk'))
      refresh()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const reviewMut = useMutation({
    mutationFn: (p: { id: string; approve: boolean; remark?: string }) =>
      api(`${FIN_RESOURCE}/filing/returns/${p.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ approve: p.approve, ...(p.remark ? { remark: p.remark } : {}) }),
      }),
    onSuccess: (_d, v) => {
      toast.success(v.approve ? t('filingApproved') : t('filingRejected'))
      setRejecting(null)
      setRemark('')
      refresh()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const columns: Column<ReturnRow>[] = [
    { key: 'period', title: t('colPeriod'), render: (r) => r.period },
    { key: 'formName', title: t('filingFormName'), render: (r) => r.formName },
    { key: 'taxAmount', title: t('colTaxAmount'), render: (r) => r.taxAmount ?? '-' },
    { key: 'status', title: t('colStatus'), render: (r) => <StatusBadge status={r.status} /> },
    { key: 'version', title: t('filingVersion'), render: (r) => `v${r.version}` },
    {
      key: 'reviewRemark',
      title: t('filingReviewRemark'),
      render: (r) => (
        <Tooltip content={r.reviewRemark ?? ''}>
          <span className="block max-w-56 truncate">{r.reviewRemark ?? '-'}</span>
        </Tooltip>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (r) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          {(r.status === 'draft' || r.status === 'rejected') && (
            <Button
              variant="bare"
              size="auto"
              className="text-primary hover:underline"
              disabled={submitMut.isPending}
              onClick={() => submitMut.mutate(r.id)}
            >
              {t('filingSubmitReview')}
            </Button>
          )}
          {r.status === 'submitted' &&
            (rejecting === r.id ? (
              <>
                <Input
                  className={`${field} h-auto w-auto`}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder={t('filingRejectReason')}
                />
                <Button
                  variant="bare"
                  size="auto"
                  className="text-destructive hover:underline"
                  disabled={reviewMut.isPending}
                  onClick={() => {
                    if (!remark.trim()) {
                      toast.error(t('filingRejectReason'))
                      return
                    }
                    reviewMut.mutate({ id: r.id, approve: false, remark: remark.trim() })
                  }}
                >
                  {t('filingConfirmReject')}
                </Button>
                <Button
                  variant="bare"
                  size="auto"
                  className="text-muted-foreground hover:underline"
                  onClick={() => {
                    setRejecting(null)
                    setRemark('')
                  }}
                >
                  {t('cancel')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="bare"
                  size="auto"
                  className="text-primary hover:underline"
                  disabled={reviewMut.isPending}
                  onClick={() => reviewMut.mutate({ id: r.id, approve: true })}
                >
                  {t('filingApprove')}
                </Button>
                <Button
                  variant="bare"
                  size="auto"
                  className="text-destructive hover:underline"
                  disabled={reviewMut.isPending}
                  onClick={() => {
                    setRejecting(r.id)
                    setRemark('')
                  }}
                >
                  {t('filingReject')}
                </Button>
              </>
            ))}
        </span>
      ),
    },
  ]

  return (
    <Card
      title={t('filingReviewTitle')}
      actions={
        summary ? (
          <span className="flex flex-wrap items-center gap-1 text-size-caption text-muted-foreground">
            <span>{t('filingReviewTotal', { count: summary.total })}</span>
            <span>· {t('filingPendingReview', { count: summary.pendingReview })}</span>
            <span>· {t('filingApprovedCount', { count: summary.approved })}</span>
            {summary.rejected > 0 && (
              <span className="text-destructive">
                · {t('filingRejectedCount', { count: summary.rejected })}
              </span>
            )}
            {summary.allApproved && (
              <span className="text-success">· {t('filingAllApproved')}</span>
            )}
          </span>
        ) : null
      }
    >
      <div className="mb-2 flex flex-wrap items-end gap-2">
        <label className="font-[weight:inherit] text-label text-muted-foreground">
          {t('colClient')}
          <NativeSelect
            className={`${field} block`}
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value)
              setTaskId('')
            }}
          >
            <option value="">{t('pickClient')}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        {clientId && (
          <>
            <label className="font-[weight:inherit] text-label text-muted-foreground">
              {t('filingTask')}
              <NativeSelect
                className={`${field} block`}
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
              >
                <option value="">{t('filingPickTask')}</option>
                {tasks.map((tk) => (
                  <option key={tk.id} value={tk.id}>
                    {tk.taxType} · {tk.period} · {tk.status} · {tk.dueDate}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="font-[weight:inherit] text-label text-muted-foreground">
              {t('filingFormCode')}
              <Input
                className={`${field} block h-auto w-auto`}
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder={t('filingFormCodeHint')}
              />
            </label>
            <Button
              className="font-[weight:inherit] rounded-md bg-cta px-2.5 py-1 text-label text-cta-foreground disabled:opacity-50"
              disabled={generateMut.isPending}
              onClick={() => generateMut.mutate()}
            >
              <FileCheck2 className="mr-1 inline h-3 w-3" />
              {t('filingGenerate')}
            </Button>
          </>
        )}
      </div>

      {!clientId ? (
        <Empty text={t('pickClient')} />
      ) : (
        <DataTable<ReturnRow>
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={returnsQ.isLoading}
          emptyState={t('filingEmpty')}
          rowClassName="even:bg-muted/30"
        />
      )}
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
