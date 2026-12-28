// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方页面步骤脚本 × 当前页面扫描结果 的只读静态体检。
 *
 * 不点页面、不调用接口,只把「脚本里写的文字/标签/定位器」与刚扫描到的元素做比对:
 *   - 点击或跳转前的步骤找不到元素 ⇒ 明确判为不一致,提醒修正脚本;
 *   - 点击或跳转后的步骤找不到元素 ⇒ 只能判为无法核对(可能位于下一页面),不误报;
 *   - 定位器写错、变量占位符未定义等可直接判定的问题单独指出。
 */
import type { OfficialStep } from './step-runner.js'

export interface OfficialScanAuditButton {
  text: string
  disabled: boolean
  selector?: string | undefined
}

export interface OfficialScanAuditInput {
  label: string
  disabled: boolean
  readonly: boolean
  selector?: string | undefined
}

export interface OfficialScanAuditSelect {
  label: string
  disabled: boolean
  options: readonly { text: string; disabled: boolean }[]
  selector?: string | undefined
}

export interface OfficialScriptScanSnapshot {
  url?: string | undefined
  title?: string | undefined
  text?: string | undefined
  buttons?: readonly OfficialScanAuditButton[] | undefined
  inputs?: readonly OfficialScanAuditInput[] | undefined
  selects?: readonly OfficialScanAuditSelect[] | undefined
  frames?:
    | readonly {
        src?: string | undefined
        title?: string | undefined
        blocked?: boolean | undefined
        snapshot?: OfficialScriptScanSnapshot | undefined
      }[]
    | undefined
}

export type OfficialScanCheckStatus = 'matched' | 'mismatch' | 'unverifiable'

export interface OfficialScanCheck {
  step: number
  stepType: string
  status: OfficialScanCheckStatus
  target: string
  message: string
}

export interface OfficialScriptScanAuditResult {
  ok: boolean
  auditedSteps: number
  matched: number
  mismatched: number
  unverifiable: number
  checks: OfficialScanCheck[]
  hints: string[]
}

export interface AuditStepsAgainstScanOptions {
  /** 当前官方流程可用的变量名(不含 $ / {}),用于检查跳转与下载地址里的占位符 */
  vars?: Record<string, string> | undefined
}

interface FlatScan {
  text: string
  buttons: OfficialScanAuditButton[]
  inputs: OfficialScanAuditInput[]
  selects: OfficialScanAuditSelect[]
  blockedFrames: number
}

const PLACEHOLDER_RE = /\$\{([a-zA-Z0-9_.]+)\}/g

function flattenScan(scan: OfficialScriptScanSnapshot): FlatScan {
  const out: FlatScan = { text: '', buttons: [], inputs: [], selects: [], blockedFrames: 0 }
  const texts: string[] = []
  const visit = (node: OfficialScriptScanSnapshot, depth: number): void => {
    if (depth > 3) return
    if (typeof node.text === 'string' && node.text.trim()) texts.push(node.text)
    for (const b of node.buttons ?? []) {
      if (!out.buttons.some((x) => x.text === b.text)) out.buttons.push(b)
    }
    for (const i of node.inputs ?? []) {
      if (!out.inputs.some((x) => x.label === i.label)) out.inputs.push(i)
    }
    for (const s of node.selects ?? []) {
      if (!out.selects.some((x) => x.label === s.label)) out.selects.push(s)
    }
    for (const f of node.frames ?? []) {
      if (f.snapshot) visit(f.snapshot, depth + 1)
      else if (f.blocked) out.blockedFrames += 1
    }
  }
  visit(scan, 0)
  out.text = texts.join(' ')
  return out
}

function normalize(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function textIncludes(haystack: string, needle: string): boolean {
  const n = normalize(needle)
  return n.length > 0 && haystack.includes(n)
}

function placeholdersOf(value: unknown): string[] {
  const found: string[] = []
  const raw = String(value ?? '')
  for (const match of raw.matchAll(PLACEHOLDER_RE)) {
    if (match[1]) found.push(match[1])
  }
  return found
}

function missingPlaceholders(
  value: unknown,
  knownVars: ReadonlySet<string>,
): string[] {
  return placeholdersOf(value).filter((name) => !knownVars.has(name))
}

/**
 * 将脚本步骤逐条与扫描结果比对。结果分三态:
 * - matched: 当前扫描页看到对应元素/文本;
 * - mismatch: 当前页可确认不一致(错误定位器、禁用元素、未定义变量等)或跳转前缺失;
 * - unverifiable: 页面已跳转/元素位于后续页面或需要登录后加载,当前扫描无法判定。
 */
export function auditStepsAgainstScan(
  steps: readonly OfficialStep[],
  scan: OfficialScriptScanSnapshot,
  options: AuditStepsAgainstScanOptions = {},
): OfficialScriptScanAuditResult {
  const flat = flattenScan(scan)
  const buttonTexts = flat.buttons.map((b) => b.text)
  const knownVars = new Set(Object.keys(options.vars ?? {}))
  const checks: OfficialScanCheck[] = []
  let pageKnown = true

  const add = (
    index: number,
    step: OfficialStep,
    status: OfficialScanCheckStatus,
    target: string,
    message: string,
  ): void => {
    checks.push({ step: index + 1, stepType: step.type, status, target, message })
  }
  const missStatus = (): OfficialScanCheckStatus => (pageKnown ? 'mismatch' : 'unverifiable')
  const missNote = (): string =>
    pageKnown ? '' : '(页面已点击或跳转，元素可能位于后续页面)'

  for (const [index, step] of steps.entries()) {
    switch (step.type) {
      case 'goto': {
        const rawUrl = String(step.url ?? '')
        const missing = missingPlaceholders(rawUrl, knownVars)
        if (missing.length) {
          add(
            index,
            step,
            'mismatch',
            rawUrl,
            `打开地址引用了未定义变量：${missing.map((n) => '${' + n + '}').join('、')}`,
          )
        } else if (!/^https?:\/\//i.test(rawUrl) && !rawUrl.includes('${')) {
          add(index, step, 'mismatch', rawUrl, '打开地址不是完整网址')
        } else {
          add(index, step, 'matched', rawUrl, '打开地址格式可用')
        }
        pageKnown = false
        break
      }
      case 'click': {
        const selector = normalize(step.selector)
        const hit =
          flat.buttons.find((b) => b.selector === selector) ??
          flat.inputs.find((i) => i.selector === selector) ??
          flat.selects.find((s) => s.selector === selector)
        if (!hit) {
          add(
            index,
            step,
            missStatus(),
            selector,
            `当前扫描页没有记录到该元素定位器，请确认选择器是否正确${missNote()}`,
          )
        } else if (hit.disabled) {
          add(
            index,
            step,
            missStatus(),
            selector,
            `当前扫描页该元素处于禁用状态${missNote()}`,
          )
        } else {
          add(index, step, 'matched', selector, '当前扫描页匹配到对应元素')
        }
        pageKnown = false
        break
      }
      case 'clickText': {
        const wanted = normalize(step.text)
        const hit = flat.buttons.find((b) => b.text === wanted)
        if (hit && !hit.disabled) {
          add(index, step, 'matched', wanted, '当前扫描页匹配到同名按钮')
        } else if (hit?.disabled) {
          add(index, step, missStatus(), wanted, `当前扫描页按钮「${wanted}」处于禁用状态${missNote()}`)
        } else if (textIncludes(flat.text, wanted)) {
          add(
            index,
            step,
            step.optional ? 'unverifiable' : missStatus(),
            wanted,
            `页面文字出现「${wanted}」，但扫描未识别为可点击按钮${step.optional ? '(可选步骤)' : ''}${missNote()}`,
          )
        } else {
          add(
            index,
            step,
            step.optional ? 'unverifiable' : missStatus(),
            wanted,
            `当前扫描页未找到文字为「${wanted}」的按钮${step.optional ? '(可选步骤)' : ''}${missNote()}`,
          )
        }
        pageKnown = false
        break
      }
      case 'clickAnyText': {
        const wanted = (step.texts ?? []).map((t) => normalize(t)).filter(Boolean)
        const disabledHit = wanted.find((t) => flat.buttons.some((b) => b.text === t && b.disabled))
        const enabledHit = wanted.find((t) => flat.buttons.some((b) => b.text === t && !b.disabled))
        if (enabledHit) {
          add(index, step, 'matched', enabledHit, `当前扫描页匹配到候选按钮「${enabledHit}」`)
        } else if (disabledHit) {
          add(
            index,
            step,
            missStatus(),
            disabledHit,
            `当前扫描页候选按钮「${disabledHit}」处于禁用状态${missNote()}`,
          )
        } else {
          const textHit = wanted.find((t) => textIncludes(flat.text, t))
          add(
            index,
            step,
            step.optional ? 'unverifiable' : missStatus(),
            wanted.join(' / '),
            textHit
              ? `页面文字出现「${textHit}」，但扫描未识别为可点击按钮${missNote()}`
              : `当前扫描页未找到候选按钮：${wanted.join(' / ')}${missNote()}`,
          )
        }
        pageKnown = false
        break
      }
      case 'type':
      case 'typeByLabel':
      case 'typeOptionalByLabel':
      case 'selectByLabel':
      case 'selectOptionalByLabel': {
        const optional =
          step.type === 'typeOptionalByLabel' || step.type === 'selectOptionalByLabel'
        if (step.type === 'type') {
          const selector = normalize(step.selector)
          const hit = flat.inputs.find((i) => i.selector === selector)
          if (!hit) {
            add(
              index,
              step,
              optional ? 'unverifiable' : missStatus(),
              selector,
              `当前扫描页没有记录到该输入框定位器，请确认选择器是否正确${missNote()}`,
            )
          } else if (hit.disabled || hit.readonly) {
            add(
              index,
              step,
              missStatus(),
              selector,
              hit.disabled ? '当前扫描页该输入框处于禁用状态' : '当前扫描页该输入框为只读',
            )
          } else {
            add(index, step, 'matched', selector, '当前扫描页匹配到对应输入框')
          }
          break
        }
        const label = normalize(step.label)
        const isSelect =
          step.type === 'selectByLabel' || step.type === 'selectOptionalByLabel'
        const hit = isSelect
          ? flat.selects.find((s) => s.label === label)
          : flat.inputs.find((i) => i.label === label)
        if (!hit) {
          add(
            index,
            step,
            optional ? 'unverifiable' : missStatus(),
            label,
            textIncludes(flat.text, label)
              ? `页面文字出现字段名「${label}」，但扫描未识别为${isSelect ? '下拉框' : '输入框'}${missNote()}`
              : `当前扫描页未找到字段「${label}」对应的${isSelect ? '下拉框' : '输入框'}${missNote()}`,
          )
        } else if (hit.disabled || (!isSelect && 'readonly' in hit && hit.readonly)) {
          add(
            index,
            step,
            missStatus(),
            label,
            hit.disabled
              ? `当前扫描页字段「${label}」处于禁用状态`
              : `当前扫描页字段「${label}」为只读`,
          )
        } else {
          add(index, step, 'matched', label, `当前扫描页匹配到字段「${label}」`)
        }
        break
      }
      case 'checkRowByText': {
        const wanted = normalize(step.text)
        if (buttonTexts.includes(wanted) || textIncludes(flat.text, wanted)) {
          add(index, step, 'matched', wanted, '当前扫描页出现勾选对象文字')
        } else {
          add(
            index,
            step,
            step.optional ? 'unverifiable' : missStatus(),
            wanted,
            `当前扫描页未找到勾选对象「${wanted}」${missNote()}`,
          )
        }
        break
      }
      case 'waitForAnyText':
      case 'assertAnyText': {
        const wanted = (step.texts ?? []).map((t) => normalize(t)).filter(Boolean)
        const hit = wanted.find((t) => textIncludes(flat.text, t) || buttonTexts.includes(t))
        if (hit) {
          add(index, step, 'matched', hit, `当前扫描页出现文本「${hit}」`)
        } else {
          add(
            index,
            step,
            step.optional ? 'unverifiable' : missStatus(),
            wanted.join(' / '),
            `当前扫描页未出现任何候选文本${missNote()}`,
          )
        }
        break
      }
      case 'fetchFile': {
        const rawUrl = String(step.url ?? '')
        const missing = missingPlaceholders(rawUrl, knownVars)
        if (missing.length) {
          add(
            index,
            step,
            'mismatch',
            rawUrl,
            `下载地址引用了未定义变量：${missing.map((n) => '${' + n + '}').join('、')}（需在前序步骤 extract 或可用变量中定义）`,
          )
        } else if (!/^https?:\/\//i.test(rawUrl) && !rawUrl.includes('${')) {
          add(index, step, 'mismatch', rawUrl, '下载地址不是完整网址')
        } else {
          add(index, step, 'matched', step.name ?? 'file', '下载地址变量格式可用')
        }
        break
      }
      case 'extract': {
        if (step.name) knownVars.add(step.name)
        break
      }
      default:
        break
    }
  }

  const matched = checks.filter((c) => c.status === 'matched').length
  const mismatched = checks.filter((c) => c.status === 'mismatch').length
  const unverifiable = checks.filter((c) => c.status === 'unverifiable').length
  const hints: string[] = []
  if (flat.blockedFrames > 0) {
    hints.push(
      `当前页面有 ${flat.blockedFrames} 个跨域 iframe 无法读取；若步骤需要操作其中内容，请先进入可读取的页面或参考扫描提示调整`,
    )
  }
  if (unverifiable > 0) {
    hints.push(
      '部分步骤位于点击/跳转后的后续页面或可选控件，当前扫描无法核对；请在对应页面再次执行校准体检',
    )
  }
  if (checks.length === 0) {
    hints.push('脚本中没有可直接与当前页面比对的点击/填写步骤；请确认脚本是否包含完整操作步骤')
  }
  return {
    ok: mismatched === 0,
    auditedSteps: checks.length,
    matched,
    mismatched,
    unverifiable,
    checks,
    hints,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
