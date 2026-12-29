// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import { AlertTriangle, Download, RefreshCw, ShieldCheck } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'

import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { apiOrThrow as api } from '@/lib/api'
import { localDayKey } from '@/lib/date-utils'
import { openEmbeddedBrowser } from '@/lib/tauri-bridge'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, field } from '../../../app/(main)/admin/hr-lifecycle/ui'
import { FALLBACK_STATUS, STATUS_COPY, type JobRow, type SessionState } from './unit-official-panel'
import {
  arePortalChannelsLoggedIn,
  isPreCommitLoginFailure,
  neededPortalChannels,
  type OfficialPortalKey,
} from './official-login-resume'
import { downloadOfficialEvidence, type EvidenceTranslator } from './official-evidence'
import {
  checkOfficialMaterialFiles,
  pendingOfficialMaterials,
  uploadOfficialJobMaterials,
} from './official-materials'
import { useOfficialScript } from './official-script'
import { OfficialScriptSection } from './official-script-section'
import { MedicalAccountLogin } from './medical-account-login'
import { StopConfirmDialog, type StopConfirmRow } from './stop-confirm-dialog'

const OFFICIAL = '/api/social-insurance/unit/official'

interface PersonalProfile {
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
    label: 'portalHrssLabel',
    url: 'https://ggfw.jlsi.jl.gov.cn/',
    hint: 'portalHrssHint',
  },
  medical: {
    key: 'medical',
    label: 'portalMedicalLabel',
    url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin',
    hint: 'portalMedicalHint',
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

function todayLocal(): string {
  return localDayKey(new Date()) ?? ''
}

type TFunc = (key: string, values?: Record<string, string | number>) => string

function statusText(value: string | undefined, t: TFunc): string {
  if (value === 'active') return t('statusActive')
  if (value === 'suspended') return t('statusSuspended')
  return t('statusUninsured')
}

function itemsForProfile(profile: PersonalProfile | null, t: TFunc): StopItem[] {
  if (!profile) return []
  if (profile.insuredType === 'flexible') {
    return [
      {
        jobType: 'flexible_hrss_stop',
        label: t('itemPensionLabel'),
        action: t('itemPensionAction'),
        hint: t('itemPensionHint'),
        channel: 'hrss',
        statusField: 'pensionStatus',
      },
      {
        jobType: 'flexible_medical_stop',
        label: t('itemMedicalLabel'),
        action: t('itemMedicalAction'),
        hint: t('itemMedicalHint'),
        channel: 'medical',
        statusField: 'medicalStatus',
      },
    ]
  }
  if (profile.insuredType === 'resident') {
    return [
      {
        jobType: 'resident_medical_stop',
        label: t('itemResidentLabel'),
        action: t('itemResidentAction'),
        hint: t('itemResidentHint'),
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
  const t = useTranslations('socialInsurancePersonal')
  const ta = useTranslations('socialInsuranceAssist')
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [meta, setMeta] = React.useState<StopMetaItem[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [stopDate, setStopDate] = React.useState(todayLocal)
  const [reasons, setReasons] = React.useState<Record<string, string>>({})
  const [notes, setNotes] = React.useState<Record<string, string>>({})
  const [pendingConfirm, setPendingConfirm] = React.useState<{
    rows: StopConfirmRow[]
    warning: string
    run: () => void
  } | null>(null)
  const [materials, setMaterials] = React.useState<File[]>([])
  const [fileInputKey, setFileInputKey] = React.useState(0)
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
      setNotes((prev) => {
        const next = { ...prev }
        for (const item of metaRes.items) {
          if (!next[item.jobType]?.trim() && item.defaultNote) next[item.jobType] = item.defaultNote
        }
        return next
      })
    } catch (err) {
      if (id !== requestId.current) return
      setError(toFriendlyOr(err, t('readStatusFail')))
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void load()
  }, [load])

  const scriptController = useOfficialScript(OFFICIAL, load, setBusyKey)
  const { loadScript, scriptFor, scriptJobId, scriptLoading } = scriptController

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

  // 登录状态自动轮询：登录成功后无需手动{t('refresh')}，页面自行感知并同步参保信息。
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
      void openEmbeddedBrowser(PORTALS[key].url, t(PORTALS[key].label)).catch(() => undefined)
    }
  }, [profile, session])

  const officialLoginSignature = React.useMemo(() => {
    if (!profile || profile.insuredType === 'unit') return ''
    const keys: Array<keyof typeof PORTALS> =
      profile.insuredType === 'resident' ? ['medical'] : ['hrss', 'medical']
    return keys.filter((key) => session?.channels?.[key]?.loggedIn === true).join('+')
  }, [profile, session])

  const openPortal = async (portal: (typeof PORTALS)['hrss']) => {
    const err = await openEmbeddedBrowser(portal.url, t(portal.label))
    if (err) toast.error(t('openBrowserFail', { msg: err }))
  }

  // 登录失效时自动{t('openPortal')}并等待扫码；登录成功后只自动继续一次，不循环重试。
  const queueLoginResume = React.useCallback(
    async (channels: readonly string[], action: () => Promise<void>) => {
      const needed = neededPortalChannels(channels)
      if (needed.length === 0) return false
      pendingResumeRef.current = { channels: needed, action }
      let openFailed = false
      for (const key of needed) {
        try {
          const err = await openEmbeddedBrowser(PORTALS[key].url, t(PORTALS[key].label))
          if (err) openFailed = true
        } catch {
          openFailed = true
        }
      }
      if (openFailed) {
        toast.error(t('autoOpenFail'))
      } else {
        toast.info(t('autoOpened'))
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
        toast.error(t('readLoginFail'))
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

  const stopItems = React.useMemo(() => itemsForProfile(profile, t), [profile, t])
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
    await uploadOfficialJobMaterials(OFFICIAL, jobId, files, (name) => t('uploadFail', { name }))
  }

  const ensureJob = async (
    jobType: string,
    files: File[],
  ): Promise<{ job: JobRow; reason: string }> => {
    if (!profile) throw new Error(t('saveProfileFirst'))
    if (!period) throw new Error(t('choosePeriod'))
    const itemMeta = metaByType[jobType]
    const reason = reasons[jobType] ?? ''
    if (itemMeta?.reasonRequired && !reason.trim()) {
      throw new Error(t('chooseReason', { label: itemMeta.label }))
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
        confirmed: true,
      }),
    })
    // 建任务时系统会自动生成一份申请材料；用户自选的材料只要还没挂载过就照常上传
    const pending = pendingOfficialMaterials(created.job.materials, files)
    if (pending.length > 0) {
      await uploadMaterials(created.job.id, pending)
    }
    return { job: created.job, reason }
  }

  // 首次执行的步骤脚本自动在官方页面预检(只走到提交前一步),通过后自动标记校准再正式提交。
  const ensureCalibrated = async (jobType: string, label: string, jobId: string) => {
    if (await scriptController.ensureCalibrated(jobType, jobId)) {
      toast.success(t('precheckDone', { label }))
    }
  }

  const createAndRunStop = async (
    jobType: string,
    options: { autoResumed?: boolean; confirmed?: boolean } = {},
  ) => {
    if (busyKey) return
    if (!profile) {
      toast.error(t('saveProfileFirst'))
      return
    }
    if (!profile.insuredIdCard?.trim()) {
      toast.error(t('missingIdCard'))
      return
    }
    if (!stopDate) {
      toast.error(t('chooseStopDate'))
      return
    }
    const item = stopItems.find((entry) => entry.jobType === jobType)
    if (!item) {
      toast.error(t('itemNotFound'))
      return
    }
    const itemMeta = metaByType[jobType]
    const reasonValue = (reasons[jobType] ?? '').trim()
    if (itemMeta?.reasonRequired && !reasonValue) {
      toast.error(t('chooseReason', { label: itemMeta.label }))
      return
    }
    const channel = item.channel
    if (!options.confirmed) {
      setPendingConfirm({
        rows: [
          { label: '参保人', value: profile.insuredName },
          { label: '办理事项', value: item.label },
          { label: '停保日期', value: stopDate },
          { label: '停保原因', value: reasonValue || '按官方默认原因' },
          { label: '备注', value: notes[jobType]?.trim() || '—' },
        ],
        warning: '停保原因会正式提交到官方系统并影响后续参保与待遇，请确认与真实情况一致后再提交。',
        run: () => void createAndRunStop(jobType, { confirmed: true }),
      })
      return
    }
    if (!options.autoResumed) {
      const ready = await ensurePortalLogin([channel], () =>
        createAndRunStop(jobType, { autoResumed: true, confirmed: true }),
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
      await ensureCalibrated(jobType, item.label ?? t('stopDefault'), job.id)
      const result = await api<RunResult>(`${OFFICIAL}/jobs/${job.id}/run`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      })
      toast.success(
        t('itemDone', {
          label: item.label ?? t('stopDefault'),
          official: result.officialRef ? t('officialNo', { ref: result.officialRef }) : '',
          evidence: result.hasEvidence ? t('evidenceSaved') : '',
        }),
      )
      await load()
      await onChanged?.()
    } catch (err) {
      if (!options.autoResumed && isPreCommitLoginFailure(err)) {
        const queued = await queueLoginResume([channel], () =>
          createAndRunStop(jobType, { autoResumed: true, confirmed: true }),
        )
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      toast.error(toFriendlyOr(err, t('stopNotDone')))
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const runAllStops = async (options: { autoResumed?: boolean; confirmed?: boolean } = {}) => {
    if (busyKey || !profile) return
    if (!profile.insuredIdCard?.trim()) {
      toast.error(t('missingIdCard'))
      return
    }
    if (!stopDate) {
      toast.error(t('chooseStopDate'))
      return
    }
    if (!activeStopItems.length) {
      toast.error(t('noActive'))
      return
    }
    for (const item of activeStopItems) {
      const itemMeta = metaByType[item.jobType]
      if (itemMeta?.reasonRequired && !(reasons[item.jobType] ?? '').trim()) {
        toast.error(t('chooseReason', { label: itemMeta.label }))
        return
      }
    }
    if (!options.confirmed) {
      setPendingConfirm({
        rows: [
          { label: '参保人', value: profile.insuredName },
          { label: '停保日期', value: stopDate },
          ...activeStopItems.map((item) => ({
            label: item.label,
            value: `${(reasons[item.jobType] ?? '').trim() || '按官方默认原因'}${notes[item.jobType]?.trim() ? `（备注：${notes[item.jobType]?.trim()}）` : ''}`,
          })),
        ],
        warning:
          '一键停保会按以上原因依次向官方提交全部在缴险种；请逐项核对实际停保原因与停保日期后再确认。',
        run: () => void runAllStops({ confirmed: true }),
      })
      return
    }
    const fileList = [...materials]
    const channels = neededPortalChannels(activeStopItems.map((item) => item.channel))
    if (!options.autoResumed && channels.length > 0) {
      const ready = await ensurePortalLogin(channels, () =>
        runAllStops({ autoResumed: true, confirmed: true }),
      )
      if (!ready) return
    }
    const items = activeStopItems.map((item) => ({
      jobType: item.jobType,
      stopReason: (reasons[item.jobType] ?? '').trim() || undefined,
      stopNote: notes[item.jobType]?.trim() || undefined,
    }))
    setBusyKey(`all:${profile.id}`)
    try {
      // 未校准的步骤先自动预检(停在提交前,不发送申请),校准后再交给批处理正式执行。
      // 参保材料由后端按实名参保档案自动生成;用户在页面选了材料则优先挂载用户材料。
      for (const item of activeStopItems) {
        const itemMeta = metaByType[item.jobType]
        if (itemMeta?.reasonRequired && !(reasons[item.jobType] ?? '').trim()) {
          throw new Error(t('chooseReason', { label: itemMeta.label }))
        }
        let job = jobs.find(
          (entry) => entry.jobType === item.jobType && entry.status !== 'succeeded',
        )
        const wantsMaterials = (itemMeta?.maxMaterials ?? 0) > 0
        const pendingFiles = wantsMaterials
          ? pendingOfficialMaterials(job?.materials, fileList)
          : []
        if (!job || pendingFiles.length > 0) {
          const made = await ensureJob(item.jobType, pendingFiles)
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
          confirmed: true,
        }),
      })
      const lines = res.results
        .map((entry) => {
          const copy = STATUS_COPY[entry.status] ?? FALLBACK_STATUS
          return `${entry.jobLabel}: ${copy.label}${entry.message ? ` (${entry.message})` : ''}`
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
        const queued = await queueLoginResume(channels, () =>
          runAllStops({ autoResumed: true, confirmed: true }),
        )
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      if (res.status === 'succeeded') toast.success(t('allStopped', { lines }))
      else toast.error(t('stopResult', { lines }))
      await load()
      await onChanged?.()
    } catch (err) {
      if (!options.autoResumed && channels.length > 0 && isPreCommitLoginFailure(err)) {
        const queued = await queueLoginResume(channels, () =>
          runAllStops({ autoResumed: true, confirmed: true }),
        )
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      toast.error(toFriendlyOr(err, t('batchNotDone')))
      await load()
      await onChanged?.()
    } finally {
      setBusyKey(null)
    }
  }

  const runExisting = async (
    job: JobRow,
    options: { autoResumed?: boolean; materialsReady?: boolean; confirmed?: boolean } = {},
  ) => {
    if (busyKey) return
    if (!options.confirmed) {
      setPendingConfirm({
        rows: [
          { label: '参保人', value: job.subjectName ?? profile?.insuredName ?? '—' },
          { label: '办理事项', value: job.jobLabel },
          { label: '停保原因', value: (job.stopReason ?? '').trim() || '按官方默认原因' },
          { label: '停保日期', value: job.stopDate ?? stopDate },
          { label: '备注', value: (job.stopNote ?? '').trim() || '—' },
        ],
        warning: '该停保任务尚未执行，请核对官方停保原因与停保日期，确认后才会提交到官方系统。',
        run: () => void runExisting(job, { confirmed: true }),
      })
      return
    }
    const channels = neededPortalChannels([job.channel])
    if (!options.autoResumed && channels.length > 0) {
      const ready = await ensurePortalLogin(channels, () =>
        runExisting(job, { autoResumed: true, confirmed: true }),
      )
      if (!ready) return
    }
    setBusyKey(job.id)
    let uploadedHere = false
    try {
      const fileList = [...materials]
      const pending = options.materialsReady
        ? []
        : pendingOfficialMaterials(job.materials, fileList)
      if (pending.length > 0) {
        await uploadMaterials(job.id, pending)
        uploadedHere = true
        setMaterials([])
        setFileInputKey((key) => key + 1)
      }
      await ensureCalibrated(job.jobType, job.jobLabel, job.id)
      const result = await api<RunResult>(`${OFFICIAL}/jobs/${job.id}/run`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      })
      toast.success(
        t('jobDone', {
          label: job.jobLabel,
          official: result.officialRef ? t('officialNo', { ref: result.officialRef }) : '',
          evidence: result.hasEvidence ? t('evidenceSaved') : '',
        }),
      )
      await load()
      await onChanged?.()
    } catch (err) {
      if (!options.autoResumed && channels.length > 0 && isPreCommitLoginFailure(err)) {
        const queued = await queueLoginResume(channels, () =>
          runExisting(job, {
            autoResumed: true,
            confirmed: true,
            materialsReady: options.materialsReady || uploadedHere,
          }),
        )
        if (queued) {
          await load()
          await onChanged?.()
          return
        }
      }
      toast.error(toFriendlyOr(err, t('jobNotDone')))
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
          t('approved', {
            label: job.jobLabel,
            evidence: res.evidenceUpdated ? t('resultEvidence') : '',
          }),
        )
      } else if (res.state === 'rejected') {
        toast.error(
          t('rejected', {
            label: job.jobLabel,
            reason: res.reason ?? res.statusText ?? t('viewOfficialResult'),
          }),
        )
      } else if (res.state === 'pending') {
        if (!silent)
          toast.info(
            t('stillProcessing', { label: job.jobLabel, text: res.statusText ?? t('reviewing') }),
          )
      } else if (!silent) {
        toast.info(res.message || t('noResultYet'))
      }
      await load()
      await onChanged?.()
    } catch (err) {
      if (!silent) toast.error(toFriendlyOr(err, t('reviewFail')))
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

  const columns: Column<JobRow>[] = [
    { key: 'jobLabel', title: t('colItem'), render: (row) => row.jobLabel },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => {
        const state = STATUS_COPY[row.status] ?? FALLBACK_STATUS
        return <span className={state.tone}>{ta(state.label)}</span>
      },
    },
    {
      key: 'stopReason',
      title: t('colReason'),
      render: (row) => [row.stopReason, row.stopNote].filter(Boolean).join('；') || '—',
    },
    { key: 'stopDate', title: t('colStopDate'), render: (row) => row.stopDate ?? '—' },
    { key: 'officialRef', title: t('colRef'), render: (row) => row.officialRef ?? '—' },
    {
      key: 'message',
      title: t('colResult'),
      render: (row) => row.message ?? row.resultSummary ?? '—',
    },
    {
      key: 'evidence',
      title: t('colEvidence'),
      render: (row) =>
        row.hasEvidence ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void downloadOfficialEvidence(row, ta as unknown as EvidenceTranslator)}
          >
            <Download className="mr-1 h-3.5 w-3.5" />
            {t('downloadEvidence')}
          </Button>
        ) : (
          '—'
        ),
    },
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
            {busyKey === row.id
              ? t('executing')
              : row.status === 'succeeded'
                ? t('done')
                : t('execute')}
          </Button>
          {row.status === 'succeeded' || row.status === 'failed' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busyKey !== null}
              onClick={() => void refreshJobResult(row)}
            >
              {busyKey === `refresh:${row.id}` ? t('refreshing') : t('refreshResult')}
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
        </div>
      ),
    },
  ]

  const scriptJob = scriptJobId ? jobs.find((job) => job.id === scriptJobId) : null
  const channels = session?.channels ?? null
  const selectedMaterials = materials.map((f) => f.name).join('、')

  return (
    <Card
      title={t('cardTitle')}
      actions={
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-label text-muted-foreground">{t('intro')}</p>

        {error ? (
          <div className="rounded-md bg-destructive/10 p-2 text-label text-destructive">
            {t('readFail', { msg: error })}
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
                    {t(portal.label)}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => void openPortal(portal)}>
                    <ExternalLink className="mr-1 h-3.5 w-3.5" />
                    {t('openPortal')}
                  </Button>
                </div>
                <p className="mt-1 text-muted-foreground">{t(portal.hint)}</p>
                <p className="mt-1 break-all text-muted-foreground">
                  {loggedIn
                    ? t('loggedInUrl', { url: state?.url ?? '' })
                    : available
                      ? (state?.message ?? (loginPage ? t('loginOpened') : t('openedPending')))
                      : (state?.message ?? t('checkingLogin'))}
                </p>
                {portal.key === 'medical' && !loggedIn ? (
                  <MedicalAccountLogin
                    onSuccess={async () => {
                      await refreshSession()
                      await load()
                      await onOfficialSessionLoggedIn?.()
                    }}
                  />
                ) : null}
              </div>
            )
          })}
        </div>

        {session ? (
          <p className="text-label text-muted-foreground">
            {t('sessionsSaved', {
              tax: session.savedSessions?.tax ?? 0,
              hrss: session.savedSessions?.hrss ?? 0,
              medical: session.savedSessions?.medical ?? 0,
              taxApi: session.discoveredApis?.tax ?? 0,
              hrssApi: session.discoveredApis?.hrss ?? 0,
              medicalApi: session.discoveredApis?.medical ?? 0,
              registered: session.registeredApis?.medical ?? 0,
            })}
          </p>
        ) : null}

        {!profile ? (
          <p className="text-label text-warning">{t('saveFirstHint')}</p>
        ) : profile.insuredType === 'unit' ? (
          <p className="text-label text-warning">{t('unitHint')}</p>
        ) : (
          <div className="space-y-3 rounded-md border border-line-container p-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <p className="text-title font-medium">{t('handleTitle')}</p>
              <label className="text-label">
                {t('stopDateLabel')}
                <Input
                  type="date"
                  className={`${field} mt-1 h-8 w-auto`}
                  value={stopDate}
                  onChange={(e) => setStopDate(e.target.value)}
                />
              </label>
            </div>
            {!profile.insuredIdCard?.trim() ? (
              <p className="text-label text-warning">{t('idHint')}</p>
            ) : null}

            {stopItems.map((item) => {
              const currentStatus = profile[item.statusField]
              const active = currentStatus === 'active'
              const itemMeta = metaByType[item.jobType]
              const reasonOptions = itemMeta?.options ?? []
              const reasonValue = reasons[item.jobType] ?? ''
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
                          {statusText(currentStatus, t)}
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
                        ? t('processing')
                        : active
                          ? item.action
                          : `${item.label}（${statusText(currentStatus, t)}）`}
                    </Button>
                  </div>
                  {active ? (
                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      <label className="text-label">
                        {t('stopReason')}
                        {itemMeta?.reasonRequired === false ? t('optional') : ''}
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
                            <option value="">请选择停保原因</option>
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
                            placeholder={t('optionPlaceholder')}
                          />
                        )}
                      </label>
                      <label className="text-label">
                        {t('note')}
                        <Input
                          className={`${field} mt-1 h-8`}
                          value={notes[item.jobType] ?? ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [item.jobType]: e.target.value }))
                          }
                          placeholder={itemMeta?.noteHint || t('notePlaceholder')}
                        />
                      </label>
                    </div>
                  ) : null}
                  {active && (itemMeta?.maxMaterials ?? 0) > 0 ? (
                    <div className="mt-2 rounded-md border border-dashed border-line-container p-2 text-label">
                      <p className="font-medium">
                        {t('materialsLabel', { max: itemMeta?.maxMaterials ?? 3 })}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">{t('materialsHint')}</p>
                      <Input
                        key={fileInputKey}
                        type="file"
                        multiple
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                        className="mt-1.5 block h-auto w-auto rounded-none border-0 px-0 py-0 text-label shadow-none file:mr-3 file:rounded-md file:border-0 file:bg-cta file:px-3 file:py-1.5 file:text-label file:font-normal file:text-cta-foreground hover:file:bg-cta/90"
                        onChange={(e) => {
                          const picked = Array.from(e.target.files ?? [])
                          const max = itemMeta?.maxMaterials ?? 3
                          const check = checkOfficialMaterialFiles(picked, max)
                          if (!check.ok) {
                            if (check.code === 'count') {
                              toast.error(t('maxMaterials', { count: max }))
                            } else if (check.code === 'format') {
                              toast.error(t('materialFormat', { name: check.name }))
                            } else {
                              toast.error(t('materialTooLarge', { name: check.name }))
                            }
                            setFileInputKey((key) => key + 1)
                            return
                          }
                          setMaterials(picked)
                        }}
                      />
                      {selectedMaterials ? (
                        <p className="mt-1 break-all text-muted-foreground">
                          {t('selected', { names: selectedMaterials })}
                        </p>
                      ) : null}
                      {attached.length ? (
                        <p className="mt-1 break-all text-success">
                          {t('uploaded', { names: attached.map((m) => m.name).join('、') })}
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
                    ? t('batchProcessing')
                    : t('batchAll', { count: activeStopItems.length })}
                </Button>
                <span className="text-label text-muted-foreground">{t('batchHint')}</span>
              </div>
            ) : null}

            <p className="text-label text-muted-foreground">
              {t('currentStatus', {
                pension: statusText(profile.pensionStatus, t),
                medical: statusText(profile.medicalStatus, t),
              })}
              {t('statusAfterHint')}
            </p>
          </div>
        )}

        <OfficialScriptSection
          controller={scriptController}
          busyKey={busyKey}
          canPreflight={Boolean(
            scriptJobId &&
            scriptJob &&
            scriptJob.status !== 'succeeded' &&
            scriptJob.status !== 'running',
          )}
          preflightHint={t('preflightHint')}
        />

        {profile && profile.insuredType !== 'unit' ? (
          <div>
            <p className="mb-2 text-title font-medium">{t('recordsTitle', { period })}</p>
            <DataTable<JobRow>
              columns={columns}
              data={jobs}
              rowKey={(row) => row.id}
              emptyState={t('emptyState')}
            />
          </div>
        ) : null}
      </div>
      <StopConfirmDialog
        open={pendingConfirm !== null}
        rows={pendingConfirm?.rows ?? []}
        warning={pendingConfirm?.warning ?? ''}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const target = pendingConfirm
          setPendingConfirm(null)
          target?.run()
        }}
      />
    </Card>
  )
}
