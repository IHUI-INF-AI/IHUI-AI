// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电子税务局申报表自动填报/报送(复用官方渠道步骤执行器与内置浏览器 CDP)。
 *
 * 定位:AI 在用户已登录的豆包/桌面端内置浏览器工作区里,按已校准的步骤脚本
 * 真实操作电子税务局页面,把平台复核通过的申报表填入并提交,拿回执后回写
 * 平台申报表与申报任务。不会新建浏览器窗口,不绕登录/实名/CA/验证码;
 * 遇到登录失效或页面改版,停在明确错误上让用户处理一次,再继续自动执行。
 */
import { eq } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'
import { finFilingReturn, finFilingTask } from '@ihui/database'
import { CdpSession, findOfficialTarget } from '../official-channel/cdp-client.js'
import { isOfficialTaxUrl } from '../official-channel/official-domains.js'
import { classifyOfficialLogin } from '../official-channel/profile-hints.js'
import {
  StepError,
  isCommitStep,
  runSteps,
  validateSteps,
  type OfficialStep,
  type StepRunResult,
} from '../official-channel/step-runner.js'
import { loadOfficialScript, saveOfficialScript } from '../social-insurance-official-job.js'
import { autoCheckBriefOf } from './filing-automation-service.js'
import { readReconcile } from './filing-reconcile-service.js'
import { getReturn } from './filing-return-service.js'

export interface FilingOfficialVarsRow {
  id: string
  taskId: string
  clientId: string
  period: string
  taxType: string
  formCode: string
  formName: string
  taxableBase: string | null
  taxAmount: string | null
  payload: Record<string, unknown> | null
}

export interface OfficialReceipt {
  officialRef: string | null
  summary: string | null
}

export type OfficialReadinessResult = { ok: true } | { ok: false; code: string; message: string }

function fail(code: string, message: string): OfficialReadinessResult {
  return { ok: false, code, message }
}

/** 脚本键沿用现有官方脚本表,按税种存:tx_VAT / tx_CIT / tx_IIT …(长度 ≤20) */
export function filingScriptKey(taxType: string): string {
  const clean = String(taxType || 'OTHER')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
  return `tx_${clean || 'OTHER'}`.slice(0, 20)
}

function safeVarKey(raw: string): string {
  return raw.trim().replace(/[^A-Za-z0-9_]/g, '_')
}

function formatVarValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

/** 把平台申报表金额与各明细行映射为官方页面步骤可用的变量({{var}} 占位) */
export function buildFilingOfficialVars(row: FilingOfficialVarsRow): Record<string, string> {
  const [year = '', month = ''] = String(row.period || '').split('-')
  const vars: Record<string, string> = {
    returnId: row.id,
    taskId: row.taskId,
    clientId: row.clientId,
    period: row.period,
    year,
    month,
    taxType: row.taxType,
    formCode: row.formCode,
    formName: row.formName,
    taxableBase: formatVarValue(row.taxableBase),
    taxAmount: formatVarValue(row.taxAmount),
  }
  const rawLines = row.payload?.['lines']
  if (Array.isArray(rawLines)) {
    for (const raw of rawLines) {
      if (!raw || typeof raw !== 'object') continue
      const line = raw as Record<string, unknown>
      const code = safeVarKey(String(line['code'] ?? ''))
      if (!code) continue
      vars[`line_${code}`] = formatVarValue(line['amount'])
      const name = String(line['name'] ?? '').trim()
      if (name) vars[`line_${code}_name`] = name
    }
  }
  const rawTotals = row.payload?.['totals']
  if (rawTotals && typeof rawTotals === 'object' && !Array.isArray(rawTotals)) {
    for (const [key, value] of Object.entries(rawTotals as Record<string, unknown>)) {
      const safe = safeVarKey(key)
      if (safe) vars[`total_${safe}`] = formatVarValue(value)
    }
  }
  return vars
}

const FORBIDDEN_BUTTON_RE = /缴款|扣款|作废申报/

/** 申报自动脚本只允许填报并提交申报;缴款/扣款/作废类按钮一律拒绝,避免误操作资金或作废申报 */
export function findForbiddenFilingStep(steps: readonly OfficialStep[]): string | null {
  for (const [index, step] of steps.entries()) {
    const texts =
      step.type === 'clickText'
        ? [step.text ?? '']
        : step.type === 'clickAnyText'
          ? (step.texts ?? [])
          : []
    if (texts.some((text) => FORBIDDEN_BUTTON_RE.test(text))) {
      return `第 ${index + 1} 步包含缴款/扣款/作废申报类按钮，申报自动脚本只允许填报并提交申报，不允许自动缴款或作废`
    }
  }
  return null
}

/** 是否已进入提交阶段但结果不确定(此时禁止自动重试,避免重复申报) */
export function isUncertainOfficialRun(
  payload: Record<string, unknown> | null | undefined,
): boolean {
  const raw = payload?.['officialRun']
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const run = raw as Record<string, unknown>
  return run['ok'] === false && run['committed'] === true
}

/** 自动报送前硬闸门:复核通过、预填一致、脚本已校准且有提交动作 */
export function evaluateFilingOfficialReadiness(input: {
  status: string
  autoCheckOk: boolean
  reconcileOk: boolean | null | undefined
  calibrated: boolean
  steps: readonly OfficialStep[]
  uncertainPriorRun?: boolean
}): OfficialReadinessResult {
  if (input.status === 'filed') {
    return fail('FILING_RETURN_ALREADY_FILED', '该申报表已报送，无需重复自动报送')
  }
  if (input.uncertainPriorRun) {
    return fail(
      'FILING_OFFICIAL_PRIOR_RUN_UNCERTAIN',
      '上次自动报送已进入提交阶段但未拿到回执，禁止重复提交；请先到电子税务局核对申报状态，再人工确认后续处理',
    )
  }
  if (input.status !== 'approved') {
    return fail('FILING_OFFICIAL_NOT_APPROVED', '只有复核通过(approved)的申报表才能自动报送')
  }
  if (!input.autoCheckOk) {
    return fail('FILING_OFFICIAL_AUTOCHECK_FAILED', '申报表提交前自动复核未通过，不能自动报送')
  }
  if (input.reconcileOk !== true) {
    return fail(
      'FILING_OFFICIAL_RECONCILE_REQUIRED',
      '自动报送前必须先完成电子税务局预填比对且结论一致',
    )
  }
  if (!input.calibrated) {
    return fail(
      'FILING_OFFICIAL_SCRIPT_NOT_CALIBRATED',
      '该税种申报表的电子税务局页面步骤尚未校准，请先在真实页面预检并保存校准脚本',
    )
  }
  const valid = validateSteps(input.steps)
  if (!valid.ok)
    return fail('FILING_OFFICIAL_SCRIPT_INVALID', `官方页面步骤脚本无效：${valid.reason}`)
  const forbidden = findForbiddenFilingStep(input.steps)
  if (forbidden) return fail('FILING_OFFICIAL_SCRIPT_INVALID', forbidden)
  if (!input.steps.some((step) => isCommitStep(step))) {
    return fail(
      'FILING_OFFICIAL_COMMIT_STEP_MISSING',
      '官方页面步骤脚本没有最终提交动作，不能用于自动报送',
    )
  }
  return { ok: true }
}

/** 预检前校验:已报送不预检;脚本结构必须合法 */
export function evaluateFilingOfficialPreflight(input: {
  status: string
  steps: readonly OfficialStep[]
}): OfficialReadinessResult {
  if (input.status === 'filed') {
    return fail('FILING_RETURN_ALREADY_FILED', '该申报表已报送，无需再预检')
  }
  const valid = validateSteps(input.steps)
  if (!valid.ok)
    return fail('FILING_OFFICIAL_SCRIPT_INVALID', `官方页面步骤脚本无效：${valid.reason}`)
  const forbidden = findForbiddenFilingStep(input.steps)
  if (forbidden) return fail('FILING_OFFICIAL_SCRIPT_INVALID', forbidden)
  if (!input.steps.some((step) => isCommitStep(step))) {
    return fail(
      'FILING_OFFICIAL_COMMIT_STEP_MISSING',
      '官方页面步骤脚本没有标记最终提交动作(commit=true)，预检无法确认停在哪一步',
    )
  }
  return { ok: true }
}

const RECEIPT_REF_KEYS = ['officialRef', 'receiptNo', 'acceptNo', 'confirmationNo', 'acceptanceNo']
const SUCCESS_TEXT_RE = /申报成功|提交成功|受理成功|已申报|申报完成|办理成功/

/** 从页面提取结果里取官方受理编号/成功提示;两者都没有就按“可能已提交、不确定”处理 */
export function resolveOfficialReceipt(captured: Record<string, string>): OfficialReceipt | null {
  let officialRef: string | null = null
  for (const key of RECEIPT_REF_KEYS) {
    const value = String(captured[key] ?? '').trim()
    if (value) {
      officialRef = value.slice(0, 100)
      break
    }
  }
  const summary =
    String(captured['summary'] ?? '')
      .trim()
      .slice(0, 300) || null
  if (!officialRef && !(summary && SUCCESS_TEXT_RE.test(summary))) return null
  return { officialRef, summary }
}

export async function loadFilingOfficialScript(taxType: string) {
  const key = filingScriptKey(taxType)
  const loaded = await loadOfficialScript(key)
  const steps = Array.isArray(loaded.steps) ? loaded.steps : []
  const calibrated = Boolean(loaded.calibrated) && steps.length > 0
  return {
    key,
    calibrated,
    version: loaded.version ?? 0,
    note: steps.length ? loaded.note : '该税种申报表尚未在电子税务局真实页面校准步骤',
    calibratedAt: loaded.calibratedAt ?? null,
    steps,
  }
}

export async function getFilingOfficialScriptForReturn(returnId: string) {
  const row = await getReturn(returnId)
  const script = await loadFilingOfficialScript(row.taxType)
  return {
    returnId: row.id,
    taxType: row.taxType,
    formCode: row.formCode,
    formName: row.formName,
    period: row.period,
    scriptKey: script.key,
    calibrated: script.calibrated,
    version: script.version,
    note: script.note,
    calibratedAt: script.calibratedAt,
    steps: script.steps,
  }
}

export async function saveFilingOfficialScriptForReturn(
  returnId: string,
  input: { steps: unknown; note?: string | null; operatorId?: string | null },
) {
  const row = await getReturn(returnId)
  const key = filingScriptKey(row.taxType)
  const valid = validateSteps(input.steps)
  if (!valid.ok) {
    throw new AppError(
      `官方页面步骤脚本无效：${valid.reason}`,
      400,
      'FILING_OFFICIAL_SCRIPT_INVALID',
    )
  }
  if (!(input.steps as OfficialStep[]).some((step) => isCommitStep(step))) {
    throw new AppError(
      '官方页面步骤脚本缺少最终提交动作(commit=true)，无法保证预检停在提交前，请补全后再保存',
      400,
      'FILING_OFFICIAL_COMMIT_STEP_MISSING',
    )
  }
  const forbidden = findForbiddenFilingStep(input.steps as OfficialStep[])
  if (forbidden) {
    throw new AppError(forbidden, 400, 'FILING_OFFICIAL_SCRIPT_INVALID')
  }
  try {
    await saveOfficialScript({
      jobType: key,
      steps: input.steps,
      operatorId: input.operatorId ?? null,
      note:
        input.note?.trim() ||
        `电子税务局「${row.formName}」自动填报脚本(税种 ${row.taxType},已在真实页面校准)`,
    })
  } catch (err) {
    throw new AppError(
      err instanceof Error ? err.message : '官方页面步骤脚本校验失败',
      400,
      'FILING_OFFICIAL_SCRIPT_INVALID',
    )
  }
  const saved = await loadFilingOfficialScript(row.taxType)
  return {
    returnId: row.id,
    taxType: row.taxType,
    formCode: row.formCode,
    scriptKey: saved.key,
    calibrated: saved.calibrated,
    version: saved.version,
    note: saved.note,
    steps: saved.steps,
  }
}

async function openTaxSession(): Promise<CdpSession> {
  const target = await findOfficialTarget((url) => isOfficialTaxUrl(url))
  if (!target) {
    throw new AppError(
      '内置浏览器里没有已登录的电子税务局页面。请先在右侧工作区打开电子税务局并完成企业登录(含实名/CA/扫码)，登录后 AI 即可接管自动操作。',
      409,
      'FILING_OFFICIAL_SESSION_MISSING',
    )
  }
  const session = await CdpSession.open(target)
  try {
    const info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
      "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 8000) }))()",
    )
    const loginState = classifyOfficialLogin({
      url: info?.url ?? target.url,
      title: info?.title ?? target.title,
      text: info?.text ?? '',
    })
    if (loginState === false) {
      throw new AppError(
        '电子税务局当前停在登录页，请先在右侧工作区完成登录(含实名/CA/扫码)，再让 AI 继续自动操作。',
        409,
        'FILING_OFFICIAL_SESSION_MISSING',
      )
    }
  } catch (err) {
    session.close()
    throw err
  }
  return session
}

async function recordOfficialFailure(
  row: Awaited<ReturnType<typeof getReturn>>,
  input: { committed: boolean; message: string; logLines: string[]; userId?: string | undefined },
) {
  const record: Record<string, unknown> = {
    ok: false,
    committed: input.committed,
    message: input.message.slice(0, 300),
    scriptKey: filingScriptKey(row.taxType),
    by: input.userId ?? null,
    at: new Date().toISOString(),
    logLines: input.logLines.slice(-30),
  }
  await db
    .update(finFilingReturn)
    .set({
      payload: { ...(row.payload ?? {}), officialRun: record },
      updatedAt: new Date(),
    })
    .where(eq(finFilingReturn.id, row.id))
}

/** 预检:真实打开电子税务局页面执行到提交动作之前就停住,不发送申报 */
export async function preflightFilingReturnOfficial(returnId: string) {
  const row = await getReturn(returnId)
  const script = await loadFilingOfficialScript(row.taxType)
  const pre = evaluateFilingOfficialPreflight({ status: row.status, steps: script.steps })
  if (!pre.ok) throw new AppError(pre.message, 409, pre.code)
  const session = await openTaxSession()
  try {
    const vars = buildFilingOfficialVars(row)
    const result = await runSteps(session, script.steps, vars, { stopBeforeCommit: true })
    return {
      ok: true,
      returnId: row.id,
      taxType: row.taxType,
      scriptKey: script.key,
      calibrated: script.calibrated,
      scriptNote: script.note,
      stoppedBeforeCommit: result.stoppedBeforeCommit ?? null,
      logLines: result.log,
    }
  } catch (err) {
    if (err instanceof StepError) {
      throw new AppError(
        `电子税务局页面预检未通过(第 ${err.stepIndex + 1} 步)：${err.message}`,
        409,
        'FILING_OFFICIAL_PREFLIGHT_FAILED',
      )
    }
    throw err
  } finally {
    session.close()
  }
}

/** 正式执行:要求已明确确认;提交成功后回写申报表已报送与任务已受理/回执号 */
export async function runFilingReturnOfficial(
  returnId: string,
  input: { confirm: boolean; userId?: string | undefined },
) {
  if (!input.confirm) {
    throw new AppError(
      '自动报送前必须已向用户复述申报表、所属期间与应纳税额并取得明确确认(confirm=true)',
      400,
      'FILING_OFFICIAL_CONFIRM_REQUIRED',
    )
  }
  const row = await getReturn(returnId)
  const script = await loadFilingOfficialScript(row.taxType)
  const readiness = evaluateFilingOfficialReadiness({
    status: row.status,
    autoCheckOk: autoCheckBriefOf(row.payload)?.ok === true,
    reconcileOk: readReconcile(row.payload)?.ok === true,
    calibrated: script.calibrated,
    steps: script.steps,
    uncertainPriorRun: isUncertainOfficialRun(row.payload),
  })
  if (!readiness.ok) throw new AppError(readiness.message, 409, readiness.code)

  const session = await openTaxSession()
  let result: StepRunResult
  try {
    const vars = buildFilingOfficialVars(row)
    result = await runSteps(session, script.steps, vars)
  } catch (err) {
    const stepError = err instanceof StepError ? err : null
    const committed = stepError?.committed === true
    const detail = stepError
      ? `第 ${stepError.stepIndex + 1} 步：${stepError.message}`
      : err instanceof Error
        ? err.message
        : '未知错误'
    const logLines = stepError?.partialLog ?? []
    await recordOfficialFailure(row, { committed, message: detail, logLines, userId: input.userId })
    if (committed) {
      throw new AppError(
        `电子税务局官方页面已进入提交阶段后出错(${detail})，可能已提交，禁止自动重试；请先到电子税务局核对申报状态`,
        409,
        'FILING_OFFICIAL_COMMITTED_UNCERTAIN',
      )
    }
    throw new AppError(`电子税务局自动报送失败：${detail}`, 409, 'FILING_OFFICIAL_RUN_FAILED')
  } finally {
    session.close()
  }

  const receipt = resolveOfficialReceipt(result.captured)
  if (!receipt) {
    const message = '提交步骤已执行但页面没有返回受理编号或成功提示'
    await recordOfficialFailure(row, {
      committed: true,
      message,
      logLines: result.log,
      userId: input.userId,
    })
    throw new AppError(
      '提交步骤已执行但未取到受理编号/成功提示，可能已提交；禁止自动重试，请到电子税务局核对',
      409,
      'FILING_OFFICIAL_RECEIPT_MISSING',
    )
  }

  const now = new Date()
  const officialRun = {
    ok: true,
    committed: true,
    officialRef: receipt.officialRef,
    summary: receipt.summary,
    scriptKey: script.key,
    scriptVersion: script.version,
    by: input.userId ?? null,
    at: now.toISOString(),
    logLines: result.log.slice(-30),
  }
  const [updated] = await db
    .update(finFilingReturn)
    .set({
      status: 'filed',
      payload: { ...(row.payload ?? {}), officialRun },
      updatedAt: now,
    })
    .where(eq(finFilingReturn.id, row.id))
    .returning()

  const receiptPayload = {
    source: 'etax-official-run',
    returnId: row.id,
    officialRef: receipt.officialRef,
    summary: receipt.summary,
    at: now.toISOString(),
  }
  await db
    .update(finFilingTask)
    .set({
      status: 'accepted',
      submittedAt: row.submittedAt ?? now,
      acceptedAt: now,
      ...(receipt.officialRef ? { receiptNo: receipt.officialRef } : {}),
      receiptPayload,
      updatedAt: now,
    })
    .where(eq(finFilingTask.id, row.taskId))

  return {
    ok: true,
    returnId: row.id,
    taskId: row.taskId,
    officialRef: receipt.officialRef,
    summary: receipt.summary,
    logLines: result.log,
    return: updated,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
