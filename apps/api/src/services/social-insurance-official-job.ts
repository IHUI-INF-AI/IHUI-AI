// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保官方渠道代办(2026-12-14)。
 *
 * 这里做的是**真的在官方页面上办事**,不是再写一份“请人工去办”的提示:
 *   · 申报:在已登录的电子税务局页面填表提交,取回受理编号;
 *   · 缴款:触发企业自己签的三方协议扣款,取回缴款流水号与实缴金额;
 *   · 证明:从官方页面取回完税/缴费证明 PDF,原样存证(不生成、不重排)。
 *
 * 两条硬边界写在代码里,不是写在说明里:
 *   1. 脚本未校准(calibrated=false)一律不执行 —— 防止拿猜出来的按钮去点缴款;
 *   2. 证据必须是官方税务域 https 地址下的真实 PDF,否则拒收 —— 防止自己排一张凭证。
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { and, desc, eq, inArray, isNull, notInArray } from 'drizzle-orm'

import { db } from '../db/index.js'
import { privateUploadsDir } from '../utils/upload-paths.js'
import {
  CdpSession,
  findOfficialTarget,
  listCdpTargets,
  type CdpTarget,
} from './official-channel/cdp-client.js'
import {
  classifyOfficialLogin,
  parseOfficialProfileHints,
  type OfficialProfileHints,
} from './official-channel/profile-hints.js'
import { inspectOfficialEvidence } from './official-channel/evidence-guard.js'
import {
  parseOfficialJobResult,
  type OfficialJobResultState,
} from './official-channel/official-portal-ledger.js'
import { readOfficialApiCatalog } from './official-channel/official-api-catalog.js'
import { classifyTaxPoolSessionSignal, listTaxSessions } from './tax-session-vault.js'
import {
  ensureOfficialChannelTarget,
  listOfficialSessions,
  restoreLatestOfficialSession,
  OFFICIAL_SESSION_ENTRY_URLS,
} from './official-channel/official-session-vault.js'
import {
  JOB_RESULT_QUERY_MENUS,
  isLoggedInOfficialPage,
  isUnitMedicalHallLoggedIn,
  readOfficialQueryPages,
} from './official-channel/portal-reader.js'
import { triageOfficialFailure } from './official-channel/failure-triage.js'
import { hasMedicalServerSession } from './official-channel/medical-server-api.js'
import {
  saveOfficialSessionFromTargetSmart,
} from './official-channel/hrss-server-client.js'
import {
  checkHrssPersonalSessionHealth,
  checkHrssUnitSessionHealth,
} from './official-channel/hrss-unemployment-automation.js'
import {
  prepareHrssPageInfo,
  probeHrssInPage,
  readOfficialPageInfoSafe,
} from './official-channel/official-page-guard.js'
import {
  generateStopApplicationMaterial,
  shouldAutoGenerateStopMaterial,
  stopMaterialLimit,
} from './official-channel/auto-materials.js'
import {
  isOfficialChannelUrl,
  OFFICIAL_CHANNEL_LABELS,
  OFFICIAL_CHANNELS,
  type OfficialChannel,
} from './official-channel/official-domains.js'
import {
  checkProfileStopEligibility,
  DEFAULT_STOP_REASON,
  defaultScriptFor,
  defaultStopNoteFor,
  invalidStopReasonMessage,
  isStopJobType,
  isStopReasonRequired,
  JOB_TYPE_LABELS,
  officialJobChannel,
  officialStopReasonFor,
  PROFILE_STOP_JOB_TYPES,
  STOP_NOTE_HINT,
  STOP_REASON_OPTIONS,
  stopNoteDefaultsFor,
  stopReasonOptionsFor,
  stopSubjectKind,
  UNEMPLOYMENT_SERVICE_JOB_TYPES,
} from './official-channel/social-insurance-scripts.js'
import { precheckHrssUnemploymentBenefit } from './official-channel/hrss-unemployment-precheck.js'
import {
  decodeDataUrl,
  runSteps,
  StepError,
  validateSteps,
  type OfficialStep,
  type StepRunResult,
} from './official-channel/step-runner.js'
import {
  socialInsuranceEmployee,
  socialInsuranceOfficialJob,
  socialInsuranceOfficialScript,
  socialInsuranceProfile,
  socialInsuranceUnitReceipt,
} from './social-insurance-tables.js'

export const OFFICIAL_JOB_TYPES = [
  'salary',
  'personnel',
  'personnel_change',
  'personnel_stop',
  'medical_stop',
  'flexible_hrss_stop',
  'flexible_medical_stop',
  'resident_medical_stop',
  'unemployment_benefit',
  'unemployment_subsidy',
  'unemployment_funeral_benefit',
  'unemployment_lump_sum',
  'unemployment_transfer_in',
  'unemployment_account_maintain',
  'unemployment_pension_contribution',
  'unemployment_terminate',
  'unemployment_overpay_register',
  'unemployment_overpay_repay',
  'vocational_skill_subsidy',
  'declaration',
  'assessment',
  'payment',
  'proof',
  'records',
  'agreement',
  'statistics',
  'project',
  'transfer',
  'refund',
  'personal',
] as const
type OfficialJobType = (typeof OFFICIAL_JOB_TYPES)[number]

/** 停保类事项覆盖的险种:社保停保去养老/失业/工伤,医保停保去医疗/生育 */
const STOP_INSURANCE_TYPES: Record<string, readonly string[]> = {
  personnel_stop: ['pension', 'unemployment', 'injury'],
  medical_stop: ['medical', 'maternity'],
  flexible_hrss_stop: ['pension'],
  flexible_medical_stop: ['medical'],
  resident_medical_stop: ['medical'],
}

/** 停保任务缺少/不合法的职工档案等输入错误,路由层按业务错误 400 返回 */
function jobInputError(message: string, code: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string }
  err.code = code
  return err
}

/** 查询/工具类事项没有受理编号，取回的是官方页面结果摘要 */
const QUERY_JOB_TYPES = new Set<string>([
  'records',
  'agreement',
  'statistics',
  'project',
  'transfer',
  'personal',
])

/** 这几类会写到回执台账；其余事项只留代办记录 */
const RECEIPT_JOB_TYPES = new Set<string>(['declaration', 'payment', 'proof'])

export function isOfficialJobType(value: unknown): value is OfficialJobType {
  return typeof value === 'string' && (OFFICIAL_JOB_TYPES as readonly string[]).includes(value)
}

/** 停保类与失业金申领等涉及个人权益的提交类事项，必须由用户核对确认后才能建任务/执行 */
export function officialJobRequiresUserConfirm(jobType: string): boolean {
  return stopSubjectKind(jobType) !== null || UNEMPLOYMENT_SERVICE_JOB_TYPES.has(jobType)
}

interface OfficialJobRow {
  id: string
  periodMonth: string
  jobType: string
  status: string
  officialRef: string | null
  amount: string | null
  evidenceSha256: string | null
  evidenceSourceUrl: string | null
  employeeId: string | null
  profileId: string | null
  subjectName: string | null
  subjectIdCard: string | null
  stopReason: string | null
  stopNote: string | null
  stopDate: string | null
  materials: { path: string; name: string; mime?: string; size?: number; sha256?: string }[]
  resultSummary: string | null
  message: string | null
  logLines: string[]
  attempts: number
  startedAt: Date | null
  finishedAt: Date | null
  createdAt: Date
}

/** 只把能对外说的字段列出来,证据存放路径不出接口 */
function toPublicJob(row: OfficialJobRow) {
  return {
    id: row.id,
    periodMonth: row.periodMonth,
    jobType: row.jobType,
    jobLabel: JOB_TYPE_LABELS[row.jobType] ?? row.jobType,
    channel: officialJobChannel(row.jobType),
    status: row.status,
    officialRef: row.officialRef,
    amount: row.amount,
    hasEvidence: Boolean(row.evidenceSha256),
    evidenceSha256: row.evidenceSha256,
    evidenceSourceUrl: row.evidenceSourceUrl,
    employeeId: row.employeeId ?? null,
    profileId: row.profileId ?? null,
    subjectKind: stopSubjectKind(row.jobType),
    subjectName: row.subjectName ?? null,
    subjectIdCard: row.subjectIdCard ?? null,
    stopReason: row.stopReason ?? null,
    stopNote: row.stopNote ?? null,
    stopDate: row.stopDate ?? null,
    materials: (row.materials ?? []).map((item) => ({
      name: item.name,
      mime: item.mime ?? null,
      size: item.size ?? null,
    })),
    resultSummary: row.resultSummary ?? null,
    message: row.message,
    logLines: row.logLines ?? [],
    attempts: row.attempts,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    createdAt: row.createdAt,
  }
}

export async function listOfficialJobs(
  period: string,
  options?: { scope?: 'unit' | 'personal'; profileId?: string | null },
) {
  const conditions = [eq(socialInsuranceOfficialJob.periodMonth, period)]
  if (options?.scope === 'unit') {
    conditions.push(notInArray(socialInsuranceOfficialJob.jobType, [...PROFILE_STOP_JOB_TYPES]))
  } else if (options?.scope === 'personal') {
    conditions.push(inArray(socialInsuranceOfficialJob.jobType, [...PROFILE_STOP_JOB_TYPES]))
    if (options.profileId) {
      conditions.push(eq(socialInsuranceOfficialJob.profileId, options.profileId))
    }
  }
  const rows = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(and(...conditions))
    .orderBy(desc(socialInsuranceOfficialJob.createdAt))
    .limit(50)
  return rows.map((row) => toPublicJob(row as unknown as OfficialJobRow))
}

interface OfficialJobSubjectInput {
  employeeId?: string | null
  profileId?: string | null
  stopReason?: string | null
  stopDate?: string | null
  stopNote?: string | null
  /** 停保类事项必须由用户核对确认实际停保情形后才允许建任务/执行 */
  confirmed?: boolean
}

export async function ensureOfficialJob(
  period: string,
  jobType: OfficialJobType,
  operatorId: string | null,
  subject?: OfficialJobSubjectInput,
) {
  const finishJob = async (row: typeof socialInsuranceOfficialJob.$inferSelect) => {
    const jobRow = row as unknown as OfficialJobRow
    try {
      const ensured = await ensureOfficialJobAutoMaterials(jobRow.id, operatorId)
      return toPublicJob(ensured.job)
    } catch {
      // 自动生成材料失败不阻断建任务；预检/正式执行时还会再次尝试，并给出明确提示
      return toPublicJob(jobRow)
    }
  }
  const subjectKind = stopSubjectKind(jobType)
  // 根治：停保类及失业金申领必须先由用户核对实际情况并显式确认，任何接口调用都不能跳过确认直接建任务
  if (officialJobRequiresUserConfirm(jobType) && subject?.confirmed !== true) {
    throw jobInputError('该事项提交前必须由用户核对确认实际情况，确认后才能提交', 'STOP_CONFIRM_REQUIRED')
  }
  const employeeId = subjectKind === 'employee' ? (subject?.employeeId ?? null) : null
  const profileId = subjectKind === 'profile' ? (subject?.profileId ?? null) : null
  let employee: typeof socialInsuranceEmployee.$inferSelect | null = null
  let profile: typeof socialInsuranceProfile.$inferSelect | null = null
  let stopDate: string | null = null
  let stopReason: string | null = subjectKind ? subject?.stopReason?.trim() || null : null
  let stopNote: string | null = subjectKind ? subject?.stopNote?.trim().slice(0, 200) || null : null

  if (subjectKind === 'employee') {
    if (!employeeId) {
      throw jobInputError('停保事项需要先选择职工档案', 'EMPLOYEE_REQUIRED')
    }
    const rows = await db
      .select()
      .from(socialInsuranceEmployee)
      .where(eq(socialInsuranceEmployee.id, employeeId))
      .limit(1)
    employee = rows[0] ?? null
    if (!employee) throw jobInputError('职工档案不存在', 'EMPLOYEE_NOT_FOUND')
    if (!employee.idCard?.trim()) {
      throw jobInputError(
        '职工档案缺少身份证号，无法在官方页面定位人员',
        'EMPLOYEE_ID_CARD_MISSING',
      )
    }
    if (employee.status === 'stopped') {
      throw jobInputError('该职工档案已是停缴状态，无需重复办理', 'EMPLOYEE_ALREADY_STOPPED')
    }
    if (isStopReasonRequired(jobType) && !stopReason) {
      throw jobInputError('请选择停保原因', 'STOP_REASON_REQUIRED')
    }
    if (!stopReason) stopReason = DEFAULT_STOP_REASON[jobType] ?? null
  } else if (subjectKind === 'profile') {
    if (!profileId) {
      throw jobInputError('个人停保事项需要先保存个人参保档案', 'PROFILE_REQUIRED')
    }
    if (!operatorId) {
      throw jobInputError('未登录，无法办理个人参保停保', 'PROFILE_FORBIDDEN')
    }
    const rows = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, profileId))
      .limit(1)
    profile = rows[0] ?? null
    if (!profile) throw jobInputError('个人参保档案不存在', 'PROFILE_NOT_FOUND')
    if (profile.userId !== operatorId) {
      throw jobInputError('只能办理当前登录人自己的个人参保停保', 'PROFILE_FORBIDDEN')
    }
    if (!profile.insuredIdCard?.trim()) {
      throw jobInputError(
        '个人参保档案缺少身份证号，无法在官方页面定位人员',
        'PROFILE_ID_CARD_MISSING',
      )
    }
    const eligibility = checkProfileStopEligibility(jobType, profile)
    if (!eligibility.ok) throw jobInputError(eligibility.message, eligibility.code)
    if (isStopReasonRequired(jobType) && !stopReason) {
      throw jobInputError('请选择停保原因', 'STOP_REASON_REQUIRED')
    }
    if (!stopReason) stopReason = DEFAULT_STOP_REASON[jobType] ?? null
    const fallbackDate = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
    stopDate = subject?.stopDate?.trim() || fallbackDate
    const parsedStopDate = new Date(`${stopDate}T00:00:00Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(stopDate) ||
      Number.isNaN(parsedStopDate.getTime()) ||
      parsedStopDate.toISOString().slice(0, 10) !== stopDate
    ) {
      throw jobInputError('停保日期不正确，应为有效日期（YYYY-MM-DD）', 'STOP_DATE_INVALID')
    }
  }

  // 停保原因必须是官方平台给出的选项之一，乱码/自造原因直接拒绝，避免把错值带到官方页面
  if (subjectKind) {
    const invalidReason = invalidStopReasonMessage(jobType, stopReason)
    if (invalidReason) throw jobInputError(invalidReason, 'STOP_REASON_INVALID')
  }

  // 用户没填备注时，按官方答复自动补上对应原因的固定备注，避免因漏填官方话术被退回
  if (subjectKind && !stopNote) {
    const defaultNote = defaultStopNoteFor(jobType, stopReason)
    if (defaultNote) stopNote = defaultNote
  }
  // 单位辞退属于“非因本人意愿中断就业”的停保口径，必须把真实解除情况作为官方备注一并提交
  if (
    jobType === 'personnel_stop' &&
    stopReason &&
    officialStopReasonFor('personnel_stop', stopReason) === '用人单位辞退' &&
    !stopNote
  ) {
    throw jobInputError(
      '停保原因选择单位辞退/单位提出解除劳动合同时，请填写解除劳动合同情况说明（将作为官方备注提交）',
      'STOP_NOTE_REQUIRED',
    )
  }

  const scopeFilter =
    subjectKind === 'employee' && employeeId
      ? eq(socialInsuranceOfficialJob.employeeId, employeeId)
      : subjectKind === 'profile' && profileId
        ? eq(socialInsuranceOfficialJob.profileId, profileId)
        : and(
            isNull(socialInsuranceOfficialJob.employeeId),
            isNull(socialInsuranceOfficialJob.profileId),
          )

  const existing = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(
      and(
        eq(socialInsuranceOfficialJob.periodMonth, period),
        eq(socialInsuranceOfficialJob.jobType, jobType),
        scopeFilter,
      ),
    )
    .limit(1)
  if (existing.length > 0) {
    const cur = existing[0]!
    if (cur.status === 'running') {
      throw jobInputError('该事项正在执行，请稍后再试', 'JOB_RUNNING')
    }
    if (cur.status === 'succeeded') {
      throw jobInputError(
        '该事项本账期已经办成，无需重复办理；如已重新参保，请先更新参保档案后再办理',
        'JOB_ALREADY_SUCCEEDED',
      )
    }
    // 上次失败/未登录/待校准时用户改了原因、日期、备注或档案信息:直接刷新同一条任务并回到待执行,不另建重复任务
    const [refreshed] = await db
      .update(socialInsuranceOfficialJob)
      .set({
        operatorId,
        employeeId: subjectKind === 'employee' ? employeeId : null,
        profileId: subjectKind === 'profile' ? profileId : null,
        subjectName: employee?.name ?? profile?.insuredName ?? null,
        subjectIdCard: employee?.idCard?.trim() || profile?.insuredIdCard?.trim() || null,
        stopReason,
        stopNote,
        stopDate: subjectKind === 'profile' ? stopDate : null,
        status: 'pending',
        message: null,
        logLines: [],
        officialRef: null,
        evidencePath: null,
        evidenceSha256: null,
        evidenceSourceUrl: null,
        resultSummary: null,
        startedAt: null,
        finishedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(socialInsuranceOfficialJob.id, cur.id))
      .returning()
    return finishJob(refreshed ?? cur)
  }

  try {
    const [created] = await db
      .insert(socialInsuranceOfficialJob)
      .values({
        periodMonth: period,
        jobType,
        operatorId,
        status: 'pending',
        employeeId: subjectKind === 'employee' ? employeeId : null,
        profileId: subjectKind === 'profile' ? profileId : null,
        subjectName: employee?.name ?? profile?.insuredName ?? null,
        subjectIdCard: employee?.idCard?.trim() || profile?.insuredIdCard?.trim() || null,
        stopReason,
        stopNote,
        stopDate: subjectKind === 'profile' ? stopDate : null,
      })
      .returning()
    if (!created) throw new Error('创建代办任务失败')
    return finishJob(created)
  } catch (err) {
    // 并发建同一任务时唯一索引会冲突:回查已建好的那一条
    const again = await db
      .select()
      .from(socialInsuranceOfficialJob)
      .where(
        and(
          eq(socialInsuranceOfficialJob.periodMonth, period),
          eq(socialInsuranceOfficialJob.jobType, jobType),
          scopeFilter,
        ),
      )
      .limit(1)
    if (again[0]) return finishJob(again[0])
    throw err
  }
}

export async function loadOfficialScript(jobType: string) {
  const rows = await db
    .select()
    .from(socialInsuranceOfficialScript)
    .where(eq(socialInsuranceOfficialScript.jobType, jobType))
    .limit(1)
  const row = rows[0]
  if (row) {
    return {
      calibrated: row.calibrated,
      steps: (row.steps ?? []) as OfficialStep[],
      note: row.note,
      calibratedAt: row.calibratedAt,
      version: row.version,
    }
  }
  const draft = defaultScriptFor(jobType)
  return {
    calibrated: false,
    steps: draft.steps,
    note: draft.note,
    calibratedAt: null,
    version: 0,
  }
}

export interface OfficialScriptState {
  calibrated: boolean
  stepsCount: number
  note: string | null
  calibratedAt: Date | null
  version: number
}

/** 批量读取官方页面脚本校准状态(申报/缴款/凭证总控共用,一次查询,缺行视为未校准) */
export async function loadOfficialScriptStates(
  jobTypes: readonly string[],
): Promise<Record<string, OfficialScriptState>> {
  const keys = [...new Set(jobTypes.map((key) => String(key || '').trim()).filter(Boolean))]
  const states: Record<string, OfficialScriptState> = {}
  if (keys.length === 0) return states
  const rows = await db
    .select({
      jobType: socialInsuranceOfficialScript.jobType,
      calibrated: socialInsuranceOfficialScript.calibrated,
      steps: socialInsuranceOfficialScript.steps,
      note: socialInsuranceOfficialScript.note,
      calibratedAt: socialInsuranceOfficialScript.calibratedAt,
      version: socialInsuranceOfficialScript.version,
    })
    .from(socialInsuranceOfficialScript)
    .where(inArray(socialInsuranceOfficialScript.jobType, keys))
  for (const row of rows) {
    const steps = Array.isArray(row.steps) ? row.steps : []
    states[row.jobType] = {
      calibrated: Boolean(row.calibrated) && steps.length > 0,
      stepsCount: steps.length,
      note: row.note ?? null,
      calibratedAt: row.calibratedAt ?? null,
      version: row.version ?? 0,
    }
  }
  return states
}

export async function saveOfficialScript(input: {
  jobType: string
  steps: unknown
  operatorId: string | null
  note?: string | null
}) {
  const check = validateSteps(input.steps)
  if (!check.ok) throw new Error(check.reason)
  const steps = input.steps as OfficialStep[]
  const note = input.note?.trim() || defaultScriptFor(input.jobType).note
  const existing = await db
    .select({
      id: socialInsuranceOfficialScript.id,
      version: socialInsuranceOfficialScript.version,
    })
    .from(socialInsuranceOfficialScript)
    .where(eq(socialInsuranceOfficialScript.jobType, input.jobType))
    .limit(1)
  const prev = existing[0]
  if (prev) {
    await db
      .update(socialInsuranceOfficialScript)
      .set({
        steps,
        note,
        calibrated: true,
        calibratedBy: input.operatorId,
        calibratedAt: new Date(),
        version: prev.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(socialInsuranceOfficialScript.id, prev.id))
  } else {
    await db.insert(socialInsuranceOfficialScript).values({
      jobType: input.jobType,
      steps,
      note,
      calibrated: true,
      calibratedBy: input.operatorId,
      calibratedAt: new Date(),
      version: 1,
    })
  }
  return { saved: true }
}

/** 各渠道没检测到已登录页面时的引导话术(面向业务中文) */
const CHANNEL_SESSION_HINTS: Record<OfficialChannel, string> = {
  tax: '内置浏览器里还没有已登录的电子税务局页面。先在右侧工作区打开电子税务局并完成登录，再回来执行代办。',
  hrss: '内置浏览器里还没有已登录的吉林省社会保险公共服务平台页面。先在右侧工作区打开平台，用“吉事办”扫码登录（单位职工或灵活就业个人身份），再回来执行停保。',
  medical:
    '内置浏览器里还没有已登录的吉林省医疗保障信息平台网上服务大厅页面。先在右侧工作区打开网上服务大厅，用单位经办人账号或“国家医保服务平台”APP 个人扫码登录，再回来执行停保。',
}

interface OfficialChannelSession {
  available: boolean
  /** true=已进入办事页面; false=打开的是登录页/需扫码登录; null=页面上看不出登录态 */
  loggedIn: boolean | null
  url: string | null
  title: string | null
  message: string
  /** 本次是否用自动保存的网厅会话恢复了登录态 */
  restoredFromSavedSession?: boolean
  /** 会话由服务端号池托管，状态来自号池而非当前打开的页面 */
  poolManaged?: boolean
  /** 单位网厅登录态：只有真实打开并登录了单位网厅页面才为 true（号池个人会话不算） */
  unitLoggedIn?: boolean | null
}

async function findOfficialChannelTargetOrRestore(
  channel: OfficialChannel,
): Promise<CdpTarget | null> {
  const existing = await findOfficialTarget((url) => isOfficialChannelUrl(channel, url))
  if (existing) return existing
  return ensureOfficialChannelTarget(channel).catch(() => null)
}

/** 读取已打开的官方页面并判断是否真的处于已登录状态(不再只看域名就当成已登录) */
async function inspectOfficialChannelTarget(
  channel: OfficialChannel,
  initialTarget: CdpTarget | null,
): Promise<OfficialChannelSession> {
  const label = OFFICIAL_CHANNEL_LABELS[channel]
  let target = initialTarget
  let autoOpenedFromSaved = false
  if (!target && (channel === 'hrss' || channel === 'medical')) {
    target = await ensureOfficialChannelTarget(channel).catch(() => null)
    autoOpenedFromSaved = Boolean(target)
  }
  if (!target) {
    return {
      available: false,
      loggedIn: false,
      url: null,
      title: null,
      message: CHANNEL_SESSION_HINTS[channel],
    }
  }
  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    const readPageInfo = () =>
      session!.evaluate<{ url?: string; title?: string; text?: string }>(
        "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 8000) }))()",
      )
    const readCurrentPage = async (tag: string) => {
      if (channel === 'hrss') {
        const safe = await readOfficialPageInfoSafe(session!, 6000)
        if (safe) return safe
        return prepareHrssPageInfo(session!, tag)
      }
      return readPageInfo()
    }
    let info = await readCurrentPage('ihui_probe')
    if (!info) info = { url: target.url, title: target.title, text: '' }
    let url = info.url || target.url
    let title = info.title || target.title
    let text = info.text || ''
    const detectLogin = (page: { url?: string; title?: string; text?: string }) =>
      channel === 'hrss' || channel === 'medical'
        ? isLoggedInOfficialPage(page)
        : classifyOfficialLogin(page)
    let loggedIn = detectLogin({ url, title, text })
    let restoredFromSavedSession = false
    if (loggedIn === true && autoOpenedFromSaved) {
      restoredFromSavedSession = true
    }
    const probeHrssIfNeeded = async () => {
      if (channel !== 'hrss' || loggedIn === true) return
      if (/personLogin|\/login(?:[/?#]|$)/i.test(url)) return
      const probed = await probeHrssInPage(session!).catch(() => null)
      if (probed?.ok) {
        loggedIn = true
      }
    }
    await probeHrssIfNeeded()
    if (
      loggedIn !== true &&
      !autoOpenedFromSaved &&
      (channel === 'hrss' || channel === 'medical')
    ) {
      const restored = await restoreLatestOfficialSession(
        channel,
        session,
        OFFICIAL_SESSION_ENTRY_URLS[channel],
      ).catch(() => null)
      if (restored) {
        info = (await readCurrentPage('ihui_probe_restore')) || {
          url: target.url,
          title: target.title,
          text: '',
        }
        url = info.url || target.url
        title = info.title || target.title
        text = info.text || ''
        loggedIn = detectLogin({ url, title, text })
        await probeHrssIfNeeded()
        restoredFromSavedSession = loggedIn === true
      }
    }
    if (loggedIn === true && (channel === 'hrss' || channel === 'medical')) {
      await saveOfficialSessionFromTargetSmart(channel, session, { url, title, text }).catch(
        () => undefined,
      )
    }
    // 单位网厅登录态单独判定：医保个人网厅(hallPersonal)、人社个人页都不能冒充单位经办人/法人登录。
    // 吉林人社单位页顶部明确显示“单位名称：xxx”，个人页只显示“经办人：xxx”，据此区分两种身份。
    const hrssUnitPage = channel === 'hrss' && loggedIn === true && /单位名称[:：]/.test(text)
    if (hrssUnitPage) loggedIn = false
    const unitLoggedIn =
      channel === 'medical'
        ? isUnitMedicalHallLoggedIn({ url, title, text })
        : channel === 'hrss'
          ? hrssUnitPage
          : null
    const message =
      unitLoggedIn === true && loggedIn !== true
        ? `已登录${label}单位网厅`
        : loggedIn === true
          ? restoredFromSavedSession
            ? `已自动恢复保存的${label}登录会话`
            : `已登录${label}`
          : loggedIn === false
            ? `已打开${label}，但当前是登录页（尚未登录），请先完成扫码登录`
            : `已打开${label}页面，但还不能确认已进入办事大厅，请确认页面已登录`
    return { available: true, loggedIn, url, title, message, restoredFromSavedSession, unitLoggedIn }
  } catch (err) {
    return {
      available: true,
      loggedIn: null,
      url: target.url,
      title: target.title,
      message: `已检测到${label}页面，但读取页面内容失败：${err instanceof Error ? err.message : '未知原因'}`,
    }
  } finally {
    session?.close()
  }
}

let hrssPoolHealthCache: { at: number; personal: boolean; unit: boolean } | null = null

async function getHrssPoolHealth(): Promise<{ personal: boolean; unit: boolean }> {
  if (hrssPoolHealthCache && Date.now() - hrssPoolHealthCache.at < 30_000) {
    return { personal: hrssPoolHealthCache.personal, unit: hrssPoolHealthCache.unit }
  }
  const [personalHealth, unitHealth] = await Promise.all([
    checkHrssPersonalSessionHealth().catch(() => ({ ok: false })),
    checkHrssUnitSessionHealth().catch(() => ({ ok: false })),
  ])
  hrssPoolHealthCache = {
    at: Date.now(),
    personal: personalHealth.ok === true,
    unit: unitHealth.ok === true,
  }
  return { personal: hrssPoolHealthCache.personal, unit: hrssPoolHealthCache.unit }
}

export async function probeOfficialSession() {
  const [entries, savedSessions, discoveredApis, taxSessions] = await Promise.all([
    Promise.all(
      OFFICIAL_CHANNELS.map(async (channel) => {
        const target = await findOfficialTarget((url) => isOfficialChannelUrl(channel, url))
        const state = await inspectOfficialChannelTarget(channel, target)
        return [channel, state] as const
      }),
    ),
    listOfficialSessions(),
    readOfficialApiCatalog(),
    listTaxSessions().catch(() => []),
  ])
  const channels = Object.fromEntries(entries) as Record<OfficialChannel, OfficialChannelSession>
  if (!channels.medical.loggedIn && (await hasMedicalServerSession())) {
    channels.medical = {
      ...channels.medical,
      available: true,
      loggedIn: true,
      poolManaged: true,
      message: '医保官方会话已由号池接管并自动续期，无需保持官方页面打开',
    }
  }
  {
    const pagePersonal = channels.hrss.loggedIn === true
    const pageUnit = channels.hrss.unitLoggedIn === true
    if (!pagePersonal || !pageUnit) {
      const pool = await getHrssPoolHealth()
      let next = { ...channels.hrss }
      if (!pagePersonal && pool.personal) {
        next = {
          ...next,
          available: true,
          loggedIn: true,
          poolManaged: true,
          message: '人社个人实名会话已由号池接管并自动续期，无需保持官方页面打开',
        }
      } else if (!pagePersonal && !pool.personal && next.poolManaged) {
        next = {
          ...next,
          available: false,
          loggedIn: false,
          message: '人社个人实名会话已过期，需要重新登录个人网厅后才能恢复自动续期',
        }
      }
      if (pageUnit || pool.unit) {
        next = { ...next, unitLoggedIn: true }
        if (next.loggedIn !== true) {
          next.message = '人社单位/法人会话已有效并由号池接管自动续期'
        }
      } else {
        next = { ...next, unitLoggedIn: false }
      }
      channels.hrss = next
    }
  }
  if (!channels.tax.loggedIn) {
    const taxSignal = classifyTaxPoolSessionSignal(taxSessions)
    if (taxSignal === 'healthy') {
      channels.tax = {
        ...channels.tax,
        available: true,
        loggedIn: true,
        poolManaged: true,
        message: '税局官方会话已由号池接管并自动续期，无需保持官方页面打开',
      }
    } else if (taxSignal === 'reauth_required') {
      channels.tax = {
        ...channels.tax,
        available: false,
        loggedIn: false,
        poolManaged: true,
        message: '税局号池会话已失效，需重新完成一次登录后才能恢复自动续期',
      }
    }
  }
  const tax = channels.tax
  const savedCounts = Object.fromEntries(
    OFFICIAL_CHANNELS.map((channel) => [
      channel,
      channel === 'tax'
        ? taxSessions.filter((item) => item.hasToken).length
        : savedSessions.filter((item) => item.channel === channel && !item.expired).length,
    ]),
  )
  const apiCounts = Object.fromEntries(
    OFFICIAL_CHANNELS.map((channel) => [
      channel,
      discoveredApis.filter((item) => item.channel === channel).length,
    ]),
  )
  return {
    // 顶层字段保持与原电子税务局探测同形,页面旧调用方不受影响
    available: tax.available,
    url: tax.url,
    title: tax.title,
    message: tax.poolManaged
      ? tax.message
      : tax.available
        ? tax.loggedIn === false
          ? '已打开官方税务页面，当前还未登录，请先完成登录'
          : '已检测到官方税务页面'
        : tax.message,
    channels,
    savedSessions: savedCounts,
    discoveredApis: apiCounts,
  }
}

interface OfficialProfileSyncResult {
  available: boolean
  loggedIn: boolean
  channels: Partial<
    Record<
      OfficialChannel,
      { available: boolean; loggedIn: boolean | null; url: string | null; title: string | null }
    >
  >
  hints: OfficialProfileHints
  sources: string[]
  message: string
}

/** 读取官方页面正文与表单标签值,供参保信息解析(不输入、不点击、不改官方页面) */
const OFFICIAL_PROFILE_PAGE_EXPRESSION = `(() => {
  const body = document.body ? document.body.innerText : ''
  const rows = Array.from(document.querySelectorAll('input,select,textarea')).slice(0, 200).map((el) => {
    const labelNode = el.labels && el.labels[0]
      ? el.labels[0]
      : el.closest('label,td,li,.el-form-item,.ant-form-item,.van-field,.form-item')
    const label = String(
      (labelNode && labelNode.innerText) ||
        el.getAttribute('aria-label') ||
        el.getAttribute('placeholder') ||
        el.getAttribute('name') ||
        ''
    ).replace(/\\s+/g, ' ').trim().slice(0, 80)
    const value = 'value' in el && el.value ? String(el.value) : ''
    return label && value ? label + '：' + value : ''
  }).filter(Boolean).join('\\n')
  return (body + '\\n' + rows).slice(0, 30000)
})()`

/**
 * 从已登录的人社/医保个人网厅页面读取参保信息。
 * 只读取当前已打开的页面文本,不导航、不填表、不提交;未登录或读不到时返回空 hints。
 */
export async function readOfficialProfileHints(): Promise<OfficialProfileSyncResult> {
  const targets = await listCdpTargets()
  const channels: OfficialProfileSyncResult['channels'] = {}
  const sources: string[] = []
  const merged: OfficialProfileHints = { detectedFields: [] }
  let available = false
  let loggedIn = false
  const mergeHints = (hints: OfficialProfileHints) => {
    if (!merged.insuredName && hints.insuredName) merged.insuredName = hints.insuredName
    if (!merged.insuredIdCard && hints.insuredIdCard) merged.insuredIdCard = hints.insuredIdCard
    if (!merged.insuredPhone && hints.insuredPhone) merged.insuredPhone = hints.insuredPhone
    if (!merged.insuredType && hints.insuredType) merged.insuredType = hints.insuredType
    if (!merged.regionName && hints.regionName) merged.regionName = hints.regionName
    if (!merged.pensionStatus && hints.pensionStatus) merged.pensionStatus = hints.pensionStatus
    if (!merged.medicalStatus && hints.medicalStatus) merged.medicalStatus = hints.medicalStatus
    if (!merged.pensionBase && hints.pensionBase) merged.pensionBase = hints.pensionBase
    if (!merged.medicalBase && hints.medicalBase) merged.medicalBase = hints.medicalBase
    if (!merged.startMonth && hints.startMonth) merged.startMonth = hints.startMonth
    for (const field of hints.detectedFields) {
      if (!merged.detectedFields.includes(field)) merged.detectedFields.push(field)
    }
  }
  for (const channel of ['hrss', 'medical'] as const) {
    let channelTargets = targets.filter(
      (target) => target.type === 'page' && isOfficialChannelUrl(channel, target.url),
    )
    if (channelTargets.length === 0) {
      const ensured = await ensureOfficialChannelTarget(channel).catch(() => null)
      if (ensured) channelTargets = [ensured]
    }
    if (channelTargets.length > 0) available = true
    let channelLoggedIn = false
    for (const target of channelTargets) {
      let session: CdpSession | null = null
      try {
        session = await CdpSession.open(target)
        const info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
          `(() => ({ url: location.href, title: document.title, text: ${OFFICIAL_PROFILE_PAGE_EXPRESSION} }))()`,
        )
        const url = info?.url || target.url
        const title = info?.title || target.title
        const text = info?.text || ''
        if (!isLoggedInOfficialPage({ url, title, text })) continue
        channelLoggedIn = true
        await saveOfficialSessionFromTargetSmart(channel, session, { url, title, text }).catch(
          () => undefined,
        )
        mergeHints(parseOfficialProfileHints(text))
        const label = OFFICIAL_CHANNEL_LABELS[channel]
        if (!sources.includes(label)) sources.push(label)
      } catch {
        // 单页读不到继续尝试其他官方页面,不把整次同步判死
      } finally {
        session?.close()
      }
    }
    if (channelTargets.length > 0) {
      loggedIn = loggedIn || channelLoggedIn
      channels[channel] = {
        available: true,
        loggedIn: channelLoggedIn ? true : null,
        url: channelTargets[0]?.url ?? null,
        title: channelTargets[0]?.title ?? null,
      }
    }
  }
  const message = !available
    ? '内置浏览器里还没有打开人社或医保官方个人网厅，请先在右侧工作区打开网厅并完成登录'
    : !loggedIn
      ? '已打开官方网厅页面，但尚未检测到已登录的个人网厅，请先完成扫码登录'
      : merged.detectedFields.length > 0
        ? `已从${sources.join('、')}读取到：${merged.detectedFields.join('、')}`
        : '已登录官方个人网厅，但当前页面没有可识别的参保信息（可进入“参保信息”页面后再同步）'
  return { available, loggedIn, channels, hints: merged, sources, message }
}

async function writeJobLog(jobId: string, patch: Record<string, unknown>) {
  const rows = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  const existing = rows[0]
  if (!existing) return
  // 先取现值按键比较，无变化不发空写、不推进 updatedAt。
  const record = existing as unknown as Record<string, unknown>
  const changed: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue
    const prev = record[key]
    const same =
      Object.is(prev, value) ||
      (typeof prev === 'object' &&
        prev !== null &&
        typeof value === 'object' &&
        value !== null &&
        JSON.stringify(prev) === JSON.stringify(value))
    if (!same) changed[key] = value
  }
  if (Object.keys(changed).length === 0) return
  await db
    .update(socialInsuranceOfficialJob)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(socialInsuranceOfficialJob.id, jobId))
}

async function recordReceipt(input: {
  period: string
  jobType: string
  officialRef: string | null
  amount: number | null
  operatorId: string | null
  evidenceSha256: string | null
}) {
  const existing = await db
    .select({ id: socialInsuranceUnitReceipt.id })
    .from(socialInsuranceUnitReceipt)
    .where(
      and(
        eq(socialInsuranceUnitReceipt.periodMonth, input.period),
        eq(socialInsuranceUnitReceipt.receiptType, input.jobType),
        input.officialRef
          ? eq(socialInsuranceUnitReceipt.platformRef, input.officialRef)
          : eq(socialInsuranceUnitReceipt.platformRef, ''),
      ),
    )
    .limit(1)
  if (existing.length > 0) return

  await db.insert(socialInsuranceUnitReceipt).values({
    periodMonth: input.period,
    receiptType: input.jobType,
    platformRef: input.officialRef ?? `官方代办-${Date.now()}`,
    amount: (input.amount ?? 0).toFixed(2),
    paidAt: null,
    voucherNo: input.evidenceSha256 ? input.evidenceSha256.slice(0, 64) : null,
    note: `官方代办自动登记（${JOB_TYPE_LABELS[input.jobType] ?? input.jobType}）`,
    createdBy: input.operatorId,
  })
}

function parseAmount(raw: string | undefined): number | null {
  if (!raw) return null
  const normalized = raw.replace(/,/g, '')
  const value = Number(normalized)
  return Number.isFinite(value) && value >= 0 ? value : null
}

/**
 * 停保在官方办成后把结果写回本地台账:
 *   · 单位职工社保停保 → 从险种里去掉 养老/失业/工伤;医保停保 → 去掉 医疗/生育;
 *     险种全部停完 → 档案置为“已停缴”,停缴月份记为本期。
 *   · 灵活就业社保停保 → 个人台账养老状态置为“暂停”;
 *     灵活就业医保停保 → 个人台账医疗状态置为“暂停”;
 *     城乡居民医保停保 → 个人台账医疗状态置为“暂停”。
 */
async function applyStopResultToLedger(job: {
  jobType: string
  employeeId: string | null
  profileId: string | null
  periodMonth: string
}) {
  if (job.profileId) {
    if (!STOP_INSURANCE_TYPES[job.jobType]) return
    const rows = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, job.profileId))
      .limit(1)
    const profile = rows[0]
    if (!profile) return
    const patch: Record<string, unknown> = { updatedAt: new Date() }
    if (job.jobType === 'flexible_hrss_stop') patch.pensionStatus = 'suspended'
    if (job.jobType === 'flexible_medical_stop' || job.jobType === 'resident_medical_stop') {
      patch.medicalStatus = 'suspended'
    }
    if (Object.keys(patch).length === 1) return
    await db
      .update(socialInsuranceProfile)
      .set(patch)
      .where(eq(socialInsuranceProfile.id, job.profileId))
    return
  }
  if (!job.employeeId) return
  const drop = STOP_INSURANCE_TYPES[job.jobType]
  if (!drop) return
  const rows = await db
    .select()
    .from(socialInsuranceEmployee)
    .where(eq(socialInsuranceEmployee.id, job.employeeId))
    .limit(1)
  const employee = rows[0]
  if (!employee) return
  const remaining = (employee.insuranceTypes ?? []).filter((item) => !drop.includes(item))
  const patch: Record<string, unknown> = { insuranceTypes: remaining, updatedAt: new Date() }
  if (remaining.length === 0) {
    patch.status = 'stopped'
    patch.leftMonth = job.periodMonth
  }
  await db
    .update(socialInsuranceEmployee)
    .set(patch)
    .where(eq(socialInsuranceEmployee.id, job.employeeId))
}

export async function runOfficialJob(
  jobId: string,
  operatorId: string | null,
  options: { confirmed?: boolean } = {},
) {
  const rows = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  if (rows.length === 0) throw new Error('代办任务不存在')
  let job: OfficialJobRow = rows[0] as unknown as OfficialJobRow
  // 根治：即便是历史遗留的待执行/失败提交任务，没有用户显式确认也不允许执行
  if (officialJobRequiresUserConfirm(job.jobType) && options.confirmed !== true) {
    throw jobInputError('该事项执行前必须由用户核对确认实际情况，确认后才能提交', 'STOP_CONFIRM_REQUIRED')
  }
  let profileAtRun: typeof socialInsuranceProfile.$inferSelect | null = null
  if (job.profileId) {
    const [profileRow] = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, job.profileId))
      .limit(1)
    if (!profileRow || !operatorId || profileRow.userId !== operatorId) {
      const err = new Error('只能办理当前登录人自己的个人参保停保') as Error & { code?: string }
      err.code = 'PROFILE_FORBIDDEN'
      throw err
    }
    profileAtRun = profileRow
  }

  if (job.status === 'running') throw new Error('该代办任务正在执行，请稍后再试')
  if (job.status === 'succeeded') {
    throw jobInputError(
      '该事项本账期已经办成，无需重复执行；如已重新参保，请先更新参保档案后再办理',
      'JOB_ALREADY_SUCCEEDED',
    )
  }

  // 失业保险金申领：执行浏览器自动化前先做官方资格只读预检；官方明确不符合条件时直接给出原文原因，不空跑页面、不提交
  if (job.jobType === 'unemployment_benefit') {
    const precheck = await precheckHrssUnemploymentBenefit().catch((err) => ({
      ok: false,
      eligible: null,
      code: 'PRECHECK_ERROR',
      message: err instanceof Error ? err.message : '官方资格预检异常',
    }))
    if (precheck.ok && precheck.eligible === false) {
      const message = `官方资格预检未通过：${precheck.message}`
      await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
      return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
    }
  }

  // 必须在标记 running 前挂载材料：材料上传服务会把 running 视为任务正在执行而拒绝写入。
  let materialLog: string | null = null
  try {
    const ensured = await ensureOfficialJobAutoMaterials(jobId, operatorId)
    job = ensured.job
    if (ensured.generated) {
      materialLog = `已根据实名参保档案自动生成并挂载参保材料：${ensured.generated}`
    }
  } catch (err) {
    materialLog = `参保材料自动生成失败：${err instanceof Error ? err.message : '未知原因'}`
  }

  await writeJobLog(jobId, {
    status: 'running',
    attempts: job.attempts + 1,
    startedAt: new Date(),
    finishedAt: null,
    message: null,
    logLines: [],
  })

  const channel = officialJobChannel(job.jobType)
  const channelLabel = OFFICIAL_CHANNEL_LABELS[channel]

  const script = await loadOfficialScript(job.jobType)
  if (!script.calibrated) {
    const message = `「${JOB_TYPE_LABELS[job.jobType] ?? job.jobType}」步骤还没在官方页面上校准，已拦截。请先在${channelLabel}按这份步骤完整走通一遍、核对按钮文字与字段名称，再在页面上标记校准后执行。`
    await writeJobLog(jobId, { status: 'needs_calibration', message, finishedAt: new Date() })
    return { status: 'needs_calibration' as const, message, officialRef: null, hasEvidence: false }
  }

  const stopKind = stopSubjectKind(job.jobType)
  if (stopKind === 'employee' && (!job.employeeId || !job.subjectName || !job.subjectIdCard)) {
    const message = '停保任务缺少职工档案或身份证号，已拦截。请先在职工参保档案里补全后再建任务。'
    await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
    return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
  }
  if (stopKind === 'profile') {
    if (!job.profileId || !job.subjectName || !job.subjectIdCard) {
      const message =
        '停保任务缺少个人参保档案或身份证号，已拦截。请先在「个人台账」的参保档案里补全姓名和身份证号后再建任务。'
      await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
      return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
    }
    if (!profileAtRun) {
      const message = '个人参保档案不存在，已拦截。请重新保存个人参保档案后再办理。'
      await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
      return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
    }
    const eligibility = checkProfileStopEligibility(job.jobType, profileAtRun)
    if (!eligibility.ok) {
      const err = jobInputError(eligibility.message, eligibility.code)
      await writeJobLog(jobId, {
        status: 'failed',
        message: eligibility.message,
        finishedAt: new Date(),
      })
      throw err
    }
    if ((isStopReasonRequired(job.jobType) && !job.stopReason) || !job.stopDate) {
      const message = '停保任务缺少停保原因或停保日期，已拦截。请重新发起停保并选择原因与日期。'
      await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
      return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
    }
  }

  const target = await findOfficialChannelTargetOrRestore(channel)
  if (!target) {
    const message = `内置浏览器里没有已登录的${channelLabel}页面，已拦截。请先在右侧工作区打开${channelLabel}并登录后重试。`
    await writeJobLog(jobId, { status: 'session_missing', message, finishedAt: new Date() })
    return { status: 'session_missing' as const, message, officialRef: null, hasEvidence: false }
  }
  const pageState = await inspectOfficialChannelTarget(channel, target)
  // 单位职工医保停保必须在已登录的医保单位网厅办理：个人网厅(hallPersonal)会话不能顶替单位经办人登录
  const needsMedicalUnitHall = stopSubjectKind(job.jobType) === 'employee' && channel === 'medical'
  const pageBlocked = needsMedicalUnitHall
    ? pageState.unitLoggedIn !== true
    : pageState.loggedIn === false
  if (pageBlocked) {
    const message = needsMedicalUnitHall
      ? `内置浏览器里还没有已登录的${channelLabel}单位网厅页面（当前打开的可能是个人网厅或尚未登录单位经办人），已拦截。请先在右侧工作区打开医保单位网厅并用单位经办人账号登录后重试。`
      : `${pageState.message}。请先在该页面完成登录后重试。`
    await writeJobLog(jobId, { status: 'session_missing', message, finishedAt: new Date() })
    return { status: 'session_missing' as const, message, officialRef: null, hasEvidence: false }
  }

  let session: CdpSession | null = null
  let autoRetried = false
  try {
    session = await CdpSession.open(target)
    const baseVars = buildOfficialJobVars(job)
    // 只有进入提交步骤之前的临时波动才自动重试一次；进入提交步骤后绝不重试，避免重复申报
    let result: StepRunResult | null = null
    for (let attempt = 1; attempt <= 2 && !result; attempt += 1) {
      try {
        result = await runSteps(session, script.steps, { ...baseVars })
      } catch (err) {
        const canRetry =
          attempt === 1 &&
          err instanceof StepError &&
          !err.committed &&
          triageOfficialFailure(err.message, { committed: err.committed }).autoRetry
        if (canRetry) {
          autoRetried = true
          await new Promise((resolve) => setTimeout(resolve, 1500))
          continue
        }
        throw err
      }
    }
    if (!result) throw new Error('代办执行没有返回结果')
    if (autoRetried) result.log.unshift('官方页面临时波动，已自动重试一次并继续办理')
    if (materialLog) result.log.unshift(materialLog)

    let evidence: { path: string; sha256: string; sourceUrl: string } | null = null
    const file = result.files.certificate
    if (file) {
      const { bytes } = decodeDataUrl(file.dataUrl)
      const inspection = inspectOfficialEvidence({
        sourceUrl: file.sourceUrl,
        buffer: bytes,
        channel,
      })
      if (!inspection.ok) throw new Error(inspection.reason ?? '官方证据校验未通过')
      const dir = join(privateUploadsDir(), 'social-insurance-evidence', job.periodMonth)
      await mkdir(dir, { recursive: true })
      const path = join(dir, `${jobId}.pdf`)
      await writeFile(path, bytes)
      evidence = { path, sha256: inspection.sha256, sourceUrl: file.sourceUrl }
    }
    // 停保办结没有 PDF 回执时,保存官方页面当前画面作为办结留痕(不生成、不改写页面内容)
    if (!evidence && isStopJobType(job.jobType)) {
      try {
        const shot = await session.captureScreenshot()
        if (shot.length > 0) {
          const dir = join(privateUploadsDir(), 'social-insurance-evidence', job.periodMonth)
          await mkdir(dir, { recursive: true })
          const path = join(dir, `${jobId}.png`)
          await writeFile(path, shot)
          const sha256 = createHash('sha256').update(shot).digest('hex')
          const sourceUrl = await session.evaluate<string>('location.href').catch(() => target.url)
          evidence = { path, sha256, sourceUrl: sourceUrl || target.url }
          result.log.push('已保存官方页面办结截图')
        }
      } catch (err) {
        result.log.push(
          `官方页面已办结，但办结截图未保存：${err instanceof Error ? err.message : '未知原因'}`,
        )
      }
    }

    const officialRef = result.captured.officialRef ?? null
    const summary = (result.captured.summary ?? '').trim()
    if (QUERY_JOB_TYPES.has(job.jobType)) {
      if (!summary) throw new Error('官方页面没有返回查询结果，按未完成处理')
      await writeJobLog(jobId, {
        status: 'succeeded',
        officialRef: null,
        amount: null,
        message: `官方结果：${summary.slice(0, 200)}`,
        logLines: result.log,
        finishedAt: new Date(),
      })
      return {
        status: 'succeeded' as const,
        message: `官方结果：${summary.slice(0, 200)}`,
        officialRef: null,
        hasEvidence: false,
        logLines: result.log,
      }
    }
    if (!isStopJobType(job.jobType) && job.jobType !== 'proof' && !officialRef) {
      throw new Error('官方页面没有返回受理编号，按未完成处理')
    }
    if (job.jobType === 'proof' && !evidence) {
      throw new Error('官方页面没有取回完税/缴费证明文件，按未完成处理')
    }
    // 停保类事项以“页面明确出现成功/受理提示 + 提交动作完成”为办成判据;有官方编号则一并留存,没有也不编造

    const amount = parseAmount(result.captured.amount)
    if (RECEIPT_JOB_TYPES.has(job.jobType)) {
      await recordReceipt({
        period: job.periodMonth,
        jobType: job.jobType,
        officialRef,
        amount,
        operatorId,
        evidenceSha256: evidence?.sha256 ?? null,
      })
    }
    if (isStopJobType(job.jobType)) {
      await applyStopResultToLedger(job)
    }

    await writeJobLog(jobId, {
      status: 'succeeded',
      officialRef,
      amount: amount === null || amount === undefined ? null : amount.toFixed(2),
      evidencePath: evidence?.path ?? null,
      evidenceSha256: evidence?.sha256 ?? null,
      evidenceSourceUrl: evidence?.sourceUrl ?? null,
      resultSummary: summary ? summary.slice(0, 500) : null,
      message: null,
      logLines: result.log,
      finishedAt: new Date(),
    })
    return {
      status: 'succeeded' as const,
      message: null,
      officialRef,
      hasEvidence: Boolean(evidence),
      resultSummary: summary ? summary.slice(0, 500) : null,
      logLines: result.log,
    }
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : '代办执行失败'
    const triage = triageOfficialFailure(rawMessage, {
      committed: err instanceof StepError ? err.committed : false,
      autoRetried,
    })
    const message = triage.displayMessage
    const partialLog = err instanceof StepError ? err.partialLog : []
    await writeJobLog(jobId, {
      status: 'failed',
      message,
      logLines: [...partialLog, `${triage.label}：${triage.guidance}`],
      finishedAt: new Date(),
    })
    if (err instanceof Error && (err as Error & { code?: string }).code) throw err
    return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
  } finally {
    session?.close()
  }
}

interface OfficialStopMetaItem {
  jobType: string
  label: string
  channel: OfficialChannel
  channelLabel: string
  options: string[]
  defaultReason: string
  defaultNote: string
  noteDefaults: Record<string, string>
  reasonRequired: boolean
  noteHint: string
  maxMaterials: number
}

/** 个人/单位停保界面用:官方原因目录、备注提示、材料上限(服务端唯一口径) */
export function officialStopMeta(): OfficialStopMetaItem[] {
  return Object.keys(STOP_REASON_OPTIONS)
    .filter((jobType) => isStopJobType(jobType))
    .map((jobType) => {
      const channel = officialJobChannel(jobType)
      const defaultReason = DEFAULT_STOP_REASON[jobType] ?? ''
      return {
        jobType,
        label: JOB_TYPE_LABELS[jobType] ?? jobType,
        channel,
        channelLabel: OFFICIAL_CHANNEL_LABELS[channel],
        options: stopReasonOptionsFor(jobType),
        defaultReason,
        defaultNote: defaultStopNoteFor(jobType, defaultReason),
        noteDefaults: stopNoteDefaultsFor(jobType),
        reasonRequired: isStopReasonRequired(jobType),
        noteHint: STOP_NOTE_HINT[jobType] ?? '',
        maxMaterials: stopMaterialLimit(jobType),
      }
    })
}

/**
 * 停保日期默认取北京时间的上月最后一天。
 * 人社官方页面默认回填的参保开始日期可能早于本次缴费开始年月；而选当月又会因当月尚未实缴被拦（“于YYYYMM期没有缴费记录”），
 * 所以默认按“上月最后一天”办理次月起停保，用户显式填写 stopDate 时以用户为准。
 */
function defaultStopDateFor(jobType: string): string {
  if (jobType !== 'personnel_stop' && jobType !== 'medical_stop') return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  const year = Number(pick('year'))
  const month = Number(pick('month'))
  if (!year || !month) return ''
  const lastDayPrevMonth = new Date(Date.UTC(year, month - 1, 0))
  const y = lastDayPrevMonth.getUTCFullYear()
  const m = String(lastDayPrevMonth.getUTCMonth() + 1).padStart(2, '0')
  const d = String(lastDayPrevMonth.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function buildOfficialJobVars(job: OfficialJobRow): Record<string, string> {
  const materials = job.materials ?? []
  const materialPaths = materials.map((item) => item.path)
  const matName = (item: { name?: string | null }) => String(item.name ?? '')
  // 医保单位网厅两行必传材料按材料名对号入座，不依赖上传顺序（身份证复印件/参保登记表）
  const medicalIdMaterial =
    materials.find((item) => /身份证|证件/.test(matName(item)))?.path ?? ''
  const medicalFormMaterial =
    materials.find((item) => /登记表|参保登记/.test(matName(item)))?.path ?? ''
  return {
    period: job.periodMonth,
    jobType: job.jobType,
    subjectName: job.subjectName ?? '',
    subjectIdCard: job.subjectIdCard ?? '',
    stopReason: job.stopReason ?? '',
    officialStopReason: officialStopReasonFor(job.jobType, job.stopReason),
    stopNote:
      (job.stopNote ?? '').trim() || defaultStopNoteFor(job.jobType, job.stopReason ?? ''),
    stopDate: (job.stopDate ?? '').trim() || defaultStopDateFor(job.jobType),
    material1: materialPaths[0] ?? '',
    material2: materialPaths[1] ?? '',
    material3: materialPaths[2] ?? '',
    medicalIdMaterial,
    medicalFormMaterial,
  }
}

async function loadJobForOperator(jobId: string, operatorId: string | null) {
  const rows = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  const job = rows[0]
  if (!job) throw new Error('代办任务不存在')
  if (job.profileId) {
    const [profile] = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, job.profileId))
      .limit(1)
    if (!profile || !operatorId || profile.userId !== operatorId) {
      const err = new Error('只能办理当前登录人自己的个人参保停保') as Error & { code?: string }
      err.code = 'PROFILE_FORBIDDEN'
      throw err
    }
  }
  return job as unknown as OfficialJobRow
}

/**
 * 官方要求上传参保材料的停保事项，若任务上还没有任何材料，就依据已实名参保档案
 * 自动生成一份标准停保申请材料并挂到任务上；已有材料（用户手传或此前生成）不覆盖。
 */
async function ensureOfficialJobAutoMaterials(
  jobId: string,
  operatorId: string | null,
): Promise<{ job: OfficialJobRow; generated: string | null }> {
  const job = await loadJobForOperator(jobId, operatorId)
  if (!shouldAutoGenerateStopMaterial(job.jobType, (job.materials ?? []).length)) {
    return { job, generated: null }
  }
  if (!job.subjectName?.trim() || !job.subjectIdCard?.trim()) {
    return { job, generated: null }
  }
  let profile: typeof socialInsuranceProfile.$inferSelect | null = null
  if (job.profileId) {
    const [profileRow] = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, job.profileId))
      .limit(1)
    profile = profileRow ?? null
  }
  const material = await generateStopApplicationMaterial({
    jobType: job.jobType,
    jobLabel: JOB_TYPE_LABELS[job.jobType] ?? job.jobType,
    periodMonth: job.periodMonth,
    subjectName: job.subjectName,
    subjectIdCard: job.subjectIdCard,
    phone: profile?.insuredPhone ?? null,
    regionName: profile?.regionName ?? null,
    stopReason: job.stopReason ?? null,
    stopNote: job.stopNote ?? null,
    stopDate: job.stopDate ?? null,
  })
  await addOfficialJobMaterial(jobId, operatorId, {
    filename: material.filename,
    mimeType: material.mimeType,
    buffer: material.buffer,
  })
  const [fresh] = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  return {
    job: (fresh ?? job) as unknown as OfficialJobRow,
    generated: material.filename,
  }
}

interface OfficialPreflightResult {
  ok: true
  logLines: string[]
  stoppedBeforeCommit: { index: number; text: string } | null
  calibrated: boolean
  scriptNote: string | null
}

/**
 * 官方页面预检:在已登录的官方页面里按脚本一直走到“提交”动作之前停住,
 * 验证菜单、字段、下拉选项、日期、勾选、材料上传控件是否真实存在;绝不发送业务申请。
 * 预检通过后再保存脚本为已校准,即可正式执行。
 */
export async function preflightOfficialJob(
  jobId: string,
  operatorId: string | null,
): Promise<OfficialPreflightResult> {
  let job = await loadJobForOperator(jobId, operatorId)
  if (job.status === 'running') throw jobInputError('该代办任务正在执行，请稍后再试', 'JOB_RUNNING')
  if (job.status === 'succeeded') {
    throw jobInputError('该事项本账期已经办成，无需重复预检', 'JOB_ALREADY_SUCCEEDED')
  }
  const kind = stopSubjectKind(job.jobType)
  if (kind && (!job.subjectName || !job.subjectIdCard)) {
    throw jobInputError('任务缺少姓名或身份证号，请先补全档案后再预检', 'PROFILE_ID_CARD_MISSING')
  }
  if (kind === 'profile') {
    if ((isStopReasonRequired(job.jobType) && !job.stopReason) || !job.stopDate) {
      throw jobInputError('任务缺少停保原因或停保日期，请先选择后再预检', 'STOP_REASON_REQUIRED')
    }
  }
  let materialLog: string | null = null
  try {
    const ensured = await ensureOfficialJobAutoMaterials(jobId, operatorId)
    job = ensured.job
    if (ensured.generated) {
      materialLog = `已根据实名参保档案自动生成并挂载参保材料：${ensured.generated}`
    }
  } catch (err) {
    materialLog = `参保材料自动生成失败：${err instanceof Error ? err.message : '未知原因'}`
  }
  const script = await loadOfficialScript(job.jobType)
  const check = validateSteps(script.steps)
  if (!check.ok) throw jobInputError(`步骤脚本不合法：${check.reason}`, 'INVALID_STEPS')

  const channel = officialJobChannel(job.jobType)
  const channelLabel = OFFICIAL_CHANNEL_LABELS[channel]
  const target = await findOfficialChannelTargetOrRestore(channel)
  if (!target) {
    throw jobInputError(
      `内置浏览器里没有${channelLabel}页面，无法预检。请先在右侧工作区打开并登录${channelLabel}。`,
      'SESSION_MISSING',
    )
  }
  const pageState = await inspectOfficialChannelTarget(channel, target)
  const needsMedicalUnitHall = stopSubjectKind(job.jobType) === 'employee' && channel === 'medical'
  if (needsMedicalUnitHall ? pageState.unitLoggedIn !== true : pageState.loggedIn === false) {
    throw jobInputError(
      needsMedicalUnitHall
        ? '当前打开的医保页面尚未登录单位网厅（个人网厅不能顶替单位经办人登录）。请先用单位经办人账号登录医保单位网厅后再预检。'
        : `当前打开的是${channelLabel}登录页，尚未登录。请先完成扫码登录后再预检。`,
      'SESSION_MISSING',
    )
  }

  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    const vars = buildOfficialJobVars(job)
    let result
    try {
      result = await runSteps(session, script.steps, vars, { stopBeforeCommit: true })
    } catch (err) {
      if (err instanceof StepError) {
        await writeJobLog(jobId, { logLines: err.partialLog })
        const at = err.stepIndex >= 0 ? `第 ${err.stepIndex + 1} 步` : '脚本开头'
        throw jobInputError(`预检未通过（${at}）：${err.message}`, 'PREFLIGHT_FAILED')
      }
      throw err
    }
    await writeJobLog(jobId, { logLines: materialLog ? [materialLog, ...result.log] : result.log })
    return {
      ok: true,
      logLines: materialLog ? [materialLog, ...result.log] : result.log,
      stoppedBeforeCommit: result.stoppedBeforeCommit ?? null,
      calibrated: script.calibrated,
      scriptNote: script.note,
    }
  } finally {
    session?.close()
  }
}

interface OfficialStopBatchItemInput {
  jobType?: string
  stopReason?: string | null
  stopNote?: string | null
}

interface OfficialStopBatchResultItem {
  jobId: string | null
  jobType: string
  jobLabel: string
  status: string
  message: string | null
  officialRef: string | null
  hasEvidence: boolean
  resultSummary?: string | null
}

/** 个人/单位一键停保:按在缴身份把所有应停险种依次办完,每一项失败不影响另一项 */
export async function runOfficialStopBatch(
  period: string,
  operatorId: string | null,
  input: {
    profileId?: string | null
    employeeId?: string | null
    stopDate?: string | null
    items?: OfficialStopBatchItemInput[]
    confirmed?: boolean
  },
) {
  if (input.confirmed !== true) {
    throw jobInputError('一键停保提交前必须由用户核对确认实际停保原因', 'STOP_CONFIRM_REQUIRED')
  }
  const results: OfficialStopBatchResultItem[] = []
  let subjectName: string | null = null
  let targetTypes: string[] = []

  const runOne = async (jobType: string, subject: OfficialJobSubjectInput) => {
    const item = input.items?.find((x) => x.jobType === jobType)
    const stopReason =
      item?.stopReason?.trim() || subject.stopReason?.trim() || DEFAULT_STOP_REASON[jobType] || null
    const stopNote =
      item?.stopNote?.trim().slice(0, 200) ||
      subject.stopNote?.trim().slice(0, 200) ||
      defaultStopNoteFor(jobType, stopReason) ||
      null
    try {
      const created = await ensureOfficialJob(period, jobType as OfficialJobType, operatorId, {
        ...subject,
        stopReason,
        stopNote,
        confirmed: true,
      })
      const res = await runOfficialJob(created.id, operatorId, { confirmed: true })
      results.push({
        jobId: created.id,
        jobType,
        jobLabel: JOB_TYPE_LABELS[jobType] ?? jobType,
        status: res.status,
        message:
          res.status === 'succeeded' ? null : 'message' in res ? (res.message ?? null) : null,
        officialRef: res.officialRef ?? null,
        hasEvidence: Boolean(res.hasEvidence),
        resultSummary:
          'resultSummary' in res
            ? ((res.resultSummary as string | null | undefined) ?? null)
            : null,
      })
    } catch (err) {
      results.push({
        jobId: null,
        jobType,
        jobLabel: JOB_TYPE_LABELS[jobType] ?? jobType,
        status: 'failed',
        message: err instanceof Error ? err.message : '办理失败',
        officialRef: null,
        hasEvidence: false,
      })
    }
  }

  if (input.profileId) {
    if (!operatorId) throw jobInputError('未登录，无法办理个人参保停保', 'PROFILE_FORBIDDEN')
    const [profile] = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, input.profileId))
      .limit(1)
    if (!profile) throw jobInputError('个人参保档案不存在', 'PROFILE_NOT_FOUND')
    if (profile.userId !== operatorId) {
      throw jobInputError('只能办理当前登录人自己的个人参保停保', 'PROFILE_FORBIDDEN')
    }
    subjectName = profile.insuredName
    const candidates =
      profile.insuredType === 'flexible'
        ? ['flexible_hrss_stop', 'flexible_medical_stop']
        : profile.insuredType === 'resident'
          ? ['resident_medical_stop']
          : []
    if (!candidates.length) {
      throw jobInputError(
        '当前个人档案是单位职工，请使用「单位职工停保」办理，或先把参保身份改为灵活就业/城乡居民',
        'PROFILE_INSURED_TYPE_MISMATCH',
      )
    }
    const checks = candidates.map((jobType) => ({
      jobType,
      result: checkProfileStopEligibility(jobType, profile),
    }))
    targetTypes = checks.filter((x) => x.result.ok).map((x) => x.jobType)
    if (!targetTypes.length) {
      const firstFail = checks.find((x) => !x.result.ok)
      const reason = firstFail && !firstFail.result.ok ? firstFail.result : null
      throw jobInputError(
        reason && 'message' in reason ? reason.message : '当前没有可停保的在缴险种',
        reason && 'code' in reason ? reason.code : 'PROFILE_ALREADY_STOPPED',
      )
    }
    for (const jobType of targetTypes) {
      await runOne(jobType, {
        profileId: input.profileId,
        stopDate: input.stopDate ?? null,
      })
    }
  } else if (input.employeeId) {
    const [employee] = await db
      .select()
      .from(socialInsuranceEmployee)
      .where(eq(socialInsuranceEmployee.id, input.employeeId))
      .limit(1)
    if (!employee) throw jobInputError('职工档案不存在', 'EMPLOYEE_NOT_FOUND')
    if (employee.status === 'stopped') {
      throw jobInputError('该职工档案已是停缴状态，无需重复办理', 'EMPLOYEE_ALREADY_STOPPED')
    }
    if (!employee.idCard?.trim()) {
      throw jobInputError(
        '职工档案缺少身份证号，无法在官方页面定位人员',
        'EMPLOYEE_ID_CARD_MISSING',
      )
    }
    subjectName = employee.name
    const insurances = employee.insuranceTypes ?? []
    const wantsHrss =
      insurances.length === 0 ||
      insurances.some((x) => ['pension', 'unemployment', 'injury'].includes(x))
    const wantsMedical =
      insurances.length === 0 || insurances.some((x) => ['medical', 'maternity'].includes(x))
    targetTypes = [
      ...(wantsHrss ? ['personnel_stop'] : []),
      ...(wantsMedical ? ['medical_stop'] : []),
    ]
    if (!targetTypes.length) {
      throw jobInputError(
        '职工档案没有在缴的社保或医保险种，无需办理停保',
        'EMPLOYEE_ALREADY_STOPPED',
      )
    }
    for (const jobType of targetTypes) {
      await runOne(jobType, { employeeId: input.employeeId })
    }
  } else {
    throw jobInputError('请指定要办理停保的个人参保档案或职工档案', 'EMPLOYEE_REQUIRED')
  }

  const succeededCount = results.filter((x) => x.status === 'succeeded').length
  return {
    periodMonth: period,
    subjectName,
    results,
    succeededCount,
    failedCount: results.length - succeededCount,
    status:
      succeededCount === results.length ? 'succeeded' : succeededCount > 0 ? 'partial' : 'failed',
  }
}

const MATERIAL_MAX_COUNT = 4
const MATERIAL_MAX_BYTES = 10 * 1024 * 1024
const MATERIAL_MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
}

/** 上传居民停保等官方要求的参保材料(存放私有目录,接口不回传路径) */
export async function addOfficialJobMaterial(
  jobId: string,
  operatorId: string | null,
  file: { filename: string; mimeType?: string | null; buffer: Buffer },
) {
  const job = await loadJobForOperator(jobId, operatorId)
  if (job.status === 'running')
    throw jobInputError('该代办任务正在执行，稍后再上传材料', 'JOB_RUNNING')
  if (job.status === 'succeeded') {
    throw jobInputError('该事项已经办成，无需再上传材料', 'JOB_ALREADY_SUCCEEDED')
  }
  const materials = [...(job.materials ?? [])]
  if (materials.length >= MATERIAL_MAX_COUNT) {
    throw jobInputError(`最多上传 ${MATERIAL_MAX_COUNT} 份参保材料`, 'MATERIAL_LIMIT')
  }
  if (!file.buffer.length) throw jobInputError('上传的参保材料是空文件', 'MATERIAL_EMPTY')
  if (file.buffer.length > MATERIAL_MAX_BYTES) {
    throw jobInputError('单份参保材料不能超过 10MB', 'MATERIAL_TOO_LARGE')
  }
  const ext = (file.filename.split('.').pop() ?? '').toLowerCase()
  if (!MATERIAL_MIME_BY_EXT[ext]) {
    throw jobInputError('参保材料只支持 PDF、PNG、JPG 文件', 'MATERIAL_TYPE')
  }
  const mime = (file.mimeType ?? '').toLowerCase() || MATERIAL_MIME_BY_EXT[ext] || ''
  if (!Object.values(MATERIAL_MIME_BY_EXT).includes(mime)) {
    throw jobInputError('参保材料只支持 PDF、PNG、JPG 文件', 'MATERIAL_TYPE')
  }
  const safeName =
    file.filename
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
      .trim()
      .slice(-80) || `材料.${ext || 'pdf'}`
  const sha256 = createHash('sha256').update(file.buffer).digest('hex')
  const dir = join(privateUploadsDir(), 'social-insurance-materials', jobId)
  await mkdir(dir, { recursive: true })
  const path = join(dir, `${materials.length + 1}-${Date.now()}-${safeName}`)
  await writeFile(path, file.buffer)
  materials.push({
    path,
    name: file.filename.slice(0, 120),
    mime,
    size: file.buffer.length,
    sha256,
  })
  const changed = { materials }
  await db
    .update(socialInsuranceOfficialJob)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(socialInsuranceOfficialJob.id, jobId))
  return { name: file.filename.slice(0, 120), mime, size: file.buffer.length, sha256 }
}

interface OfficialJobRefreshResult {
  job: ReturnType<typeof toPublicJob>
  state: OfficialJobResultState
  statusText: string | null
  officialRef: string | null
  reason: string | null
  message: string | null
  resultSummary: string | null
  evidenceUpdated: boolean
}

/** 官方退回后把提交时改过的本地参保状态改回在缴(只恢复仍为暂停的险种) */
async function revertStopResultToLedger(job: {
  jobType: string
  employeeId: string | null
  profileId: string | null
}) {
  if (job.profileId) {
    if (!STOP_INSURANCE_TYPES[job.jobType]) return
    const rows = await db
      .select()
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, job.profileId))
      .limit(1)
    const profile = rows[0]
    if (!profile) return
    const patch: Record<string, unknown> = { updatedAt: new Date() }
    if (job.jobType === 'flexible_hrss_stop' && profile.pensionStatus === 'suspended') {
      patch.pensionStatus = 'active'
    }
    if (
      (job.jobType === 'flexible_medical_stop' || job.jobType === 'resident_medical_stop') &&
      profile.medicalStatus === 'suspended'
    ) {
      patch.medicalStatus = 'active'
    }
    if (Object.keys(patch).length === 1) return
    await db
      .update(socialInsuranceProfile)
      .set(patch)
      .where(eq(socialInsuranceProfile.id, job.profileId))
    return
  }
  if (!job.employeeId) return
  const drop = STOP_INSURANCE_TYPES[job.jobType]
  if (!drop) return
  const rows = await db
    .select()
    .from(socialInsuranceEmployee)
    .where(eq(socialInsuranceEmployee.id, job.employeeId))
    .limit(1)
  const employee = rows[0]
  if (!employee) return
  const current = employee.insuranceTypes ?? []
  const restored = [...current, ...drop.filter((item) => !current.includes(item))]
  await db
    .update(socialInsuranceEmployee)
    .set({
      insuranceTypes: restored,
      status: 'active',
      leftMonth: employee.status === 'stopped' ? null : employee.leftMonth,
      updatedAt: new Date(),
    })
    .where(eq(socialInsuranceEmployee.id, job.employeeId))
}

/**
 * 提交后自动回查官方办理结果:
 *   · 在已登录的人社/医保网厅打开“我的办件/办理进度/审核结果”等只读页面;
 *   · 审核通过 → 保持已办成并补抓结果页截图留痕;
 *   · 审核中 → 保留已提交状态,把官方当前进度写回结果摘要;
 *   · 被退回 → 标记失败、写明退回原因,并把本地参保状态恢复为在缴;
 *   · 查不到 → 返回 unknown,不改任务状态,不编造结论。
 */
export async function refreshOfficialJobResult(
  jobId: string,
  operatorId: string | null,
): Promise<OfficialJobRefreshResult> {
  const job = await loadJobForOperator(jobId, operatorId)
  if (job.status === 'running') throw jobInputError('该代办任务正在执行，稍后再回查', 'JOB_RUNNING')
  if (
    job.status === 'pending' ||
    job.status === 'needs_calibration' ||
    job.status === 'session_missing'
  ) {
    throw jobInputError('该事项还没有向官方提交，暂不能回查办理结果', 'JOB_NOT_SUBMITTED')
  }
  if (!job.attempts || !job.startedAt) {
    throw jobInputError('该事项还没有向官方提交，暂不能回查办理结果', 'JOB_NOT_SUBMITTED')
  }
  const query = {
    jobLabel: JOB_TYPE_LABELS[job.jobType] ?? job.jobType,
    officialRef: job.officialRef,
    subjectName: job.subjectName,
    periodMonth: job.periodMonth,
    jobType: job.jobType,
  }
  const reader = await readOfficialQueryPages({
    queries: JOB_RESULT_QUERY_MENUS,
    captureWhenText: (text) => parseOfficialJobResult(text, query).state !== 'unknown',
  })
  if (!reader.loggedIn) {
    const err = new Error(reader.message) as Error & { code?: string }
    err.code = 'OFFICIAL_NOT_LOGGED_IN'
    throw err
  }
  const evaluated = reader.pages
    .map((page) => ({ page, result: parseOfficialJobResult(page.text, query) }))
    .filter((item) => item.result.state !== 'unknown')
  const rank: Record<OfficialJobResultState, number> = {
    unknown: 0,
    pending: 1,
    approved: 2,
    rejected: 3,
  }
  const best = evaluated.sort((a, b) => rank[b.result.state] - rank[a.result.state])[0] ?? null
  if (!best) {
    const [fresh] = await db
      .select()
      .from(socialInsuranceOfficialJob)
      .where(eq(socialInsuranceOfficialJob.id, jobId))
      .limit(1)
    return {
      job: toPublicJob((fresh ?? job) as unknown as OfficialJobRow),
      state: 'unknown',
      statusText: null,
      officialRef: job.officialRef,
      reason: null,
      message: '官方网厅暂未查到该办件的审核结果，请确认已登录并进入“我的办件/办理进度”后重试',
      resultSummary: job.resultSummary,
      evidenceUpdated: false,
    }
  }
  const info = best.result
  let evidence: { path: string; sha256: string; sourceUrl: string } | null = null
  if (reader.screenshot) {
    try {
      const dir = join(privateUploadsDir(), 'social-insurance-evidence', job.periodMonth)
      await mkdir(dir, { recursive: true })
      const path = join(dir, `${jobId}-result.png`)
      await writeFile(path, reader.screenshot.buffer)
      evidence = {
        path,
        sha256: createHash('sha256').update(reader.screenshot.buffer).digest('hex'),
        sourceUrl: reader.screenshot.sourceUrl || best.page.url,
      }
    } catch {
      evidence = null
    }
  }
  const now = new Date()
  const logLines = [...(job.logLines ?? [])]
  const evidenceLog = evidence ? '，已保存官方办理结果页截图' : ''
  if (info.state === 'rejected') {
    const reason = info.reason ?? info.statusText ?? '官方未说明原因'
    logLines.push(`官方办理结果回查：被退回（${reason}）${evidenceLog}`)
    await revertStopResultToLedger(job)
    await writeJobLog(jobId, {
      status: 'failed',
      message: `官方退回：${reason}`.slice(0, 500),
      resultSummary: info.summary ? info.summary.slice(0, 500) : job.resultSummary,
      officialRef: info.officialRef ?? job.officialRef,
      ...(evidence
        ? {
            evidencePath: evidence.path,
            evidenceSha256: evidence.sha256,
            evidenceSourceUrl: evidence.sourceUrl,
          }
        : {}),
      logLines,
      finishedAt: now,
    })
  } else if (info.state === 'approved') {
    logLines.push(`官方办理结果回查：已通过（${info.statusText ?? '审核通过'}）${evidenceLog}`)
    if (isStopJobType(job.jobType)) await applyStopResultToLedger(job)
    await writeJobLog(jobId, {
      status: 'succeeded',
      message: null,
      resultSummary:
        (info.summary ?? info.statusText ?? job.resultSummary ?? '').slice(0, 500) || null,
      officialRef: info.officialRef ?? job.officialRef,
      ...(evidence
        ? {
            evidencePath: evidence.path,
            evidenceSha256: evidence.sha256,
            evidenceSourceUrl: evidence.sourceUrl,
          }
        : {}),
      logLines,
    })
  } else {
    logLines.push(`官方办理结果回查：办理中（${info.statusText ?? '审核中'}）${evidenceLog}`)
    await writeJobLog(jobId, {
      message: `官方办理中：${info.statusText ?? '审核中'}`.slice(0, 500),
      resultSummary: info.summary ? info.summary.slice(0, 500) : job.resultSummary,
      officialRef: info.officialRef ?? job.officialRef,
      ...(evidence
        ? {
            evidencePath: evidence.path,
            evidenceSha256: evidence.sha256,
            evidenceSourceUrl: evidence.sourceUrl,
          }
        : {}),
      logLines,
    })
  }
  const [fresh] = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  const updated = (fresh ?? job) as unknown as OfficialJobRow
  return {
    job: toPublicJob(updated),
    state: info.state,
    statusText: info.statusText,
    officialRef: info.officialRef ?? job.officialRef,
    reason: info.reason,
    message: updated.message,
    resultSummary: updated.resultSummary,
    evidenceUpdated: Boolean(evidence),
  }
}

/**
 * 「该任务还没有官方证据文件」的稳定错误码（门 204 修：路由层按 `code` 判档，不再拿
 * `err.message.includes('还没有官方证据')` 自判归因 —— 那是在别处重算一遍文本判据）。
 */
export const EVIDENCE_NOT_FOUND_CODE = 'EVIDENCE_NOT_FOUND'

export async function readOfficialEvidence(jobId: string) {
  const rows = await db
    .select({
      periodMonth: socialInsuranceOfficialJob.periodMonth,
      jobType: socialInsuranceOfficialJob.jobType,
      evidencePath: socialInsuranceOfficialJob.evidencePath,
      evidenceSha256: socialInsuranceOfficialJob.evidenceSha256,
    })
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  const row = rows[0]
  if (!row?.evidencePath || !row.evidenceSha256) {
    const err = new Error('该代办任务还没有官方证据文件') as Error & { code?: string }
    err.code = EVIDENCE_NOT_FOUND_CODE
    throw err
  }
  const bytes = await readFile(row.evidencePath)
  const label = JOB_TYPE_LABELS[row.jobType] ?? row.jobType
  const isPng = row.evidencePath.toLowerCase().endsWith('.png')
  return {
    bytes,
    filename: `社保-${row.periodMonth}-${label}.${isPng ? 'png' : 'pdf'}`,
    mime: isPng ? 'image/png' : 'application/pdf',
    sha256: row.evidenceSha256,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
