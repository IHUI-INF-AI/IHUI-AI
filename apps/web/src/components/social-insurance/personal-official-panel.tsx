// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { AlertTriangle, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react'

import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { openEmbeddedBrowser } from '@/lib/tauri-bridge'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, btnGhost, field } from '../../../app/(main)/admin/hr-lifecycle/ui'
import {
  describeStep,
  FALLBACK_STATUS,
  STATUS_COPY,
  type JobRow,
  type ScriptState,
  type SessionState,
} from './unit-official-panel'

const OFFICIAL = '/api/social-insurance/unit/official'

export interface PersonalProfile {
  id: string
  insuredName: string
  insuredType: string
  regionName: string
  pensionStatus: string
  medicalStatus: string
  insuredIdCard?: string | null
  insuredPhone?: string | null
}

const PORTALS: Record<
  'hrss' | 'medical',
  { key: 'hrss' | 'medical'; label: string; url: string; hint: string }
> = {
  hrss: {
    key: 'hrss',
    label: '吉林省社会保险公共服务平台（个人网厅）',
    url: 'https://ggfw.jlsi.jl.gov.cn/',
    hint: '用“吉事办”扫码登录，办理“个体人员停保登记”（灵活就业养老保险停保）。',
  },
  medical: {
    key: 'medical',
    label: '吉林省医疗保障信息平台网上服务大厅（个人网厅）',
    url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin',
    hint: '用“国家医保服务平台”APP 扫码登录，办理“灵活就业人员暂停缴费”或“城乡居民停保登记”。',
  },
}

const REASONS = ['找到工作单位转职工参保', '个人原因自愿停保', '户籍或常住地变更', '其他']

interface StopItem {
  jobType: string
  label: string
  action: string
  hint: string
  channel: 'hrss' | 'medical'
  statusField: 'pensionStatus' | 'medicalStatus'
}

function todayLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function statusText(value: string | undefined): string {
  if (value === 'active') return '在缴'
  if (value === 'suspended') return '已暂停'
  return '未参保'
}

function itemsForProfile(profile: PersonalProfile | null): StopItem[] {
  if (!profile) return []
  if (profile.insuredType === 'flexible') {
    return [
      {
        jobType: 'flexible_hrss_stop',
        label: '灵活就业养老保险停保',
        action: '办理养老停保',
        hint: '人社个人网厅“个体人员停保登记”：确认本人信息 → 选择停保原因和停保日期 → 提交。',
        channel: 'hrss',
        statusField: 'pensionStatus',
      },
      {
        jobType: 'flexible_medical_stop',
        label: '灵活就业医疗保险停保',
        action: '办理医保停保',
        hint: '医保个人网厅“灵活就业人员暂停缴费”：勾选参保信息提交申请；有欠费时需先按官方流程处理。',
        channel: 'medical',
        statusField: 'medicalStatus',
      },
    ]
  }
  if (profile.insuredType === 'resident') {
    return [
      {
        jobType: 'resident_medical_stop',
        label: '城乡居民医疗保险停保',
        action: '办理居民医保停保',
        hint: '医保个人网厅“城乡居民停保登记”：核对信息并按页面提示上传材料后提交。',
        channel: 'medical',
        statusField: 'medicalStatus',
      },
    ]
  }
  return []
}

export function PersonalOfficialPanel({
  profile,
  period,
  onChanged,
}: {
  profile: PersonalProfile | null
  period: string
  onChanged?: () => Promise<void>
}) {
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [stopReason, setStopReason] = React.useState(REASONS[0])
  const [stopDate, setStopDate] = React.useState(todayLocal)
  const [scriptFor, setScriptFor] = React.useState<string | null>(null)
  const [scriptLabel, setScriptLabel] = React.useState('')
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
          `${OFFICIAL}/jobs?period=${encodeURIComponent(period)}&scope=personal`,
        ),
        api<SessionState>(`${OFFICIAL}/session`),
      ])
      if (id !== requestId.current) return
      setJobs(jobRes.jobs)
      setSession(sessionRes)
    } catch (err) {
      if (id !== requestId.current) return
      setError(err instanceof Error ? err.message : '读取官方停保代办状态失败')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void load()
  }, [load])

  const openPortal = async (portal: (typeof PORTALS)['hrss']) => {
    const err = await openEmbeddedBrowser(portal.url, portal.label)
    if (err) toast.error(`打开内置浏览器失败：${err}`)
  }

  const stopItems = React.useMemo(() => itemsForProfile(profile), [profile])

  const createAndRunStop = async (jobType: string) => {
    if (busyKey) return
    if (!profile) {
      toast.error('请先在上方保存参保档案')
      return
    }
    if (!profile.insuredIdCard?.trim()) {
      toast.error('参保档案缺少身份证号，请先在上方补全并保存')
      return
    }
    if (!stopDate) {
      toast.error('请选择停保日期')
      return
    }
    const item = stopItems.find((entry) => entry.jobType === jobType)
    setBusyKey(`${jobType}:${profile.id}`)
    try {
      const created = await api<{ job: JobRow }>(`${OFFICIAL}/jobs`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: period,
          jobType,
          profileId: profile.id,
          stopReason,
          stopDate,
        }),
      })
      const result = await api<{ status: string; officialRef: string | null }>(
        `${OFFICIAL}/jobs/${created.job.id}/run`,
        { method: 'POST' },
      )
      toast.success(
        `「${item?.label ?? '停保'}」已完成，官方编号：${result.officialRef ?? '—'}`,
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
      const result = await api<{ status: string; officialRef: string | null }>(
        `${OFFICIAL}/jobs/${job.id}/run`,
        { method: 'POST' },
      )
      toast.success(
        `「${job.jobLabel}」已完成${result.officialRef ? `，官方编号：${result.officialRef}` : ''}`,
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

  const loadScript = async (jobType: string, label: string) => {
    setScriptFor(jobType)
    setScriptLabel(label)
    setConfirmed(false)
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
      setConfirmed(false)
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存校准失败')
    }
  }

  const columns: Column<JobRow>[] = [
    { key: 'jobLabel', title: '事项', render: (row) => row.jobLabel },
    {
      key: 'status',
      title: '状态',
      render: (row) => {
        const state = STATUS_COPY[row.status] ?? FALLBACK_STATUS
        return <span className={state.tone}>{state.label}</span>
      },
    },
    { key: 'stopDate', title: '停保日期', render: (row) => row.stopDate ?? '—' },
    { key: 'officialRef', title: '官方编号', render: (row) => row.officialRef ?? '—' },
    { key: 'message', title: '说明', render: (row) => row.message ?? '—' },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={busyKey !== null || row.status === 'running' || !period}
            onClick={() => void runExisting(row)}
          >
            {busyKey === row.id ? '执行中…' : '执行'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void loadScript(row.jobType, row.jobLabel)}
            disabled={scriptLoading && scriptFor === row.jobType}
          >
            查看步骤
          </Button>
        </div>
      ),
    },
  ]

  const channels = session?.channels ?? null

  return (
    <Card
      title="官方停保代办"
      actions={
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-label text-muted-foreground">
          按上方参保档案的参保身份办理：灵活就业可分别停养老保险和医疗保险，城乡居民可停居民医保。在右侧工作区内置浏览器已登录的官方个人网厅里执行；步骤未经校准不会执行，防止点错按钮。
        </p>

        {error ? (
          <div className="rounded-md bg-destructive/10 p-2 text-label text-destructive">
            读取失败：{error}
          </div>
        ) : null}

        <div className="grid gap-2 md:grid-cols-2">
          {(Object.keys(PORTALS) as Array<keyof typeof PORTALS>).map((key) => {
            const portal = PORTALS[key]
            const state = channels?.[portal.key]
            const available = state?.available ?? false
            return (
              <div
                key={portal.key}
                className={`rounded-md p-2.5 text-label ${available ? 'bg-success/10' : 'bg-warning/10'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                  <span className="flex items-center gap-1.5">
                    {available ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                    )}
                    {portal.label}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => void openPortal(portal)}>
                    <ExternalLink className="mr-1 h-3.5 w-3.5" />
                    打开网厅
                  </Button>
                </div>
                <p className="mt-1 text-muted-foreground">{portal.hint}</p>
                <p className="mt-1 break-all text-muted-foreground">
                  {available
                    ? `已登录：${state?.url ?? ''}`
                    : (state?.message ?? '正在检查登录状态…')}
                </p>
              </div>
            )
          })}
        </div>

        {!profile ? (
          <p className="text-label text-warning">
            先在上方保存参保档案（参保类型选灵活就业或城乡居民），保存后这里会出现对应的官方停保事项。
          </p>
        ) : profile.insuredType === 'unit' ? (
          <p className="text-label text-warning">
            当前个人档案的参保类型是单位职工，请到「单位业务台」的「官方代办」页签办理单位职工停保。
          </p>
        ) : (
          <div className="rounded-md border border-line-container p-3">
            <p className="text-title font-medium">停保办理</p>
            {!profile.insuredIdCard?.trim() ? (
              <p className="mt-1 text-label text-warning">
                参保档案缺少身份证号，请先在上方「参保档案」补全身份证号并保存，再办理官方停保。
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-label">
                停保原因
                <NativeSelect
                  className={`${field} mt-1 h-8`}
                  value={stopReason}
                  onChange={(e) => setStopReason(e.target.value)}
                >
                  {REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="text-label">
                停保日期
                <Input
                  type="date"
                  className={`${field} mt-1 h-8 w-auto`}
                  value={stopDate}
                  onChange={(e) => setStopDate(e.target.value)}
                />
              </label>
              {stopItems.map((item) => {
                const currentStatus = profile[item.statusField]
                const active = currentStatus === 'active'
                return (
                  <Button
                    key={item.jobType}
                    size="sm"
                    variant={item.channel === 'hrss' ? 'default' : 'outline'}
                    disabled={
                      busyKey !== null ||
                      !period ||
                      !profile.insuredIdCard?.trim() ||
                      !active
                    }
                    onClick={() => void createAndRunStop(item.jobType)}
                  >
                    {busyKey === `${item.jobType}:${profile.id}`
                      ? '办理中…'
                      : active
                        ? item.action
                        : `${item.label}（${statusText(currentStatus)}）`}
                  </Button>
                )
              })}
            </div>
            <ul className="mt-2 list-disc pl-5 text-label text-muted-foreground">
              {stopItems.map((item) => (
                <li key={item.jobType}>
                  {item.label}：{item.hint}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-label text-muted-foreground">
              当前参保状态：养老 {statusText(profile.pensionStatus)}，医疗 {statusText(profile.medicalStatus)}。
              停保成功后，个人台账的对应状态会自动改为“已暂停”。
            </p>
          </div>
        )}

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
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-label">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      我已在官方页面按这份步骤完整走通并核对
                    </label>
                    <Button size="sm" onClick={() => void markCalibrated()} disabled={!confirmed}>
                      标记为已校准
                    </Button>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        {profile && profile.insuredType !== 'unit' ? (
          <div>
            <p className="mb-2 text-title font-medium">代办记录（账期 {period}）</p>
            <DataTable<JobRow>
              columns={columns}
              data={jobs}
              rowKey={(row) => row.id}
              emptyState="本期还没有个人停保代办任务。"
            />
          </div>
        ) : null}
      </div>
    </Card>
  )
}