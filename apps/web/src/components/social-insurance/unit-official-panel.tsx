// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保官方渠道代办面板(2026-12-19)。
 *
 * 三件事:
 *   1. 查看三类官方平台（电子税务局 / 人社社保平台 / 医保网厅）是否已在内置浏览器登录；
 *   2. 停保：人社渠道「单位职工停保登记」、医保渠道「参保人员暂停缴费」，指名到职工档案；
 *   3. 代办记录：查看步骤、标记校准、执行、下载官方凭据。
 *
 * 闸门在服务端：步骤未校准不执行；官方凭据只认官方域名下的真实 PDF。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import { AlertTriangle, Download, RefreshCw, ShieldCheck } from 'lucide-react'

import { Button, NativeSelect } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { apiOrThrow as api } from '@/lib/api'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, btnGhost, field } from '../../../app/(main)/admin/hr-lifecycle/ui'
import { downloadOfficialEvidence } from './official-evidence'
import { useOfficialScript } from './official-script'
import { OfficialScriptSection } from './official-script-section'

export type { ScriptState } from './official-script'

const OFFICIAL = '/api/social-insurance/unit/official'
const WORKBENCH = '/api/social-insurance/unit/workbench'

const CHANNEL_ITEMS: { key: string; label: string; hint: string }[] = [
  { key: 'tax', label: 'channelTax', hint: 'channelTaxHint' },
  {
    key: 'hrss',
    label: 'channelHrss',
    hint: 'channelHrssHint',
  },
  {
    key: 'medical',
    label: 'channelMedical',
    hint: 'channelMedicalHint',
  },
]

const STOP_ITEMS: { jobType: string; label: string; action: string; hint: string }[] = [
  {
    jobType: 'personnel_stop',
    label: 'stopPersonnelLabel',
    action: 'stopPersonnelAction',
    hint: 'stopPersonnelHint',
  },
  {
    jobType: 'medical_stop',
    label: 'stopMedicalLabel',
    action: 'stopMedicalAction',
    hint: 'stopMedicalHint',
  },
]

export const STATUS_COPY: Record<string, { label: string; tone: string }> = {
  pending: { label: 'statusPending', tone: 'text-muted-foreground' },
  running: { label: 'statusRunning', tone: 'text-brand' },
  succeeded: { label: 'statusSucceeded', tone: 'text-success' },
  failed: { label: 'statusFailed', tone: 'text-destructive' },
  needs_calibration: { label: 'statusNeedsCalibration', tone: 'text-warning' },
  session_missing: { label: 'statusSessionMissing', tone: 'text-warning' },
}

export const FALLBACK_STATUS = { label: 'statusPending', tone: 'text-muted-foreground' }

interface ChannelSession {
  available: boolean
  loggedIn?: boolean | null
  url: string | null
  title: string | null
  message: string
}

export interface SessionState {
  available: boolean
  loggedIn?: boolean | null
  url: string | null
  title: string | null
  message: string
  channels?: Record<string, ChannelSession>
  savedSessions?: Record<string, number>
  discoveredApis?: Record<string, number>
  registeredApis?: Record<string, number>
}

export interface JobRow {
  id: string
  periodMonth: string
  jobType: string
  jobLabel: string
  channel: string
  status: string
  officialRef: string | null
  hasEvidence: boolean
  employeeId: string | null
  profileId?: string | null
  subjectKind?: string | null
  subjectName: string | null
  subjectIdCard: string | null
  stopReason: string | null
  stopNote?: string | null
  stopDate?: string | null
  materials?: { name: string; mime?: string | null; size?: number | null }[]
  resultSummary?: string | null
  message: string | null
  logLines: string[]
  finishedAt: string | null
}

interface EmployeeRow {
  id: string
  name: string
  idCard: string
  status: string
  insuranceLabels: string[]
}

export function UnitOfficialPanel({
  period,
  onChanged,
}: {
  period: string
  onChanged?: () => Promise<void>
}) {
  const t = useTranslations('socialInsuranceAssist')
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [employees, setEmployees] = React.useState<EmployeeRow[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [employeeId, setEmployeeId] = React.useState('')
  const [stopReason, setStopReason] = React.useState('\u4e2a\u4eba\u7533\u8bf7\u505c\u4fdd')
  const requestId = React.useRef(0)

  const load = React.useCallback(async () => {
    if (!period) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const [jobRes, sessionRes, employeeRes] = await Promise.all([
        api<{ period: string; jobs: JobRow[] }>(
          `${OFFICIAL}/jobs?period=${encodeURIComponent(period)}&scope=unit`,
        ),
        api<SessionState>(`${OFFICIAL}/session`),
        api<EmployeeRow[]>(`${WORKBENCH}/employees?status=active`).catch(() => []),
      ])
      if (id !== requestId.current) return
      setJobs(jobRes.jobs)
      setSession(sessionRes)
      setEmployees(employeeRes)
    } catch (err) {
      if (id !== requestId.current) return
      setError(toFriendlyOr(err, t('readFail')))
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void load()
  }, [load])

  const scriptController = useOfficialScript(OFFICIAL, load, setBusyKey)
  const { loadScript, scriptFor, scriptLoading } = scriptController

  const createAndRunStop = async (jobType: string) => {
    if (busyKey) return
    if (!employeeId) {
      toast.error(t('pickEmployee'))
      return
    }
    const item = STOP_ITEMS.find((entry) => entry.jobType === jobType)
    setBusyKey(`${jobType}:${employeeId}`)
    try {
      const created = await api<{ job: JobRow }>(`${OFFICIAL}/jobs`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth: period, jobType, employeeId, stopReason }),
      })
      const result = await api<{
        status: string
        officialRef: string | null
        hasEvidence?: boolean
        resultSummary?: string | null
      }>(`${OFFICIAL}/jobs/${created.job.id}/run`, { method: 'POST' })
      toast.success(
        t('itemDone', { label: item?.label ?? t('stopDefault'), official: result.officialRef ? t('officialNo', { ref: result.officialRef }) : '', evidence: result.hasEvidence ? t('evidenceSaved') : '' }),
      )
      await load()
      await onChanged?.()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('stopNotDone')))
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const runExisting = async (job: JobRow) => {
    if (busyKey) return
    setBusyKey(job.id)
    try {
      const result = await api<{
        status: string
        officialRef: string | null
        hasEvidence?: boolean
        resultSummary?: string | null
      }>(`${OFFICIAL}/jobs/${job.id}/run`, { method: 'POST' })
      toast.success(
        t('itemDone', { label: job.jobLabel, official: result.officialRef ? t('officialNo', { ref: result.officialRef }) : '', evidence: result.hasEvidence ? t('evidenceSaved') : '' }),
      )
      await load()
      await onChanged?.()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('jobNotDone')))
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const refreshJobResult = async (job: JobRow) => {
    if (busyKey) return
    setBusyKey(`refresh:${job.id}`)
    try {
      const res = await api<{
        state: 'approved' | 'pending' | 'rejected' | 'unknown'
        statusText: string | null
        reason: string | null
        message: string | null
        evidenceUpdated: boolean
      }>(`${OFFICIAL}/jobs/${job.id}/refresh`, { method: 'POST' })
      if (res.state === 'approved') {
        toast.success(
          t('approved', { label: job.jobLabel, evidence: res.evidenceUpdated ? t('resultEvidence') : '' }),
        )
      } else if (res.state === 'rejected') {
        toast.error(
          t('rejected', { label: job.jobLabel, reason: res.reason ?? res.statusText ?? t('viewOfficialResult') }),
        )
      } else if (res.state === 'pending') {
        toast.info(t('stillProcessing', { label: job.jobLabel, text: res.statusText ?? t('reviewing') }))
      } else {
        toast.info(res.message || t('noResultYet'))
      }
      await load()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('reviewFail')))
    } finally {
      setBusyKey(null)
    }
  }

  const columns: Column<JobRow>[] = [
    { key: 'jobLabel', title: t('colItem'), render: (row) => row.jobLabel },
    { key: 'subjectName', title: t('colSubject'), render: (row) => row.subjectName ?? '—' },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => {
        const state = STATUS_COPY[row.status] ?? FALLBACK_STATUS
        return <span className={state.tone}>{t(state.label)}</span>
      },
    },
    { key: 'officialRef', title: t('colOfficialNo'), render: (row) => row.officialRef ?? '—' },
    { key: 'message', title: t('colMessage'), render: (row) => row.message ?? row.resultSummary ?? '—' },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={
              busyKey !== null || row.status === 'running' || row.status === 'succeeded' || !period
            }
            onClick={() => void runExisting(row)}
          >
            {busyKey === row.id ? t('rowExecuting') : row.status === 'succeeded' ? t('rowDone') : t('rowExecute')}
          </Button>
          {row.status === 'succeeded' || row.status === 'failed' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busyKey !== null}
              onClick={() => void refreshJobResult(row)}
            >
              {busyKey === `refresh:${row.id}` ? t('rowRefreshing') : t('rowRefreshResult')}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void loadScript(row.jobType, row.jobLabel, row.id)}
            disabled={scriptLoading && scriptFor === row.jobType}
          >
            {t('viewSteps')}
          </Button>
          {row.hasEvidence ? (
            <button className={btnGhost} onClick={() => void downloadOfficialEvidence(row, t as unknown as import('./official-evidence').EvidenceTranslator)}>
              <Download className="mr-1 h-3.5 w-3.5" />
              {t('downloadEvidence')}
            </button>
          ) : null}
        </div>
      ),
    },
  ]

  const channels = session?.channels ?? null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-label text-muted-foreground">
          {t('unitIntro')}
        </p>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
      </div>

      {error ? (
        <div className="rounded-md bg-destructive/10 p-2 text-label text-destructive">
          {t('readFailed', { msg: error })}
        </div>
      ) : null}

      <div className="grid gap-2 md:grid-cols-3">
        {CHANNEL_ITEMS.map((item) => {
          const state = channels?.[item.key]
          const available = state?.available ?? false
          const loggedIn = state?.loggedIn === true
          return (
            <div
              key={item.key}
              className={`rounded-md p-2.5 text-label ${loggedIn ? 'bg-success/10' : 'bg-warning/10'}`}
            >
              <div className="flex items-center gap-1.5 font-medium">
                {loggedIn ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-success" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                )}
                <span>{t(item.label)}</span>
              </div>
              <p className="mt-1 text-muted-foreground">{t(item.hint)}</p>
              <p className="mt-1 break-all text-muted-foreground">
                {loggedIn
                  ? t('loggedInUrl', { url: state?.url ?? '' })
                  : available
                    ? (state?.message ?? t('openedPending'))
                    : (state?.message ?? t('checkingLogin'))}
              </p>
            </div>
          )
        })}
      </div>

      {session ? (
        <p className="text-label text-muted-foreground">
          {t('sessionsSaved', { tax: session.savedSessions?.tax ?? 0, hrss: session.savedSessions?.hrss ?? 0, medical: session.savedSessions?.medical ?? 0, taxApi: session.discoveredApis?.tax ?? 0, hrssApi: session.discoveredApis?.hrss ?? 0, medicalApi: session.discoveredApis?.medical ?? 0, registered: session.registeredApis?.medical ?? 0 })}
        </p>
      ) : null}

      <div className="rounded-md border border-line-container p-3">
        <p className="text-title font-medium">{t('stopHandle')}</p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-label">
            {t('employeeLabel')}
            <NativeSelect
              className={`${field} mt-1 h-8 min-w-52`}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">{t('employeePlaceholder')}</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                  {emp.insuranceLabels.length ? `（${emp.insuranceLabels.join('、')}）` : ''}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-label">
            {t('stopReasonLabel')}
            <NativeSelect
              className={`${field} mt-1 h-8`}
              value={stopReason}
              onChange={(e) => setStopReason(e.target.value)}
            >
              <option value="\u4e2a\u4eba\u7533\u8bf7\u505c\u4fdd">{t('reasonPersonal')}</option>
              <option value="\u89e3\u9664\u52b3\u52a8\u5408\u540c">{t('reasonTerminate')}</option>
              <option value="\u7ec8\u6b62\u52b3\u52a8\u5408\u540c">{t('reasonEnd')}</option>
              <option value="\u8fbe\u5230\u6cd5\u5b9a\u9000\u4f11\u5e74\u9f84">{t('reasonRetire')}</option>
              <option value="\u5176\u4ed6">{t('reasonOther')}</option>
            </NativeSelect>
          </label>
          {STOP_ITEMS.map((item) => (
            <Button
              key={item.jobType}
              size="sm"
              variant={item.jobType === 'personnel_stop' ? 'default' : 'outline'}
              disabled={busyKey !== null || !period}
              onClick={() => void createAndRunStop(item.jobType)}
            >
              {busyKey === `${item.jobType}:${employeeId}` ? t('processing') : t(item.action)}
            </Button>
          ))}
        </div>
        <ul className="mt-2 list-disc pl-5 text-label text-muted-foreground">
          {STOP_ITEMS.map((item) => (
            <li key={item.jobType}>
              {t(item.label)}：{t(item.hint)}
            </li>
          ))}
        </ul>
        {employees.length === 0 ? (
          <p className="mt-1 text-label text-warning">
            {t('noEmployees')}
          </p>
        ) : null}
      </div>

      <OfficialScriptSection
        controller={scriptController}
        busyKey={busyKey}
        canPreflight={Boolean(scriptController.scriptJobId)}
        preflightHint={t('preflightHint')}
      />

      <Card
        title={t('recordsTitle')}
        actions={<span className="text-label text-muted-foreground">{t('periodLabel', { period })}</span>}
      >
        <DataTable<JobRow>
          columns={columns}
          data={jobs}
          rowKey={(row) => row.id}
          emptyState={t('emptyState')}
        />
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠