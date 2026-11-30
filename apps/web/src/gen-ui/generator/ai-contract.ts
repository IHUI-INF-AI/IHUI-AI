// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI → spec 的合同层（POC 第七轮）
 *
 * 分工必须钉死：
 *  - 模型：只产出 CrudSpec JSON（自然语言需求 → 结构化页面）；
 *  - validateSpec：唯一合法性闸门（结构 + 能力白名单 + i18n key）；
 *  - savePageSpec：唯一落库入口（先校验再写）。
 *
 * 本文件**不调用模型**。输入是模型返回的文本，输出是校验结果与修复提示；
 * 这样同一套合同既能接「复制粘贴」，也能接后面的流式生成，不用改渲染器。
 */

import type { CrudSpec } from '../spec/schema'
import { capabilityIds } from '../spec/capabilities'
import { validateSpec, type ValidateOptions, type ValidateResult } from '../spec/validate'

export interface SpecPromptInput {
  /** 业务需求（自然语言） */
  requirement: string
  /** 可用能力 ID；缺省用内置能力表 */
  capabilities?: readonly string[]
  /** 表结构提示，如 "sys_config(config_id, config_key, config_value, ...)" */
  tableHint?: string
  /** 追加到提示词末尾的约束（如"只读列表，不要删除动作"） */
  extraRules?: readonly string[]
  /**
   * 当前已通过校验的 spec。提供时进入「修订」模式：
   * 模型应以它为唯一基线，只改 requirement 里点名的内容，输出仍是完整 spec。
   */
  currentSpec?: CrudSpec
}

/**
 * 系统提示词：把协议、白名单、禁止事项一次说清。
 * 故意写得像"验收单"而不是"创作指南"——模型少一点发挥，校验就少报几次错。
 */
export const SPEC_SYSTEM_PROMPT = [
  '你是后台页面生成器。把业务需求翻译成一个 CrudSpec v1.0 JSON 对象。',
  '',
  '只输出 JSON 本身：不要解释、不要 markdown 代码块、不要注释。',
  '',
  '字段清单（全部必填项按下面给）：',
  '- version: 固定 "1.0"',
  '- id: 小写点分标识，如 "ai.product"（只能用 a-z 0-9 . _ -）',
  '- title / subtitle?: { "key": "...", "fallback": "中文" }',
  '- permission?: 权限点字符串，如 "admin:gen-data:manage"',
  '- primaryKey: 真实主键列名（不确定就写 "id"）',
  '- list: { "capability": "能力ID" }（可带 params: {字符串:字符串}）',
  '- columns: [{ "key": 字段名, "label": {key,fallback}, "format": "text|code|badge|boolean|date|number|truncate", "align": "left|center|right", "sortable": true|false }]',
  '- filters: [{ "key": 字段名, "param": 请求参数名, "kind": "tabs|select|search", "scope": "client|server", "options"?: [{ "value": "...", "label": {key,fallback} }] }]',
  '- form: { "fields": [{ "key": 字段名, "label": {key,fallback}, "kind": "text|textarea|number|boolean|select|radio|date|json", "required": true|false, "colSpan": 1|2 }], "createTitle": {key,fallback}, "editTitle": {key,fallback}, "submit": {key,fallback} }',
  '- actions: [{ "id": "create|update|delete", "label": {key,fallback}, "capability": "能力ID", "confirm"?: {key,fallback} }]',
  '- texts: { "loading": {key,fallback}, "empty": {key,fallback}, "error": {key,fallback}, "create"?: {key,fallback}, "actions"?: {key,fallback} }',
  '- pagination: { "mode": "none|client", "pageSize": 5~200 }',
  '',
  '硬约束：',
  '1. 不写 URL、不写 SQL、不写 JS；能力只能用下面列出的 ID。',
  '2. 所有文案都是 {key,fallback}；key 用 admin.<页面>.<语义>，fallback 给中文。',
  '3. columns/filters/form 的 key 必须来自真实字段，不要编造字段名。',
  '4. 不知道的字段就省略，不要填占位值。',
].join('\n')

/** 组装完整提示词（系统合同 + 可用能力 + 表提示 + 需求） */
export function buildSpecPrompt(input: SpecPromptInput): string {
  const capabilities = input.capabilities ?? capabilityIds()
  const lines = [
    SPEC_SYSTEM_PROMPT,
    '',
    '可用能力 ID（只能从中选择）：',
    ...capabilities.map((id) => `- ${id}`),
    '- gen.<table>.list|create|update|delete（仅当表已导入 gen_table）',
    '',
  ]

  if (input.currentSpec) {
    lines.push(
      '当前已通过校验的 spec（修订基线，必须保留其 id 与未要求改动的结构与能力）：',
      JSON.stringify(input.currentSpec),
      '',
    )
  }
  if (input.tableHint?.trim()) {
    lines.push('表结构：', input.tableHint.trim(), '')
  }
  if (input.extraRules?.length) {
    lines.push('额外约束：', ...input.extraRules.map((rule) => `- ${rule}`), '')
  }

  if (input.currentSpec) {
    lines.push(
      '修改要求（只做以下改动；未提到的内容保持原样，不要重新设计整页）：',
      input.requirement.trim(),
      '',
      '输出要求：输出修改后的完整 CrudSpec JSON，不要只给差异，不要解释。',
    )
  } else {
    lines.push('业务需求：', input.requirement.trim(), '', '现在只输出 JSON。')
  }
  return lines.join('\n')
}

function sliceJson(text: string): string {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('文本里没有找到 JSON 对象')
  return text.slice(start, end + 1)
}

/** 从模型输出里抠出 JSON：兼容裸 JSON、```json 代码块、前后夹解释三种形态 */
export function extractSpecJson(text: string): unknown {
  const source = text.replace(/^\uFEFF/, '').trim()
  if (!source) throw new Error('模型输出为空')

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(source)
  const candidate = fenced?.[1]?.trim() || sliceJson(source)

  try {
    return JSON.parse(candidate) as unknown
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`无法解析模型输出的 JSON：${message}`)
  }
}

export interface ParsedSpecText extends ValidateResult {
  /** 解析出的原始对象（校验失败时用于排查） */
  raw?: unknown
}

/** 模型原始 JSON → 校验前的补全/归一化（如按表结构补字典 options） */
export type RawSpecTransform = (raw: unknown) => unknown

/** 文本 → 校验结果。解析失败也算 errors，不抛异常。 */
export function parseSpecText(
  text: string,
  options: ValidateOptions = {},
  transform?: RawSpecTransform,
): ParsedSpecText {
  let raw: unknown
  try {
    raw = extractSpecJson(text)
  } catch (error) {
    return {
      ok: false,
      errors: [error instanceof Error ? error.message : String(error)],
      warnings: [],
    }
  }
  const candidate = transform ? transform(raw) : raw
  const result = validateSpec(candidate, options)
  return { ...result, raw: candidate }
}

/** 修复轮提示词：把上一轮的错误逐条喂回去，要求整份重出（不要局部补丁） */
export function buildRepairPrompt(prompt: string, errors: readonly string[], limit = 10): string {
  const lines = errors.slice(0, limit).map((error, index) => `${index + 1}) ${error}`)
  if (errors.length > limit) lines.push(`…另有 ${errors.length - limit} 条同类错误`)
  return [
    prompt,
    '',
    '上一次输出未通过校验，请逐条修好后重新输出**完整** JSON（不要只给差异、不要解释）：',
    ...lines,
  ].join('\n')
}

/** 校验通过后取 spec；仅用于 UI 展示，落库仍走 savePageSpec */
export function pickParsedSpec(parsed: ParsedSpecText): CrudSpec | null {
  return parsed.ok ? (parsed.spec ?? null) : null
}

/**
 * 修订模式的硬约束：模型可以改页面文案/列/表单/动作，但不能把 spec 的身份换掉。
 * id 决定草稿/生产 key，primaryKey 决定 update/delete 的 :id；这两项变了就不是「修订」。
 */
export function revisionGuardErrors(next: CrudSpec, base: CrudSpec): string[] {
  const errors: string[] = []
  if (next.id !== base.id) {
    errors.push(`修订必须保留 id「${base.id}」，模型输出成了「${next.id}」`)
  }
  if (next.primaryKey !== base.primaryKey) {
    errors.push(`修订必须保留 primaryKey「${base.primaryKey}」，模型输出成了「${next.primaryKey}」`)
  }
  return errors
}

// ─────────────────────────────────────────────────────────────
// 生成 + 自动修复轮（模型/网关注入，本层不关心怎么调用）
// ─────────────────────────────────────────────────────────────

export interface SpecCompletionResult {
  text: string
  model?: string
  stub?: boolean
}

/** 一次补全调用；返回模型原文。抛错由调用方处理。 */
export type SpecCompletion = (prompt: string) => Promise<SpecCompletionResult>

export interface SpecAttempt {
  round: number
  ok: boolean
  errors: string[]
  warnings: string[]
  textLength: number
  /** 本轮实际出文的模型（降级/轮换时每轮可能不同） */
  model?: string
}

export interface GenerateSpecResult {
  ok: boolean
  spec: CrudSpec | null
  parsed: ParsedSpecText
  /** 最后一轮原文（回填给编辑框，便于人工检查） */
  text: string
  attempts: SpecAttempt[]
  model?: string
  stub?: boolean
}

export interface GenerateSpecInput extends SpecPromptInput {
  complete: SpecCompletion
  /** 首次之后最多修复几次，默认 2（总调用上限 3 次） */
  maxRepairs?: number
  validateOptions?: ValidateOptions
  /** 解析后、校验前的补全（例如根据表结构补字典 options） */
  transformRaw?: RawSpecTransform
  /** 每轮开始前回调：页面用它清空上一轮的流式文本 */
  onRoundStart?: (round: number) => void
}

/**
 * 生成 → 校验 → 失败则把错误喂回模型整份重出，最多 1 + maxRepairs 轮。
 * 不在这里抛异常：补全失败会原样上抛，由页面决定提示方式。
 */
export async function generateSpecWithRetry(input: GenerateSpecInput): Promise<GenerateSpecResult> {
  const basePrompt = buildSpecPrompt(input)
  const maxRepairs = Math.max(0, input.maxRepairs ?? 2)

  let prompt = basePrompt
  let text = ''
  let parsed: ParsedSpecText = { ok: false, errors: ['尚未生成'], warnings: [] }
  let model: string | undefined
  let stub: boolean | undefined
  const attempts: SpecAttempt[] = []

  for (let round = 1; round <= maxRepairs + 1; round += 1) {
    input.onRoundStart?.(round)
    const next = await input.complete(prompt)
    text = next.text
    model = next.model ?? model
    stub = next.stub ?? stub
    parsed = parseSpecText(text, input.validateOptions, input.transformRaw)
    // 修订模式：结构合法还不够，id / primaryKey 必须与基线一致；否则视为本轮失败并走修复轮。
    if (parsed.ok && input.currentSpec && parsed.spec) {
      const guardErrors = revisionGuardErrors(parsed.spec, input.currentSpec)
      if (guardErrors.length > 0) {
        parsed = { ...parsed, ok: false, errors: [...guardErrors, ...parsed.errors] }
      }
    }
    attempts.push({
      round,
      ok: parsed.ok,
      errors: parsed.errors,
      warnings: parsed.warnings,
      textLength: text.length,
      model: next.model,
    })
    if (parsed.ok) break
    // 每轮都基于原始提示词重建，避免错误列表滚雪球
    prompt = buildRepairPrompt(basePrompt, parsed.errors)
  }

  return {
    ok: parsed.ok,
    spec: parsed.ok ? (parsed.spec ?? null) : null,
    parsed,
    text,
    attempts,
    model,
    stub,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
