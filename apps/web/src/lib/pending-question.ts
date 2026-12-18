// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 主动提问挂起状态的运行时校验。
 *
 * 用途：
 * 1. loadHistory 从 conversation.metadata.pendingQuestion 恢复挂起状态时校验
 *    （DB metadata 可能被其他端写入异常结构 / 被外部篡改 / 字段类型不匹配）
 * 2. WS ai_question 事件 payload 校验（其他端通过 Redis Pub/Sub 传入的数据）
 *
 * 失败时返回 null，调用方应 clearPendingQuestion 降级（不弹窗），避免脏数据
 * 让 zustand store 持有非法结构导致后续 UI 崩溃。
 *
 * 2026-12-14 性能：本文件原来是全站唯一一处「全局壳静态引用 zod」的地方 ——
 * 它只校验这一个扁平结构，却把 228KB 的 zod 拖进每一个页面的首屏脚本图。
 * 改成等价的手写守卫：字段名/类型/可选性与原 schema 一一对应，非法即 null，
 * 未知键不保留（与原 z.object 的 strip 行为一致），失败原因仍以数组形式进 warn，
 * 保持「dev 环境能一眼看出脏数据来源」这件旧能力。zod 因此退回表单打开才加载。
 */

export interface PendingQuestionOption {
  id: string
  label: string
  /** 选项的一句话说明（新帧可选，旧 metadata 没有） */
  description?: string
}

export interface PendingSubQuestion {
  id: string
  prompt: string
  header?: string
  options: PendingQuestionOption[]
  allowMultiple: boolean
  recommendedOptionId?: string
  recommendedReason?: string
}

export interface PendingQuestionFromSchema {
  questionId: string
  prompt: string
  options: PendingQuestionOption[]
  allowCustom: boolean
  allowMultiple: boolean
  /** 多题批（新帧可选，旧 metadata 没有） */
  questions?: PendingSubQuestion[]
  /** 卡片小标题（新帧可选，旧 metadata 没有） */
  header?: string
  /** 模型推荐项 id（新帧可选，旧 metadata 没有） */
  recommendedOptionId?: string
  /** 一句话推荐理由（新帧可选，旧 metadata 没有） */
  recommendedReason?: string
  /** 答复截止时间（ISO 字符串或毫秒时间戳，新帧可选，旧 metadata 没有） */
  expiresAt?: string | number
  /** 关联的 assistant 消息 ID，用户回答后追加到该消息上下文 */
  assistantMessageId?: string
}

const isString = (v: unknown): v is string => typeof v === 'string'
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'
const isOptionalString = (v: unknown): v is string | undefined => v === undefined || isString(v)

function parseOption(raw: unknown): PendingQuestionOption | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  if (!isString(o.id) || !isString(o.label)) return null
  if (!isOptionalString(o.description)) return null
  return {
    id: o.id,
    label: o.label,
    ...(o.description !== undefined ? { description: o.description } : {}),
  }
}

function parseSubQuestion(raw: unknown): PendingSubQuestion | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  if (!isString(o.id) || !isString(o.prompt) || !isBoolean(o.allowMultiple)) return null
  if (!isOptionalString(o.header)) return null
  if (!isOptionalString(o.recommendedOptionId)) return null
  if (!isOptionalString(o.recommendedReason)) return null
  if (!Array.isArray(o.options)) return null
  const options: PendingQuestionOption[] = []
  for (const item of o.options) {
    const parsed = parseOption(item)
    if (!parsed) return null
    options.push(parsed)
  }
  return {
    id: o.id,
    prompt: o.prompt,
    options,
    allowMultiple: o.allowMultiple,
    ...(o.header !== undefined ? { header: o.header } : {}),
    ...(o.recommendedOptionId !== undefined
      ? { recommendedOptionId: o.recommendedOptionId }
      : {}),
    ...(o.recommendedReason !== undefined ? { recommendedReason: o.recommendedReason } : {}),
  }
}

/** 运行时校验 pendingQuestion 数据，失败返回 null（调用方降级为 clearPendingQuestion） */
export function parsePendingQuestion(data: unknown): PendingQuestionFromSchema | null {
  const issues: string[] = []
  const fail = (reason: string): null => {
    issues.push(reason)
    // data 为 null/undefined 时静默返回 null（正常：无挂起提问）
    // data 非 null 但结构非法时，dev 环境 warn 辅助定位脏数据来源
    if (process.env.NODE_ENV !== 'production' && data !== null && data !== undefined) {
      console.warn('[parsePendingQuestion] 数据校验失败，降级为 null:', issues, data)
    }
    return null
  }

  if (typeof data !== 'object' || data === null) {
    return fail('数据本身不是对象')
  }
  const o = data as Record<string, unknown>
  if (!isString(o.questionId)) return fail('questionId 缺失或不是字符串')
  if (!isString(o.prompt)) return fail('prompt 缺失或不是字符串')
  if (!isBoolean(o.allowCustom)) return fail('allowCustom 缺失或不是布尔')
  if (!isBoolean(o.allowMultiple)) return fail('allowMultiple 缺失或不是布尔')
  if (!isOptionalString(o.header)) return fail('header 类型非法')
  if (!isOptionalString(o.recommendedOptionId)) return fail('recommendedOptionId 类型非法')
  if (!isOptionalString(o.recommendedReason)) return fail('recommendedReason 类型非法')
  if (!isOptionalString(o.assistantMessageId)) return fail('assistantMessageId 类型非法')
  // 原 schema 是 union([string, number])：undefined 之外只认这两种
  if (o.expiresAt !== undefined && !isString(o.expiresAt) && typeof o.expiresAt !== 'number') {
    return fail('expiresAt 既不是字符串也不是数字')
  }
  if (!Array.isArray(o.options)) return fail('options 缺失或不是数组')

  const options: PendingQuestionOption[] = []
  for (let i = 0; i < o.options.length; i += 1) {
    const parsed = parseOption(o.options[i])
    if (!parsed) return fail(`options[${i}] 结构非法`)
    options.push(parsed)
  }

  let questions: PendingSubQuestion[] | undefined
  if (o.questions !== undefined) {
    if (!Array.isArray(o.questions)) return fail('questions 不是数组')
    questions = []
    for (let i = 0; i < o.questions.length; i += 1) {
      const parsed = parseSubQuestion(o.questions[i])
      if (!parsed) return fail(`questions[${i}] 结构非法`)
      questions.push(parsed)
    }
  }

  return {
    questionId: o.questionId,
    prompt: o.prompt,
    options,
    allowCustom: o.allowCustom,
    allowMultiple: o.allowMultiple,
    ...(questions !== undefined ? { questions } : {}),
    ...(o.header !== undefined ? { header: o.header } : {}),
    ...(o.recommendedOptionId !== undefined
      ? { recommendedOptionId: o.recommendedOptionId }
      : {}),
    ...(o.recommendedReason !== undefined ? { recommendedReason: o.recommendedReason } : {}),
    ...(o.expiresAt !== undefined ? { expiresAt: o.expiresAt as string | number } : {}),
    ...(o.assistantMessageId !== undefined
      ? { assistantMessageId: o.assistantMessageId }
      : {}),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
