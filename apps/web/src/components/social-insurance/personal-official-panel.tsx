// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Download, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react'

import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { apiOrThrow as api, fetchApi, fetchRaw } from '@/lib/api'
import { localDayKey } from '@/lib/date-utils'
import { downloadBlob } from '@/lib/download'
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
import {
  arePortalChannelsLoggedIn,
  isPreCommitLoginFailure,
  neededPortalChannels,
  type OfficialPortalKey,
} from './official-login-resume'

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

interface StopMetaItem {
  jobType: string
  label: string
  channel: 'tax' | 'hrss' | 'medical'
  channelLabel: string
  options: string[]
  defaultReason: string
  defaultNote?: string
  noteDefaults?: Record<string, string>
  reasonRequired: boolean
  noteHint: string
  maxMaterials: number
}

interface StopItem {
  jobType: string
  label: string
  action: string
  hint: string
  channel: 'hrss' | 'medical'
  statusField: 'pensionStatus' | 'medicalStatus'
}

interface StopBatchResponse {
  periodMonth: string
  subjectName: string | null
  status: 'succeeded' | 'partial' | 'failed'
  succeededCount: number
  failedCount: number
  results: {
    jobId: string | null
    jobType: string
    jobLabel: string
    status: string
    message: string | null
    officialRef: string | null
    hasEvidence: boolean
    resultSummary?: string | null
  }[]
}

interface RunResult {
  status: string
  officialRef: string | null
  hasEvidence?: boolean
  resultSummary?: string | null
}

const MATERIAL_EXT = ['pdf', 'png', 'jpg', 'jpeg']

function todayLocal(): string {
  return localDayKey(new Date()) ?? ''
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
        hint: '人社个人网厅“个体人员停保登记”：核对本人信息 → 选择停保原因和停保日期 → 保存。',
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
        hint: '医保个人网厅“城乡居民停保登记”：选择暂停原因、填写备注、上传参保材料后提交。',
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
  onOfficialSessionLoggedIn,
}: {
  profile: PersonalProfile | null
  period: string
  onChanged?: () => Promise<void>
  onOfficialSessionLoggedIn?: () => void | Promise<void>
}) {
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [meta, setMeta] = React.useState<StopMetaItem[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [stopDate, setStopDate] = React.useState(todayLocal)
  const [reasons, setReasons] = React.useState<Record<string, string>>({})
  const [notes, setNotes] = React.useState<Record<string, string>>({})
  const [materials, setMaterials] = React.useState<File[]>([])
  const [fileInputKey, setFileInputKey] = React.useState(0)
  const [scriptFor, setScriptFor] = React.useState<string | null>(null)
  const [scriptLabel, setScriptLabel] = React.useState('')
  const [scriptJobId, setScriptJobId] = React.useState<string | null>(null)
  const [script, setScript] = React.useState<ScriptState | null>(null)
  const [scriptLoading, setScriptLoading] = React.useState(false)
  const [confirmed, setConfirmed] = React.useState(false)
  const [preflightLines, setPreflightLines] = React.useState<string[]>([])
  const requestId = React.useRef(0)
  const jobsRef = React.useRef<JobRow[]>([])

  const load = React.useCallback(async () => {
    if (!period) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const [jobRes, sessionRes, metaRes] = await Promise.all([
        api<{ period: string; jobs: JobRow[] }>(
          `${OFFICIAL}/jobs?period=${encodeURIComponent(period)}&scope=personal`,
        ),
        api<SessionState>(`${OFFICIAL}/session`),
        api<{ items: StopMetaItem[] }>(`${OFFICIAL}/stop-options`),
      ])
      if (id !== requestId.current) return
      jobsRef.current = jobRes.jobs
      setJobs(jobRes.jobs)
      setSession(sessionRes)
      setMeta(metaRes.items)
      setReasons((prev) => {
        const next = { ...prev }
        for (const item of metaRes.items) {
          if (!next[item.jobType]) next[item.jobType] = item.defaultReason || item.options[0] || ''
        }
        return next
      })
      setNotes((prev) => {
        const next = { ...prev }
        for (const item of metaRes.items) {
          if (!next[item.jobType]?.trim() && item.defaultNote) next[item.jobType] = item.defaultNote
        }
        return next
      })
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

  const sessionPollingRef = React.useRef(false)
  const openedPortalsRef = React.useRef<Record<string, boolean>>({})
  const lastSyncedSignatureRef = React.useRef('')
  const pendingResumeRef = React.useRef<{
    channels: OfficialPortalKey[]
    action: () => Promise<void>
  } | null>(null)
  const resumeRunningRef = React.useRef(false)

  const refreshSession = React.useCallback(async () => {
    try {
      const res = await api<SessionState>(`${OFFICIAL}/session`)
      setSession(res)
      return res
    } catch {
      return null
    }
  }, [])

  // 登录状态自动轮询：登录成功后无需手动刷新，页面自行感知并同步参保信息。
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || sessionPollingRef.current) return
      if (session?.channels?.hrss?.loggedIn && session?.channels?.medical?.loggedIn) return
      sessionPollingRef.current = true
      void refreshSession().finally(() => {
        sessionPollingRef.current = false
      })
    }, 8000)
    return () => window.clearInterval(timer)
  }, [refreshSession, session?.channels?.hrss?.loggedIn, session?.channels?.medical?.loggedIn])

  // 等待扫码续办时加快检测频率，登录成功后立刻自动继续原办理动作。
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (!pendingResumeRef.current) return
      if (document.visibilityState !== 'visible' || sessionPollingRef.current) return
      sessionPollingRef.current = true
      void refreshSession().finally(() => {
        sessionPollingRef.current = false
      })
    }, 2500)
    return () => window.clearInterval(timer)
  }, [refreshSession])

  // 首次进入且还没有官方网厅页面时，自动打开对应个人网厅，用户只需扫码登录。
  React.useEffect(() => {
    if (!profile || profile.insuredType === 'unit' || !session?.channels) return
    const needed: Array<keyof typeof PORTALS> =
      profile.insuredType === 'resident' ? ['medical'] : ['hrss', 'medical']
    for (const key of needed) {
      if (session.channels[key]?.available || openedPortalsRef.current[key]) continue
      openedPortalsRef.current[key] = true
      try {
        const storageKey = `ihui:social-insurance:auto-open:${key}`
        if (window.sessionStorage.getItem(storageKey)) continue
        window.sessionStorage.setItem(storageKey, '1')
      } catch {
        continue
      }
      void openEmbeddedBrowser(PORTALS[key].url, PORTALS[key].label).catch(() => undefined)
    }
  }, [profile, session])

  const officialLoginSignature = React.useMemo(() => {
    if (!profile || profile.insuredType === 'unit') return ''
    const keys: Array<keyof typeof PORTALS> =
      profile.insuredType === 'resident' ? ['medical'] : ['hrss', 'medical']
    return keys.filter((key) => session?.channels?.[key]?.loggedIn === true).join('+')
  }, [profile, session])

  const openPortal = async (portal: (typeof PORTALS)['hrss']) => {
    const err = await openEmbeddedBrowser(portal.url, portal.label)
    if (err) toast.error(`打开内置浏览器失败：${err}`)
  }

  // 登录失效时自动打开网厅并等待扫码；登录成功后只自动继续一次，不循环重试。
  const queueLoginResume = React.useCallback(
    async (channels: readonly string[], action: () => Promise<void>) => {
      const needed = neededPortalChannels(channels)
      if (needed.length === 0) return false
      pendingResumeRef.current = { channels: needed, action }
      let openFailed = false
      for (const key of needed) {
        try {
          const err = await openEmbeddedBrowser(PORTALS[key].url, PORTALS[key].label)
          if (err) openFailed = true
        } catch {
          openFailed = true
        }
      }
      if (openFailed) {
        toast.error('自动打开官方网厅失败，请手动点“打开网厅”并登录，登录成功后会自动继续办理')
      } else {
        toast.info('已自动打开官方网厅，请在右侧扫码登录，登录成功后会自动继续办理')
      }
      return true
    },
    [],
  )

  const ensurePortalLogin = React.useCallback(
    async (channels: readonly string[], action: () => Promise<void>) => {
      const needed = neededPortalChannels(channels)
      if (needed.length === 0) return true
      const fresh = await refreshSession()
      if (!fresh) {
        toast.error('读取官方网厅登录状态失败，请稍后重试')
        return false
      }
      if (arePortalChannelsLoggedIn(fresh, needed)) return true
      return queueLoginResume(needed, action)
    },
    [queueLoginResume, refreshSession],
  )

  React.useEffect(() => {
    const pending = pendingResumeRef.current
    if (!pending || resumeRunningRef.current || busyKey) return
    if (!arePortalChannelsLoggedIn(session, pending.channels)) return
    pendingResumeRef.current = null
    resumeRunningRef.current = true
    void pending
      .action()
      .catch(() => undefined)
      .finally(() => {
        resumeRunningRef.current = false
      })
  }, [session, busyKey])

  const stopItems = React.useMemo(() => itemsForProfile(profile), [profile])
  const metaByType = React.useMemo(
    () =>
      Object.fromEntries(meta.map((item) => [item.jobType, item])) as Record<string, StopMetaItem>,
    [meta],
  )
  const activeStopItems = React.useMemo(
    () => (profile ? stopItems.filter((item) => profile[item.statusField] === 'active') : []),
    [profile, stopItems],
  )

  const uploadMaterials = async (jobId: string, files: File[]) => {
    for (const file of files) {
      const formData = new FormData()
      formData.append('file', file, file.name)
      const res = await fetchApi<{ material: { name: string } }>(
        `${OFFICIAL}/jobs/${jobId}/material`,
        { method: 'POST', body: formData, timeoutMs: 60_000 },
      )
      if (!res.success) throw new Error(res.error ?? `材料上传失败：${file.name}`)
    }
  }

  const ensureJob = async (
    jobType: string,
    files: File[],
  ): Promise<{ job: JobRow; reason: string }> => {
    if (!profile) throw new Error('请先在上方保存参保档案')
    if (!period) throw new Error('请先选择账期')
    const itemMeta = metaByType[jobType]
    const reason = reasons[jobType] ?? itemMeta?.defaultReason ?? ''
    if (itemMeta?.reasonRequired && !reason.trim()) {
      throw new Error(`请选择「${itemMeta.label}」的停保原因`)
    }
    const created = await api<{ job: JobRow }>(`${OFFICIAL}/jobs`, {
      method: 'POST',
      body: JSON.stringify({
        periodMonth: period,
        jobType,
        profileId: profile.id,
        stopReason: reason.trim() || undefined,
        stopNote: notes[jobType]?.trim() || undefined,
        stopDate,
      }),
    })
    if (files.length > 0 && !(created.job.materials?.length ?? 0)) {
      await uploadMaterials(created.job.id, files)
    }
    return { job: created.job, reason }
  }

  // 首次执行的步骤脚本自动在官方页面预检(只走到提交前一步),通过后自动标记校准再正式提交。
  const ensureCalibrated = async (jobType: string, label: string, jobId: string) => {
    const res = await api<{ script: ScriptState }>(`${OFFICIAL}/scripts/${jobType}`)
    if (res.script.calibrated) return
    await api<{ ok: boolean; logLines: string[] }>(`${OFFICIAL}/jobs/${jobId}/preflight`, {
      method: 'POST',
    })
    await api(`${OFFICIAL}/scripts/${jobType}`, {
      method: 'PUT',
      body: JSON.stringify({ steps: res.script.steps, note: res.script.note }),
    })
    toast.success(`「${label}」步骤已自动预检校准，正在正式办理`)
  }

  const createAndRunStop = async (jobType: string, options: { autoResumed?: boolean } = {}) => {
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
    if (!item) {
      toast.error('未找到对应的停保事项，请刷新页面后重试')
      return
    }
    const channel = item.channel
    if (!options.autoResumed) {
      const ready = await ensurePortalLogin([channel], () =>
        createAndRunStop(jobType, { autoResumed: true }),
      )
      if (!ready) return
    }
    const fileList = [...materials]
    setBusyKey(`${jobType}:${profile.id}`)
    try {
      const { job } = await ensureJob(jobType, fileList)
      if (fileList.length > 0) {
        setMaterials([])
        setFileInputKey((key) => key + 1)
      }
      await ensureCalibrated(jobType, item.label ?? '停保', job.id)
      const result = await api<RunResult>(`${OFFICIAL}/jobs/${job.id}/run`, { method: 'POST' })
      toast.success(
        `「${item.label ?? '停保'}」已完成${result.officialRef ? `，官方编号：${result.officialRef}` : ''}${result.hasEvidence ? '，官方页面已留痕' : ''}`,
      )
      await load()
      await onChanged?.()
    } catch (err) {
      if (!options.autoResumed && isPreCommitLoginFailure(err)) {
        const queued = await queueLoginResume([channel], () =>
          createAndRunStop(jobType, { autoResumed: true }),
        )
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      toast.error(err instanceof Error ? err.message : '停保没有完成')
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const runAllStops = async (options: { autoResumed?: boolean } = {}) => {
    if (busyKey || !profile) return
    if (!profile.insuredIdCard?.trim()) {
      toast.error('参保档案缺少身份证号，请先在上方补全并保存')
      return
    }
    if (!stopDate) {
      toast.error('请选择停保日期')
      return
    }
    if (!activeStopItems.length) {
      toast.error('当前没有在缴险种需要停保')
      return
    }
    const fileList = [...materials]
    for (const item of activeStopItems) {
      const itemMeta = metaByType[item.jobType]
      if (itemMeta?.reasonRequired && !(reasons[item.jobType] ?? '').trim()) {
        toast.error(`请选择「${itemMeta.label}」的停保原因`)
        return
      }
    }
    const channels = neededPortalChannels(activeStopItems.map((item) => item.channel))
    if (!options.autoResumed && channels.length > 0) {
      const ready = await ensurePortalLogin(channels, () => runAllStops({ autoResumed: true }))
      if (!ready) return
    }
    const items = activeStopItems.map((item) => ({
      jobType: item.jobType,
      stopReason:
        (reasons[item.jobType] ?? metaByType[item.jobType]?.defaultReason ?? '').trim() ||
        undefined,
      stopNote: notes[item.jobType]?.trim() || undefined,
    }))
    setBusyKey(`all:${profile.id}`)
    try {
      // 未校准的步骤先自动预检(停在提交前,不发送申请),校准后再交给批处理正式执行。
      // 参保材料由后端按实名参保档案自动生成;用户在页面选了材料则优先挂载用户材料。
      for (const item of activeStopItems) {
        const itemMeta = metaByType[item.jobType]
        if (itemMeta?.reasonRequired && !(reasons[item.jobType] ?? '').trim()) {
          throw new Error(`请选择「${itemMeta.label}」的停保原因`)
        }
        let job = jobs.find(
          (entry) => entry.jobType === item.jobType && entry.status !== 'succeeded',
        )
        const wantsMaterials = (itemMeta?.maxMaterials ?? 0) > 0
        if (!job || (wantsMaterials && fileList.length > 0 && !(job.materials?.length ?? 0))) {
          const made = await ensureJob(item.jobType, wantsMaterials ? fileList : [])
          job = made.job
        }
        if (job) await ensureCalibrated(item.jobType, item.label, job.id)
      }
      if (fileList.length > 0) {
        setMaterials([])
        setFileInputKey((key) => key + 1)
      }
      const res = await api<StopBatchResponse>(`${OFFICIAL}/stops/run-all`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: period,
          profileId: profile.id,
          stopDate,
          items,
        }),
      })
      const lines = res.results
        .map((entry) => {
          const copy = STATUS_COPY[entry.status] ?? FALLBACK_STATUS
          return `${entry.jobLabel}：${copy.label}${entry.message ? `（${entry.message}）` : ''}`
        })
        .join('；')
      const failed = res.results.filter((entry) => entry.status !== 'succeeded')
      if (
        !options.autoResumed &&
        res.succeededCount === 0 &&
        failed.length > 0 &&
        failed.every(
          (entry) => entry.status === 'session_missing' || isPreCommitLoginFailure(entry.message),
        )
      ) {
        const queued = await queueLoginResume(channels, () => runAllStops({ autoResumed: true }))
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      if (res.status === 'succeeded') toast.success(`全部停保已完成：${lines}`)
      else toast.error(`停保结果：${lines}`)
      await load()
      await onChanged?.()
    } catch (err) {
      if (!options.autoResumed && channels.length > 0 && isPreCommitLoginFailure(err)) {
        const queued = await queueLoginResume(channels, () => runAllStops({ autoResumed: true }))
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      toast.error(err instanceof Error ? err.message : '一键停保没有完成')
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const runExisting = async (
    job: JobRow,
    options: { autoResumed?: boolean; materialsReady?: boolean } = {},
  ) => {
    if (busyKey) return
    const channels = neededPortalChannels([job.channel])
    if (!options.autoResumed && channels.length > 0) {
      const ready = await ensurePortalLogin(channels, () => runExisting(job, { autoResumed: true }))
      if (!ready) return
    }
    setBusyKey(job.id)
    let uploadedHere = false
    try {
      const fileList = [...materials]
      if (!options.materialsReady && fileList.length > 0 && !(job.materials?.length ?? 0)) {
        await uploadMaterials(job.id, fileList)
        uploadedHere = true
        setMaterials([])
        setFileInputKey((key) => key + 1)
      }
      await ensureCalibrated(job.jobType, job.jobLabel, job.id)
      const result = await api<RunResult>(`${OFFICIAL}/jobs/${job.id}/run`, { method: 'POST' })
      toast.success(
        `「${job.jobLabel}」已完成${result.officialRef ? `，官方编号：${result.officialRef}` : ''}${result.hasEvidence ? '，官方页面已留痕' : ''}`,
      )
      await load()
      await onChanged?.()
    } catch (err) {
      if (!options.autoResumed && channels.length > 0 && isPreCommitLoginFailure(err)) {
        const queued = await queueLoginResume(channels, () =>
          runExisting(job, {
            autoResumed: true,
            materialsReady: uploadedHere || (job.materials?.length ?? 0) > 0,
          }),
        )
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      toast.error(err instanceof Error ? err.message : '代办没有完成')
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const refreshJobResult = async (job: JobRow, silent = false) => {
    if (busyKey) return
    setBusyKey(`refresh:${job.id}`)
    try {
      const res = await api<{
        state: 'approved' | 'pending' | 'rejected' | 'unknown'
        statusText: string | null
        reason: string | null
        message: string | null
        evidenceUpdated: boolean
        job: JobRow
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
        if (!silent) toast.info(`「${job.jobLabel}」官方还在办理中：${res.statusText ?? '审核中'}`)
      } else if (!silent) {
        toast.info(res.message || '官方网厅暂未查到该办件的审核结果')
      }
      await load()
      await onChanged?.()
    } catch (err) {
      if (!silent) toast.error(err instanceof Error ? err.message : '回查办理结果失败')
    } finally {
      setBusyKey(null)
    }
  }

  // 登录官方网厅后自动串行执行:同步参保信息/缴费欠费 → 逐个回查已提交办件的审核结果。
  React.useEffect(() => {
    if (!officialLoginSignature || officialLoginSignature === lastSyncedSignatureRef.current) return
    lastSyncedSignatureRef.current = officialLoginSignature
    void (async () => {
      try {
        await onOfficialSessionLoggedIn?.()
      } catch {
        // 参保信息同步失败不影响后续独立回查
      }
      const candidates = jobsRef.current.filter(
        (job) => job.status === 'succeeded' || job.status === 'failed',
      )
      for (const job of candidates) {
        await refreshJobResult(job, true)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [officialLoginSignature, onOfficialSessionLoggedIn])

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
    {
      key: 'stopReason',
      title: '原因 / 备注',
      render: (row) => [row.stopReason, row.stopNote].filter(Boolean).join('；') || '—',
    },
    { key: 'stopDate', title: '停保日期', render: (row) => row.stopDate ?? '—' },
    { key: 'officialRef', title: '官方编号', render: (row) => row.officialRef ?? '—' },
    {
      key: 'message',
      title: '结果',
      render: (row) => row.message ?? row.resultSummary ?? '—',
    },
    {
      key: 'evidence',
      title: '官方凭据',
      render: (row) =>
        row.hasEvidence ? (
          <Button size="sm" variant="outline" onClick={() => void downloadEvidence(row)}>
            <Download className="mr-1 h-3.5 w-3.5" />
            下载凭据
          </Button>
        ) : (
          '—'
        ),
    },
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
        </div>
      ),
    },
  ]

  const scriptJob = scriptJobId ? jobs.find((job) => job.id === scriptJobId) : null
  const channels = session?.channels ?? null
  const selectedMaterials = materials.map((f) => f.name).join('、')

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
          按上方参保档案的参保身份办理：灵活就业分别停养老保险、医疗保险；城乡居民停居民医保。页面会自动打开对应官方个人网厅并每
          8
          秒检测登录状态，登录会话自动加密保存、下次自动恢复，官方数据接口自动识别归档；扫码登录后自动读取官方参保信息、缴费与欠费记录并更新档案和月度台账；已提交的停保办件会自动回查官方审核结果，审核通过补抓结果页留痕、被退回写明原因并恢复台账在缴状态。未登录或登录失效时点办理会自动打开网厅，扫码登录成功后自动继续办理。登录后在右侧工作区已登录的官方个人网厅里自动执行，支持官方原因选项、备注、材料上传、一键办理全部与预检校准（预检只走到提交前一步，不发送申请）。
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
            const loggedIn = state?.loggedIn === true
            const loginPage = available && state?.loggedIn === false
            const tone = loggedIn
              ? 'bg-success/10'
              : loginPage || available
                ? 'bg-warning/10'
                : 'bg-warning/10'
            return (
              <div key={portal.key} className={`rounded-md p-2.5 text-label ${tone}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                  <span className="flex items-center gap-1.5">
                    {loggedIn ? (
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
                  {loggedIn
                    ? `已登录：${state?.url ?? ''}`
                    : available
                      ? (state?.message ??
                        (loginPage ? '已打开登录页，尚未登录' : '已打开，登录状态待确认'))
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

        {!profile ? (
          <p className="text-label text-warning">
            先在上方保存参保档案（参保类型选灵活就业或城乡居民），保存后这里会出现对应的官方停保事项。
          </p>
        ) : profile.insuredType === 'unit' ? (
          <p className="text-label text-warning">
            当前个人档案的参保类型是单位职工，请到「单位业务台」的「官方代办」页签办理单位职工停保。
          </p>
        ) : (
          <div className="space-y-3 rounded-md border border-line-container p-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <p className="text-title font-medium">停保办理</p>
              <label className="text-label">
                停保日期
                <Input
                  type="date"
                  className={`${field} mt-1 h-8 w-auto`}
                  value={stopDate}
                  onChange={(e) => setStopDate(e.target.value)}
                />
              </label>
            </div>
            {!profile.insuredIdCard?.trim() ? (
              <p className="text-label text-warning">
                参保档案缺少身份证号，请先在上方「参保档案」补全身份证号并保存，再办理官方停保。
              </p>
            ) : null}

            {stopItems.map((item) => {
              const currentStatus = profile[item.statusField]
              const active = currentStatus === 'active'
              const itemMeta = metaByType[item.jobType]
              const reasonOptions = itemMeta?.options ?? []
              const reasonValue = reasons[item.jobType] ?? itemMeta?.defaultReason ?? ''
              const jobForItem = jobs.find((job) => job.jobType === item.jobType)
              const attached = jobForItem?.materials ?? []
              const busyThis =
                busyKey === `${item.jobType}:${profile.id}` || busyKey === `all:${profile.id}`
              return (
                <div key={item.jobType} className="rounded-md bg-surface-container/40 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-label font-medium">
                        {item.label}
                        <span
                          className={`ml-2 ${active ? 'text-success' : 'text-muted-foreground'}`}
                        >
                          {statusText(currentStatus)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-label text-muted-foreground">{item.hint}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={item.channel === 'hrss' ? 'default' : 'outline'}
                      disabled={
                        busyKey !== null || !period || !profile.insuredIdCard?.trim() || !active
                      }
                      onClick={() => void createAndRunStop(item.jobType)}
                    >
                      {busyThis
                        ? '办理中…'
                        : active
                          ? item.action
                          : `${item.label}（${statusText(currentStatus)}）`}
                    </Button>
                  </div>
                  {active ? (
                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      <label className="text-label">
                        停保原因{itemMeta?.reasonRequired === false ? '（选填）' : ''}
                        {reasonOptions.length ? (
                          <NativeSelect
                            className={`${field} mt-1 h-8`}
                            value={reasonValue}
                            onChange={(e) => {
                              const nextReason = e.target.value
                              const prevDefault = itemMeta?.noteDefaults?.[reasonValue] ?? ''
                              const nextDefault = itemMeta?.noteDefaults?.[nextReason] ?? ''
                              setReasons((prev) => ({ ...prev, [item.jobType]: nextReason }))
                              setNotes((prev) => {
                                const current = (prev[item.jobType] ?? '').trim()
                                if (!current || current === prevDefault) {
                                  return { ...prev, [item.jobType]: nextDefault }
                                }
                                return prev
                              })
                            }}
                          >
                            {reasonOptions.map((reason) => (
                              <option key={reason} value={reason}>
                                {reason}
                              </option>
                            ))}
                          </NativeSelect>
                        ) : (
                          <Input
                            className={`${field} mt-1 h-8`}
                            value={reasonValue}
                            onChange={(e) =>
                              setReasons((prev) => ({ ...prev, [item.jobType]: e.target.value }))
                            }
                            placeholder="按官方页面选项填写"
                          />
                        )}
                      </label>
                      <label className="text-label">
                        备注（选填）
                        <Input
                          className={`${field} mt-1 h-8`}
                          value={notes[item.jobType] ?? ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [item.jobType]: e.target.value }))
                          }
                          placeholder={itemMeta?.noteHint || '如有官方要求补充说明可填写'}
                        />
                      </label>
                    </div>
                  ) : null}
                  {active && (itemMeta?.maxMaterials ?? 0) > 0 ? (
                    <div className="mt-2 rounded-md border border-dashed border-line-container p-2 text-label">
                      <p className="font-medium">
                        参保材料（最多 {itemMeta?.maxMaterials ?? 3} 份，支持
                        PDF/PNG/JPG，单份不超过 10MB）
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        不选材料也可以直接办理：系统会根据已实名参保档案自动生成停保申请材料并挂到任务上。如官方另需身份证件照片等原始材料，可在这里补充上传，上传后会自动填入官方页面。
                      </p>
                      <input
                        key={fileInputKey}
                        type="file"
                        multiple
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                        className="mt-1.5 block text-label"
                        onChange={(e) => {
                          const picked = Array.from(e.target.files ?? [])
                          const max = itemMeta?.maxMaterials ?? 3
                          if (picked.length > max) {
                            toast.error(`最多选择 ${max} 份参保材料`)
                            setFileInputKey((key) => key + 1)
                            return
                          }
                          for (const f of picked) {
                            const extName = (f.name.split('.').pop() ?? '').toLowerCase()
                            if (!MATERIAL_EXT.includes(extName)) {
                              toast.error(`材料「${f.name}」格式不支持，只支持 PDF、PNG、JPG`)
                              setFileInputKey((key) => key + 1)
                              return
                            }
                            if (f.size > 10 * 1024 * 1024) {
                              toast.error(`材料「${f.name}」超过 10MB`)
                              setFileInputKey((key) => key + 1)
                              return
                            }
                          }
                          setMaterials(picked)
                        }}
                      />
                      {selectedMaterials ? (
                        <p className="mt-1 break-all text-muted-foreground">
                          已选择：{selectedMaterials}
                        </p>
                      ) : null}
                      {attached.length ? (
                        <p className="mt-1 break-all text-success">
                          该事项已上传：{attached.map((m) => m.name).join('、')}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}

            {activeStopItems.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={busyKey !== null || !period || !profile.insuredIdCard?.trim()}
                  onClick={() => void runAllStops()}
                >
                  {busyKey === `all:${profile.id}`
                    ? '一键停保办理中…'
                    : `一键办理全部停保（${activeStopItems.length} 项）`}
                </Button>
                <span className="text-label text-muted-foreground">
                  按顺序办理当前在缴的全部险种；任一渠道未登录或未校准会在结果中逐项说明，不会重复提交已办成的事项。
                </span>
              </div>
            ) : null}

            <p className="text-label text-muted-foreground">
              当前参保状态：养老 {statusText(profile.pensionStatus)}，医疗{' '}
              {statusText(profile.medicalStatus)}。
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
                    {scriptJobId &&
                    scriptJob &&
                    scriptJob.status !== 'succeeded' &&
                    scriptJob.status !== 'running' ? (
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
                          须先在右侧工作区登录对应官方网厅；预检会逐项核对菜单、字段、选项与上传控件。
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
