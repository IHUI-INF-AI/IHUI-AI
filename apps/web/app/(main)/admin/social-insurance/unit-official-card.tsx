// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保官方代办(2026-12-14)。
 *
 * 这一块不是“提示你去办”,是真代办:
 *   · 申报:在本机已登录的电子税务局页面上提交单位社保申报,取回受理编号;
 *   · 缴款:触发企业自己签的三方协议扣款,取回缴款流水号和实缴金额;
 *   · 证明:从官方页面取回完税/缴费证明 PDF 原件,存 sha256 备查。
 *
 * 两条闸门写在服务端:脚本未经人工校准不执行(防点错按钮),证据非官方税务域 PDF 拒收(防伪造)。
 */
import * as React from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Download, Play, RefreshCw, ShieldCheck } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { apiOrThrow as api, fetchRaw } from '@/lib/api'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Empty } from '../hr-lifecycle/ui'

type JobType =
  | 'salary'
  | 'personnel'
  | 'personnel_change'
  | 'declaration'
  | 'assessment'
  | 'payment'
  | 'proof'
  | 'records'
  | 'agreement'
  | 'statistics'
  | 'project'
  | 'transfer'
  | 'refund'
  | 'personal'

const JOB_ORDER: JobType[] = ['declaration', 'assessment', 'payment', 'proof']

/** 其余官方事项：工资申报、人员增减与变更、查询统计、导入导出、退费与个人业务等 */
const OTHER_JOB_ORDER: JobType[] = [
  'salary',
  'personnel',
  'personnel_change',
  'records',
  'agreement',
  'statistics',
  'project',
  'transfer',
  'refund',
  'personal',
]

const JOB_COPY: Record<JobType, { label: string; hint: string; action: string }> = {
  declaration: {
    label: '单位社保申报',
    hint: '在官方页面按当月在册人员与缴费工资提交申报，取回受理编号',
    action: '代替申报',
  },
  payment: {
    label: '费款缴款',
    hint: '触发企业已签的三方协议扣款，取回缴款流水号与实缴金额',
    action: '代替缴款',
  },
  proof: {
    label: '完税/缴费证明',
    hint: '从官方页面下载完税或缴费证明原件，存证并记入回执',
    action: '取回证明',
  },
  salary: {
    label: '年度缴费工资申报',
    hint: '申报职工年度缴费工资基数，取回受理编号',
    action: '去申报',
  },
  personnel: {
    label: '参保人员增减',
    hint: '按人员主档办理新增或减少，取回受理编号',
    action: '去办理',
  },
  personnel_change: {
    label: '参保人员信息变更',
    hint: '证件、姓名、缴费工资等信息变更，取回受理编号',
    action: '去办理',
  },
  assessment: {
    label: '费款核定',
    hint: '补缴、基数调整产生的应缴核定，取回核定编号',
    action: '去核定',
  },
  records: {
    label: '申报与缴费记录',
    hint: '读取官方申报、缴费记录摘要',
    action: '去查询',
  },
  agreement: {
    label: '三方协议',
    hint: '读取协议与协议状态（签约仍在税局侧完成）',
    action: '去查询',
  },
  statistics: {
    label: '查询统计',
    hint: '读取官方统计结果摘要',
    action: '去查询',
  },
  project: {
    label: '工程项目与多单位',
    hint: '按项目参保的工伤保险费入口，单位以税局登录单位为准',
    action: '去查询',
  },
  transfer: {
    label: '数据导入导出',
    hint: '打开官方数据导入入口，模板从官方下载',
    action: '去办理',
  },
  refund: {
    label: '退费申请',
    hint: '多缴、误缴的退费申请，到账以国库退回为准',
    action: '去申请',
  },
  personal: {
    label: '个人灵活就业/居民缴费',
    hint: '需以个人身份登录电子税务局，单位登录态下无法办理',
    action: '去办理',
  },
}

const STATUS_COPY: Record<string, { label: string; tone: string }> = {
  pending: { label: '待执行', tone: 'text-muted-foreground' },
  running: { label: '执行中', tone: 'text-brand' },
  succeeded: { label: '已完成', tone: 'text-success' },
  failed: { label: '执行失败', tone: 'text-destructive' },
  needs_calibration: { label: '待校准', tone: 'text-warning' },
  session_missing: { label: '官方未登录', tone: 'text-warning' },
}

const FALLBACK_STATUS = { label: '待执行', tone: 'text-muted-foreground' }

interface StepLike {
  type: string
  url?: string
  selector?: string
  text?: string
  label?: string
  name?: string
  ms?: number
}

interface JobRow {
  id: string
  periodMonth: string
  jobType: JobType
  jobLabel: string
  status: string
  officialRef: string | null
  amount: string | null
  hasEvidence: boolean
  evidenceSha256: string | null
  message: string | null
  logLines: string[]
  attempts: number
  finishedAt: string | null
}

interface SessionState {
  available: boolean
  url: string | null
  title: string | null
  message: string
}

interface ScriptState {
  calibrated: boolean
  steps: StepLike[]
  note: string | null
  version: number
}

/** 把每一步翻成一句人话，界面里不出现英文字段名 */
function describeStep(step: StepLike, index: number): string {
  const nth = `第 ${index + 1} 步`
  switch (step.type) {
    case 'goto':
      return `${nth}：打开 ${step.url ?? '官方页面'}`
    case 'waitFor':
      return `${nth}：等待页面出现「${step.text ?? step.selector ?? ''}」`
    case 'click':
      return `${nth}：点击指定按钮`
    case 'clickText':
      return `${nth}：点击文字为「${step.text ?? ''}」的按钮`
    case 'type':
      return `${nth}：填写指定输入框`
    case 'typeByLabel':
      return `${nth}：在「${step.label ?? ''}」处填写内容`
    case 'extract':
      return `${nth}：读取页面上的「${step.name ?? ''}」`
    case 'assertText':
      return `${nth}：核对页面包含「${step.text ?? ''}」`
    case 'sleep':
      return `${nth}：等待 ${step.ms ?? 0} 毫秒`
    case 'fetchFile':
      return `${nth}：取回官方文件「${step.name ?? ''}」`
    default:
      return `${nth}：${step.type}`
  }
}

export function UnitOfficialCard({ period }: { period: string }) {
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyType, setBusyType] = React.useState<JobType | null>(null)
  const [openScript, setOpenScript] = React.useState<JobType | null>(null)
  const [script, setScript] = React.useState<ScriptState | null>(null)
  const [scriptLoading, setScriptLoading] = React.useState(false)
  const [confirmed, setConfirmed] = React.useState(false)
  const requestId = React.useRef(0)

  const load = React.useCallback(async () => {
    if (!period) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const [jobRes, sessionRes] = await Promise.all([
        api<{ period: string; jobs: JobRow[] }>(
          `/api/social-insurance/unit/official/jobs?period=${encodeURIComponent(period)}`,
        ),
        api<SessionState>('/api/social-insurance/unit/official/session'),
      ])
      if (id !== requestId.current) return
      setJobs(jobRes.jobs)
      setSession(sessionRes)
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

  const loadScript = async (jobType: JobType) => {
    setOpenScript(jobType)
    setConfirmed(false)
    setScript(null)
    setScriptLoading(true)
    try {
      const res = await api<{ jobType: string; script: ScriptState }>(
        `/api/social-insurance/unit/official/scripts/${jobType}`,
      )
      setScript(res.script)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '读取步骤脚本失败')
    } finally {
      setScriptLoading(false)
    }
  }

  const runJob = async (jobType: JobType) => {
    if (busyType) return
    setBusyType(jobType)
    try {
      await api('/api/social-insurance/unit/official/jobs', {
        method: 'POST',
        body: JSON.stringify({ periodMonth: period, jobType }),
      })
      const jobRes = await api<{ period: string; jobs: JobRow[] }>(
        `/api/social-insurance/unit/official/jobs?period=${encodeURIComponent(period)}`,
      )
      const target = jobRes.jobs.find((row) => row.jobType === jobType)
      if (!target) throw new Error('代办任务没有建立成功')
      const result = await api<{
        status: string
        officialRef: string | null
        hasEvidence: boolean
      }>(`/api/social-insurance/unit/official/jobs/${target.id}/run`, { method: 'POST' })
      toast.success(
        result.hasEvidence
          ? `「${JOB_COPY[jobType].label}」已完成，官方证明已存证`
          : `「${JOB_COPY[jobType].label}」已完成，官方编号：${result.officialRef ?? '—'}`,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '代办没有完成')
    } finally {
      setBusyType(null)
      await load()
    }
  }

  const markCalibrated = async () => {
    if (!openScript || !script) return
    if (!confirmed) {
      toast.error('请先勾选“已在官方页面完整走通”，再标记校准')
      return
    }
    try {
      await api(`/api/social-insurance/unit/official/scripts/${openScript}`, {
        method: 'PUT',
        body: JSON.stringify({ steps: script.steps, note: script.note }),
      })
      toast.success('步骤已标记为校准，之后可直接执行')
      setOpenScript(null)
      setScript(null)
      setConfirmed(false)
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存校准失败')
    }
  }

  const downloadEvidence = async (row: JobRow) => {
    try {
      const blob = await fetchRaw(`/api/social-insurance/unit/official/jobs/${row.id}/evidence`)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `社保-${row.periodMonth}-${JOB_COPY[row.jobType]?.label ?? '证明'}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.success('官方证明已下载')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '下载官方证明失败')
    }
  }

  const jobOf = (jobType: JobType) => jobs.find((row) => row.jobType === jobType) ?? null

  const otherJobRows: Array<{ jobType: JobType }> = OTHER_JOB_ORDER.map((jobType) => ({ jobType }))

  const otherJobColumns: Column<{ jobType: JobType }>[] = [
    {
      key: 'label',
      title: '事项',
      render: ({ jobType }) => (
        <>
          <span className="font-medium">{JOB_COPY[jobType].label}</span>
          <span className="ml-1 text-muted-foreground">· {JOB_COPY[jobType].hint}</span>
        </>
      ),
    },
    {
      key: 'status',
      title: '状态',
      render: ({ jobType }) => {
        const row = jobOf(jobType)
        const status = STATUS_COPY[row?.status ?? 'pending'] ?? FALLBACK_STATUS
        return <span className={status.tone}>{status.label}</span>
      },
    },
    {
      key: 'officialRef',
      title: '官方结果',
      render: ({ jobType }) => {
        const row = jobOf(jobType)
        return row?.officialRef ?? (row?.message ? row.message : '—')
      },
    },
    {
      key: 'actions',
      title: '操作',
      render: ({ jobType }) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void runJob(jobType)}
            disabled={busyType === jobType || !period}
          >
            {busyType === jobType ? '执行中…' : JOB_COPY[jobType].action}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void loadScript(jobType)}
            disabled={scriptLoading && openScript === jobType}
          >
            查看步骤
          </Button>
        </div>
      ),
    },
  ]

  const jobColumns: Column<JobRow>[] = [
    {
      key: 'jobType',
      title: '环节',
      render: (row) => JOB_COPY[row.jobType]?.label ?? row.jobLabel,
    },
    {
      key: 'status',
      title: '状态',
      render: (row) => (STATUS_COPY[row.status] ?? FALLBACK_STATUS).label,
    },
    { key: 'officialRef', title: '官方编号', render: (row) => row.officialRef ?? '—' },
    {
      key: 'amount',
      title: '金额',
      render: (row) => (row.amount ? `¥ ${Number(row.amount).toFixed(2)}` : '—'),
    },
    {
      key: 'finishedAt',
      title: '完成时间',
      render: (row) => (row.finishedAt ? new Date(row.finishedAt).toLocaleString('zh-CN') : '—'),
    },
    { key: 'message', title: '说明', render: (row) => row.message ?? '—' },
  ]

  return (
    <section className="mt-5 space-y-3 border-t border-stroke-subtle pt-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-title font-medium">官方渠道代办</h3>
          <p className="mt-1 text-label text-muted-foreground">
            在本机已登录的电子税务局页面上，由系统代替提交申报、触发三方协议扣款、取回官方证明原件。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-stroke-danger/30 bg-destructive/10 p-2 text-label text-destructive">
          读取失败：{error}
        </div>
      )}

      <div
        className={`flex flex-wrap items-center gap-2 rounded-md border border-stroke-default p-2.5 text-label ${
          session?.available
            ? 'border-stroke-success/30 bg-success/10 text-success'
            : 'border-stroke-warning/30 bg-warning/10 text-warning'
        }`}
      >
        {session?.available ? (
          <ShieldCheck className="h-3.5 w-3.5" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5" />
        )}
        <span className="font-medium">
          {session?.available ? '已连接电子税务局' : '尚未检测到已登录的电子税务局'}
        </span>
        <span className="text-muted-foreground">
          {session?.available
            ? session.url
            : (session?.message ?? '先在右侧工作区打开电子税务局并登录，再回来执行代办。')}
        </span>
      </div>

      <div className="grid gap-2 md:grid-cols-3">
        {JOB_ORDER.map((jobType) => {
          const row = jobOf(jobType)
          const status = STATUS_COPY[row?.status ?? 'pending'] ?? FALLBACK_STATUS
          return (
            <div key={jobType} className="rounded-md border border-stroke-subtle p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-title font-medium">{JOB_COPY[jobType].label}</p>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {JOB_COPY[jobType].hint}
                  </p>
                </div>
                <span className={`shrink-0 text-label font-medium ${status.tone}`}>
                  {status.label}
                </span>
              </div>

              {row?.message && (
                <p className="mt-2 rounded border border-stroke-warning/30 bg-warning/10 p-1.5 text-label text-warning">
                  {row.message}
                </p>
              )}

              {(row?.officialRef || row?.amount) && (
                <p className="mt-2 text-label text-muted-foreground">
                  官方编号：{row?.officialRef ?? '—'}
                  {row?.amount ? ` · 金额 ¥ ${Number(row.amount).toFixed(2)}` : ''}
                </p>
              )}
              {row?.evidenceSha256 && (
                <p className="mt-1 break-all text-label text-muted-foreground">
                  证明指纹：{row.evidenceSha256.slice(0, 24)}…
                </p>
              )}

              <div className="mt-2 flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  onClick={() => void runJob(jobType)}
                  disabled={busyType === jobType || !period}
                >
                  <Play className="mr-1 h-3.5 w-3.5" />
                  {busyType === jobType ? '执行中…' : JOB_COPY[jobType].action}
                </Button>
                {row?.hasEvidence && (
                  <Button size="sm" variant="outline" onClick={() => void downloadEvidence(row)}>
                    <Download className="mr-1 h-3.5 w-3.5" />
                    下载证明
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void loadScript(jobType)}
                  disabled={scriptLoading && openScript === jobType}
                >
                  查看步骤
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="space-y-2 rounded-md border border-stroke-subtle p-3">
        <div>
          <p className="text-title font-medium">其他官方事项</p>
          <p className="mt-0.5 text-label text-muted-foreground">
            工资申报、人员增减与变更、查询统计、协议、工程项目、导入导出、退费与个人业务，同样走官方页面执行；查询类只读不办。
          </p>
        </div>
        <DataTable<{ jobType: JobType }>
          columns={otherJobColumns}
          data={otherJobRows}
          rowKey={(row) => row.jobType}
        />
      </div>

      {openScript && (
        <div className="space-y-2 rounded-md border border-stroke-subtle p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-title font-medium">
              {JOB_COPY[openScript].label} · 执行步骤
              {script?.calibrated ? (
                <span className="ml-2 text-label text-success">已校准</span>
              ) : (
                <span className="ml-2 text-label text-warning">未校准，执行会被拦截</span>
              )}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setOpenScript(null)}>
              收起
            </Button>
          </div>

          {scriptLoading ? (
            <p className="text-label text-muted-foreground">正在读取步骤…</p>
          ) : script ? (
            <>
              {script.note && <p className="text-label text-muted-foreground">{script.note}</p>}
              <ol className="space-y-1 text-label text-muted-foreground">
                {script.steps.map((step, index) => (
                  <li key={index}>{describeStep(step, index)}</li>
                ))}
              </ol>
              {!script.calibrated && (
                <label className="flex items-start gap-2 text-label">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                  />
                  <span>
                    我已在电子税务局按这份步骤完整走通一遍，确认每一步的按钮文字和字段名称都对得上。
                  </span>
                </label>
              )}
              {!script.calibrated && (
                <Button size="sm" onClick={() => void markCalibrated()} disabled={!confirmed}>
                  标记为已校准
                </Button>
              )}
            </>
          ) : (
            <Empty text="步骤脚本读取失败。" />
          )}
        </div>
      )}

      {jobs.length > 0 && (
        <DataTable<JobRow> columns={jobColumns} data={jobs} rowKey={(row) => row.id} />
      )}

      <p className="text-label text-muted-foreground">
        缴款走企业已签的三方协议，钱从企业账户扣；证明只下载官方原件，系统不生成、不改写任何凭证。
      </p>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
