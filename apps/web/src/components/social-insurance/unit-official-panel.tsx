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

import * as React from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Download, RefreshCw, ShieldCheck } from 'lucide-react'

import { Button, NativeSelect } from '@ihui/ui-react'
import { apiOrThrow as api, fetchRaw } from '@/lib/api'
import { downloadBlob } from '@/lib/download'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, btnGhost, field } from '../../../app/(main)/admin/hr-lifecycle/ui'

const OFFICIAL = '/api/social-insurance/unit/official'
const WORKBENCH = '/api/social-insurance/unit/workbench'

const CHANNEL_ITEMS: { key: string; label: string; hint: string }[] = [
  { key: 'tax', label: '电子税务局', hint: '申报、缴款、完税/缴费证明' },
  {
    key: 'hrss',
    label: '吉林省社会保险公共服务平台',
    hint: '养老、失业、工伤停保（“吉事办”扫码登录，单位/个人身份均可）',
  },
  {
    key: 'medical',
    label: '吉林省医疗保障信息平台网上服务大厅',
    hint: '医疗、生育停保（单位经办人账号登录）',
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

export interface StepLike {
  type: string
  url?: string
  selector?: string
  text?: string
  texts?: string[]
  label?: string
  value?: string
  name?: string
  ms?: number
  timeoutMs?: number
  expect?: string
  optional?: boolean
  index?: number
  commit?: boolean
}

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

export interface ScriptState {
  calibrated: boolean
  steps: StepLike[]
  note: string | null
  version: number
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

export const CAPTURE_LABELS: Record<string, string> = {
  officialRef: '官方编号',
  summary: '页面摘要',
  certificateUrl: '凭据下载地址',
}

/** 把每一步翻成一句人话，界面里不出现英文字段名 */
export function describeStep(step: StepLike, index: number): string {
  const nth = `第 ${index + 1} 步`
  switch (step.type) {
    case 'goto':
      return `${nth}：打开 ${step.url ?? '官方页面'}`
    case 'waitFor':
      return `${nth}：等待页面加载出要办的内容`
    case 'click':
      return `${nth}：点击页面上的指定按钮`
    case 'clickText':
      return `${nth}：点击「${step.text ?? ''}」`
    case 'clickAnyText':
      return `${nth}：点击「${(step.texts ?? []).join(' / ')}」中的可用按钮`
    case 'type':
      return `${nth}：填写指定输入框`
    case 'typeByLabel':
      return `${nth}：在「${step.label ?? ''}」处填写`
    case 'typeOptionalByLabel':
      return `${nth}：在「${step.label ?? ''}」处补充填写（有则填）`
    case 'selectByLabel':
      return `${nth}：在「${step.label ?? ''}」处选择官方选项`
    case 'selectOptionalByLabel':
      return `${nth}：在「${step.label ?? ''}」处选择官方选项（有则选）`
    case 'checkRowByText':
      return `${nth}：勾选参保记录「${step.text ?? ''}」`
    case 'uploadFile':
      return `${nth}：上传参保材料（第 ${(step.index ?? 0) + 1} 份，有则传）`
    case 'waitForAnyText':
      return `${nth}：等待页面出现「${(step.texts ?? []).join(' / ')}」之一`
    case 'assertAnyText':
      return `${nth}：核对页面出现「${(step.texts ?? []).join(' / ')}」之一`
    case 'extract':
      return `${nth}：读取${CAPTURE_LABELS[step.name ?? ''] ?? '页面上的官方结果'}`
    case 'assertText':
      return `${nth}：核对页面出现「${step.expect ?? ''}」`
    case 'sleep':
      return `${nth}：等待页面响应（${Math.round((step.ms ?? 0) / 100) / 10} 秒）`
    case 'fetchFile':
      return `${nth}：取回官方凭据文件`
    default:
      return `${nth}：${step.type}`
  }
}

export function UnitOfficialPanel({
  period,
  onChanged,
}: {
  period: string
  onChanged?: () => Promise<void>
}) {
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [employees, setEmployees] = React.useState<EmployeeRow[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [employeeId, setEmployeeId] = React.useState('')
  const [stopReason, setStopReason] = React.useState('个人申请停保')
  const [scriptFor, setScriptFor] = React.useState<string | null>(null)
  const [scriptLabel, setScriptLabel] = React.useState('')
  const [scriptJobId, setScriptJobId] = React.useState<string | null>(null)
  const [script, setScript] = React.useState<ScriptState | null>(null)
  const [scriptLoading, setScriptLoading] = React.useState(false)
  const [confirmed, setConfirmed] = React.useState(false)
  const [preflightLines, setPreflightLines] = React.useState<string[]>([])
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
      setError(err instanceof Error ? err.message : '读取官方代办状态失败')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void load()
  }, [load])

  const createAndRunStop = async (jobType: string) => {
    if (busyKey) return
    if (!employeeId) {
      toast.error('请先选择要停保的职工')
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
        `「${item?.label ?? '停保'}」已完成${result.officialRef ? `，官方编号：${result.officialRef}` : ''}${result.hasEvidence ? '，官方页面已留痕' : ''}`,
      )
      await load()
      await onChanged?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '停保没有完成')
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
        `「${job.jobLabel}」已完成${result.officialRef ? `，官方编号：${result.officialRef}` : ''}${result.hasEvidence ? '，官方页面已留痕' : ''}`,
      )
      await load()
      await onChanged?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '代办没有完成')
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const loadScript = async (jobType: string, label: string, jobId: string) => {
    setScriptFor(jobType)
    setScriptLabel(label)
    setScriptJobId(jobId)
    setConfirmed(false)
    setPreflightLines([])
    setScript(null)
    setScriptLoading(true)
    try {
      const res = await api<{ jobType: string; script: ScriptState }>(
        `${OFFICIAL}/scripts/${jobType}`,
      )
      setScript(res.script)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '读取步骤脚本失败')
    } finally {
      setScriptLoading(false)
    }
  }

  const preflightAndCalibrate = async () => {
    if (!scriptFor || !script || !scriptJobId) return
    setBusyKey(`preflight:${scriptJobId}`)
    setPreflightLines([])
    try {
      const res = await api<{
        ok: boolean
        logLines: string[]
        stoppedBeforeCommit: { index: number; text: string } | null
      }>(`${OFFICIAL}/jobs/${scriptJobId}/preflight`, { method: 'POST' })
      setPreflightLines(res.logLines)
      await api(`${OFFICIAL}/scripts/${scriptFor}`, {
        method: 'PUT',
        body: JSON.stringify({ steps: script.steps, note: script.note }),
      })
      toast.success(
        res.stoppedBeforeCommit
          ? `预检通过：已核对到第 ${res.stoppedBeforeCommit.index + 1} 步提交前，未发送业务申请；已标记校准`
          : '预检通过：页面步骤已核对；已标记校准',
      )
      await load()
      const latest = await api<{ jobType: string; script: ScriptState }>(
        `${OFFICIAL}/scripts/${scriptFor}`,
      )
      setScript(latest.script)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '官方页面预检未通过')
    } finally {
      setBusyKey(null)
    }
  }

  const markCalibrated = async () => {
    if (!scriptFor || !script) return
    if (!confirmed) {
      toast.error('请先勾选“已在官方页面完整走通并核对”，再标记校准')
      return
    }
    try {
      await api(`${OFFICIAL}/scripts/${scriptFor}`, {
        method: 'PUT',
        body: JSON.stringify({ steps: script.steps, note: script.note }),
      })
      toast.success('步骤已标记为校准，之后可直接执行')
      setScriptFor(null)
      setScript(null)
      setScriptJobId(null)
      setPreflightLines([])
      setConfirmed(false)
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存校准失败')
    }
  }

  const downloadEvidence = async (job: JobRow) => {
    try {
      const blob = await fetchRaw(`${OFFICIAL}/jobs/${job.id}/evidence`)
      const ext = blob.type.includes('png') ? 'png' : 'pdf'
      downloadBlob(blob, `社保-${job.periodMonth}-${job.jobLabel}.${ext}`)
      toast.success('官方凭据已下载')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '下载官方凭据失败')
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
          `「${job.jobLabel}」官方审核已通过${res.evidenceUpdated ? '，已保存结果页留痕' : ''}`,
        )
      } else if (res.state === 'rejected') {
        toast.error(
          `「${job.jobLabel}」被官方退回：${res.reason ?? res.statusText ?? '请查看官方结果'}`,
        )
      } else if (res.state === 'pending') {
        toast.info(`「${job.jobLabel}」官方还在办理中：${res.statusText ?? '审核中'}`)
      } else {
        toast.info(res.message || '官方网厅暂未查到该办件的审核结果')
      }
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '回查办理结果失败')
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
            <button className={btnGhost} onClick={() => void downloadEvidence(row)}>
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
                <span>{item.label}</span>
              </div>
              <p className="mt-1 text-muted-foreground">{item.hint}</p>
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

      {scriptFor ? (
        <div className="rounded-md border border-line-container p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-title font-medium">「{scriptLabel}」步骤</p>
            <div className="flex items-center gap-2">
              {script?.calibrated ? (
                <span className="text-label text-success">已校准（第 {script.version} 版）</span>
              ) : (
                <span className="text-label text-warning">未校准</span>
              )}
              <button
                className={btnGhost}
                onClick={() => {
                  setScriptFor(null)
                  setScript(null)
                  setScriptJobId(null)
                  setPreflightLines([])
                }}
              >
                收起
              </button>
            </div>
          </div>
          {scriptLoading ? (
            <p className="mt-2 text-label text-muted-foreground">正在读取步骤…</p>
          ) : null}
          {script ? (
            <>
              {script.note ? (
                <p className="mt-2 text-label text-muted-foreground">{script.note}</p>
              ) : null}
              <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-label">
                {script.steps.map((step, idx) => (
                  <li key={idx}>{describeStep(step, idx)}</li>
                ))}
              </ol>
              {!script.calibrated ? (
                <div className="mt-2 space-y-2">
                  {scriptJobId ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => void preflightAndCalibrate()}
                        disabled={busyKey !== null}
                      >
                        {busyKey === `preflight:${scriptJobId}`
                          ? '正在官方页面预检…'
                          : '预检并校准（停在提交前，不发送申请）'}
                      </Button>
                      <span className="text-label text-muted-foreground">
                        须先在右侧工作区登录对应官方网厅；预检会逐项核对菜单、字段与提交前一步。
                      </span>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-label">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      或：我已在官方页面按这份步骤完整走通并核对
                    </label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void markCalibrated()}
                      disabled={!confirmed}
                    >
                      标记为已校准
                    </Button>
                  </div>
                  {preflightLines.length ? (
                    <ol className="list-decimal space-y-0.5 pl-5 text-label text-muted-foreground">
                      {preflightLines.map((line, idx) => (
                        <li key={idx}>{line}</li>
                      ))}
                    </ol>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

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
