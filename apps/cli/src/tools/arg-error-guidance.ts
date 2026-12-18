// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 参数错误的可执行建议（第五十五轮）。
 *
 * 校验器已经把"哪里错了"说清楚了：`字段 'timeout' 类型不匹配(期望 number,实际 string)`。
 * 但对模型来说，这只是**诊断**，不是**处方** —— 它还得自己推理"那我是把引号去掉，还是整个重写？"。
 * 真实会话里这个推理经常白跑：把 number 包成字符串、把数组 stringify、把枚举写成首字母大写、
 * 少给一个必填字段，然后被拒绝一次、再改一次、再被拒。每次都是一整个回合的成本。
 *
 * 这一层在错误消息后面补一行**处方**：说清改成什么形状、给一个可直接照抄的例子、并且把
 * 这一类的坑点明（比如"不要传 JSON 字符串"）。原则有三条：
 *
 *   ① **只给能直接照抄的形状，不给抽象建议**。"请传正确类型"没有价值，`直接给 42 而不是 "42"` 才有。
 *   ② **不猜模型想干什么**。缺必填字段时不替它编造值，只告诉它这个字段是必填的、以及 schema 里
 *      那句话是怎么描述这个字段的（描述本身往往就是答案）。
 *   ③ **建议永远是"可选补充"**。诊断行一个字不改，建议只是下一行 —— 保底信息不受影响，
 *      模型若已经知道怎么改，多读一行也不亏。
 */

import type { ToolParameter } from './index.js'

/** 与 argument-validator 的 ValidationError 同形（这里只依赖字段，不依赖实现） */
export interface GuidableError {
  field: string
  reason:
    | 'missing_required'
    | 'type_mismatch'
    | 'enum_mismatch'
    | 'unknown_field'
    | 'array_item_type_mismatch'
    | 'object_missing_required'
    | 'pattern_mismatch'
    | 'length_mismatch'
    | 'range_mismatch'
    | 'missing_group'
  expected: string
  actual: string
}

/** 把 schema 里的描述压成一句话（最多 60 字，超出截断） */
function shortDescription(param: ToolParameter | undefined): string | null {
  const description = typeof param?.description === 'string' ? param.description.trim() : ''
  if (description === '') return null
  return description.length > 60 ? `${description.slice(0, 60)}…` : description
}

/** 期望类型的照抄示例 */
function exampleForType(expected: string): string | null {
  const base = expected.split('|')[0]?.trim() ?? ''
  switch (base) {
    case 'string':
      return '"随便一段文本"'
    case 'number':
      return '42'
    case 'boolean':
      return 'true'
    case 'array':
      return '["a", "b"]'
    case 'object':
      return '{"key": "value"}'
    case 'null':
      return 'null'
    default:
      return null
  }
}

/**
 * 一条错误对应的处方。返回 null 表示这一条给不出有用的建议（宁可不说，也不说废话）。
 */
export function guidanceFor(error: GuidableError, param?: ToolParameter): string | null {
  switch (error.reason) {
    case 'missing_required': {
      const desc = shortDescription(param)
      return desc
        ? `补上这个必填字段。schema 对它的描述是：${desc}`
        : '补上这个必填字段（它没有默认值，缺了这次调用不会执行）。'
    }
    case 'type_mismatch': {
      const actual = error.actual.trim()
      const expected = error.expected.trim()
      if (expected.startsWith('number') && actual === 'string') {
        return '数字不要加引号：直接给 42，不要给 "42"（字符串会被判成类型不符）。'
      }
      if (expected.startsWith('string') && actual === 'number') {
        return `把这个值写成字符串："${actual}"。`
      }
      if (expected.startsWith('array') && actual === 'string') {
        return '数组要按数组传：给 ["a", "b"]，不要把数组序列化成一段字符串。'
      }
      if (expected.startsWith('object') && actual === 'string') {
        return '对象要按对象传：给 {"key": "value"}；确实只能给字符串时，它必须是合法 JSON。'
      }
      if (expected.startsWith('boolean') && actual === 'string') {
        return '布尔值用 true / false（不加引号）；"true" 会被判成字符串。'
      }
      const example = exampleForType(expected)
      return example ? `按 ${expected} 的形状传：例如 ${example}。` : `这个字段要的是 ${expected}，不是 ${actual}。`
    }
    case 'enum_mismatch': {
      const options = error.expected.replace(/^enum\(|\)$/g, '')
      return `只能取这些值之一（大小写敏感）：${options}。你给的是 "${error.actual}"。`
    }
    case 'unknown_field':
      return '删掉这个字段：工具不认识它，传了也不会生效，留着只会让这次调用被拒。'
    case 'array_item_type_mismatch':
      return `数组里每个元素都要是 ${error.expected}；检查是否有元素被写成了字符串或对象。`
    case 'object_missing_required':
      return `这个对象里少了必填的子字段 ${error.expected}；把子字段补齐再传。`
    case 'pattern_mismatch':
      return `这个字段要匹配格式 ${error.expected}；按 schema 描述里的示例改写。`
    case 'length_mismatch':
      return `长度要满足 ${error.expected}；现在的长度不符合。`
    case 'range_mismatch':
      return `数值要满足 ${error.expected}；现在给的是 ${error.actual}。`
    case 'missing_group':
      return '这是一组互相关联的参数，需要一起给；单独给其中一个不会生效。'
    default:
      return null
  }
}

/** 渲染成"诊断 + 处方"的整段（append 在诊断行之后，缩进两格） */
export function formatGuidedErrors(
  errors: readonly GuidableError[],
  params?: Record<string, ToolParameter>,
): string {
  const lines: string[] = []
  for (const error of errors) {
    const param = params?.[error.field]
    const guidance = guidanceFor(error, param)
    if (guidance) lines.push(`  建议：${guidance}`)
  }
  return lines.join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
