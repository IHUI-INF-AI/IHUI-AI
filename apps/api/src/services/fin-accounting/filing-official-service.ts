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
import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'
import { finClient, finFilingReturn, finFilingTask } from '@ihui/database'
import { CdpSession, findOfficialTarget } from '../official-channel/cdp-client.js'
import { isOfficialTaxUrl } from '../official-channel/official-domains.js'
import {
  ensureTaxPageLoggedIn,
  isVaultReauthRequired,
  openTaxPortalTarget,
  readTaxPageInfo,
  TAX_HOME_URL,
  vaultSessionAvailability,
} from '../official-channel/tax-session-bootstrap.js'
import { dispatchDesktopBrowserAction } from '../../routes/agent-control.js'
import {
  StepError,
  isCommitStep,
  runSteps,
  validateSteps,
  type OfficialStep,
  type StepRunResult,
} from '../official-channel/step-runner.js'
import { resolveOfficialPreflightSteps } from '../official-channel/preflight-steps.js'
import { loadOfficialScript, saveOfficialScript } from '../social-insurance-official-job.js'
import { autoCheckReturn } from './filing-return-auto-check.js'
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

/** 用申报任务当前金额实时复核申报表，避免任务改数后仍使用旧表里的复核结论 */
export function isReturnAutoCheckOkForCurrentTask(
  row: Pick<FilingOfficialVarsRow, 'formCode' | 'taxType' | 'period' | 'taxableBase' | 'taxAmount' | 'payload'>,
  task: { taxableBase: string | null; taxAmount: string | null } | null | undefined,
): boolean {
  if (!task) return false
  return autoCheckReturn({
    formCode: row.formCode,
    taxType: row.taxType,
    period: row.period,
    taxableBase: row.taxableBase,
    taxAmount: row.taxAmount,
    payload: row.payload,
    task: { taxableBase: task.taxableBase, taxAmount: task.taxAmount },
  }).ok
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

export interface OfficialBatchRow {
  id: string
  formName: string
  taxType: string
  status: string
  autoCheckOk: boolean
  reconcileOk: boolean | null
  uncertainPriorRun: boolean
}

export interface OfficialBatchScript {
  calibrated: boolean
  steps: readonly OfficialStep[]
}

export interface OfficialBatchPlan {
  runnable: string[]
  skipped: Array<{
    returnId: string
    formName: string
    taxType: string
    code: string
    message: string
  }>
}

/** 批量自动报送选单:逐表复用单表硬闸门,只把真正可报的挑出来,其余带上阻断原因跳过 */
export function planOfficialBatch(
  rows: readonly OfficialBatchRow[],
  scriptOf: (taxType: string) => OfficialBatchScript,
): OfficialBatchPlan {
  const runnable: string[] = []
  const skipped: OfficialBatchPlan['skipped'] = []
  for (const row of rows) {
    const script = scriptOf(row.taxType)
    const readiness = evaluateFilingOfficialReadiness({
      status: row.status,
      autoCheckOk: row.autoCheckOk,
      reconcileOk: row.reconcileOk,
      calibrated: script.calibrated,
      steps: script.steps,
      uncertainPriorRun: row.uncertainPriorRun,
    })
    if (readiness.ok) {
      runnable.push(row.id)
    } else {
      skipped.push({
        returnId: row.id,
        formName: row.formName,
        taxType: row.taxType,
        code: readiness.code,
        message: readiness.message,
      })
    }
  }
  return { runnable, skipped }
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
const SUCCESS_TEXT_RE = /申报成功|提交成功|受理成功|已申报|申报完成|办理成功|缴款成功|扣款成功|支付成功|缴费成功/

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

export interface TaxScanButton {
  text: string
  tag: string
  disabled: boolean
  selector?: string
}

export interface TaxScanInput {
  label: string
  type: string
  placeholder: string
  hasValue: boolean
  disabled: boolean
  readonly: boolean
  selector?: string
}

export interface TaxScanSelectOption {
  text: string
  selected: boolean
  disabled: boolean
}

export interface TaxScanSelect {
  label: string
  disabled: boolean
  options: TaxScanSelectOption[]
  selector?: string
}

export interface TaxScanFrame {
  src: string
  title: string
  blocked?: boolean
  snapshot?: TaxPageScan
}

export interface TaxPageScan {
  url: string
  title: string
  text: string
  buttons: TaxScanButton[]
  inputs: TaxScanInput[]
  selects: TaxScanSelect[]
  frames: TaxScanFrame[]
}

export interface OfficialScanGuidance {
  summary: string
  stepHints: string[]
  warnings: string[]
  /** 税局页面明确拦截时的结构化原因(已申报/不在申报期/前置检测不通过),避免 AI 继续盲点或误以为还能填报 */
  blockingReason?: string
}

/** 在内置浏览器当前电子税务局页面采集可操作元素;不取值不提交,供 AI 依据真实页面编写/校准脚本 */
export const TAX_PAGE_SCAN_EXPRESSION = String.raw`(() => {
  const cleanText = function (value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  };
  const isVisible = function (el) {
    try {
      if (!el || !el.getBoundingClientRect) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const view = (el.ownerDocument && el.ownerDocument.defaultView) || window;
      const style = view.getComputedStyle(el);
      if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false;
      return true;
    } catch (err) {
      return false;
    }
  };
  const labelOf = function (el) {
    try {
      const doc = el.ownerDocument || document;
      const id = el.id || '';
      if (id) {
        const labels = doc.getElementsByTagName('label');
        for (let i = 0; i < labels.length; i++) {
          if (labels[i].htmlFor === id) {
            const text = cleanText(labels[i].innerText || labels[i].textContent);
            if (text) return text.slice(0, 80);
          }
        }
      }
      const aria = el.getAttribute('aria-label');
      if (aria) return cleanText(aria).slice(0, 80);
      if (el.placeholder) return cleanText(el.placeholder).slice(0, 80);
      const parentLabel = el.closest ? el.closest('label') : null;
      if (parentLabel) {
        const text = cleanText(parentLabel.innerText || parentLabel.textContent);
        if (text) return text.slice(0, 80);
      }
      return cleanText(el.name || id).slice(0, 80);
    } catch (err) {
      return '';
    }
  };
  const cssEscape = function (value) {
    const raw = String(value == null ? '' : value);
    try {
      if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(raw);
    } catch (err) {}
    return raw.replace(/[^a-zA-Z0-9_-]/g, function (ch) { return '\\' + ch; });
  };
  const selectorOf = function (el) {
    try {
      const doc = el.ownerDocument || document;
      const tag = String(el.tagName || '').toLowerCase();
      const id = el.id || '';
      if (id) {
        const sel = '#' + cssEscape(id);
        if (doc.querySelectorAll(sel).length === 1) return sel.slice(0, 200);
      }
      const attr = function (name) {
        const value = String(el.getAttribute(name) || '').trim();
        if (!value) return '';
        const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        return '[' + name + '="' + escaped + '"]';
      };
      const name = attr('name');
      if (name) {
        const sel = tag + name;
        if (doc.querySelectorAll(sel).length === 1) return sel.slice(0, 200);
      }
      const testId = attr('data-testid');
      if (testId) {
        const sel = tag + testId;
        if (doc.querySelectorAll(sel).length === 1) return sel.slice(0, 200);
      }
    } catch (err) {}
    return '';
  };
  const collectDoc = function (doc, depth) {
    const text = cleanText(doc.body ? doc.body.innerText : '').slice(0, 6000);
    const buttons = [];
    const addButton = function (label, tag, disabled, el) {
      const textValue = cleanText(label);
      if (!textValue || textValue.length > 80) return;
      if (buttons.length >= 80) return;
      for (let i = 0; i < buttons.length; i++) if (buttons[i].text === textValue) return;
      buttons.push({ text: textValue, tag: tag, disabled: disabled === true, selector: selectorOf(el) });
    };
    const clickables = doc.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"], input[type="reset"], .btn, [class*="button"]');
    for (let i = 0; i < clickables.length && buttons.length < 80; i++) {
      const el = clickables[i];
      if (!isVisible(el)) continue;
      const label = el.tagName === 'INPUT' ? (el.value || el.getAttribute('title') || '') : (el.innerText || el.textContent || el.getAttribute('title') || '');
      addButton(label, el.tagName.toLowerCase(), el.disabled === true || el.getAttribute('aria-disabled') === 'true', el);
    }
    const inputs = [];
    const inputEls = doc.querySelectorAll('input, textarea');
    for (let i = 0; i < inputEls.length && inputs.length < 80; i++) {
      const el = inputEls[i];
      if (!isVisible(el)) continue;
      const type = cleanText(el.getAttribute('type') || el.tagName.toLowerCase()).toLowerCase().slice(0, 20);
      if (type === 'hidden' || type === 'file' || type === 'password') continue;
      const label = labelOf(el);
      if (!label) continue;
      let dup = false;
      for (let j = 0; j < inputs.length; j++) if (inputs[j].label === label && inputs[j].type === type) dup = true;
      if (dup) continue;
      inputs.push({ label: label, type: type, placeholder: cleanText(el.placeholder).slice(0, 80), hasValue: Boolean((type === 'checkbox' || type === 'radio') ? el.checked : el.value), disabled: el.disabled === true, readonly: el.readOnly === true, selector: selectorOf(el) });
    }
    const selects = [];
    const selectEls = doc.querySelectorAll('select');
    for (let i = 0; i < selectEls.length && selects.length < 40; i++) {
      const el = selectEls[i];
      if (!isVisible(el)) continue;
      const label = labelOf(el);
      if (!label) continue;
      let dup = false;
      for (let j = 0; j < selects.length; j++) if (selects[j].label === label) dup = true;
      if (dup) continue;
      const options = [];
      const optionEls = el.options || [];
      for (let k = 0; k < optionEls.length && options.length < 30; k++) {
        const opt = optionEls[k];
        options.push({ text: cleanText(opt.textContent || opt.value).slice(0, 80), selected: opt.selected === true, disabled: opt.disabled === true });
      }
      selects.push({ label: label, disabled: el.disabled === true, options: options, selector: selectorOf(el) });
    }
    const frames = [];
    if (depth === 0) {
      const frameEls = doc.querySelectorAll('iframe');
      for (let i = 0; i < frameEls.length && frames.length < 8; i++) {
        const frame = frameEls[i];
        const src = String(frame.src || '').slice(0, 300);
        const frameTitle = cleanText(frame.title || '').slice(0, 100);
        try {
          const subDoc = frame.contentDocument;
          if (!subDoc) {
            frames.push({ src: src, title: frameTitle, blocked: true });
            continue;
          }
          frames.push({ src: src, title: cleanText(frameTitle || subDoc.title).slice(0, 100), snapshot: collectDoc(subDoc, depth + 1) });
        } catch (err) {
          frames.push({ src: src, title: frameTitle, blocked: true });
        }
      }
    }
    return { url: String(doc.location ? doc.location.href : ''), title: cleanText(doc.title).slice(0, 120), text: text, buttons: buttons, inputs: inputs, selects: selects, frames: frames };
  };
  return collectDoc(document, 0);
})()`

function scanText(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function normalizeScan(raw: unknown, depth: number): TaxPageScan {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const buttons: TaxScanButton[] = []
  for (const item of Array.isArray(obj['buttons']) ? obj['buttons'] : []) {
    if (buttons.length >= 80) break
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const text = scanText(row['text'], 80)
    if (!text || buttons.some((b) => b.text === text)) continue
    const selector = scanText(row['selector'], 200)
    buttons.push({
      text,
      tag: scanText(row['tag'], 20) || 'button',
      disabled: row['disabled'] === true,
      ...(selector ? { selector } : {}),
    })
  }
  const inputs: TaxScanInput[] = []
  for (const item of Array.isArray(obj['inputs']) ? obj['inputs'] : []) {
    if (inputs.length >= 80) break
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const label = scanText(row['label'], 80)
    const type = scanText(row['type'], 20).toLowerCase() || 'text'
    if (type === 'hidden' || type === 'file' || type === 'password' || !label) continue
    if (inputs.some((i) => i.label === label && i.type === type)) continue
    const selector = scanText(row['selector'], 200)
    inputs.push({
      label,
      type,
      placeholder: scanText(row['placeholder'], 80),
      hasValue: row['hasValue'] === true,
      disabled: row['disabled'] === true,
      readonly: row['readonly'] === true,
      ...(selector ? { selector } : {}),
    })
  }
  const selects: TaxScanSelect[] = []
  for (const item of Array.isArray(obj['selects']) ? obj['selects'] : []) {
    if (selects.length >= 40) break
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const label = scanText(row['label'], 80)
    if (!label || selects.some((s) => s.label === label)) continue
    const options: TaxScanSelectOption[] = []
    for (const opt of Array.isArray(row['options']) ? row['options'] : []) {
      if (options.length >= 30) break
      if (!opt || typeof opt !== 'object') continue
      const o = opt as Record<string, unknown>
      const text = scanText(o['text'], 80)
      if (!text) continue
      options.push({ text, selected: o['selected'] === true, disabled: o['disabled'] === true })
    }
    const selector = scanText(row['selector'], 200)
    selects.push({ label, disabled: row['disabled'] === true, options, ...(selector ? { selector } : {}) })
  }
  const frames: TaxScanFrame[] = []
  for (const item of Array.isArray(obj['frames']) ? obj['frames'] : []) {
    if (frames.length >= 8) break
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const blocked = row['blocked'] === true
    const snapshot =
      depth < 1 && row['snapshot'] && typeof row['snapshot'] === 'object'
        ? normalizeScan(row['snapshot'], depth + 1)
        : undefined
    frames.push({
      src: scanText(row['src'], 300),
      title: scanText(row['title'], 100),
      ...(blocked ? { blocked: true } : {}),
      ...(snapshot ? { snapshot } : {}),
    })
  }
  return {
    url: scanText(obj['url'], 500),
    title: scanText(obj['title'], 120),
    text: String(obj['text'] ?? '').slice(0, 6000),
    buttons,
    inputs,
    selects,
    frames,
  }
}

/** 规整页面扫描结果:裁剪长度、去重、排除密码框等敏感输入(纯函数便于单测) */
export function normalizeTaxPageScan(raw: unknown): TaxPageScan {
  return normalizeScan(raw, 0)
}

const FORBIDDEN_SCAN_BUTTON_RE = /缴款|扣款|作废申报/
const FORBIDDEN_PAYMENT_SCAN_BUTTON_RE = /作废申报/
const FORBIDDEN_CERTIFICATE_SCAN_BUTTON_RE = /缴款|扣款|作废|提交申报|申报提交/

export type OfficialScanMode = 'filing' | 'payment' | 'certificate'

const OFFICIAL_SCAN_BLOCKING_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /本属期已申报|本期已申报|本期已经申报/,
    reason: '税局提示本属期已申报，当前入口无法继续申报；请先在【申报更正与作废】核对官方记录，禁止重复提交申报',
  },
  {
    pattern: /不在申报期|未到申报期|申报期未开始|非申报期/,
    reason: '税局提示当前不在申报期，需等对应征期开放后再进入申报表',
  },
  {
    pattern: /检测不通过/,
    reason: '税局申报前置检测不通过，需按页面提示核实处理后再办理',
  },
]

/** 识别税局页面的明确拦截提示,供自动编排停下来说明原因而不是盲点按钮 */
export function detectOfficialScanBlockingReason(scan: Pick<TaxPageScan, 'text'>): string | null {
  const text = String(scan.text || '')
  for (const rule of OFFICIAL_SCAN_BLOCKING_RULES) {
    if (rule.pattern.test(text)) return rule.reason
  }
  return null
}

/** 把页面扫描结果转成 AI 可执行的定位器提示与风险提醒 */
export function buildOfficialScanGuidance(
  scan: TaxPageScan,
  options: { mode?: OfficialScanMode } = {},
): OfficialScanGuidance {
  const mode = options.mode ?? 'filing'
  const payment = mode === 'payment'
  const certificate = mode === 'certificate'
  const stepHints: string[] = []
  const warnings: string[] = []
  if (payment) {
    stepHints.unshift(
      '缴款页面脚本规则：导航/查询类按钮如果文字含「缴款」但不是最终付款动作，必须显式写 commit:false；最终缴款/扣款/清缴按钮写 commit:true，全脚本只能有这一个提交动作，否则预检无法确认停在哪一步',
      '缴款结果需用 extract 提取：官方回执/税票号命名 officialRef（或 receiptNo），实际缴款金额命名 paidAmount；脚本禁止点击作废申报、提交申报类按钮',
    )
  }
  if (certificate) {
    stepHints.unshift(
      '完税凭证脚本规则：只允许查询、开具与下载动作，禁止点击缴款/扣款/作废/提交申报类按钮，也不能包含提交动作（导航按钮若含提交/保存字样请显式写 commit:false）',
      '必须包含 fetchFile 步骤并命名 name:"certificate"；通常先用 extract 命名 certificateUrl 提取官方 PDF 地址，再用 fetchFile(url:"${certificateUrl}") 下载；下载地址必须是电子税务局 https 官方域名下的真实 PDF，官方编号可另用 extract 命名 officialRef',
    )
  }
  const buttonTexts = scan.buttons
    .filter((b) => !b.disabled)
    .map((b) => b.text)
    .slice(0, 8)
  if (buttonTexts.length) {
    stepHints.push(
      `可用 clickText（文字完全匹配）或 clickAnyText（候选文字）定位按钮：${buttonTexts.map((t) => `「${t}」`).join('、')}`,
    )
  }
  const buttonSelectors = scan.buttons
    .filter((b) => !b.disabled && b.selector)
    .slice(0, 5)
    .map((b) => `${b.text}=${b.selector}`)
  if (buttonSelectors.length) {
    stepHints.push(
      `部分按钮带稳定定位器，可用 click（页面元素定位）精确点击：${buttonSelectors.join('、')}`,
    )
  }
  const inputLabels = scan.inputs
    .filter((i) => !i.disabled && !i.readonly)
    .map((i) => i.label)
    .slice(0, 8)
  if (inputLabels.length) {
    const varsHint = payment
      ? '{{taxAmount}}、{{paidAmount}}、{{taxType}}、{{period}}、{{taskId}} 等变量'
      : certificate
        ? '{{period}}、{{taxType}}、{{taxAmount}}、{{paidAmount}}、{{receiptNo}}、{{taskId}} 等变量'
        : '{{taxAmount}}、{{taxableBase}}、{{line_xxx}} 等变量'
    stepHints.push(
      `可用 typeByLabel / typeOptionalByLabel 填写输入项，标签：${inputLabels.map((t) => `「${t}」`).join('、')}；值可引用 ${varsHint}`,
    )
  }
  const inputSelectors = scan.inputs
    .filter((i) => !i.disabled && !i.readonly && i.selector)
    .slice(0, 5)
    .map((i) => `${i.label}=${i.selector}`)
  if (inputSelectors.length) {
    stepHints.push(
      `部分输入项带稳定定位器，可用 type（页面元素定位 + 填写内容）精确填写：${inputSelectors.join('、')}`,
    )
  }
  const selectLabels = scan.selects
    .filter((s) => !s.disabled)
    .map((s) => s.label)
    .slice(0, 8)
  if (selectLabels.length) {
    stepHints.push(
      `可用 selectByLabel / selectOptionalByLabel 选择下拉项，标签：${selectLabels.map((t) => `「${t}」`).join('、')}`,
    )
  }
  const readableFrames = scan.frames.filter((f) => f.snapshot).length
  if (scan.frames.length > 0) {
    stepHints.push(
      `页面含 ${scan.frames.length} 个 iframe（同源可读取 ${readableFrames} 个）；同源 iframe 内元素可直接用上述步骤操作`,
    )
  }
  const blockedFrames = scan.frames.filter((f) => f.blocked).length
  if (blockedFrames > 0) {
    warnings.push(
      `存在 ${blockedFrames} 个跨域 iframe 无法读取内容；若${payment ? '缴款' : certificate ? '完税证明' : '申报表'}位于其中，请先在可靠页面打开或按真实页面调整步骤`,
    )
  }
  const forbiddenRe = certificate
    ? FORBIDDEN_CERTIFICATE_SCAN_BUTTON_RE
    : payment
      ? FORBIDDEN_PAYMENT_SCAN_BUTTON_RE
      : FORBIDDEN_SCAN_BUTTON_RE
  const forbiddenButtons = scan.buttons
    .map((b) => b.text)
    .filter((text) => forbiddenRe.test(text))
  if (forbiddenButtons.length) {
    warnings.push(
      certificate
        ? `页面出现缴款/扣款/作废/提交申报类按钮：${forbiddenButtons.map((t) => `「${t}」`).join('、')}；完税凭证下载脚本禁止点击这些按钮，只允许查询并下载官方完税证明`
        : payment
          ? `页面出现作废申报类按钮：${forbiddenButtons.map((t) => `「${t}」`).join('、')}；自动缴款脚本禁止点击这些按钮，只允许操作缴款流程`
          : `页面出现缴款/扣款/作废类按钮：${forbiddenButtons.map((t) => `「${t}」`).join('、')}；自动脚本禁止点击这些按钮，只允许填报并提交申报`,
    )
  }
  if (scan.buttons.length === 0 && scan.inputs.length === 0 && scan.selects.length === 0) {
    warnings.push(
      `未识别到可操作元素；请确认已进入具体${payment ? '缴款' : certificate ? '完税证明' : '申报表'}页面并等待页面加载完成`,
    )
  }
  const blockingReason = detectOfficialScanBlockingReason(scan)
  if (blockingReason) {
    warnings.unshift(blockingReason)
  }
  const summary = `电子税务局${payment ? '缴款' : certificate ? '完税凭证' : ''}页面「${scan.title || scan.url || '未命名'}」：按钮 ${scan.buttons.length} 个、输入框 ${scan.inputs.length} 个、下拉 ${scan.selects.length} 个、iframe ${scan.frames.length} 个`
  return blockingReason
    ? { summary, stepHints, warnings, blockingReason }
    : { summary, stepHints, warnings }
}

export async function openTaxSession(userId?: string | null): Promise<CdpSession> {
  let target = await findOfficialTarget((url) => isOfficialTaxUrl(url))
  let autoOpenFailure: string | null = null
  if (!target) {
    // 号池已被税局判为失效时，再派发桌面导航或重复探活只会拖到上游超时；
    // 直接返回明确的重新登录指引，登录成功后桌面端会自动回写号池继续自动操作。
    const availability = await vaultSessionAvailability()
    if (isVaultReauthRequired(availability)) {
      throw new AppError(
        `管理员号池的电子税务局会话已失效，自动保活暂不能恢复登录态；请保持智汇AI桌面端在线，在内置浏览器打开 ${TAX_HOME_URL} 完成一次企业登录（登录成功后号池会自动恢复保活），再重试当前操作。`,
        409,
        'FILING_OFFICIAL_SESSION_MISSING',
      )
    }
    const opened = await openTaxPortalTarget({
      userId,
      initialTarget: target,
      findTarget: () => findOfficialTarget((url) => isOfficialTaxUrl(url)),
      openPage: (uid) =>
        dispatchDesktopBrowserAction({
          userId: uid,
          action: 'navigate',
          params: { url: TAX_HOME_URL },
          timeoutMs: 20_000,
        }),
    })
    target = opened.target
    autoOpenFailure = opened.failureReason
  }
  if (!target) {
    const availability = await vaultSessionAvailability()
    const autoOpenNote = autoOpenFailure ? `自动打开税局页面未成功：${autoOpenFailure}。` : ''
    const message = availability.hasSession
      ? `${autoOpenNote}内置浏览器尚未打开电子税务局页面；管理员号池保活会话可用（状态：${availability.state ?? '未知'}），请保持智汇AI桌面端在线并重试，或用桌面浏览器导航打开 ${TAX_HOME_URL}，系统会自动用号池会话补种登录态，无需重新登录。`
      : `${autoOpenNote}内置浏览器里没有电子税务局页面，管理员号池也没有可用登录会话。请保持智汇AI桌面端在线并打开 ${TAX_HOME_URL} 完成一次企业登录，之后由号池自动保活。`
    throw new AppError(message, 409, 'FILING_OFFICIAL_SESSION_MISSING')
  }
  const session = await CdpSession.open(target)
  try {
    const info = await readTaxPageInfo(session)
    const ensured = await ensureTaxPageLoggedIn(session, info)
    if (ensured.loginState === false) {
      const message = ensured.vaultFound
        ? ensured.vaultState === 'reauth_required'
          ? `管理员号池的电子税务局会话已失效，自动保活暂不能恢复登录态；请保持智汇AI桌面端在线，在内置浏览器打开 ${TAX_HOME_URL} 完成一次企业登录后再重试${ensured.vaultReason ? `（${ensured.vaultReason}）` : ''}`
          : `已自动用管理员号池保活会话补种登录态，但电子税务局页面仍未进入业务页${ensured.vaultReason ? `（${ensured.vaultReason}）` : ''}，请稍后重试或检查号池状态。`
        : '电子税务局当前停在登录页，管理员号池也没有可用登录态；请完成一次企业登录以恢复号池保活。'
      throw new AppError(message, 409, 'FILING_OFFICIAL_SESSION_MISSING')
    }
  } catch (err) {
    session.close()
    throw err
  }
  return session
}

/** 扫描当前电子税务局页面:只读取按钮/输入项/下拉/iframe 与提示,不点击不提交,供 AI 校准脚本 */
export async function scanFilingOfficialPage(returnId: string, userId?: string | null) {
  const row = await getReturn(returnId)
  const script = await loadFilingOfficialScript(row.taxType)
  const session = await openTaxSession(userId)
  try {
    const raw = await session.evaluate<unknown>(TAX_PAGE_SCAN_EXPRESSION)
    const scan = normalizeTaxPageScan(raw)
    return {
      ok: true,
      returnId: row.id,
      taxType: row.taxType,
      formCode: row.formCode,
      formName: row.formName,
      period: row.period,
      scriptKey: script.key,
      calibrated: script.calibrated,
      scan,
      guidance: buildOfficialScanGuidance(scan),
      availableVars: buildFilingOfficialVars(row),
    }
  } catch (err) {
    if (err instanceof AppError) throw err
    throw new AppError(
      `电子税务局页面扫描失败：${err instanceof Error ? err.message : '未知原因'}`,
      409,
      'FILING_OFFICIAL_SCAN_FAILED',
    )
  } finally {
    session.close()
  }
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

/** 预检:真实打开电子税务局页面执行到提交动作之前就停住,不发送申报;传候选步骤时不保存直接试跑 */
export async function preflightFilingReturnOfficial(
  returnId: string,
  userId?: string | null,
  candidateSteps?: unknown,
) {
  const row = await getReturn(returnId)
  const script = await loadFilingOfficialScript(row.taxType)
  const selection = resolveOfficialPreflightSteps(script.steps, candidateSteps)
  const pre = evaluateFilingOfficialPreflight({ status: row.status, steps: selection.steps })
  if (!pre.ok) throw new AppError(pre.message, 409, pre.code)
  const session = await openTaxSession(userId)
  try {
    const vars = buildFilingOfficialVars(row)
    const result = await runSteps(session, selection.steps, vars, { stopBeforeCommit: true })
    return {
      ok: true,
      returnId: row.id,
      taxType: row.taxType,
      scriptKey: script.key,
      calibrated: script.calibrated,
      scriptNote: script.note,
      source: selection.source,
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
  const [task] = await db
    .select({ taxableBase: finFilingTask.taxableBase, taxAmount: finFilingTask.taxAmount })
    .from(finFilingTask)
    .where(eq(finFilingTask.id, row.taskId))
  const script = await loadFilingOfficialScript(row.taxType)
  const readiness = evaluateFilingOfficialReadiness({
    status: row.status,
    autoCheckOk: isReturnAutoCheckOkForCurrentTask(row, task),
    reconcileOk: readReconcile(row.payload)?.ok === true,
    calibrated: script.calibrated,
    steps: script.steps,
    uncertainPriorRun: isUncertainOfficialRun(row.payload),
  })
  if (!readiness.ok) throw new AppError(readiness.message, 409, readiness.code)

  const session = await openTaxSession(input.userId)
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

export interface OfficialBatchItemResult {
  returnId: string
  ok: boolean
  taskId?: string
  officialRef?: string | null
  summary?: string | null
  code?: string
  message?: string
}

export interface OfficialBatchRunResult {
  ok: boolean
  total: number
  runnable: number
  attempted: number
  succeeded: number
  failed: number
  remaining: number
  results: OfficialBatchItemResult[]
  skipped: OfficialBatchPlan['skipped']
  stoppedAt: { returnId: string; code: string; message: string } | null
}

/** 批量自动报送:一次确认后按单表硬闸门筛可报项并逐表执行;任一项失败或进入不确定状态立即停,不重试 */
export async function runFilingOfficialBatch(input: {
  clientId?: string | undefined
  period?: string | undefined
  confirm: boolean
  userId?: string | undefined
  ownerUserId?: string | null | undefined
}): Promise<OfficialBatchRunResult> {
  if (!input.confirm) {
    throw new AppError(
      '批量自动报送前必须先向用户复述本批全部可报申报表、所属期间与应纳税额并取得明确确认(confirm=true)',
      400,
      'FILING_OFFICIAL_CONFIRM_REQUIRED',
    )
  }
  const filters: SQL[] = []
  if (input.clientId) filters.push(eq(finFilingReturn.clientId, input.clientId))
  if (input.period) filters.push(eq(finFilingReturn.period, input.period))
  if (input.ownerUserId) {
    filters.push(
      inArray(
        finFilingReturn.clientId,
        db
          .select({ id: finClient.id })
          .from(finClient)
          .where(and(eq(finClient.createdBy, input.ownerUserId), isNull(finClient.deletedAt))),
      ),
    )
  }
  const rows = await db
    .select()
    .from(finFilingReturn)
    .where(and(...filters))
    .orderBy(asc(finFilingReturn.createdAt))
    .limit(100)

  const scripts = new Map<string, OfficialBatchScript>()
  for (const row of rows) {
    if (scripts.has(row.taxType)) continue
    const loaded = await loadFilingOfficialScript(row.taxType)
    scripts.set(row.taxType, { calibrated: loaded.calibrated, steps: loaded.steps })
  }
  const taskIds = [...new Set(rows.map((row) => row.taskId))]
  const taskRows =
    taskIds.length === 0
      ? []
      : await db
          .select({
            id: finFilingTask.id,
            taxableBase: finFilingTask.taxableBase,
            taxAmount: finFilingTask.taxAmount,
          })
          .from(finFilingTask)
          .where(inArray(finFilingTask.id, taskIds))
  const taskById = new Map(taskRows.map((task) => [task.id, task]))
  const plan = planOfficialBatch(
    rows.map((row) => ({
      id: row.id,
      formName: row.formName,
      taxType: row.taxType,
      status: row.status,
      autoCheckOk: isReturnAutoCheckOkForCurrentTask(row, taskById.get(row.taskId)),
      reconcileOk: readReconcile(row.payload)?.ok ?? null,
      uncertainPriorRun: isUncertainOfficialRun(row.payload),
    })),
    (taxType) => scripts.get(taxType) ?? { calibrated: false, steps: [] },
  )

  const results: OfficialBatchItemResult[] = []
  let stoppedAt: OfficialBatchRunResult['stoppedAt'] = null
  for (const returnId of plan.runnable) {
    try {
      const out = await runFilingReturnOfficial(returnId, {
        confirm: true,
        userId: input.userId,
      })
      results.push({
        returnId,
        ok: true,
        taskId: out.taskId,
        officialRef: out.officialRef,
        summary: out.summary,
      })
    } catch (err) {
      const code = err instanceof AppError ? err.errorCode : 'FILING_OFFICIAL_BATCH_ITEM_FAILED'
      const message = err instanceof Error ? err.message : '自动报送失败'
      results.push({ returnId, ok: false, code, message })
      stoppedAt = { returnId, code, message }
      break
    }
  }
  const succeeded = results.filter((r) => r.ok).length
  return {
    ok: stoppedAt === null,
    total: rows.length,
    runnable: plan.runnable.length,
    attempted: results.length,
    succeeded,
    failed: results.length - succeeded,
    remaining: plan.runnable.length - results.length,
    results,
    skipped: plan.skipped,
    stoppedAt,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
