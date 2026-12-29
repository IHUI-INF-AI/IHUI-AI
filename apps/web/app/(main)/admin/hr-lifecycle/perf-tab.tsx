// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 绩效 tab(2026-11-24 九波):周期管理 + 发起评估 + 评分动作 + 等级分布。走 /api/hr-perf。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { RefreshCw, Play, Square, Users, Star } from 'lucide-react'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { api, rowsOf, todayStr } from './types'
import { Card, Empty, Badge, field, btnGhost } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

const PERF = '/api/hr-perf'

type Row = Record<string, unknown>
export function PerfTab() {
  const t = useTranslations('hrGap')
  const qc = useQueryClient()
  const [cycleName, setCycleName] = React.useState('')
  const [cycleType, setCycleType] = React.useState('quarter')
  const [startFrom, setStartFrom] = React.useState(todayStr())
  const [endTo, setEndTo] = React.useState('')
  const [selectedCycle, setSelectedCycle] = React.useState('')
  const [employeeId, setEmployeeId] = React.useState('')
  const [reviewerId, setReviewerId] = React.useState('')
  const [finalScore, setFinalScore] = React.useState('')
  const [managerComment, setManagerComment] = React.useState('')

  const cyclesQ = useQuery({
    queryKey: ['hrp', 'cycles'],
    queryFn: () => api<unknown>(`${PERF}/cycles`),
  })
  const reviewsQ = useQuery({
    queryKey: ['hrp', 'reviews', selectedCycle],
    queryFn: () => api<unknown>(`${PERF}/cycles/${selectedCycle}/reviews`),
    enabled: Boolean(selectedCycle),
  })
  const distQ = useQuery({
    queryKey: ['hrp', 'dist', selectedCycle],
    queryFn: () => api<unknown>(`${PERF}/cycles/${selectedCycle}/distribution`),
    enabled: Boolean(selectedCycle),
  })
  const employeesQ = useQuery({
    queryKey: ['hr', 'employees'],
    queryFn: () => api<unknown>('/api/hr-attendance/employees'),
  })
  const cycles = rowsOf(cyclesQ.data)
  const reviews = rowsOf(reviewsQ.data)
  const dist = rowsOf(distQ.data)
  const employees = rowsOf(employeesQ.data)
  const invalidate = () => qc.invalidateQueries({ queryKey: ['hrp'] })

  const createCycle = useMutation({
    mutationFn: () =>
      api(`${PERF}/cycles`, {
        method: 'POST',
        body: JSON.stringify({
          name: cycleName.trim(),
          cycleType,
          startFrom,
          endTo: endTo || startFrom,
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setCycleName('')
      invalidate()
      cyclesQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const cycleStatus = useMutation({
    mutationFn: (input: { id: string; status: 'open' | 'closed' }) =>
      api(`${PERF}/cycles/${input.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: input.status }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
      cyclesQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const launch = useMutation({
    mutationFn: () =>
      api<{ created?: number; skipped?: string[] }>(`${PERF}/cycles/${selectedCycle}/launch`, {
        method: 'POST',
        body: JSON.stringify({ assignments: [{ employeeId, reviewerId }] }),
      }),
    onSuccess: (r: { created?: number; skipped?: string[] }) => {
      toast.success(
        `${t('done')} created=${r?.created ?? 0} skipped=${(r?.skipped ?? []).join(';')}`,
      )
      invalidate()
      reviewsQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const score = useMutation({
    mutationFn: (id: string) =>
      api(`${PERF}/reviews/${id}/manager`, {
        method: 'POST',
        body: JSON.stringify({
          finalScore: Number(finalScore),
          comment: managerComment.trim() || 'ok',
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const cycleColumns: Column<Row>[] = [
    {
      key: 'name',
      title: t('perfCycleName'),
      render: (c) => (
        <Button
          variant="bare"
          size="auto"
          className={btnGhost}
          onClick={() => setSelectedCycle(String(c.id))}
        >
          {String(c.name)}
        </Button>
      ),
    },
    { key: 'cycleType', title: t('perfType'), render: (c) => String(c.cycleType) },
    {
      key: 'range',
      title: t('perfRange'),
      render: (c) => `${String(c.startFrom).slice(0, 10)} ~ ${String(c.endTo).slice(0, 10)}`,
    },
    { key: 'status', title: t('colStatus'), render: (c) => <Badge status={String(c.status)} /> },
    {
      key: 'actions',
      title: t('colActions'),
      render: (c) => (
        <>
          {c.status === 'draft' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => cycleStatus.mutate({ id: String(c.id), status: 'open' })}
            >
              <Play className="h-3 w-3" />
              {t('perfOpenCycle')}
            </Button>
          ) : null}
          {c.status === 'reviewing' || c.status === 'open' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => cycleStatus.mutate({ id: String(c.id), status: 'closed' })}
            >
              <Square className="h-3 w-3" />
              {t('perfCloseCycle')}
            </Button>
          ) : null}
        </>
      ),
    },
  ]

  const reviewColumns: Column<Row>[] = [
    { key: 'employeeId', title: t('expEmployee'), render: (r) => String(r.employeeId).slice(0, 8) },
    {
      key: 'selfScore',
      title: t('perfSelfScore'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{String(r.selfScore ?? '-')}</span>,
    },
    { key: 'grade', title: t('perfGrade'), render: (r) => String(r.grade ?? '-') },
    {
      key: 'rounds',
      title: t('perfRoundsLabel'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{String(r.rounds ?? 1)}</span>,
    },
    { key: 'status', title: t('colStatus'), render: (r) => <Badge status={String(r.status)} /> },
    {
      key: 'actions',
      title: t('colActions'),
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1">
          <Input
            className={`${field} w-16 h-auto`}
            type="number"
            min="0"
            max="100"
            placeholder={t('scoreLabel')}
            value={finalScore}
            onChange={(e) => setFinalScore(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('managerComment')}
            value={managerComment}
            onChange={(e) => setManagerComment(e.target.value)}
          />
          {r.status === 'self_done' || r.status === 'refused' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              disabled={!finalScore || score.isPending}
              onClick={() => score.mutate(String(r.id))}
            >
              {t('perfManagerAct')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('perfCycleTitle')}
        actions={
          <Button variant="bare" size="auto" className={btnGhost} onClick={() => cyclesQ.refetch()}>
            <RefreshCw className="h-3 w-3" />
            {t('refresh')}
          </Button>
        }
      >
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('perfCycleName')}
            value={cycleName}
            onChange={(e) => setCycleName(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={cycleType}
            onChange={(e) => setCycleType(e.target.value)}
          >
            {['month', 'quarter', 'half', 'year'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={startFrom}
            onChange={(e) => setStartFrom(e.target.value)}
          />
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={endTo}
            onChange={(e) => setEndTo(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!cycleName.trim() || createCycle.isPending}
            onClick={() => createCycle.mutate()}
          >
            {t('create')}
          </Button>
        </div>
        <DataTable<Row>
          columns={cycleColumns}
          data={cycles}
          rowKey={(c) => String(c.id)}
          loading={cyclesQ.isLoading}
          emptyState={<Empty text={t('noData')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      {selectedCycle ? (
        <>
          <Card
            title={`${t('perfLaunchTitle')} · ${cycles.find((c) => String(c.id) === selectedCycle)?.name ?? ''}`}
          >
            <div className="mb-2 flex flex-wrap items-end gap-2">
              <NativeSelect
                className={field}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
              >
                <option value="">{t('perfAssignEmployee')}</option>
                {employees.map((emp) => (
                  <option key={String(emp.id)} value={String(emp.id)}>
                    {String(emp.name ?? emp.id)}
                  </option>
                ))}
              </NativeSelect>
              <Input
                className={`${field} h-auto w-auto`}
                placeholder={t('perfAssignReviewer')}
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
              />
              <Button
                size="sm"
                disabled={!employeeId || !selectedCycle || launch.isPending}
                onClick={() => launch.mutate()}
              >
                {t('perfLaunchTitle')}
              </Button>
            </div>
          </Card>
          <Card title={t('perfDistTitle')}>
            {dist.length === 0 ? (
              <Empty text={t('noData')} />
            ) : (
              <div className="flex flex-wrap gap-2">
                {dist.map((d) => (
                  <div
                    key={String(d.grade)}
                    className="font-[weight:inherit] rounded-md px-3 py-1.5 text-label"
                  >
                    <Star className="mr-1 inline h-3 w-3" />
                    <b>{String(d.grade)}</b> <span className="tabular-nums">{String(d.count)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card
            title={t('perfReviewsTitle')}
            actions={
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => reviewsQ.refetch()}
              >
                <Users className="h-3 w-3" />
                {t('refresh')}
              </Button>
            }
          >
            <DataTable<Row>
              columns={reviewColumns}
              data={reviews}
              rowKey={(r) => String(r.id)}
              loading={reviewsQ.isLoading}
              emptyState={<Empty text={t('noData')} />}
              rowClassName="even:bg-muted/30"
            />
          </Card>
        </>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
