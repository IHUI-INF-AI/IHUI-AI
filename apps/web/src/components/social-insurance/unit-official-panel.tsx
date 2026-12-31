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
import { ExternalLink } from '@/components/icons/lucide-safe'

import { Input, Button, NativeSelect } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { apiOrThrow as api } from '@/lib/api'
import { openEmbeddedBrowser } from '@/lib/tauri-bridge'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, btnGhost, field } from '../../../app/(main)/admin/hr-lifecycle/ui'
import {
  areUnitPortalChannelsLoggedIn,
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
import { StopConfirmDialog } from './stop-confirm-dialog'

export type { ScriptState } from './official-script'

const OFFICIAL = '/api/social-insurance/unit/official'
const WORKBENCH = '/api/social-insurance/unit/workbench'

/** 单位网厅入口：人社未登录单位态时直接打开统一认证登录页（避免跳到个人首页后被迫退出个人登录，官方会把个人票据当场注销）；医保走单位经办人登录页 */
const HRSS_UNIT_LOGIN_URL =
  'https://ggfw.jlsi.jl.gov.cn/sso/#/uniCertification?channelCode=jlrswt&backUrl=https%3A%2F%2Fggfw.jlsi.jl.gov.cn%2F#/auth'
const UNIT_PORTALS: Record<
  'hrss' | 'medical',
  { key: 'hrss' | 'medical'; label: string; url: string; loginUrl?: string }
> = {
  hrss: {
    key: 'hrss',
    label: 'unitPortalHrssLabel',
    url: 'https://ggfw.jlsi.jl.gov.cn/#/index',
    loginUrl: HRSS_UNIT_LOGIN_URL,
  },
  medical: {
    key: 'medical',
    label: 'unitPortalMedicalLabel',
    url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin',
  },
}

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

const STOP_ITEMS: {
  jobType: string
  label: string
  action: string
  hint: string
  channel: 'hrss' | 'medical'
}[] = [
  {
    jobType: 'personnel_stop',
    label: 'stopPersonnelLabel',
    action: 'stopPersonnelAction',
    hint: 'stopPersonnelHint',
    channel: 'hrss',
  },
  {
    jobType: 'medical_stop',
    label: 'stopMedicalLabel',
    action: 'stopMedicalAction',
    hint: 'stopMedicalHint',
    channel: 'medical',
  },
]

const UNEMPLOYMENT_ITEMS: { jobType: string; title: string; hint: string }[] = [
  {
    jobType: 'unemployment_benefit',
    title: '失业保险金申领',
    hint: '符合条件的参保失业人员按月领取失业保险金，申领时同步办理失业登记。',
  },
  {
    jobType: 'unemployment_subsidy',
    title: '失业补助金申领',
    hint: '按国家和吉林省现行政策，符合条件人员申领失业补助金。',
  },
  {
    jobType: 'unemployment_funeral_benefit',
    title: '养老失业丧葬费和抚恤金申领',
    hint: '领取失业保险金期间死亡的失业人员，其遗属申领丧葬补助金和抚恤金。',
  },
  {
    jobType: 'unemployment_lump_sum',
    title: '失业待遇一次性支付',
    hint: '符合一次性领取失业待遇条件的人员申领一次性支付。',
  },
  {
    jobType: 'unemployment_transfer_in',
    title: '失业保险转入申请',
    hint: '将外地失业保险关系转入吉林省的申请。',
  },
  {
    jobType: 'unemployment_account_maintain',
    title: '失业保险待遇发放账户变更',
    hint: '维护失业保险待遇发放的银行账户或社保卡金融账户信息。',
  },
  {
    jobType: 'unemployment_pension_contribution',
    title: '大龄领金人员基本养老保险费核定',
    hint: '大龄领取失业保险金人员基本养老保险费核定。',
  },
  {
    jobType: 'unemployment_terminate',
    title: '失业待遇终止',
    hint: '出现重新就业等法定情形时办理失业待遇终止。',
  },
  {
    jobType: 'unemployment_overpay_register',
    title: '失业待遇多领追回登记',
    hint: '失业待遇多领退回登记。',
  },
  {
    jobType: 'unemployment_overpay_repay',
    title: '失业待遇多领追回办理',
    hint: '失业待遇多领退回办理。',
  },
  {
    jobType: 'vocational_skill_subsidy',
    title: '职业技能补贴申请',
    hint: '符合条件的参保人员申领职业技能提升补贴。',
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
  /** 单位网厅登录态：只认真实登录的单位网厅页面（号池个人会话不算） */
  unitLoggedIn?: boolean | null
  /** 会话由服务端号池托管（可能是个人网厅会话） */
  poolManaged?: boolean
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

/** 停保事项官方原因选项与材料上限（服务端 /stop-options 现读，避免前端写死） */
interface StopMetaLite {
  jobType: string
  maxMaterials: number
  options?: string[]
  defaultReason?: string
}

const UNIT_STOP_TYPES = ['personnel_stop', 'medical_stop']
/** 接口暂未返回时的兜底原因：必须按真实离职情形拆分，不再默认“个人申请停保” */
const FALLBACK_STOP_REASONS = [
  '单位辞退或单位提出解除劳动合同',
  '个人主动辞职',
  '劳动合同到期终止',
  '达到法定退休年龄',
  '其他',
]
/** 官方原因 → 多语言文案键（仅用于显示，提交值始终是官方中文原因） */
const STOP_REASON_LABEL_KEYS: Record<string, string> = {
  个人申请停保: 'reasonPersonal',
  解除劳动合同: 'reasonTerminate',
  终止劳动合同: 'reasonEnd',
  达到法定退休年龄: 'reasonRetire',
  其他: 'reasonOther',
}

/** 确认弹窗展示：用户选择的实际离职情形将对应的官方停保原因（与服务端映射一致） */
function officialStopReasonPreview(jobType: string, reason: string): string {
  if (jobType === 'medical_stop') {
    if (reason === '达到法定退休年龄') return '人员达到享受待遇条件'
    if (reason === '其他') return '其他原因中断缴费'
    return '在职人员解除/终止劳动合同'
  }
  switch (reason) {
    case '单位辞退或单位提出解除劳动合同':
      return '用人单位辞退（非因本人意愿中断就业）'
    case '个人主动辞职':
      return '个人原因解除'
    case '劳动合同到期终止':
      return '劳动合同到期'
    case '达到法定退休年龄':
      return '人员达到享受养老待遇条件'
    case '其他':
      return '其他原因中断缴费'
    default:
      return reason
  }
}

interface PendingStopConfirm {
  jobType: string
  jobLabel: string
  employeeName: string
  stopReason: string
  stopNote: string
  officialReason: string
  channel: 'hrss' | 'medical'
}

export function UnitOfficialPanel({
  period,
  onChanged,
}: {
  period: string
  onChanged?: () => Promise<void>
}) {
  const t = useTranslations('socialInsuranceAssist')
  const tp = useTranslations('socialInsurancePersonal')
  const [jobs, setJobs] = React.useState<JobRow[]>([])
  const [session, setSession] = React.useState<SessionState | null>(null)
  const [employees, setEmployees] = React.useState<EmployeeRow[]>([])
  const [meta, setMeta] = React.useState<StopMetaLite[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [employeeId, setEmployeeId] = React.useState('')
  const [stopReason, setStopReason] = React.useState<string>('')
  const [stopNote, setStopNote] = React.useState('')
  const [pendingStop, setPendingStop] = React.useState<PendingStopConfirm | null>(null)
  const [pendingRunJob, setPendingRunJob] = React.useState<JobRow | null>(null)
  const [benefitConfirmOpen, setBenefitConfirmOpen] = React.useState(false)
  const [benefitJobType, setBenefitJobType] = React.useState('unemployment_benefit')
  const [benefitPrecheck, setBenefitPrecheck] = React.useState<{
    eligible: boolean | null
    message: string
    code: string
  } | null>(null)
  const [benefitPrechecking, setBenefitPrechecking] = React.useState(false)
  const [benefitRecords, setBenefitRecords] = React.useState<{
    ok: boolean
    code: string
    message: string
    benefitPeriod: { startMonth: string; endMonth: string } | null
    treatments: Array<{ startMonth: string; endMonth: string; amount: number | null }>
    payments: Array<{
      month: string
      amount: number | null
      paidAt: string | null
      bankAccountMasked: string | null
      accountName: string | null
    }>
    totalPayments: number
    totalAmount: number
    latestPayment: {
      month: string
      amount: number | null
      paidAt: string | null
      bankAccountMasked: string | null
      accountName: string | null
    } | null
    receiving: boolean
  } | null>(null)
  const [benefitRecordsLoading, setBenefitRecordsLoading] = React.useState(false)
  const [caseHistory, setCaseHistory] = React.useState<{
    ok: boolean
    code: string
    message: string
    total: number
    cases: Array<{
      serialNo: string
      itemName: string
      startedAt: string | null
      status: 'completed' | 'processing'
      statusLabel: string
    }>
  } | null>(null)
  const [caseHistoryLoading, setCaseHistoryLoading] = React.useState(false)
  const [benefitCatalog, setBenefitCatalog] = React.useState<
    Record<string, { available: boolean; officialTitle: string | null }>
  >({})
  const [automationStatus, setAutomationStatus] = React.useState<{
    ok: boolean
    nextAction: string
    nextActionLabel: string
    canApply: boolean
    sessionOk: boolean
    unitSession: { ok: boolean; code: string; message: string }
    precheck: { message: string }
    records: { totalPayments: number; totalAmount: number; receiving: boolean }
    progress: {
      message: string
      total: number
      cases: Array<{
        serialNo: string
        itemName: string
        statusLabel: string
        startedAt: string | null
      }>
    }
    catalog: { availableCount: number; unavailableTitles: string[] }
  } | null>(null)
  const [automationLoading, setAutomationLoading] = React.useState(false)
  const [monitorSnapshot, setMonitorSnapshot] = React.useState<{
    lastRunAt: string | null
    lastStatus: { nextActionLabel: string; sessionOk: boolean } | null
    events: Array<{ at: string; type: string; message: string }>
  } | null>(null)
  const monitorEventSeenRef = React.useRef<string | null>(null)
  const [materials, setMaterials] = React.useState<File[]>([])
  const [fileInputKey, setFileInputKey] = React.useState(0)
  const requestId = React.useRef(0)

  const load = React.useCallback(async () => {
    if (!period) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const [jobRes, sessionRes, employeeRes, metaRes, catalogRes, monitorRes] = await Promise.all([
        api<{ period: string; jobs: JobRow[] }>(
          `${OFFICIAL}/jobs?period=${encodeURIComponent(period)}&scope=unit`,
        ),
        api<SessionState>(`${OFFICIAL}/session`),
        api<EmployeeRow[]>(`${WORKBENCH}/employees?status=active`).catch(() => []),
        api<{ items: StopMetaLite[] }>(`${OFFICIAL}/stop-options`).catch(() => ({
          items: [] as StopMetaLite[],
        })),
        api<{
          ok: boolean
          items: Array<{
            jobType: string
            title: string
            available: boolean
            officialTitle: string | null
          }>
        }>(`${OFFICIAL}/unemployment/catalog`).catch(() => null),
        api<{
          lastRunAt: string | null
          lastStatus: { nextActionLabel: string; sessionOk: boolean } | null
          events: Array<{ at: string; type: string; message: string }>
        }>(`${OFFICIAL}/unemployment/monitor`).catch(() => null),
      ])
      if (id !== requestId.current) return
      setJobs(jobRes.jobs)
      setSession(sessionRes)
      setEmployees(employeeRes)
      setMeta(metaRes.items)
      if (monitorRes) setMonitorSnapshot(monitorRes)
      if (catalogRes?.ok && Array.isArray(catalogRes.items)) {
        setBenefitCatalog(
          Object.fromEntries(
            catalogRes.items.map((item) => [
              item.jobType,
              { available: item.available, officialTitle: item.officialTitle },
            ]),
          ),
        )
      }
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

  React.useEffect(() => {
    let cancelled = false
    const pollMonitor = async () => {
      try {
        const res = await api<{
          lastRunAt: string | null
          lastStatus: { nextActionLabel: string; sessionOk: boolean } | null
          events: Array<{ at: string; type: string; message: string }>
        }>(`${OFFICIAL}/unemployment/monitor`)
        if (cancelled || !res?.lastRunAt) return
        setMonitorSnapshot(res)
        const latest = res.events?.[0]
        if (!latest) return
        if (monitorEventSeenRef.current === null) {
          monitorEventSeenRef.current = latest.at
        } else if (monitorEventSeenRef.current !== latest.at) {
          monitorEventSeenRef.current = latest.at
          toast.success(latest.message)
        }
      } catch {}
    }
    void pollMonitor()
    const timer = window.setInterval(() => {
      void pollMonitor()
    }, 60_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  const scriptController = useOfficialScript(OFFICIAL, load, setBusyKey)
  const { loadScript, scriptFor, scriptLoading } = scriptController

  const sessionPollingRef = React.useRef(false)
  const openedPortalsRef = React.useRef<Record<string, boolean>>({})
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

  // 登录状态自动轮询：登录成功后无需手动刷新，页面自行感知。
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || sessionPollingRef.current) return
      if (areUnitPortalChannelsLoggedIn(session, ['hrss', 'medical'])) return
      sessionPollingRef.current = true
      void refreshSession().finally(() => {
        sessionPollingRef.current = false
      })
    }, 8000)
    return () => window.clearInterval(timer)
  }, [refreshSession, session])

  // 等待登录续办时加快检测频率，登录成功后立刻自动继续原办理动作。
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

  // 首次进入且对应单位网厅还没打开页面时，自动打开网厅，用户只需完成登录。
  React.useEffect(() => {
    if (!session?.channels) return
    for (const key of ['hrss', 'medical'] as const) {
      if (session.channels[key]?.unitLoggedIn === true || openedPortalsRef.current[key]) continue
      openedPortalsRef.current[key] = true
      try {
        const storageKey = `ihui:social-insurance:unit-auto-open:${key}`
        if (window.sessionStorage.getItem(storageKey)) continue
        window.sessionStorage.setItem(storageKey, '1')
      } catch {
        continue
      }
      const portal = UNIT_PORTALS[key]
      void openEmbeddedBrowser(portal.loginUrl ?? portal.url, t(portal.label)).catch(
        () => undefined,
      )
    }
  }, [session])

  const openPortal = async (portal: (typeof UNIT_PORTALS)['hrss']) => {
    // 人社：单位态未登录时直接进统一认证登录页，绝不先落到个人首页逼用户点“退出”，
    // 否则官方会注销个人票据，导致个人失业待遇自动化和单位登录态一起失效。
    const url =
      portal.key === 'hrss' && session?.channels?.hrss?.unitLoggedIn !== true
        ? (portal.loginUrl ?? portal.url)
        : portal.url
    const err = await openEmbeddedBrowser(url, t(portal.label))
    if (err) toast.error(t('openBrowserFail', { msg: err }))
  }

  // 登录失效时自动打开对应单位网厅并等待登录；登录成功后只自动继续一次，不循环重试。
  const queueLoginResume = React.useCallback(
    async (channels: readonly string[], action: () => Promise<void>) => {
      const needed = neededPortalChannels(channels)
      if (needed.length === 0) return false
      pendingResumeRef.current = { channels: needed, action }
      let openFailed = false
      for (const key of needed) {
        try {
          const portal = UNIT_PORTALS[key]
          const err = await openEmbeddedBrowser(portal.loginUrl ?? portal.url, t(portal.label))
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
      if (areUnitPortalChannelsLoggedIn(fresh, needed)) return true
      return queueLoginResume(needed, action)
    },
    [queueLoginResume, refreshSession],
  )

  React.useEffect(() => {
    const pending = pendingResumeRef.current
    if (!pending || resumeRunningRef.current || busyKey) return
    if (!areUnitPortalChannelsLoggedIn(session, pending.channels)) return
    pendingResumeRef.current = null
    resumeRunningRef.current = true
    void pending
      .action()
      .catch(() => undefined)
      .finally(() => {
        resumeRunningRef.current = false
      })
  }, [session, busyKey])

  const ensureCalibrated = async (jobType: string, label: string, jobId: string) => {
    const done = await scriptController.ensureCalibrated(jobType, jobId)
    if (done) toast.success(t('precheckDone', { label }))
  }

  const uploadMaterials = async (jobId: string, files: File[]) => {
    await uploadOfficialJobMaterials(OFFICIAL, jobId, files, (name) => tp('uploadFail', { name }))
  }

  const maxMaterials = meta.length > 0 ? Math.max(...meta.map((item) => item.maxMaterials)) : 3
  const selectedBenefit =
    UNEMPLOYMENT_ITEMS.find((entry) => entry.jobType === benefitJobType) ?? UNEMPLOYMENT_ITEMS[0]!
  const selectedBenefitUnavailable = benefitCatalog[benefitJobType]?.available === false

  // 停保原因选项以 /stop-options 返回的官方口径为唯一来源；接口没给出时用中文兜底
  const reasonOptions = React.useMemo(() => {
    const merged: string[] = []
    for (const item of meta) {
      if (!UNIT_STOP_TYPES.includes(item.jobType)) continue
      for (const option of item.options ?? []) {
        if (option && !merged.includes(option)) merged.push(option)
      }
    }
    return merged.length > 0 ? merged : FALLBACK_STOP_REASONS
  }, [meta])

  // 离职情形必须由用户自己选；接口加载后不自动回填默认项，避免不问情况就按“个人原因”提交
  React.useEffect(() => {
    if (stopReason && reasonOptions.length > 0 && !reasonOptions.includes(stopReason)) {
      setStopReason('')
    }
  }, [reasonOptions, stopReason])

  const createAndRunStop = async (
    jobType: string,
    options: { autoResumed?: boolean; confirmed?: boolean } = {},
  ) => {
    if (busyKey) return
    if (!employeeId) {
      toast.error(t('pickEmployee'))
      return
    }
    if (!stopReason) {
      toast.error(
        '请先选择实际离职情形（单位辞退、个人主动辞职、合同到期等），系统不会默认按个人原因提交',
      )
      return
    }
    if (
      jobType === 'personnel_stop' &&
      stopReason === '单位辞退或单位提出解除劳动合同' &&
      !stopNote.trim()
    ) {
      toast.error('请填写解除劳动合同情况说明（将作为官方备注提交）')
      return
    }
    const item = STOP_ITEMS.find((entry) => entry.jobType === jobType)
    const channel = item?.channel ?? 'hrss'
    // 提交前必须由用户核对并确认实际离职情形及将提交的官方停保原因，不能点一下按钮就直接办结
    if (!options.confirmed) {
      const employee = employees.find((entry) => entry.id === employeeId)
      setPendingStop({
        jobType,
        jobLabel: item ? t(item.label) : t('stopDefault'),
        employeeName: employee?.name ?? '当前职工',
        stopReason,
        stopNote: stopNote.trim(),
        officialReason: officialStopReasonPreview(jobType, stopReason),
        channel,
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
    setBusyKey(`${jobType}:${employeeId}`)
    try {
      const created = await api<{ job: JobRow }>(`${OFFICIAL}/jobs`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: period,
          jobType,
          employeeId,
          stopReason,
          stopNote: stopNote.trim() || undefined,
          confirmed: true,
        }),
      })
      // 建任务时系统会自动生成一份申请材料；用户自选的材料只要还没挂载过就照常上传
      const pending = pendingOfficialMaterials(created.job.materials, fileList)
      if (pending.length > 0) {
        await uploadMaterials(created.job.id, pending)
      }
      if (fileList.length > 0) {
        setMaterials([])
        setFileInputKey((key) => key + 1)
      }
      await ensureCalibrated(jobType, item ? t(item.label) : t('stopDefault'), created.job.id)
      const result = await api<{
        status: string
        officialRef: string | null
        hasEvidence?: boolean
        resultSummary?: string | null
      }>(`${OFFICIAL}/jobs/${created.job.id}/run`, { method: 'POST' })
      toast.success(
        t('itemDone', {
          label: item ? t(item.label) : t('stopDefault'),
          official: result.officialRef ? t('officialNo', { ref: result.officialRef }) : '',
          evidence: result.hasEvidence ? t('evidenceSaved') : '',
        }),
      )
      setStopReason('')
      setStopNote('')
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

  const runBenefitPrecheck = async () => {
    if (benefitPrechecking) return
    setBenefitPrechecking(true)
    try {
      const res = await api<{
        ok: boolean
        eligible: boolean | null
        code: string
        message: string
        subjectName?: string
      }>(`${OFFICIAL}/unemployment/precheck`)
      setBenefitPrecheck({ eligible: res.eligible, message: res.message, code: res.code })
      if (res.ok && res.eligible === true) toast.success(res.message)
      else if (res.ok && res.eligible === false) toast.info(res.message)
      else toast.error(res.message)
    } catch (err) {
      const message = toFriendlyOr(err, '失业保险金申领资格预检失败')
      setBenefitPrecheck({ eligible: null, message, code: 'PRECHECK_FAILED' })
      toast.error(message)
    } finally {
      setBenefitPrechecking(false)
    }
  }

  const loadBenefitRecords = async () => {
    if (benefitRecordsLoading) return
    setBenefitRecordsLoading(true)
    try {
      const res = await api<{
        ok: boolean
        code: string
        message: string
        benefitPeriod: { startMonth: string; endMonth: string } | null
        treatments: Array<{ startMonth: string; endMonth: string; amount: number | null }>
        payments: Array<{
          month: string
          amount: number | null
          paidAt: string | null
          bankAccountMasked: string | null
          accountName: string | null
        }>
        totalPayments: number
        totalAmount: number
        latestPayment: {
          month: string
          amount: number | null
          paidAt: string | null
          bankAccountMasked: string | null
          accountName: string | null
        } | null
        receiving: boolean
      }>(`${OFFICIAL}/unemployment/records`)
      setBenefitRecords(res)
      let arrivalNotice: string | null = null
      if (res.ok && res.code === 'HAS_RECORD' && res.totalPayments > 0) {
        try {
          const storageKey = 'ihui-hrss-unemployment-payments-seen'
          const prevRaw = window.localStorage.getItem(storageKey)
          const prev = prevRaw === null ? null : Number(prevRaw)
          if (prev !== null && Number.isFinite(prev) && res.totalPayments > prev) {
            const diff = res.totalPayments - prev
            const latestText =
              res.latestPayment?.amount != null
                ? `，最近一笔 ${res.latestPayment.amount.toFixed(2)} 元`
                : ''
            arrivalNotice = `到账提醒：发现新增失业待遇发放 ${diff} 笔${latestText}`
          }
          window.localStorage.setItem(storageKey, String(res.totalPayments))
        } catch {}
      }
      if (arrivalNotice) toast.success(arrivalNotice)
      else if (res.ok && res.code === 'HAS_RECORD') toast.success(res.message)
      else if (res.ok) toast.info(res.message)
      else toast.error(res.message)
    } catch (err) {
      const message = toFriendlyOr(err, '查询官方失业待遇记录失败')
      setBenefitRecords({
        ok: false,
        code: 'RECORDS_FAILED',
        message,
        benefitPeriod: null,
        treatments: [],
        payments: [],
        totalPayments: 0,
        totalAmount: 0,
        latestPayment: null,
        receiving: false,
      })
      toast.error(message)
    } finally {
      setBenefitRecordsLoading(false)
    }
  }

  const loadCaseHistory = async () => {
    if (caseHistoryLoading) return
    setCaseHistoryLoading(true)
    try {
      const res = await api<{
        ok: boolean
        code: string
        message: string
        total: number
        cases: Array<{
          serialNo: string
          itemName: string
          startedAt: string | null
          status: 'completed' | 'processing'
          statusLabel: string
        }>
      }>(`${OFFICIAL}/unemployment/progress`)
      setCaseHistory(res)
      if (res.ok && res.code === 'HAS_CASE') toast.success(res.message)
      else if (res.ok) toast.info(res.message)
      else toast.error(res.message)
    } catch (err) {
      const message = toFriendlyOr(err, '查询个人办件进度失败')
      setCaseHistory({ ok: false, code: 'HISTORY_FAILED', message, total: 0, cases: [] })
      toast.error(message)
    } finally {
      setCaseHistoryLoading(false)
    }
  }

  const runAutomationCheck = async () => {
    if (automationLoading) return
    setAutomationLoading(true)
    try {
      const res = await api<{
        ok: boolean
        nextAction: string
        nextActionLabel: string
        canApply: boolean
        sessionOk: boolean
        unitSession: { ok: boolean; code: string; message: string }
        precheck: { message: string }
        records: { totalPayments: number; totalAmount: number; receiving: boolean }
        progress: {
          message: string
          total: number
          cases: Array<{
            serialNo: string
            itemName: string
            statusLabel: string
            startedAt: string | null
          }>
        }
        catalog: { availableCount: number; unavailableTitles: string[] }
      }>(`${OFFICIAL}/unemployment/automation/status`)
      setAutomationStatus(res)
      if (res.nextAction === 'READY_TO_APPLY') toast.success(res.nextActionLabel)
      else if (res.nextAction === 'WAIT_STOP_APPROVED' || res.nextAction === 'RECEIVING')
        toast.info(res.nextActionLabel)
      else toast.error(res.nextActionLabel)
    } catch (err) {
      toast.error(toFriendlyOr(err, '失业待遇一键巡检失败'))
    } finally {
      setAutomationLoading(false)
    }
  }

  const createAndRunBenefit = async (jobType: string, label: string) => {
    if (busyKey || !period) return
    setBusyKey(jobType)
    try {
      const created = await api<{ job: JobRow }>(`${OFFICIAL}/jobs`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: period,
          jobType,
          confirmed: true,
        }),
      })
      await ensureCalibrated(jobType, label, created.job.id)
      const result = await api<{
        status: string
        officialRef: string | null
        hasEvidence?: boolean
        resultSummary?: string | null
      }>(`${OFFICIAL}/jobs/${created.job.id}/run`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      })
      toast.success(
        `${label}：${result.officialRef ? `官方编号 ${result.officialRef}` : '已提交，可在用户中心查看审核进度'}`,
      )
      await load()
      await onChanged?.()
    } catch (err) {
      toast.error(toFriendlyOr(err, `${label}未完成`))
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
    // 执行历史待执行/失败任务同样必须先让用户核对确认，不能直接调用执行接口
    if (!options.confirmed) {
      setPendingRunJob(job)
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
      const result = await api<{
        status: string
        officialRef: string | null
        hasEvidence?: boolean
        resultSummary?: string | null
      }>(`${OFFICIAL}/jobs/${job.id}/run`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      })
      toast.success(
        t('itemDone', {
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
        toast.info(
          t('stillProcessing', { label: job.jobLabel, text: res.statusText ?? t('reviewing') }),
        )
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
    {
      key: 'message',
      title: t('colMessage'),
      render: (row) => row.message ?? row.resultSummary ?? '—',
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
              ? t('rowExecuting')
              : row.status === 'succeeded'
                ? t('rowDone')
                : t('rowExecute')}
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
            <Button
              variant="ghost"
              size="xs"
              className="gap-1"
              onClick={() => void downloadOfficialEvidence(row, t as unknown as EvidenceTranslator)}
            >
              <Download className="mr-1 h-3.5 w-3.5" />
              {t('downloadEvidence')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  const channels = session?.channels ?? null
  const scriptJob = scriptController.scriptJobId
    ? (jobs.find((job) => job.id === scriptController.scriptJobId) ?? null)
    : null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-label text-muted-foreground">{t('unitIntro')}</p>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
      </div>

      {error ? (
        <div className="rounded-md bg-destructive-soft p-2 text-label text-destructive">
          {t('readFailed', { msg: error })}
        </div>
      ) : null}

      <div className="grid gap-2 md:grid-cols-3">
        {CHANNEL_ITEMS.map((item) => {
          const state = channels?.[item.key]
          const available = state?.available ?? false
          const isPortalChannel = item.key === 'hrss' || item.key === 'medical'
          // 人社/医保看「单位网厅」登录态：号池里的个人网厅会话不能冒充单位已登录
          const loggedIn = isPortalChannel ? state?.unitLoggedIn === true : state?.loggedIn === true
          const portal =
            item.key === 'hrss' || item.key === 'medical' ? UNIT_PORTALS[item.key] : null
          return (
            <div
              key={item.key}
              className={`rounded-md p-2.5 text-label ${loggedIn ? 'bg-success-tint' : 'bg-warning-tint'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                <span className="flex items-center gap-1.5">
                  {loggedIn ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                  )}
                  <span>{t(item.label)}</span>
                </span>
                {portal ? (
                  <Button size="sm" variant="ghost" onClick={() => void openPortal(portal)}>
                    <ExternalLink className="mr-1 h-3.5 w-3.5" />
                    {t('openPortal')}
                  </Button>
                ) : null}
              </div>
              <p className="mt-1 text-muted-foreground">{t(item.hint)}</p>
              <p className="mt-1 break-all text-muted-foreground">
                {loggedIn
                  ? t('loggedInUrl', { url: state?.url ?? '' })
                  : isPortalChannel && state?.poolManaged
                    ? t('unitLoginPending')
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
              <option value="">请选择实际离职情形</option>
              {reasonOptions.map((option) => (
                <option key={option} value={option}>
                  {STOP_REASON_LABEL_KEYS[option] ? t(STOP_REASON_LABEL_KEYS[option]) : option}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-label">
            解除劳动合同情况说明（单位辞退时必填）
            <Input
              className={`${field} mt-1 h-8 min-w-72 shadow-none`}
              value={stopNote}
              maxLength={200}
              onChange={(e) => setStopNote(e.target.value)}
              placeholder="例如：公司经营困难解除劳动合同"
            />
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
        <p className="mt-2 text-label text-muted-foreground">
          系统不会默认按“个人原因”提交：请先按真实情况选择离职情形；选“单位辞退或单位提出解除劳动合同”时按官方“用人单位辞退”提交，并必须填写情况说明（官方备注）。
        </p>
        <ul className="mt-2 list-disc pl-5 text-label text-muted-foreground">
          {STOP_ITEMS.map((item) => (
            <li key={item.jobType}>
              {t(item.label)}：{t(item.hint)}
            </li>
          ))}
        </ul>
        {maxMaterials > 0 ? (
          <div className="mt-2 rounded-md border border-dashed border-line-container p-2 text-label">
            <p className="font-medium">{tp('materialsLabel', { max: maxMaterials })}</p>
            <p className="mt-0.5 text-muted-foreground">{tp('materialsHint')}</p>
            <Input
              key={fileInputKey}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              className="mt-1.5 block h-auto w-auto rounded-none border-0 px-0 py-0 text-label shadow-none file:mr-3 file:rounded-md file:border-0 file:bg-cta file:px-3 file:py-1.5 file:text-label file:font-normal file:text-cta-foreground hover:file:bg-cta/90"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? [])
                const check = checkOfficialMaterialFiles(picked, maxMaterials)
                if (!check.ok) {
                  if (check.code === 'count') {
                    toast.error(tp('maxMaterials', { count: maxMaterials }))
                  } else if (check.code === 'format') {
                    toast.error(tp('materialFormat', { name: check.name }))
                  } else {
                    toast.error(tp('materialTooLarge', { name: check.name }))
                  }
                  setFileInputKey((key) => key + 1)
                  return
                }
                setMaterials(picked)
              }}
            />
            {materials.length > 0 ? (
              <p className="mt-1 break-all text-muted-foreground">
                {tp('selected', { names: materials.map((file) => file.name).join('、') })}
              </p>
            ) : null}
          </div>
        ) : null}
        {employees.length === 0 ? (
          <p className="mt-1 text-label text-warning">{t('noEmployees')}</p>
        ) : null}
      </div>

      <div className="rounded-md border border-line-container p-3">
        <p className="text-title font-medium">个人失业待遇申领</p>
        <p className="mt-1 text-label text-muted-foreground">
          个人实名登录吉林省社会保险公共服务平台办理；官方按事项自动带出人员、参保、缴费及社保卡发放信息，部分事项需按页面补充材料或填写信息。线上申领失业保险金持已激活金融账户社保卡无需纸质材料，需已办理失业登记并有求职要求。
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-label">
            失业待遇事项
            <NativeSelect
              className={`${field} mt-1 h-8 min-w-72`}
              value={benefitJobType}
              onChange={(e) => setBenefitJobType(e.target.value)}
            >
              {UNEMPLOYMENT_ITEMS.map((entry) => {
                const unavailable = benefitCatalog[entry.jobType]?.available === false
                return (
                  <option key={entry.jobType} value={entry.jobType} disabled={unavailable}>
                    {entry.title}
                    {unavailable ? '（官方当前未开放）' : ''}
                  </option>
                )
              })}
            </NativeSelect>
          </label>
          <Button
            size="sm"
            disabled={automationLoading || busyKey !== null}
            onClick={() => void runAutomationCheck()}
          >
            {automationLoading ? '一键巡检中…' : '一键巡检'}
          </Button>
          {benefitJobType === 'unemployment_benefit' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={benefitPrechecking || busyKey !== null}
              onClick={() => void runBenefitPrecheck()}
            >
              {benefitPrechecking ? '官方预检中…' : '官方资格预检'}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            disabled={benefitRecordsLoading || busyKey !== null}
            onClick={() => void loadBenefitRecords()}
          >
            {benefitRecordsLoading ? '查询中…' : '查询失业待遇记录'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={caseHistoryLoading || busyKey !== null}
            onClick={() => void loadCaseHistory()}
          >
            {caseHistoryLoading ? '查询中…' : '查询办件进度'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busyKey !== null || !period || selectedBenefitUnavailable}
            onClick={() => setBenefitConfirmOpen(true)}
          >
            {busyKey === benefitJobType ? '办理中…' : '办理失业待遇事项'}
          </Button>
          <span className="text-label text-muted-foreground">
            提交前会核对确认；需使用个人登录态（吉事办扫码登录）。
          </span>
        </div>
        <p className="mt-2 text-label text-muted-foreground">
          {selectedBenefit.hint}
          {selectedBenefitUnavailable ? '（官方个人网厅当前未开放此事项，暂不能在线办理）' : ''}
        </p>
        {monitorSnapshot?.lastRunAt ? (
          <p className="mt-1 text-label text-muted-foreground">
            后台自动巡检：最近 {monitorSnapshot.lastRunAt.replace('T', ' ').slice(0, 16)}；
            {monitorSnapshot.lastStatus?.nextActionLabel ?? '巡检完成'}
            {monitorSnapshot.events[0] ? `；最新提醒：${monitorSnapshot.events[0].message}` : ''}
          </p>
        ) : null}
        {automationStatus ? (
          <div className="mt-2 rounded-md border border-line-divider p-3 text-label">
            <div className={automationStatus.canApply ? 'text-success' : 'text-foreground'}>
              一键巡检：{automationStatus.nextActionLabel}
            </div>
            <div className="mt-1 text-muted-foreground">
              个人登录态：{automationStatus.sessionOk ? '有效' : '需重新登录'}；官方可办事项：
              {automationStatus.catalog.availableCount} 项；历史到账：
              {automationStatus.records.totalPayments} 笔共{' '}
              {automationStatus.records.totalAmount.toFixed(2)} 元；个人办件：
              {automationStatus.progress.total} 条
            </div>
            <div
              className={`mt-1 ${automationStatus.unitSession.ok ? 'text-muted-foreground' : 'text-warning'}`}
            >
              单位/法人登录态：
              {automationStatus.unitSession.ok ? '有效' : automationStatus.unitSession.message}
            </div>
            {automationStatus.canApply ? (
              <div className="mt-2">
                <Button
                  size="sm"
                  disabled={busyKey !== null || !period}
                  onClick={() => {
                    setBenefitJobType('unemployment_benefit')
                    setBenefitConfirmOpen(true)
                  }}
                >
                  一键办理失业保险金申领
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {benefitPrecheck ? (
          <p
            className={`mt-1 text-label ${
              benefitPrecheck.code !== 'ELIGIBLE'
                ? 'text-warning'
                : benefitPrecheck.eligible === true
                  ? 'text-success'
                  : 'text-muted-foreground'
            }`}
          >
            官方预检：{benefitPrecheck.message}
          </p>
        ) : null}
        {benefitRecords ? (
          <div className="mt-2 rounded-md border border-line-divider p-3 text-label">
            <div
              className={
                benefitRecords.code === 'HAS_RECORD' ? 'text-foreground' : 'text-muted-foreground'
              }
            >
              {benefitRecords.ok ? benefitRecords.message : `查询未完成：${benefitRecords.message}`}
            </div>
            {benefitRecords.benefitPeriod ? (
              <div className="mt-1 text-muted-foreground">
                待遇享受期：{benefitRecords.benefitPeriod.startMonth} 至{' '}
                {benefitRecords.benefitPeriod.endMonth}
                {benefitRecords.treatments.length > 0
                  ? `；核定发放标准：${benefitRecords.treatments
                      .map((item) =>
                        item.amount !== null ? `${item.amount.toFixed(2)} 元/月` : '待核定',
                      )
                      .join('、')}`
                  : ''}
              </div>
            ) : null}
            {benefitRecords.payments.length > 0 ? (
              <div className="mt-1 text-muted-foreground">
                发放明细（共 {benefitRecords.totalPayments} 笔）：
                {benefitRecords.payments
                  .slice(0, 6)
                  .map(
                    (item) =>
                      `${item.month} ${item.amount !== null ? `${item.amount.toFixed(2)} 元` : ''}${
                        item.paidAt ? `（${item.paidAt}）` : ''
                      }`,
                  )
                  .join('；')}
                {benefitRecords.totalPayments > 6 ? ' 等' : ''}
              </div>
            ) : null}
            {benefitRecords.payments.length > 0 ? (
              <div className="mt-1 text-muted-foreground">
                到账汇总：累计发放 {benefitRecords.totalPayments} 笔共{' '}
                {benefitRecords.totalAmount.toFixed(2)} 元
                {benefitRecords.latestPayment
                  ? `；最近到账 ${benefitRecords.latestPayment.month}${
                      benefitRecords.latestPayment.amount !== null
                        ? ` ${benefitRecords.latestPayment.amount.toFixed(2)} 元`
                        : ''
                    }${benefitRecords.latestPayment.paidAt ? `（${benefitRecords.latestPayment.paidAt}）` : ''}`
                  : ''}
                ；发放状态：
                {benefitRecords.receiving ? '发放中，请关注后续每月到账' : '当前待遇期已结束'}
              </div>
            ) : null}
          </div>
        ) : null}
        {caseHistory ? (
          <div className="mt-2 rounded-md border border-line-divider p-3 text-label">
            <div
              className={
                caseHistory.code === 'HAS_CASE' ? 'text-foreground' : 'text-muted-foreground'
              }
            >
              {caseHistory.ok ? caseHistory.message : `查询未完成：${caseHistory.message}`}
            </div>
            {caseHistory.cases.length > 0 ? (
              <div className="mt-1 text-muted-foreground">
                办件明细：
                {caseHistory.cases
                  .slice(0, 5)
                  .map(
                    (item) =>
                      `${item.itemName}（流水号 ${item.serialNo}，${item.statusLabel}${
                        item.startedAt ? `，开始 ${item.startedAt}` : ''
                      }）`,
                  )
                  .join('；')}
                {caseHistory.total > 5 ? ' 等' : ''}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <OfficialScriptSection
        controller={scriptController}
        busyKey={busyKey}
        canPreflight={Boolean(
          scriptJob && scriptJob.status !== 'succeeded' && scriptJob.status !== 'running',
        )}
        preflightHint={t('preflightHint')}
      />

      <Card
        title={t('recordsTitle')}
        actions={
          <span className="text-label text-muted-foreground">{t('periodLabel', { period })}</span>
        }
      >
        <DataTable<JobRow>
          columns={columns}
          data={jobs}
          rowKey={(row) => row.id}
          emptyState={t('emptyState')}
        />
      </Card>

      <StopConfirmDialog
        open={pendingStop !== null}
        rows={
          pendingStop
            ? [
                { label: '职工', value: pendingStop.employeeName },
                { label: '办理事项', value: pendingStop.jobLabel },
                { label: '实际离职情形', value: pendingStop.stopReason },
                { label: '将提交的官方原因', value: pendingStop.officialReason },
                ...(pendingStop.stopNote
                  ? [{ label: '情况说明（官方备注）', value: pendingStop.stopNote }]
                  : []),
              ]
            : []
        }
        warning={
          pendingStop?.jobType === 'personnel_stop'
            ? '人社停保原因直接影响失业保险金“非因本人意愿中断就业”认定：单位辞退按“用人单位辞退”提交，个人主动辞职按“个人原因解除”提交。'
            : '医保减员暂停原因按官方“在职人员解除/终止劳动合同”等口径提交；请确认实际离职情形与停保日期。'
        }
        onCancel={() => setPendingStop(null)}
        onConfirm={() => {
          const target = pendingStop
          setPendingStop(null)
          if (target) void createAndRunStop(target.jobType, { confirmed: true })
        }}
      />

      <StopConfirmDialog
        open={pendingRunJob !== null}
        rows={
          pendingRunJob
            ? [
                { label: '职工', value: pendingRunJob.subjectName ?? '—' },
                { label: '办理事项', value: pendingRunJob.jobLabel },
                { label: '实际离职情形', value: pendingRunJob.stopReason ?? '—' },
                {
                  label: '将提交的官方原因',
                  value: officialStopReasonPreview(
                    pendingRunJob.jobType,
                    pendingRunJob.stopReason ?? '',
                  ),
                },
                ...(pendingRunJob.stopNote
                  ? [{ label: '情况说明（官方备注）', value: pendingRunJob.stopNote }]
                  : []),
              ]
            : []
        }
        warning="该停保任务尚未执行，请再次核对实际停保原因与官方提交口径；确认后才会提交到官方系统。"
        onCancel={() => setPendingRunJob(null)}
        onConfirm={() => {
          const target = pendingRunJob
          setPendingRunJob(null)
          if (target) void runExisting(target, { confirmed: true })
        }}
      />

      <StopConfirmDialog
        open={benefitConfirmOpen}
        title={`请确认${selectedBenefit.title}`}
        description="请核对以下信息与本人实际情况一致后再提交。申领信息会正式提交到吉林省社会保险公共服务平台；如信息不实可能承担相应责任。"
        acknowledgement="我已核对：本人符合该失业待遇事项办理条件，填报信息真实有效；如信息不实影响待遇申领或产生法律责任，由我本人承担。"
        rows={[
          { label: '办理事项', value: selectedBenefit.title },
          { label: '办理渠道', value: '吉林省社会保险公共服务平台（个人实名登录）' },
          { label: '事项说明', value: selectedBenefit.hint },
        ]}
        warning="官方页面会自动核对人员、参保、缴费、失业登记及社保卡发放信息；如页面要求补充填写或上传材料，按官方预检校准结果办理。审核结果以社保经办机构为准。"
        onCancel={() => setBenefitConfirmOpen(false)}
        onConfirm={() => {
          setBenefitConfirmOpen(false)
          void createAndRunBenefit(selectedBenefit.jobType, selectedBenefit.title)
        }}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
