// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报表 · 提交前自动复核(2026-12-24 立)。
 *
 * 问题:申报表生成后有「表头金额 / 表体合计 / 表样锚点行 / 申报任务」四处数字,
 * 任意一处被改稿或任务重算后,过去只能靠人逐项对,漏看一处就可能把错表报出去。
 *
 * 本文件只做确定性校验,不连库、不猜税局口径:
 *   · 表头应纳税额必须有值且格式合法;
 *   · 表体 lines 与 totals 必须与表头一致(容差 1 分);
 *   · 有表样的表单,系统锚点行必须等于按表头重算的值(附加税估算行只告警);
 *   · 申报任务金额已变化时,阻断旧表提交,提示重编;
 *   · 已记录的税局预填比对失败时阻断;未做比对只告警,由复核环节补做;
 *   · 表样人工行未补录、有依据但税额为 0 等只告警,不阻断正常零申报/人工补录。
 */

import { fromCents, toCents } from './money.js'
import { materializeLines, templateFor } from './filing-form-templates.js'

export type AutoCheckSeverity = 'error' | 'warning'

export type AutoCheckCode =
  | 'INVALID_AMOUNT'
  | 'TAX_AMOUNT_MISSING'
  | 'PAYLOAD_LINES_MISSING'
  | 'TOTALS_MISSING'
  | 'TOTALS_MISMATCH'
  | 'PAYLOAD_LINE_MISSING'
  | 'BASE_LINE_MISMATCH'
  | 'TAX_LINE_MISMATCH'
  | 'TEMPLATE_ANCHOR_MISSING'
  | 'TEMPLATE_ANCHOR_MISMATCH'
  | 'TASK_BASE_MISMATCH'
  | 'TASK_AMOUNT_MISMATCH'
  | 'RECONCILE_FAILED'
  | 'RECONCILE_PENDING'
  | 'SURTAX_ESTIMATE_DIFF'
  | 'MANUAL_LINES_PENDING'
  | 'NEGATIVE_TAX_BASE'
  | 'NEGATIVE_TAX_AMOUNT'
  | 'ZERO_TAX_WITH_BASE'

export interface AutoCheckFinding {
  code: AutoCheckCode
  severity: AutoCheckSeverity
  message: string
  lineCode?: string | undefined
}

export interface ReturnAutoCheckResult {
  /** 无 error 即通过;warning 不阻断 */
  ok: boolean
  checkedAt: string
  errorCount: number
  warningCount: number
  /** 表样中需人工补录的行数:已填 / 总数 */
  manualFilled: number
  manualTotal: number
  findings: AutoCheckFinding[]
}

export interface ReturnAutoCheckInput {
  formCode: string
  taxType: string
  period: string
  taxableBase: string | null
  taxAmount: string | null
  payload: Record<string, unknown> | null | undefined
  task?: { taxableBase: string | null; taxAmount: string | null } | null | undefined
  now?: Date | undefined
}

type MoneyState = 'absent' | 'present' | 'invalid'

interface ParsedMoney {
  state: MoneyState
  cents: number | null
}

interface PayloadLine {
  code: string
  name: string
  money: ParsedMoney
}

const TOLERANCE_CENTS = 1

function parseMoney(raw: unknown): ParsedMoney {
  if (raw === null || raw === undefined) return { state: 'absent', cents: null }
  if (typeof raw === 'string' && raw.trim() === '') return { state: 'absent', cents: null }
  if (typeof raw !== 'string' && typeof raw !== 'number') return { state: 'invalid', cents: null }
  try {
    return { state: 'present', cents: toCents(raw) }
  } catch {
    return { state: 'invalid', cents: null }
  }
}

function moneyLabel(m: ParsedMoney): string {
  if (m.state === 'present' && m.cents !== null) return `${fromCents(m.cents)} 元`
  if (m.state === 'invalid') return '格式非法'
  return '未填'
}

function sameMoney(a: ParsedMoney, b: ParsedMoney): boolean {
  if (a.state === 'absent' && b.state === 'absent') return true
  if (a.state !== 'present' || b.state !== 'present') return false
  return Math.abs((a.cents ?? 0) - (b.cents ?? 0)) <= TOLERANCE_CENTS
}

function parsePayloadLines(payload: Record<string, unknown>): {
  lines: PayloadLine[]
  malformed: number
} {
  const raw = payload['lines']
  if (!Array.isArray(raw)) return { lines: [], malformed: 0 }
  const lines: PayloadLine[] = []
  let malformed = 0
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      malformed += 1
      continue
    }
    const row = item as Record<string, unknown>
    const code = typeof row['code'] === 'string' ? row['code'] : ''
    if (!code) {
      malformed += 1
      continue
    }
    const name = typeof row['name'] === 'string' && row['name'] ? row['name'] : code
    lines.push({ code, name, money: parseMoney(row['amount']) })
  }
  return { lines, malformed }
}

export function autoCheckReturn(input: ReturnAutoCheckInput): ReturnAutoCheckResult {
  const findings: AutoCheckFinding[] = []
  const error = (code: AutoCheckCode, message: string, lineCode?: string) => {
    findings.push({ code, severity: 'error', message, ...(lineCode ? { lineCode } : {}) })
  }
  const warn = (code: AutoCheckCode, message: string, lineCode?: string) => {
    findings.push({ code, severity: 'warning', message, ...(lineCode ? { lineCode } : {}) })
  }

  const payload =
    input.payload && typeof input.payload === 'object'
      ? input.payload
      : ({} as Record<string, unknown>)
  const base = parseMoney(input.taxableBase)
  const tax = parseMoney(input.taxAmount)

  if (base.state === 'invalid') error('INVALID_AMOUNT', '表头计税依据格式非法,请核对金额')
  if (tax.state === 'invalid') error('INVALID_AMOUNT', '表头应纳税额格式非法,请核对金额')
  if (tax.state === 'absent') error('TAX_AMOUNT_MISSING', '申报表缺少应纳税额,不能提交复核')
  if (base.state === 'present' && (base.cents ?? 0) < 0) {
    warn(
      'NEGATIVE_TAX_BASE',
      `表头计税依据为负数(${moneyLabel(base)}),请确认是否为可结转亏损/退税口径`,
    )
  }
  if (tax.state === 'present' && (tax.cents ?? 0) < 0) {
    warn('NEGATIVE_TAX_AMOUNT', `表头应纳税额为负数(${moneyLabel(tax)}),请确认是否为退税/留抵口径`)
  }

  const { lines, malformed } = parsePayloadLines(payload)
  if (lines.length === 0) {
    error('PAYLOAD_LINES_MISSING', '申报表表体没有可核对的明细行')
  } else if (malformed > 0) {
    error('INVALID_AMOUNT', `申报表表体有 ${malformed} 行格式不完整,请重新生成或修正表体`)
  }
  for (const line of lines) {
    if (line.money.state === 'invalid') {
      error('INVALID_AMOUNT', `第「${line.name}」行金额格式非法`, line.code)
    }
  }
  const lineByCode = new Map(lines.map((line) => [line.code, line]))

  const totalsRaw = payload['totals']
  const totals =
    totalsRaw && typeof totalsRaw === 'object' ? (totalsRaw as Record<string, unknown>) : null
  if (!totals) {
    error('TOTALS_MISSING', '申报表表体缺少合计(totals),无法核对表头与表体')
  } else {
    checkTotalsField(base, parseMoney(totals['taxableBase']), '计税依据')
    checkTotalsField(tax, parseMoney(totals['taxAmount']), '应纳税额')
  }

  function checkTotalsField(row: ParsedMoney, total: ParsedMoney, label: string) {
    if (total.state === 'invalid') {
      error('INVALID_AMOUNT', `表体合计的${label}格式非法`)
      return
    }
    if (!sameMoney(row, total)) {
      error(
        'TOTALS_MISMATCH',
        `表头${label}(${moneyLabel(row)})与表体合计(${moneyLabel(total)})不一致`,
      )
    }
  }

  for (const [code, rowMoney, label, codeOnMismatch] of [
    ['taxable_base', base, '计税依据', 'BASE_LINE_MISMATCH'],
    ['tax_amount', tax, '应纳税额', 'TAX_LINE_MISMATCH'],
  ] as const) {
    const line = lineByCode.get(code)
    if (!line) continue
    if (rowMoney.state !== 'present') continue
    if (!sameMoney(rowMoney, line.money)) {
      error(
        codeOnMismatch,
        `表头${label}(${moneyLabel(rowMoney)})与表体「${line.name}」(${moneyLabel(line.money)})不一致`,
        code,
      )
    }
  }

  let manualTotal = 0
  let manualFilled = 0
  const template = templateFor(input.formCode)
  if (!template) {
    for (const [code, label] of [
      ['taxable_base', '计税依据'],
      ['tax_amount', '应纳税额'],
    ] as const) {
      if (!lineByCode.has(code)) {
        error('PAYLOAD_LINE_MISSING', `申报表表体缺少${label}行`, code)
      }
    }
  } else {
    const expectedLines = materializeLines(template, {
      base: base.state === 'present' && base.cents !== null ? base.cents / 100 : null,
      tax: tax.state === 'present' && tax.cents !== null ? tax.cents / 100 : null,
    })
    for (const expected of expectedLines) {
      const stored = lineByCode.get(expected.code)
      if (expected.source === 'manual') {
        manualTotal += 1
        if (stored && stored.money.state === 'present') manualFilled += 1
        continue
      }
      if (expected.anchor === 'base' || expected.anchor === 'tax') {
        if (expected.amount === null) continue
        const expectedCents = toCents(expected.amount)
        if (!stored) {
          error(
            'TEMPLATE_ANCHOR_MISSING',
            `表样缺少系统锚点行「${expected.name}」,请重新生成申报表`,
            expected.code,
          )
          continue
        }
        if (
          stored.money.state !== 'present' ||
          Math.abs((stored.money.cents ?? 0) - expectedCents) > TOLERANCE_CENTS
        ) {
          error(
            'TEMPLATE_ANCHOR_MISMATCH',
            `第${expected.lineNo}行「${expected.name}」应填 ${fromCents(expectedCents)} 元，表内为 ${moneyLabel(stored.money)}`,
            expected.code,
          )
        }
        continue
      }
      if (expected.anchor?.startsWith('surtax_') && expected.amount !== null) {
        const estimateCents = toCents(expected.amount)
        if (
          stored?.money.state === 'present' &&
          Math.abs((stored.money.cents ?? 0) - estimateCents) > TOLERANCE_CENTS
        ) {
          warn(
            'SURTAX_ESTIMATE_DIFF',
            `第${expected.lineNo}行「${expected.name}」与系统按 7%/3%/2% 减半估算的 ${fromCents(estimateCents)} 元不同;如按当地城建税税率人工调整,请确认后复核`,
            expected.code,
          )
        }
      }
    }
    if (manualTotal > 0) {
      const pending = manualTotal - manualFilled
      if (pending > 0) {
        warn(
          'MANUAL_LINES_PENDING',
          `表样还有 ${pending} 行需人工补录/核对(共 ${manualTotal} 行,已填 ${manualFilled} 行)`,
        )
      }
    }
  }

  if (input.task) {
    const taskBase = parseMoney(input.task.taxableBase)
    const taskTax = parseMoney(input.task.taxAmount)
    if (!sameMoney(base, taskBase)) {
      error(
        'TASK_BASE_MISMATCH',
        `申报任务计税依据(${moneyLabel(taskBase)})与当前申报表(${moneyLabel(base)})不一致,请重新生成申报表`,
      )
    }
    if (!sameMoney(tax, taskTax)) {
      error(
        'TASK_AMOUNT_MISMATCH',
        `申报任务应纳税额(${moneyLabel(taskTax)})与当前申报表(${moneyLabel(tax)})不一致,请重新生成申报表`,
      )
    }
  }

  if (base.state === 'present' && tax.state === 'present') {
    if ((base.cents ?? 0) > 0 && (tax.cents ?? 0) === 0) {
      warn('ZERO_TAX_WITH_BASE', '有计税依据但应纳税额为 0,请确认是否符合免税、零税率或留抵口径')
    }
  }

  const reconcileRaw = payload['reconcile']
  if (reconcileRaw && typeof reconcileRaw === 'object') {
    const reconcile = reconcileRaw as Record<string, unknown>
    if (reconcile['ok'] === false) {
      error('RECONCILE_FAILED', '税局预填数比对未通过(与平台数不一致),请查清差异后再复核')
    } else if (reconcile['ok'] !== true) {
      warn('RECONCILE_PENDING', '税局预填数比对记录不完整,请重新比对')
    }
  } else {
    warn('RECONCILE_PENDING', '尚未记录税局预填数比对,复核通过前请先比对系统数与本平台预填数')
  }

  const errorCount = findings.filter((f) => f.severity === 'error').length
  const warningCount = findings.length - errorCount
  return {
    ok: errorCount === 0,
    checkedAt: (input.now ?? new Date()).toISOString(),
    errorCount,
    warningCount,
    manualFilled,
    manualTotal,
    findings,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
