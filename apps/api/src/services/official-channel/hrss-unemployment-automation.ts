// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { privateUploadsDir } from '../../utils/upload-paths.js'
import {
  precheckHrssUnemploymentBenefit,
  type HrssUnemploymentBenefitPrecheck,
} from './hrss-unemployment-precheck.js'
import {
  probeHrssServerSession,
  resolveHrssAccountLabelFromCookies,
} from './hrss-server-client.js'
import {
  listOfficialSessionPayloads,
  loadLatestPersonalHrssPayload,
} from './official-session-vault.js'
import {
  fetchHrssUnemploymentRecords,
  type HrssUnemploymentRecordsResult,
} from './hrss-unemployment-records.js'
import {
  fetchHrssPersonalCaseHistory,
  type HrssPersonalCaseHistoryResult,
} from './hrss-personal-case-history.js'
import {
  fetchHrssUnemploymentCatalog,
  type HrssUnemploymentCatalogResult,
} from './hrss-unemployment-catalog.js'

export type HrssUnemploymentNextAction =
  | 'READY_TO_APPLY'
  | 'WAIT_STOP_APPROVED'
  | 'NOT_ELIGIBLE'
  | 'RECEIVING'
  | 'SESSION_REQUIRED'
  | 'UNKNOWN'

export interface HrssUnemploymentAutomationStatus {
  ok: boolean
  checkedAt: string
  nextAction: HrssUnemploymentNextAction
  nextActionLabel: string
  canApply: boolean
  sessionOk: boolean
  unitSession: {
    ok: boolean
    code: string
    message: string
    accountLabel?: string
  }
  precheck: Pick<HrssUnemploymentBenefitPrecheck, 'ok' | 'eligible' | 'code' | 'message' | 'subjectName'>
  records: {
    ok: boolean
    code: string
    message: string
    benefitPeriod: HrssUnemploymentRecordsResult['benefitPeriod']
    totalPayments: number
    totalAmount: number
    receiving: boolean
    latestPayment: HrssUnemploymentRecordsResult['latestPayment']
  }
  progress: Pick<HrssPersonalCaseHistoryResult, 'ok' | 'code' | 'message' | 'total' | 'cases'>
  catalog: {
    ok: boolean
    code: string
    message: string
    availableCount: number
    unavailableTitles: string[]
  }
}

/**
 * 检查人社号池里单位/法人会话是否仍有效（只读探活）。
 * 停保审核进度属于单位办件，必须由单位/法人登录态查询；个人登录态不能代替。
 */
export async function checkHrssUnitSessionHealth(checkedAt = new Date().toISOString()): Promise<{
  ok: boolean
  code: string
  message: string
  accountLabel?: string
}> {
  const payloads = await listOfficialSessionPayloads('hrss').catch(() => [])
  const unitPayloads = payloads.filter((item) => {
    const label = String(item.accountLabel ?? item.accountKey ?? '')
    return label.length > 0 && !label.includes('个人')
  })
  if (unitPayloads.length === 0) {
    return {
      ok: false,
      code: 'MISSING',
      message: '号池没有单位/法人人社登录态，无法自动回查单位停保审核状态',
    }
  }
  for (const payload of unitPayloads.slice(0, 3)) {
    const probe = await probeHrssServerSession(payload).catch(() => null)
    if (probe?.ok) {
      // 必须按官方 userType 复核当前票据真实身份：旧号池文件可能被页面文字误存成“李春川”，
      // 若其实拿的是个人票据，不能冒充单位/法人登录态。
      const resolved = await resolveHrssAccountLabelFromCookies(payload).catch(() => null)
      if (resolved?.includes('（个人）')) continue
      const label = String(resolved || payload.accountLabel || payload.accountKey || '')
      return {
        ok: true,
        code: 'VALID',
        message: `单位/法人人社登录态有效${label ? `（${label}）` : ''}`,
        accountLabel: label || undefined,
      }
    }
  }
  return {
    ok: false,
    code: 'EXPIRED',
    message: '单位/法人人社登录态已过期，无法自动回查单位停保审核状态；重新登录单位网厅后可恢复',
  }
}

/**
 * 校验个人实名（UT01）人社会话是否真实可用：只认个人标签文件，不拿单位/法人会话冒充。
 */
export async function checkHrssPersonalSessionHealth(): Promise<{
  ok: boolean
  code: string
  message: string
  accountLabel?: string
}> {
  const payload = await loadLatestPersonalHrssPayload().catch(() => null)
  if (!payload) {
    return {
      ok: false,
      code: 'MISSING',
      message: '号池没有个人实名人社登录态，请重新登录个人网厅',
    }
  }
  const probe = await probeHrssServerSession(payload).catch(() => null)
  if (probe?.ok) {
    return {
      ok: true,
      code: 'VALID',
      message: `个人实名人社登录态有效（${payload.accountLabel}）`,
      accountLabel: payload.accountLabel,
    }
  }
  return {
    ok: false,
    code: 'EXPIRED',
    message: '个人实名人社登录态已过期，需要重新登录个人网厅后再恢复',
    accountLabel: payload.accountLabel,
  }
}

/**
 * 失业待遇“一键巡检”总控（只读，绝不提交任何业务）。
 * 复用已校准的四个官方查询能力，汇总当前登录态、失业金资格、历史待遇到账、个人办件进度和官方可办事项，
 * 给出下一步唯一动作建议；需要提交时由前端弹出确认框，由用户确认后再走既有官方代办任务。
 */
export async function runHrssUnemploymentAutomationStatus(): Promise<HrssUnemploymentAutomationStatus> {
  const checkedAt = new Date().toISOString()
  const precheck = await precheckHrssUnemploymentBenefit().catch((err) => ({
    ok: false,
    eligible: null,
    code: 'PRECHECK_ERROR',
    message: err instanceof Error ? err.message : '官方资格预检异常',
    serviceName: '失业保险金申领',
    checkedAt,
  }))
  const records = await fetchHrssUnemploymentRecords().catch(() => null)
  const progress = await fetchHrssPersonalCaseHistory('失业').catch(() => null)
  const catalog = await fetchHrssUnemploymentCatalog().catch(() => null)
  const unitSession = await checkHrssUnitSessionHealth(checkedAt)

  const sessionOk = Boolean(precheck.ok || records?.ok || progress?.ok || catalog?.ok)
  const sessionMessage = !sessionOk
    ? precheck.code === 'SESSION_MISSING'
      ? '号池没有个人实名登录态，请先完成个人扫码登录'
      : precheck.code === 'PERSONAL_LOGIN_REQUIRED'
        ? '当前有效人社会话不是个人实名登录，请先以本人个人身份登录'
        : precheck.message || '人社个人登录态不可用，请重新登录个人网厅'
    : '个人实名登录态有效'

  const recordsSummary = {
    ok: records?.ok ?? false,
    code: records?.code ?? 'RECORDS_UNAVAILABLE',
    message: records?.message ?? '未查询到官方失业待遇记录',
    benefitPeriod: records?.benefitPeriod ?? null,
    totalPayments: records?.totalPayments ?? 0,
    totalAmount: records?.totalAmount ?? 0,
    receiving: records?.receiving ?? false,
    latestPayment: records?.latestPayment ?? null,
  }
  const progressSummary = {
    ok: progress?.ok ?? false,
    code: progress?.code ?? 'PROGRESS_UNAVAILABLE',
    message: progress?.message ?? '未查询到个人办件进度',
    total: progress?.total ?? 0,
    cases: progress?.cases ?? [],
  }
  const catalogItems = catalog?.items ?? []
  const catalogSummary = {
    ok: catalog?.ok ?? false,
    code: catalog?.code ?? 'CATALOG_UNAVAILABLE',
    message: catalog?.message ?? '未获取到官方事项目录',
    availableCount: catalogItems.filter((item) => item.available).length,
    unavailableTitles: catalogItems.filter((item) => !item.available).map((item) => item.title),
  }

  let nextAction: HrssUnemploymentNextAction = 'UNKNOWN'
  let nextActionLabel = '一键巡检暂未完成，请稍后重试'
  let canApply = false
  if (recordsSummary.ok && recordsSummary.receiving) {
    nextAction = 'RECEIVING'
    nextActionLabel = '当前正在领取失业待遇，请关注每月官方发放到账'
  } else if (precheck.ok && precheck.eligible === true) {
    nextAction = 'READY_TO_APPLY'
    nextActionLabel = '官方资格预检通过，可以核对确认后一键办理失业保险金申领'
    canApply = true
  } else if (precheck.ok && precheck.eligible === false) {
    if (precheck.message.includes('不是停保状态')) {
      nextAction = 'WAIT_STOP_APPROVED'
      nextActionLabel = `等待单位停保审核通过：当前官方提示“${precheck.message}”`
    } else {
      nextAction = 'NOT_ELIGIBLE'
      nextActionLabel = `暂不符合失业保险金申领条件：${precheck.message}`
    }
  } else if (!sessionOk) {
    nextAction = 'SESSION_REQUIRED'
    nextActionLabel = sessionMessage
  } else {
    nextActionLabel = `官方资格预检未完成：${precheck.message || '请稍后重试'}`
  }

  return {
    ok: true,
    checkedAt,
    nextAction,
    nextActionLabel,
    canApply,
    sessionOk,
    unitSession,
    precheck: {
      ok: precheck.ok,
      eligible: precheck.eligible,
      code: precheck.code,
      message: precheck.message,
      subjectName: 'subjectName' in precheck ? precheck.subjectName : null,
    },
    records: recordsSummary,
    progress: progressSummary,
    catalog: catalogSummary,
  }
}

export interface HrssUnemploymentMonitorEvent {
  at: string
  type: 'state-changed' | 'stop-approved' | 'payment-arrived'
  message: string
}

export interface HrssUnemploymentMonitorSnapshot {
  lastRunAt: string | null
  lastStatus: HrssUnemploymentAutomationStatus | null
  events: HrssUnemploymentMonitorEvent[]
}

let lastStatus: HrssUnemploymentAutomationStatus | null = null
let lastRunAt: string | null = null
let monitorEvents: HrssUnemploymentMonitorEvent[] = []
let monitorRunning = false
let monitorStateLoaded = false

function monitorStateFile(): string {
  return join(privateUploadsDir(), 'social-insurance-monitor', 'unemployment-monitor.json')
}

function ensureMonitorStateLoaded(): void {
  if (monitorStateLoaded) return
  monitorStateLoaded = true
  try {
    const path = monitorStateFile()
    if (!existsSync(path)) return
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<HrssUnemploymentMonitorSnapshot>
    if (parsed && typeof parsed === 'object') {
      lastRunAt = typeof parsed.lastRunAt === 'string' ? parsed.lastRunAt : null
      lastStatus = parsed.lastStatus && typeof parsed.lastStatus === 'object' ? parsed.lastStatus : null
      monitorEvents = Array.isArray(parsed.events) ? parsed.events.slice(0, 20) : []
    }
  } catch {}
}

function persistMonitorState(): void {
  try {
    const path = monitorStateFile()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(
      path,
      JSON.stringify({ lastRunAt, lastStatus, events: monitorEvents }, null, 2),
      'utf8',
    )
  } catch {}
}

export function unemploymentMonitorSnapshot(): HrssUnemploymentMonitorSnapshot {
  ensureMonitorStateLoaded()
  return {
    lastRunAt,
    lastStatus,
    events: [...monitorEvents],
  }
}

/**
 * 后台定时巡检一轮：复用一键巡检总控，与上一轮对比状态和发放笔数，记录变更事件。
 * 只读，不提交；由 apps/api/src/jobs/unemployment-monitor.ts 调度。
 */
export async function runHrssUnemploymentMonitorOnce(): Promise<HrssUnemploymentMonitorSnapshot> {
  if (monitorRunning) return unemploymentMonitorSnapshot()
  ensureMonitorStateLoaded()
  monitorRunning = true
  try {
    const status = await runHrssUnemploymentAutomationStatus()
    const at = status.checkedAt
    if (lastStatus) {
      if (lastStatus.nextAction !== status.nextAction) {
        const stopApproved =
          lastStatus.nextAction === 'WAIT_STOP_APPROVED' && status.nextAction === 'READY_TO_APPLY'
        monitorEvents.unshift({
          at,
          type: stopApproved ? 'stop-approved' : 'state-changed',
          message: stopApproved
            ? '单位停保审核已通过，官方失业金资格预检已通过，可以核对确认后一键申领失业保险金'
            : `失业待遇巡检状态变更：${lastStatus.nextActionLabel} → ${status.nextActionLabel}`,
        })
      }
      const prevCount = lastStatus.records.totalPayments
      const nextCount = status.records.totalPayments
      if (nextCount > prevCount) {
        const latest = status.records.latestPayment
        monitorEvents.unshift({
          at,
          type: 'payment-arrived',
          message: `发现新增失业待遇发放 ${nextCount - prevCount} 笔${
            latest?.amount != null ? `，最近一笔 ${latest.amount.toFixed(2)} 元` : ''
          }`,
        })
      }
    }
    lastStatus = status
    lastRunAt = at
    monitorEvents = monitorEvents.slice(0, 20)
    persistMonitorState()
    return unemploymentMonitorSnapshot()
  } finally {
    monitorRunning = false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
