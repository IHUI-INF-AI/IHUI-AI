// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, RefreshCw, Star } from 'lucide-react'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { rowsOf } from '@/lib/api-rows'
import { api, HR_RESOURCE, DEPT_RESOURCE, type HrCandidate, type HrProbationDue } from './types'
import { Card, Empty, Badge, field, btnGhost } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'
import { createDateFormatter } from '@/lib/date-format'

/** 面试方式 → 文案键(const 字面量映射;守门 213/235 禁止渲染侧内联拼接 t(`mode_${x}`)) */
const MODE_KEY = {
  onsite: 'mode_onsite',
  phone: 'mode_phone',
  video: 'mode_video',
} as const
const modeKey = (m: string | null | undefined) =>
  MODE_KEY[(m ?? 'onsite') as keyof typeof MODE_KEY] ?? MODE_KEY.onsite

/** 时间戳 → 本地短格式(时区交由 Intl 处理,不手拼) */
const fmtTime = (v: string | null | undefined) => {
  if (!v) return '-'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return v
  return createDateFormatter('zh-CN', 'shortDateTime').format(d)
}

interface HrInterview {
  id: string
  candidateId: string
  round?: number | null
  scheduledAt?: string | null
  mode?: string | null
  interviewerName?: string | null
  result?: string | null
  score?: number | null
  feedback?: string | null
}

interface HrProbationReview {
  id: string
  employeeId: string
  contractId?: string | null
  result: string
  score?: number | null
  managerComment?: string | null
  decidedAt?: string | null
  extendedUntil?: string | null
}

/** 面试与试用复核(2026-11-23 补):排期 / 面评 / 试用期结论历史。 */
export function InterviewTab() {
  const t = useTranslations('hrLifecycle')
  const qc = useQueryClient()

  // ---------- 候选人下拉 ----------
  const candidatesQ = useQuery({
    queryKey: ['hrl', 'candidates', 'for-interview'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/candidates?limit=100`),
  })
  const candidates = rowsOf<HrCandidate>(candidatesQ.data)

  // 员工名册(id → 姓名;复核历史里的员工多半不在"待评估"清单里)
  const employeesQ = useQuery({
    queryKey: ['hrl', 'employees', 'name-map'],
    queryFn: () => api<unknown>(`${DEPT_RESOURCE}/employees`),
  })
  const employees = rowsOf<{ id: string; name: string; employeeNo?: string }>(employeesQ.data)
  const empNameOf = (id: string) => employees.find((e) => e.id === id)?.name

  // ---------- 面试列表 ----------
  const [pendingOnly, setPendingOnly] = React.useState(true)
  const interviewsQ = useQuery({
    queryKey: ['hrl', 'interviews', pendingOnly],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/interviews?pending=${pendingOnly ? '1' : '0'}`),
  })
  const interviews = rowsOf<HrInterview>(interviewsQ.data)

  const [candidateId, setCandidateId] = React.useState('')
  const [scheduledAt, setScheduledAt] = React.useState('')
  const [mode, setMode] = React.useState<'onsite' | 'phone' | 'video'>('onsite')
  const [interviewerName, setInterviewerName] = React.useState('')

  const schedule = useMutation({
    mutationFn: () =>
      api(`${HR_RESOURCE}/candidates/${candidateId}/interviews`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledAt,
          mode,
          interviewerName: interviewerName.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      toast.success(t('interviewScheduled'))
      setScheduledAt('')
      setInterviewerName('')
      qc.invalidateQueries({ queryKey: ['hrl', 'interviews'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const [scoreInput, setScoreInput] = React.useState<Record<string, string>>({})
  const feedback = useMutation({
    mutationFn: (p: { id: string; result: 'pass' | 'fail' }) =>
      api(`${HR_RESOURCE}/interviews/${p.id}/feedback`, {
        method: 'POST',
        body: JSON.stringify({
          result: p.result,
          score: scoreInput[p.id] ? Number(scoreInput[p.id]) : undefined,
        }),
      }),
    onSuccess: () => {
      toast.success(t('interviewFeedbackSaved'))
      qc.invalidateQueries({ queryKey: ['hrl', 'interviews'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 试用复核 ----------
  const dueQ = useQuery({
    queryKey: ['hrl', 'probation-due'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/probation/due`),
  })
  const dueRows = rowsOf<HrProbationDue>(dueQ.data)

  const reviewsQ = useQuery({
    queryKey: ['hrl', 'probation-reviews'],
    queryFn: () => api<unknown>(`${HR_RESOURCE}/probation/reviews`),
  })
  const reviews = rowsOf<HrProbationReview>(reviewsQ.data)

  const [reviewEmployeeId, setReviewEmployeeId] = React.useState('')
  const [reviewResult, setReviewResult] = React.useState<'pass' | 'extend' | 'fail'>('pass')
  const [reviewScore, setReviewScore] = React.useState('')
  const [reviewComment, setReviewComment] = React.useState('')
  const [extendedUntil, setExtendedUntil] = React.useState('')

  const submitReview = useMutation({
    mutationFn: () =>
      api(`${HR_RESOURCE}/probation/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId: reviewEmployeeId,
          result: reviewResult,
          score: reviewScore ? Number(reviewScore) : undefined,
          managerComment: reviewComment.trim() || undefined,
          extendedUntil: reviewResult === 'extend' && extendedUntil ? extendedUntil : undefined,
        }),
      }),
    onSuccess: () => {
      toast.success(t('reviewSaved'))
      setReviewComment('')
      setReviewScore('')
      qc.invalidateQueries({ queryKey: ['hrl', 'probation-reviews'] })
      qc.invalidateQueries({ queryKey: ['hrl', 'probation-due'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const interviewColumns: Column<HrInterview>[] = [
    {
      key: 'candidate',
      title: t('candidateName'),
      render: (r) =>
        candidates.find((c) => c.id === r.candidateId)?.name ?? r.candidateId.slice(0, 8),
    },
    {
      key: 'round',
      title: t('interviewRound'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.round ?? 1}</span>,
    },
    { key: 'scheduledAt', title: t('scheduledAt'), render: (r) => fmtTime(r.scheduledAt) },
    { key: 'mode', title: t('interviewMode'), render: (r) => (r.mode ? t(modeKey(r.mode)) : '-') },
    { key: 'interviewer', title: t('interviewer'), render: (r) => r.interviewerName ?? '-' },
    { key: 'status', title: t('status'), render: (r) => <Badge status={r.result ?? 'pending'} /> },
    {
      key: 'actions',
      title: t('actions'),
      render: (r) => (
        <>
          {!r.result || r.result === 'pending' ? (
            <>
              <Input
                className={`${field} w-14 h-auto`}
                placeholder={t('score')}
                value={scoreInput[r.id] ?? ''}
                onChange={(e) => setScoreInput((prev) => ({ ...prev, [r.id]: e.target.value }))}
              />
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => feedback.mutate({ id: r.id, result: 'pass' })}
              >
                <Star className="h-3 w-3" />
                {t('pass')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => feedback.mutate({ id: r.id, result: 'fail' })}
              >
                {t('fail')}
              </Button>
            </>
          ) : (
            <span className="text-size-caption text-muted-foreground">{r.score ?? '-'}</span>
          )}
        </>
      ),
    },
  ]

  const reviewColumns: Column<HrProbationReview>[] = [
    {
      key: 'employee',
      title: t('employeeName'),
      render: (r) =>
        empNameOf(r.employeeId) ??
        dueRows.find((d) => d.employeeId === r.employeeId)?.employeeName ??
        r.employeeId.slice(0, 8),
    },
    { key: 'result', title: t('result'), render: (r) => <Badge status={r.result} /> },
    {
      key: 'score',
      title: t('score'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.score ?? '-'}</span>,
    },
    { key: 'managerComment', title: t('managerComment'), render: (r) => r.managerComment ?? '-' },
    { key: 'decidedAt', title: t('decidedAt'), render: (r) => fmtTime(r.decidedAt) },
    { key: 'extendedUntil', title: t('extendedUntil'), render: (r) => r.extendedUntil ?? '-' },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('interviewsTitle')}
        actions={
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-size-caption text-muted-foreground">
              <input
                type="checkbox"
                checked={pendingOnly}
                onChange={(e) => setPendingOnly(e.target.checked)}
              />
              {t('pendingOnly')}
            </label>
            <Button size="sm" variant="outline" onClick={() => interviewsQ.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('refresh')}
            </Button>
          </div>
        }
      >
        <DataTable<HrInterview>
          columns={interviewColumns}
          data={interviews}
          rowKey={(r) => r.id}
          loading={interviewsQ.isLoading}
          emptyState={<Empty text={t('noInterviews')} />}
          rowClassName="even:bg-muted/30"
          maxHeight={288}
        />
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <NativeSelect
            className={field}
            value={candidateId}
            onChange={(e) => setCandidateId(e.target.value)}
          >
            <option value="">{t('pickCandidate')}</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <Input
            className={`${field} w-48 h-auto`}
            type="datetime-local"
            placeholder={t('scheduledAtHint')}
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={mode}
            onChange={(e) => setMode(e.target.value as 'onsite' | 'phone' | 'video')}
          >
            <option value="onsite">{t('mode_onsite')}</option>
            <option value="phone">{t('mode_phone')}</option>
            <option value="video">{t('mode_video')}</option>
          </NativeSelect>
          <Input
            className={`${field} w-32 h-auto`}
            placeholder={t('interviewer')}
            value={interviewerName}
            onChange={(e) => setInterviewerName(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!candidateId || !scheduledAt || schedule.isPending}
            onClick={() => schedule.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('scheduleInterview')}
          </Button>
        </div>
      </Card>

      <Card title={t('probationReviewsTitle')}>
        <DataTable<HrProbationReview>
          columns={reviewColumns}
          data={reviews}
          rowKey={(r) => r.id}
          loading={reviewsQ.isLoading}
          emptyState={<Empty text={t('noReviews')} />}
          rowClassName="even:bg-muted/30"
          maxHeight={256}
        />
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <NativeSelect
            className={field}
            value={reviewEmployeeId}
            onChange={(e) => setReviewEmployeeId(e.target.value)}
          >
            <option value="">{t('pickProbationEmployee')}</option>
            {dueRows.map((d) => (
              <option key={d.employeeId} value={d.employeeId}>
                {d.employeeNo} {d.employeeName}({d.probationEndDate})
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className={field}
            value={reviewResult}
            onChange={(e) => setReviewResult(e.target.value as 'pass' | 'extend' | 'fail')}
          >
            <option value="pass">{t('reviewPass')}</option>
            <option value="extend">{t('reviewExtend')}</option>
            <option value="fail">{t('reviewFail')}</option>
          </NativeSelect>
          <Input
            className={`${field} w-16 h-auto`}
            placeholder={t('score')}
            value={reviewScore}
            onChange={(e) => setReviewScore(e.target.value)}
          />
          {reviewResult === 'extend' && (
            <Input
              className={`${field} w-32 h-auto`}
              placeholder={t('extendedUntil')}
              value={extendedUntil}
              onChange={(e) => setExtendedUntil(e.target.value)}
            />
          )}
          <Input
            className={`${field} w-56 h-auto`}
            placeholder={t('managerComment')}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!reviewEmployeeId || submitReview.isPending}
            onClick={() => submitReview.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('saveReview')}
          </Button>
        </div>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
