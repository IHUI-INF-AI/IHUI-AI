// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, FileDown } from 'lucide-react'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { rowsOf } from '@/lib/api-rows'
import {
  api,
  HR_RESOURCE,
  RESIGN_REASONS,
  CHECKLIST_KEYS,
  checklistProgress,
  todayStr,
  type HrResignation,
} from './types'
import { Card, Empty, Badge, field, btnGhost, downloadText, makeHrlInvalidator } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

/** 交接清单项 → 文案键(枚举映射,禁止模板拼接) */
const CK_LABEL = {
  handover: 'ckHandover',
  assets: 'ckAssets',
  account: 'ckAccount',
  finance: 'ckFinance',
  confidentiality: 'ckConfidentiality',
} as const

export function ResignTab() {
  const t = useTranslations('hrLifecycle')
  const qc = useQueryClient()
  const [employeeId, setEmployeeId] = React.useState('')
  const [lastWorkDate, setLastWorkDate] = React.useState(todayStr())
  const [reasonType, setReasonType] = React.useState('voluntary')
  const [reason, setReason] = React.useState('')
  /** 结算面板:交接清单必须逐项确认,不能一键全真(否则等于没核) */
  const [settleFor, setSettleFor] = React.useState<{
    id: string
    checks: Record<string, boolean>
  } | null>(null)

  const listQ = useQuery({
    queryKey: ['hrl', 'resignations'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/resignations`),
  })
  const rows = rowsOf<HrResignation>(listQ.data)
  const invalidate = makeHrlInvalidator(qc)

  const apply = useMutation({
    mutationFn: () =>
      api(`${HR_RESOURCE}/resignations`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId: employeeId.trim(),
          lastWorkDate,
          reasonType,
          reason: reason.trim() || null,
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setEmployeeId('')
      setReason('')
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const act = useMutation({
    mutationFn: (input: {
      id: string
      action: 'approve' | 'cancel' | 'settle'
      checklist?: Record<string, boolean>
    }) =>
      api(`${HR_RESOURCE}/resignations/${input.id}/${input.action}`, {
        method: 'POST',
        body:
          input.action === 'settle'
            ? JSON.stringify({
                checklist:
                  input.checklist ?? Object.fromEntries(CHECKLIST_KEYS.map((k) => [k, true])),
              })
            : undefined,
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const cert = useMutation({
    mutationFn: (id: string) =>
      api<{ certificateNo?: string; text?: string }>(
        `${HR_RESOURCE}/resignations/${id}/certificate`,
      ),
    onSuccess: (data) => {
      toast.success(t('certReady'))
      if (data?.text)
        downloadText(
          t('resignCertificateFileName', { no: data.certificateNo ?? 'cert' }),
          data.text,
        )
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const columns: Column<HrResignation>[] = [
    { key: 'employeeId', title: t('employee'), render: (r) => r.employeeId.slice(0, 8) },
    { key: 'applyDate', title: t('applyDate'), render: (r) => r.applyDate },
    { key: 'lastWorkDate', title: t('lastWorkDate'), render: (r) => r.lastWorkDate },
    { key: 'reasonType', title: t('reasonType'), render: (r) => r.reasonType },
    {
      key: 'checklist',
      title: t('checklist'),
      align: 'right',
      render: (r) => {
        const prog = checklistProgress(r.checklist)
        return (
          <span className="tabular-nums">
            {prog.done}/{prog.total}
          </span>
        )
      },
    },
    { key: 'status', title: t('status'), render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      title: t('actions'),
      render: (r) => (
        <div className="flex flex-wrap gap-0.5">
          {r.status === 'pending' && (
            <>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => act.mutate({ id: r.id, action: 'approve' })}
              >
                {t('approve')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => act.mutate({ id: r.id, action: 'cancel' })}
              >
                {t('cancel')}
              </Button>
            </>
          )}
          {r.status === 'approved' && (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() =>
                setSettleFor({
                  id: r.id,
                  checks: Object.fromEntries(
                    CHECKLIST_KEYS.map((k) => [k, Boolean(r.checklist?.[k])]),
                  ),
                })
              }
            >
              {t('settle')}
            </Button>
          )}
          {r.status === 'settled' && (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => cert.mutate(r.id)}
            >
              <FileDown className="h-3 w-3" />
              {t('certificate')}
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <Card title={t('resignApplyTitle')}>
        <div className="flex flex-wrap items-end gap-2">
          <Input
            className={`${field} w-80 h-auto`}
            placeholder={t('employeeId')}
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          />
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={lastWorkDate}
            onChange={(e) => setLastWorkDate(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={reasonType}
            onChange={(e) => setReasonType(e.target.value)}
          >
            {RESIGN_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </NativeSelect>
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('resignReason')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!employeeId.trim() || apply.isPending}
            onClick={() => apply.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('resignApply')}
          </Button>
        </div>
      </Card>

      <Card title={t('resignListTitle')}>
        <DataTable<HrResignation>
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={listQ.isLoading}
          emptyState={<Empty text={t('noResignations')} />}
          rowClassName="even:bg-muted/30"
        />

        {settleFor && (
          <div className="mt-3 space-y-2 pt-1">
            <div className="text-size-caption text-muted-foreground">{t('settleHint')}</div>
            <div className="flex flex-wrap gap-3">
              {CHECKLIST_KEYS.map((k) => (
                <label key={k} className="font-[weight:inherit] flex items-center gap-1 text-label">
                  <Checkbox
                    checked={Boolean(settleFor.checks[k])}
                    onChange={(checked) =>
                      setSettleFor({
                        ...settleFor,
                        checks: { ...settleFor.checks, [k]: checked },
                      })
                    }
                  />
                  {t(CK_LABEL[k])}
                </label>
              ))}
            </div>
            <div className="flex gap-1">
              <Button
                size="sm"
                disabled={
                  act.isPending || !CHECKLIST_KEYS.every((k) => Boolean(settleFor.checks[k]))
                }
                onClick={() =>
                  act.mutate(
                    { id: settleFor.id, action: 'settle', checklist: settleFor.checks },
                    { onSuccess: () => setSettleFor(null) },
                  )
                }
              >
                {t('settleSubmit')}
              </Button>
              <Button size="sm" variant="tertiary" onClick={() => setSettleFor(null)}>
                {t('cancel')}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

/** 发薪闭环:生成批次 → 导出网银文件 → 交银行 → 到账 */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
