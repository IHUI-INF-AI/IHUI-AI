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
    label: '单位职工停保登记（社保）',
    action: '办理社保停保',
    hint: '停养老、失业、工伤；平台要求上传解除或终止劳动合同证明书。',
  },
  {
    jobType: 'medical_stop',
    label: '参保人员暂停缴费（医保）',
    action: '办理医保停保',
    hint: '停医疗、生育；每月 1—20 日办理，盖章登记表与身份证复印件在官方页面现场上传。',
  },
]

export const STATUS_COPY: Record<string, { label: string; tone: string }> = {
  pending: { label: '待执行', tone: 'text-muted-foreground' },
  running: { label: '执行中', tone: 'text-brand' },
  succeeded: { label: '已完成', tone: 'text-success' },
  failed: { label: '执行失败', tone: 'text-destructive' },
  needs_calibration: { label: '待校准', tone: 'text-warning' },
  session_missing: { label: '官方未登录', tone: 'text-warning' },
}

export const FALLBACK_STATUS = { label: '待执行', tone: 'text-muted-foreground' }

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
  const [stopReason, setStopReason] = React.useState('个人申请停保')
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
    { key: 'jobLabel', title: '事项', render: (row) => row.jobLabel },
    { key: 'subjectName', title: '对象', render: (row) => row.subjectName ?? '—' },
    {
      key: 'status',
      title: '状态',
      render: (row) => {
        const state = STATUS_COPY[row.status] ?? FALLBACK_STATUS
        return <span className={state.tone}>{state.label}</span>
      },
    },
    { key: 'officialRef', title: '官方编号', render: (row) => row.officialRef ?? '—' },
    { key: 'message', title: '说明', render: (row) => row.message ?? row.resultSummary ?? '—' },
    {
      key: 'actions',
      title: '操作',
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
            {busyKey === row.id ? '执行中…' : row.status === 'succeeded' ? '已办成' : '执行'}
          </Button>
          {row.status === 'succeeded' || row.status === 'failed' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busyKey !== null}
              onClick={() => void refreshJobResult(row)}
            >
              {busyKey === `refresh:${row.id}` ? '回查中…' : '回查结果'}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void loadScript(row.jobType, row.jobLabel, row.id)}
            disabled={scriptLoading && scriptFor === row.jobType}
          >
            查看步骤
          </Button>
          {row.hasEvidence ? (
            <button className={btnGhost} onClick={() => void downloadOfficialEvidence(row)}>
              <Download className="mr-1 h-3.5 w-3.5" />
              下载凭据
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
          在右侧工作区内置浏览器已登录的官方页面里执行；登录会话自动加密保存、下次自动恢复，官方数据接口自动识别归档；步骤未经校准不会执行，防止点错按钮。
        </p>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      </div>

      {error ? (
        <div className="rounded-md bg-destructive/10 p-2 text-label text-destructive">
          读取失败：{error}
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
                  ? `已登录：${state?.url ?? ''}`
                  : available
                    ? (state?.message ?? '已打开页面，尚未确认登录')
                    : (state?.message ?? '正在检查登录状态…')}
              </p>
            </div>
          )
        })}
      </div>

      {session ? (
        <p className="text-label text-muted-foreground">
          已自动保存登录会话：税务 {session.savedSessions?.tax ?? 0} 个、人社{' '}
          {session.savedSessions?.hrss ?? 0} 个、医保 {session.savedSessions?.medical ?? 0}{' '}
          个；已自动识别网厅数据接口：税务 {session.discoveredApis?.tax ?? 0} 个、人社{' '}
          {session.discoveredApis?.hrss ?? 0} 个、医保 {session.discoveredApis?.medical ?? 0}{' '}
          个；已接入可直调数据接口：医保 {session.registeredApis?.medical ?? 0} 个。
        </p>
      ) : null}

      <div className="rounded-md border border-line-container p-3">
        <p className="text-title font-medium">停保办理</p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-label">
            职工
            <NativeSelect
              className={`${field} mt-1 h-8 min-w-52`}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">请选择在职职工</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                  {emp.insuranceLabels.length ? `（${emp.insuranceLabels.join('、')}）` : ''}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-label">
            停保原因
            <NativeSelect
              className={`${field} mt-1 h-8`}
              value={stopReason}
              onChange={(e) => setStopReason(e.target.value)}
            >
              <option value="个人申请停保">个人申请停保</option>
              <option value="解除劳动合同">解除劳动合同</option>
              <option value="终止劳动合同">终止劳动合同</option>
              <option value="达到法定退休年龄">达到法定退休年龄</option>
              <option value="其他">其他</option>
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
              {busyKey === `${item.jobType}:${employeeId}` ? '办理中…' : item.action}
            </Button>
          ))}
        </div>
        <ul className="mt-2 list-disc pl-5 text-label text-muted-foreground">
          {STOP_ITEMS.map((item) => (
            <li key={item.jobType}>
              {item.label}：{item.hint}
            </li>
          ))}
        </ul>
        {employees.length === 0 ? (
          <p className="mt-1 text-label text-warning">
            还没有在职职工档案。先在「职工参保」里录入职工（含身份证号），再回来办停保。
          </p>
        ) : null}
      </div>

      <OfficialScriptSection
        controller={scriptController}
        busyKey={busyKey}
        canPreflight={Boolean(scriptController.scriptJobId)}
        preflightHint="须先在右侧工作区登录对应官方网厅；预检会逐项核对菜单、字段与提交前一步。"
      />

      <Card
        title="代办记录"
        actions={<span className="text-label text-muted-foreground">账期 {period}</span>}
      >
        <DataTable<JobRow>
          columns={columns}
          data={jobs}
          rowKey={(row) => row.id}
          emptyState="本期还没有代办任务。"
        />
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠