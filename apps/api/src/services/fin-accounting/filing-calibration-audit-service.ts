// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电子税务局页面脚本「校准体检」服务。
 *
 * 只读打开当前电子税务局页面做扫描,再对候选步骤(或已存档步骤)做静态体检:
 *   - 复用申报/缴款/完税凭证各自的既有硬校验器,不重复实现安全规则;
 *   - 复用页面扫描表达式与扫描提示,不另写 DOM 抓取;
 *   - 不点击、不保存、不提交、不缴款,只把不一致项与缺失提取项提前告诉 AI。
 */
import { AppError } from '../../errors/AppError.js'
import {
  TAX_PAGE_SCAN_EXPRESSION,
  buildFilingOfficialVars,
  buildOfficialScanGuidance,
  findForbiddenFilingStep,
  loadFilingOfficialScript,
  normalizeTaxPageScan,
  openTaxSession,
  type OfficialScanMode,
  type OfficialScanGuidance,
  type TaxPageScan,
} from './filing-official-service.js'
import {
  getFilingTaskPaymentOfficialScript,
  validatePaymentScriptSteps,
} from './filing-payment-service.js'
import {
  getFilingTaskCertificateScript,
  validateCertificateScriptSteps,
} from './filing-certificate-service.js'
import {
  isCommitStep,
  validateSteps,
  type OfficialStep,
} from '../official-channel/step-runner.js'
import {
  auditStepsAgainstScan,
  type OfficialScriptScanAuditResult,
} from '../official-channel/script-scan-audit.js'
import { getReturn } from './filing-return-service.js'

export interface FilingCalibrationIssue {
  /** 1 开始;0 表示整份脚本级问题 */
  step: number
  severity: 'error' | 'warning'
  code: string
  message: string
}

export interface FilingCalibrationSafety {
  ok: boolean
  issues: FilingCalibrationIssue[]
}

export interface FilingCalibrationAuditResult {
  ok: boolean
  mode: OfficialScanMode
  targetType: 'filing_return' | 'filing_task'
  targetId: string
  taxType: string
  period: string
  formCode?: string
  formName?: string
  scriptKey: string
  calibrated: boolean
  version: number
  note: string
  source: 'candidate' | 'stored' | 'none'
  availableVars: Record<string, string>
  scan: TaxPageScan
  guidance: OfficialScanGuidance
  safety: FilingCalibrationSafety
  scanAudit: OfficialScriptScanAuditResult
  blockers: string[]
  warnings: string[]
}

export interface FilingCalibrationAuditInput {
  mode: OfficialScanMode
  targetType: 'filing_return' | 'filing_task'
  targetId: string
  taxType: string
  period: string
  scriptKey: string
  calibrated: boolean
  version: number
  note: string
  steps: unknown
  availableVars: Record<string, string>
  candidateSteps?: unknown
  hasCandidateSteps: boolean
  scan: TaxPageScan
  formCode?: string | undefined
  formName?: string | undefined
}

export interface FilingCalibrationAuditDeps {
  scanPage?: (userId?: string | null) => Promise<TaxPageScan>
}

export interface FilingCalibrationAuditRequest {
  steps?: unknown[] | undefined
  userId?: string | null | undefined
}

function stepOfMessage(message: string): number {
  const match = /第\s*(\d+)\s*步/.exec(message)
  return match?.[1] ? Number(match[1]) : 0
}

function extractNames(steps: readonly OfficialStep[]): Set<string> {
  const names = new Set<string>()
  for (const step of steps) {
    if (step.type === 'extract' && step.name) names.add(step.name)
  }
  return names
}

function auditSafety(
  mode: OfficialScanMode,
  steps: readonly OfficialStep[],
): FilingCalibrationIssue[] {
  const issues: FilingCalibrationIssue[] = []
  if (mode === 'filing') {
    const valid = validateSteps(steps)
    if (!valid.ok) {
      issues.push({
        step: stepOfMessage(valid.reason),
        severity: 'error',
        code: 'FILING_OFFICIAL_SCRIPT_INVALID',
        message: `官方页面步骤脚本无效：${valid.reason}`,
      })
      return issues
    }
    const forbidden = findForbiddenFilingStep(steps)
    if (forbidden) {
      issues.push({
        step: stepOfMessage(forbidden),
        severity: 'error',
        code: 'FILING_OFFICIAL_SCRIPT_FORBIDDEN_ACTION',
        message: forbidden,
      })
    }
    if (!steps.some((step) => isCommitStep(step))) {
      issues.push({
        step: 0,
        severity: 'error',
        code: 'FILING_OFFICIAL_COMMIT_STEP_MISSING',
        message: '申报脚本缺少最终提交动作(commit=true)，预检将无法停在提交前，请补全后再保存',
      })
    }
    const extracts = extractNames(steps)
    if (!extracts.has('officialRef') && !extracts.has('summary')) {
      issues.push({
        step: 0,
        severity: 'warning',
        code: 'FILING_OFFICIAL_RECEIPT_EXTRACT_MISSING',
        message: '脚本未提取官方回执编号(officialRef)或回执摘要(summary)，报送成功后可能无法登记回执号',
      })
    }
    return issues
  }

  if (mode === 'payment') {
    const checked = validatePaymentScriptSteps(steps)
    if (!checked.ok) {
      issues.push({
        step: stepOfMessage(checked.reason),
        severity: 'error',
        code: checked.code,
        message: checked.reason,
      })
      return issues
    }
    const extracts = extractNames(steps)
    if (!['paidAmount', 'amount', 'taxAmount'].some((name) => extracts.has(name))) {
      issues.push({
        step: 0,
        severity: 'error',
        code: 'FILING_PAYMENT_PAID_AMOUNT_EXTRACT_MISSING',
        message:
          '缴款脚本没有提取实际缴款金额(extract 需命名为 paidAmount；也可用 amount/taxAmount)，缴款成功后无法核对并回写已缴税额',
      })
    }
    if (!['officialRef', 'receiptNo', 'summary'].some((name) => extracts.has(name))) {
      issues.push({
        step: 0,
        severity: 'warning',
        code: 'FILING_PAYMENT_RECEIPT_EXTRACT_MISSING',
        message: '缴款脚本未提取税票号/回执号(officialRef)或回执摘要(summary)，可能无法登记官方缴款凭证',
      })
    }
    return issues
  }

  const checked = validateCertificateScriptSteps(steps)
  if (!checked.ok) {
    issues.push({
      step: stepOfMessage(checked.reason),
      severity: 'error',
      code: checked.code,
      message: checked.reason,
    })
  }
  return issues
}

/** 纯函数:用已取到的脚本与刚扫描的页面生成校准体检结果,便于单测 */
export function buildFilingCalibrationAudit(
  input: FilingCalibrationAuditInput,
): FilingCalibrationAuditResult {
  const rawSteps = input.hasCandidateSteps ? input.candidateSteps : input.steps
  const steps = Array.isArray(rawSteps) ? (rawSteps as OfficialStep[]) : []
  const source: FilingCalibrationAuditResult['source'] = input.hasCandidateSteps
    ? 'candidate'
    : steps.length > 0
      ? 'stored'
      : 'none'

  const issues: FilingCalibrationIssue[] = []
  if (steps.length === 0) {
    issues.push({
      step: 0,
      severity: 'error',
      code: 'FILING_CALIBRATION_SCRIPT_EMPTY',
      message: input.hasCandidateSteps
        ? '传入的候选步骤为空，请根据当前页面扫描结果编写步骤'
        : '该税种尚未保存官方页面步骤脚本，请根据当前页面扫描结果编写并保存步骤',
    })
  } else {
    issues.push(...auditSafety(input.mode, steps))
  }

  const scanAudit = auditStepsAgainstScan(steps, input.scan, { vars: input.availableVars })
  const safetyErrors = issues.filter((item) => item.severity === 'error')
  const safetyWarnings = issues.filter((item) => item.severity === 'warning')
  const mismatchMessages = scanAudit.checks
    .filter((check) => check.status === 'mismatch')
    .map((check) => `第 ${check.step} 步：${check.message}`)
  const blockers = Array.from(
    new Set([
      ...safetyErrors.map((item) =>
        item.step > 0 ? `第 ${item.step} 步：${item.message}` : item.message,
      ),
      ...mismatchMessages,
    ]),
  )
  const warnings = Array.from(
    new Set([
      ...safetyWarnings.map((item) =>
        item.step > 0 ? `第 ${item.step} 步：${item.message}` : item.message,
      ),
      ...scanAudit.hints,
    ]),
  )
  const guidance = buildOfficialScanGuidance(input.scan, { mode: input.mode })
  return {
    ok: blockers.length === 0,
    mode: input.mode,
    targetType: input.targetType,
    targetId: input.targetId,
    taxType: input.taxType,
    period: input.period,
    ...(input.formCode ? { formCode: input.formCode } : {}),
    ...(input.formName ? { formName: input.formName } : {}),
    scriptKey: input.scriptKey,
    calibrated: input.calibrated,
    version: input.version,
    note: input.note,
    source,
    availableVars: input.availableVars,
    scan: input.scan,
    guidance,
    safety: { ok: safetyErrors.length === 0, issues },
    scanAudit,
    blockers,
    warnings,
  }
}

async function scanCurrentTaxPage(userId?: string | null): Promise<TaxPageScan> {
  const session = await openTaxSession(userId ?? null)
  try {
    const raw = await session.evaluate<unknown>(TAX_PAGE_SCAN_EXPRESSION)
    return normalizeTaxPageScan(raw)
  } catch (err) {
    if (err instanceof AppError) throw err
    throw new AppError(
      `电子税务局页面校准体检扫描失败：${err instanceof Error ? err.message : '未知原因'}`,
      409,
      'FILING_CALIBRATION_AUDIT_SCAN_FAILED',
    )
  } finally {
    session.close()
  }
}

function resolveScan(
  deps: FilingCalibrationAuditDeps | undefined,
  userId?: string | null,
): Promise<TaxPageScan> {
  return deps?.scanPage ? deps.scanPage(userId) : scanCurrentTaxPage(userId)
}

/** 申报表官方脚本校准体检:只读扫描当前页面,不点击不提交 */
export async function auditFilingReturnOfficialCalibration(
  returnId: string,
  input: FilingCalibrationAuditRequest = {},
  deps?: FilingCalibrationAuditDeps,
): Promise<FilingCalibrationAuditResult> {
  const row = await getReturn(returnId)
  const script = await loadFilingOfficialScript(row.taxType)
  const scan = await resolveScan(deps, input.userId)
  return buildFilingCalibrationAudit({
    mode: 'filing',
    targetType: 'filing_return',
    targetId: row.id,
    taxType: row.taxType,
    period: row.period,
    formCode: row.formCode,
    formName: row.formName,
    scriptKey: script.key,
    calibrated: script.calibrated,
    version: script.version,
    note: script.note ?? '',
    steps: script.steps,
    availableVars: buildFilingOfficialVars(row),
    candidateSteps: input.steps,
    hasCandidateSteps: input.steps !== undefined,
    scan,
  })
}

/** 缴款官方脚本校准体检:只读扫描当前页面,不点击不缴款 */
export async function auditFilingTaskPaymentCalibration(
  taskId: string,
  input: FilingCalibrationAuditRequest = {},
  deps?: FilingCalibrationAuditDeps,
): Promise<FilingCalibrationAuditResult> {
  const meta = await getFilingTaskPaymentOfficialScript(taskId)
  const scan = await resolveScan(deps, input.userId)
  return buildFilingCalibrationAudit({
    mode: 'payment',
    targetType: 'filing_task',
    targetId: meta.taskId,
    taxType: meta.taxType,
    period: meta.period,
    scriptKey: meta.scriptKey,
    calibrated: meta.calibrated,
    version: meta.version,
    note: meta.note ?? '',
    steps: meta.steps,
    availableVars: meta.availableVars,
    candidateSteps: input.steps,
    hasCandidateSteps: input.steps !== undefined,
    scan,
  })
}

/** 完税凭证官方脚本校准体检:只读扫描当前页面,不点击不提交 */
export async function auditFilingTaskCertificateCalibration(
  taskId: string,
  input: FilingCalibrationAuditRequest = {},
  deps?: FilingCalibrationAuditDeps,
): Promise<FilingCalibrationAuditResult> {
  const meta = await getFilingTaskCertificateScript(taskId)
  const scan = await resolveScan(deps, input.userId)
  return buildFilingCalibrationAudit({
    mode: 'certificate',
    targetType: 'filing_task',
    targetId: meta.taskId,
    taxType: meta.taxType,
    period: meta.period,
    scriptKey: meta.scriptKey,
    calibrated: meta.calibrated,
    version: meta.version,
    note: meta.note ?? '',
    steps: meta.steps,
    availableVars: meta.availableVars,
    candidateSteps: input.steps,
    hasCandidateSteps: input.steps !== undefined,
    scan,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
