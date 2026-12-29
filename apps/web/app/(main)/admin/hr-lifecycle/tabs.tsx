// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, RefreshCw, UserCheck } from 'lucide-react'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { rowsOf } from '@/lib/api-rows'
import {
  api,
  HR_RESOURCE,
  DEPT_RESOURCE,
  CANDIDATE_STAGES,
  todayStr,
  type HrContract,
  type HrProbationDue,
  type HrOpening,
  type HrCandidate,
  type HrOverview,
  type HrDepartment,
} from './types'

// 共享小组件在 ui.tsx;离职/发薪两 tab 在各自文件(单文件行数门)
import { Card, Empty, Badge, field, btnGhost, makeHrlInvalidator } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

/** 看板:今天该干什么(合同到期 / 试用到期 / 招聘缺口 / 离职在途) */
export function BoardTab() {
  const t = useTranslations('hrLifecycle')
  const overviewQ = useQuery({
    queryKey: ['hrl', 'overview'],
    queryFn: () => api<HrOverview>(`${HR_RESOURCE}/overview`),
  })
  const ov = overviewQ.data

  if (overviewQ.isLoading) return <Empty text={t('loading')} />
  if (!ov) return <Empty text={t('noData')} />

  const cards: Array<{ key: string; label: string; value: string | number; hint: string }> = [
    {
      key: 'contracts',
      label: t('kContracts'),
      value: ov.contracts.total,
      hint: t('kContractsHint', { signed: ov.contracts.signed, draft: ov.contracts.draft }),
    },
    {
      key: 'expiring',
      label: t('kExpiring'),
      value: ov.contracts.expiring,
      hint: t('kExpiringHint', { expired: ov.contracts.expired }),
    },
    {
      key: 'probation',
      label: t('kProbation'),
      value: ov.probationDue.count,
      hint: t('kProbationHint'),
    },
    {
      key: 'gap',
      label: t('kGap'),
      value: ov.recruitment.openings.openGap,
      hint: t('kGapHint', { candidates: ov.recruitment.candidates.total }),
    },
    {
      key: 'resign',
      label: t('kResign'),
      value: ov.resignations.total,
      hint: t('kResignHint', { settled: ov.resignations.byStatus.settled ?? 0 }),
    },
  ]

  const probationColumns: Column<HrProbationDue>[] = [
    { key: 'employeeNo', title: t('employeeNo'), render: (p) => p.employeeNo },
    { key: 'employeeName', title: t('employeeName'), render: (p) => p.employeeName },
    { key: 'probationEnd', title: t('probationEnd'), render: (p) => p.probationEndDate },
    { key: 'contractStart', title: t('contractStart'), render: (p) => p.startDate },
  ]

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {cards.map((c) => (
          <div key={c.key} className="rounded-lg bg-card p-3">
            <p className="text-size-caption text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-heading font-semibold tabular-nums">{c.value}</p>
            <p className="mt-0.5 text-size-caption text-muted-foreground">{c.hint}</p>
          </div>
        ))}
      </div>

      <Card title={t('probationDueTitle')}>
        <DataTable<HrProbationDue>
          columns={probationColumns}
          data={ov.probationDue.employees}
          rowKey={(p) => p.contractId}
          emptyState={<Empty text={t('probationNone')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>
    </div>
  )
}

/** 合同:列表 + 签发/终止/到期 + 续签 + 试用转正 */
export function ContractsTab() {
  const t = useTranslations('hrLifecycle')
  const qc = useQueryClient()
  const [status, setStatus] = React.useState('')
  const [reason, setReason] = React.useState('')
  const [renewStart, setRenewStart] = React.useState(todayStr())
  const [renewEnd, setRenewEnd] = React.useState('')
  const [extendTo, setExtendTo] = React.useState('')

  const contractsQ = useQuery({
    queryKey: ['hrl', 'contracts', status],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/contracts${status ? `?status=${status}` : ''}`),
  })
  const dueQ = useQuery({
    queryKey: ['hrl', 'probationDue'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/probation/due`),
  })
  const contracts = rowsOf<HrContract>(contractsQ.data)
  const due = rowsOf<HrProbationDue>(dueQ.data)

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['hrl'] })
  }

  const transit = useMutation({
    mutationFn: (input: { id: string; to: 'sign' | 'expire' | 'terminate' }) =>
      api(`${HR_RESOURCE}/contracts/${input.id}/${input.to}`, {
        method: 'POST',
        body: input.to === 'terminate' ? JSON.stringify({ reason: reason.trim() }) : undefined,
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const renew = useMutation({
    mutationFn: (id: string) =>
      api(`${HR_RESOURCE}/contracts/${id}/renew`, {
        method: 'POST',
        body: JSON.stringify({ startDate: renewStart, endDate: renewEnd || null }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const review = useMutation({
    mutationFn: (input: { employeeId: string; contractId: string; result: 'pass' | 'extend' }) =>
      api(`${HR_RESOURCE}/probation/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId: input.employeeId,
          contractId: input.contractId,
          result: input.result,
          extendedUntil: input.result === 'extend' ? extendTo || null : null,
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const contractColumns: Column<HrContract>[] = [
    { key: 'contractNo', title: t('contractNo'), render: (c) => c.contractNo },
    { key: 'employee', title: t('employee'), render: (c) => c.employeeId.slice(0, 8) },
    { key: 'contractType', title: t('contractType'), render: (c) => c.contractType },
    {
      key: 'period',
      title: t('period'),
      render: (c) => `${c.startDate} ~ ${c.endDate ?? t('indefiniteEnd')}`,
    },
    {
      key: 'probationEnd',
      title: t('probationEnd'),
      render: (c) => c.probationEndDate ?? '-',
    },
    {
      key: 'status',
      title: t('status'),
      render: (c) => (
        <>
          <Badge status={c.status} />
          {c.expiryState && c.expiryState !== 'active' ? (
            <span className="ml-1 text-size-badge text-muted-foreground">{c.expiryState}</span>
          ) : null}
        </>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      render: (c) => (
        <div className="flex flex-wrap gap-0.5">
          {c.status === 'draft' && (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              disabled={transit.isPending}
              onClick={() => transit.mutate({ id: c.id, to: 'sign' })}
            >
              {t('sign')}
            </Button>
          )}
          {(c.status === 'signed' || c.status === 'draft') && (
            <>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={transit.isPending}
                onClick={() => transit.mutate({ id: c.id, to: 'expire' })}
              >
                {t('expire')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={transit.isPending}
                onClick={() => transit.mutate({ id: c.id, to: 'terminate' })}
              >
                {t('terminate')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                disabled={renew.isPending}
                onClick={() => renew.mutate(c.id)}
              >
                {t('renew')}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  const dueColumns: Column<HrProbationDue>[] = [
    { key: 'employeeNo', title: t('employeeNo'), render: (p) => p.employeeNo },
    { key: 'employeeName', title: t('employeeName'), render: (p) => p.employeeName },
    { key: 'probationEnd', title: t('probationEnd'), render: (p) => p.probationEndDate },
    {
      key: 'actions',
      title: t('actions'),
      render: (p) => (
        <div className="flex gap-0.5">
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            disabled={review.isPending}
            onClick={() =>
              review.mutate({
                employeeId: p.employeeId,
                contractId: p.contractId,
                result: 'pass',
              })
            }
          >
            <UserCheck className="h-3 w-3" />
            {t('passProbation')}
          </Button>
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            disabled={review.isPending || !extendTo}
            onClick={() =>
              review.mutate({
                employeeId: p.employeeId,
                contractId: p.contractId,
                result: 'extend',
              })
            }
          >
            {t('extendProbation')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('contractsTitle')}
        actions={
          <div className="flex items-center gap-1">
            <NativeSelect
              className={field}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">{t('allStatus')}</option>
              {['draft', 'signed', 'expired', 'terminated', 'renewed'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => contractsQ.refetch()}
            >
              <RefreshCw className="h-3 w-3" />
              {t('refresh')}
            </Button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('terminateReason')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <span className="text-size-caption text-muted-foreground">{t('renewHint')}</span>
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={renewStart}
            onChange={(e) => setRenewStart(e.target.value)}
          />
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={renewEnd}
            onChange={(e) => setRenewEnd(e.target.value)}
          />
        </div>
        <DataTable<HrContract>
          columns={contractColumns}
          data={contracts}
          rowKey={(c) => c.id}
          emptyState={<Empty text={t('noContracts')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      <Card
        title={t('probationDueTitle')}
        actions={
          <span className="text-size-caption text-muted-foreground">
            {t('probationExtendHint')}
          </span>
        }
      >
        <div className="mb-2">
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={extendTo}
            onChange={(e) => setExtendTo(e.target.value)}
          />
        </div>
        <DataTable<HrProbationDue>
          columns={dueColumns}
          data={due}
          rowKey={(p) => p.contractId}
          emptyState={<Empty text={t('probationNone')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>
    </div>
  )
}

/** 招聘:岗位 → 候选人 → 面试 → 录用入职(录用即建员工+合同草稿) */
export function RecruitTab() {
  const t = useTranslations('hrLifecycle')
  const qc = useQueryClient()
  const [title, setTitle] = React.useState('')
  const [deptId, setDeptId] = React.useState('')
  const [headCount, setHeadCount] = React.useState('1')
  const [candName, setCandName] = React.useState('')
  const [openingId, setOpeningId] = React.useState('')
  const [hireFor, setHireFor] = React.useState<string | null>(null)
  const [hireNo, setHireNo] = React.useState('')
  const [hireDept, setHireDept] = React.useState('')

  const deptQ = useQuery({
    queryKey: ['hrl', 'departments'],
    queryFn: () => api<unknown>(`${DEPT_RESOURCE}/departments`),
  })
  const openingsQ = useQuery({
    queryKey: ['hrl', 'openings'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/openings`),
  })
  const candsQ = useQuery({
    queryKey: ['hrl', 'candidates'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/candidates`),
  })
  const depts = rowsOf<HrDepartment>(deptQ.data)
  const openings = rowsOf<HrOpening>(openingsQ.data)
  const cands = rowsOf<HrCandidate>(candsQ.data)
  const invalidate = makeHrlInvalidator(qc)

  const createOpening = useMutation({
    mutationFn: () =>
      api(`${HR_RESOURCE}/openings`, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          departmentId: deptId,
          headCount: Number(headCount) || 1,
          status: 'open',
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setTitle('')
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const createCand = useMutation({
    mutationFn: () =>
      api(`${HR_RESOURCE}/candidates`, {
        method: 'POST',
        body: JSON.stringify({ openingId, name: candName.trim() }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setCandName('')
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const advance = useMutation({
    mutationFn: (input: { id: string; stage: string }) =>
      api(`${HR_RESOURCE}/candidates/${input.id}/advance`, {
        method: 'POST',
        body: JSON.stringify({ stage: input.stage }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const hire = useMutation({
    mutationFn: (id: string) =>
      api(`${HR_RESOURCE}/candidates/${id}/hire`, {
        method: 'POST',
        body: JSON.stringify({ employeeNo: hireNo.trim(), departmentId: hireDept }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setHireFor(null)
      setHireNo('')
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openingColumns: Column<HrOpening>[] = [
    { key: 'code', title: t('openingCode'), render: (o) => o.code },
    { key: 'title', title: t('openingTitle'), render: (o) => o.title },
    {
      key: 'hiringProgress',
      title: t('hiringProgress'),
      render: (o) => (
        <span className="tabular-nums">
          {o.hiredCount}/{o.headCount}
        </span>
      ),
    },
    { key: 'status', title: t('status'), render: (o) => <Badge status={o.status} /> },
  ]

  const candidateColumns: Column<HrCandidate>[] = [
    { key: 'name', title: t('candidateName'), render: (c) => c.name },
    { key: 'stage', title: t('stage'), render: (c) => <Badge status={c.stage} /> },
    { key: 'phone', title: t('phone'), render: (c) => c.phone ?? '-' },
    {
      key: 'actions',
      title: t('actions'),
      render: (c) => (
        <>
          <div className="flex flex-wrap items-center gap-1">
            <NativeSelect
              className={`${field} !py-0.5 text-size-caption`}
              value={c.stage}
              onChange={(e) => advance.mutate({ id: c.id, stage: e.target.value })}
              disabled={advance.isPending || c.stage === 'hired'}
            >
              {CANDIDATE_STAGES.map((s) => (
                <option key={s} value={s} disabled={s === 'hired'}>
                  {s}
                </option>
              ))}
            </NativeSelect>
            {c.stage === 'offer' && (
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => setHireFor(hireFor === c.id ? null : c.id)}
              >
                {t('hire')}
              </Button>
            )}
          </div>
          {hireFor === c.id && (
            <div className="mt-1 flex flex-wrap items-end gap-1 rounded-md p-1.5">
              <Input
                className={`${field} w-24 h-auto`}
                placeholder={t('employeeNo')}
                value={hireNo}
                onChange={(e) => setHireNo(e.target.value)}
              />
              <NativeSelect
                className={`${field} text-size-caption`}
                value={hireDept}
                onChange={(e) => setHireDept(e.target.value)}
              >
                <option value="">{t('pickDept')}</option>
                {depts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </NativeSelect>
              <Button
                size="sm"
                disabled={!hireNo.trim() || !hireDept || hire.isPending}
                onClick={() => hire.mutate(c.id)}
              >
                {t('hireConfirm')}
              </Button>
            </div>
          )}
        </>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <Card title={t('openingsTitle')}>
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('openingTitle')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={deptId}
            onChange={(e) => setDeptId(e.target.value)}
          >
            <option value="">{t('pickDept')}</option>
            {depts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
          <Input
            className={`${field} w-16 h-auto`}
            type="number"
            min="1"
            value={headCount}
            onChange={(e) => setHeadCount(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!title.trim() || !deptId || createOpening.isPending}
            onClick={() => createOpening.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('create')}
          </Button>
        </div>
        <DataTable<HrOpening>
          columns={openingColumns}
          data={openings}
          rowKey={(o) => o.id}
          emptyState={<Empty text={t('noOpenings')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      <Card title={t('candidatesTitle')}>
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('candidateName')}
            value={candName}
            onChange={(e) => setCandName(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={openingId}
            onChange={(e) => setOpeningId(e.target.value)}
          >
            <option value="">{t('pickOpening')}</option>
            {openings.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </NativeSelect>
          <Button
            size="sm"
            disabled={!candName.trim() || !openingId || createCand.isPending}
            onClick={() => createCand.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('create')}
          </Button>
        </div>
        <DataTable<HrCandidate>
          columns={candidateColumns}
          data={cands}
          rowKey={(c) => c.id}
          emptyState={<Empty text={t('noCandidates')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>
    </div>
  )
}

/** 离职:申请 → 批准 → 交接清单 → 办结(出证明、终止合同、员工置 left) */

// 页面仍从 './tabs' 一处导入(拆分不改变调用方)
export { ResignTab } from './resign-tab'
export { PayoutTab } from './payout-tab'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
