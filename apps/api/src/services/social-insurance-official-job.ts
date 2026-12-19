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
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { and, desc, eq, inArray, isNull, notInArray } from 'drizzle-orm'

import { db } from '../db/index.js'
import { privateUploadsDir } from '../utils/upload-paths.js'
import { CdpSession, findOfficialTarget } from './official-channel/cdp-client.js'
import { inspectOfficialEvidence } from './official-channel/evidence-guard.js'
import {
  isOfficialChannelUrl,
  OFFICIAL_CHANNEL_LABELS,
  OFFICIAL_CHANNELS,
  type OfficialChannel,
} from './official-channel/official-domains.js'
import {
  checkProfileStopEligibility,
  defaultScriptFor,
  isStopJobType,
  JOB_TYPE_LABELS,
  officialJobChannel,
  PROFILE_STOP_JOB_TYPES,
  stopSubjectKind,
} from './official-channel/social-insurance-scripts.js'
import {
  decodeDataUrl,
  runSteps,
  validateSteps,
  type OfficialStep,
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
export type OfficialJobType = (typeof OFFICIAL_JOB_TYPES)[number]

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

export interface OfficialJobRow {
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
  stopDate: string | null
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
    stopDate: row.stopDate ?? null,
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

export interface OfficialJobSubjectInput {
  employeeId?: string | null
  profileId?: string | null
  stopReason?: string | null
  stopDate?: string | null
}

export async function ensureOfficialJob(
  period: string,
  jobType: OfficialJobType,
  operatorId: string | null,
  subject?: OfficialJobSubjectInput,
) {
  const subjectKind = stopSubjectKind(jobType)
  const employeeId = subjectKind === 'employee' ? subject?.employeeId ?? null : null
  const profileId = subjectKind === 'profile' ? subject?.profileId ?? null : null
  let employee: typeof socialInsuranceEmployee.$inferSelect | null = null
  let profile: typeof socialInsuranceProfile.$inferSelect | null = null
  let stopDate: string | null = null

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
      throw jobInputError('职工档案缺少身份证号，无法在官方页面定位人员', 'EMPLOYEE_ID_CARD_MISSING')
    }
    if (employee.status === 'stopped') {
      throw jobInputError('该职工档案已是停缴状态，无需重复办理', 'EMPLOYEE_ALREADY_STOPPED')
    }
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
      throw jobInputError('个人参保档案缺少身份证号，无法在官方页面定位人员', 'PROFILE_ID_CARD_MISSING')
    }
    const eligibility = checkProfileStopEligibility(jobType, profile)
    if (!eligibility.ok) throw jobInputError(eligibility.message, eligibility.code)
    if (!subject?.stopReason?.trim()) {
      throw jobInputError('请填写停保原因', 'STOP_REASON_REQUIRED')
    }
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
  if (existing.length > 0) return toPublicJob(existing[0] as unknown as OfficialJobRow)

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
        stopReason: subjectKind ? subject?.stopReason?.trim() || null : null,
        stopDate: subjectKind === 'profile' ? stopDate : null,
      })
      .returning()
    return toPublicJob(created as unknown as OfficialJobRow)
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
    if (again[0]) return toPublicJob(again[0] as unknown as OfficialJobRow)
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

export interface OfficialChannelSession {
  available: boolean
  url: string | null
  title: string | null
  message: string
}

export async function probeOfficialSession() {
  const entries = await Promise.all(
    OFFICIAL_CHANNELS.map(async (channel) => {
      const target = await findOfficialTarget((url) => isOfficialChannelUrl(channel, url))
      const state: OfficialChannelSession = target
        ? {
            available: true,
            url: target.url,
            title: target.title,
            message: `已检测到${OFFICIAL_CHANNEL_LABELS[channel]}页面`,
          }
        : {
            available: false,
            url: null,
            title: null,
            message: CHANNEL_SESSION_HINTS[channel],
          }
      return [channel, state] as const
    }),
  )
  const channels = Object.fromEntries(entries) as Record<OfficialChannel, OfficialChannelSession>
  const tax = channels.tax
  return {
    // 顶层字段保持与原电子税务局探测同形,页面旧调用方不受影响
    available: tax.available,
    url: tax.url,
    title: tax.title,
    message: tax.available ? '已检测到官方税务页面' : tax.message,
    channels,
  }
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

export async function runOfficialJob(jobId: string, operatorId: string | null) {
  const rows = await db
    .select()
    .from(socialInsuranceOfficialJob)
    .where(eq(socialInsuranceOfficialJob.id, jobId))
    .limit(1)
  if (rows.length === 0) throw new Error('代办任务不存在')
  const job = rows[0]
  if (!job) throw new Error('代办任务不存在')
  if (job.profileId) {
    const [profileOwner] = await db
      .select({ userId: socialInsuranceProfile.userId })
      .from(socialInsuranceProfile)
      .where(eq(socialInsuranceProfile.id, job.profileId))
      .limit(1)
    if (!profileOwner || !operatorId || profileOwner.userId !== operatorId) {
      const err = new Error('只能办理当前登录人自己的个人参保停保') as Error & { code?: string }
      err.code = 'PROFILE_FORBIDDEN'
      throw err
    }
  }

  if (job.status === 'running') throw new Error('该代办任务正在执行，请稍后再试')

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
    if (!job.stopReason || !job.stopDate) {
      const message = '停保任务缺少停保原因或停保日期，已拦截。请重新发起停保并填写原因与日期。'
      await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
      return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
    }
  }

  const target = await findOfficialTarget((url) => isOfficialChannelUrl(channel, url))
  if (!target) {
    const message = `内置浏览器里没有已登录的${channelLabel}页面，已拦截。请先在右侧工作区打开${channelLabel}并登录后重试。`
    await writeJobLog(jobId, { status: 'session_missing', message, finishedAt: new Date() })
    return { status: 'session_missing' as const, message, officialRef: null, hasEvidence: false }
  }

  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    const vars: Record<string, string> = {
      period: job.periodMonth,
      jobType: job.jobType,
      subjectName: job.subjectName ?? '',
      subjectIdCard: job.subjectIdCard ?? '',
      stopReason: job.stopReason ?? '',
      stopDate: job.stopDate ?? '',
    }
    const result = await runSteps(session, script.steps, vars)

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
    if (job.jobType !== 'proof' && !officialRef) {
      throw new Error('官方页面没有返回受理编号，按未完成处理')
    }
    if (job.jobType === 'proof' && !evidence) {
      throw new Error('官方页面没有取回完税/缴费证明文件，按未完成处理')
    }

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
      message: null,
      logLines: result.log,
      finishedAt: new Date(),
    })
    return {
      status: 'succeeded' as const,
      message: null,
      officialRef,
      hasEvidence: Boolean(evidence),
      logLines: result.log,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : '代办执行失败'
    await writeJobLog(jobId, { status: 'failed', message, finishedAt: new Date() })
    return { status: 'failed' as const, message, officialRef: null, hasEvidence: false }
  } finally {
    session?.close()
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
  return {
    bytes,
    filename: `社保-${row.periodMonth}-${label}.pdf`,
    sha256: row.evidenceSha256,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
