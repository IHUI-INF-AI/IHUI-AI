// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PostgreSQL 列默认值 → 表单初始值。
 *
 * information_schema.columns.column_default 返回的是 SQL 表达式，不是 JSON 值：
 *   'active'::character varying / 0 / true / now() / nextval('seq'::regclass)
 * 这里只接受**静态字面量**；序列、now()、CURRENT_TIMESTAMP 这类运行时表达式一律不预填，
 * 否则会把「每次插入都应该由数据库重新计算」的值固化成页面上的旧值。
 */

export type StaticDefault = string | number | boolean | undefined

/** 运行时表达式，不能当静态值 */
const RUNTIME_PATTERN =
  /^(?:null|now\s*\(|current_timestamp|current_date|current_time|localtimestamp|localtime|nextval\s*\(|uuid_generate|gen_random_uuid|clock_timestamp|statement_timestamp|transaction_timestamp|timezone\s*\(|current_user|session_user|array\s*\[)/i

/** 去掉外层括号（只处理简单包裹，不做 SQL 解析） */
function stripParens(value: string): string {
  let current = value.trim()
  while (current.startsWith('(') && current.endsWith(')')) {
    current = current.slice(1, -1).trim()
  }
  return current
}

/** 去掉尾部的 ::type / ::type[] 转型；只处理字面量末尾，避免破坏字符串内部 */
function stripCasts(value: string): string {
  let current = value.trim()
  let previous = ''
  while (current !== previous) {
    previous = current
    current = current
      .replace(/\s*::\s*[A-Za-z_][A-Za-z0-9_ ]*(?:\s*\[\s*\])?(?:\s*\([^)]*\))?\s*$/, '')
      .trim()
  }
  return current
}

function decodeQuoted(value: string): string | null {
  if (!value.startsWith("'") || !value.endsWith("'") || value.length < 2) return null
  return value.slice(1, -1).replace(/''/g, "'")
}

function parseBoolean(value: string): boolean | undefined {
  const normalized = value.toLowerCase()
  if (['true', 't', '1', 'yes', 'y'].includes(normalized)) return true
  if (['false', 'f', '0', 'no', 'n'].includes(normalized)) return false
  return undefined
}

function isNumericType(dataType: string): boolean {
  const t = dataType.toLowerCase()
  return (
    t.includes('int') ||
    t.includes('numeric') ||
    t.includes('decimal') ||
    t.includes('double') ||
    t.includes('real') ||
    t.includes('float')
  )
}

function isBooleanType(dataType: string): boolean {
  return dataType.toLowerCase().includes('bool')
}

/**
 * @param raw information_schema.columns.column_default
 * @param dataType 短类型或 information_schema data_type
 */
export function parseStaticDefault(
  raw: string | null | undefined,
  dataType: string,
): StaticDefault {
  if (raw === null || raw === undefined) return undefined
  let value = stripParens(raw)
  if (!value || RUNTIME_PATTERN.test(value)) return undefined

  value = stripCasts(value)
  if (!value || RUNTIME_PATTERN.test(value)) return undefined

  const quoted = decodeQuoted(value)
  if (quoted !== null) {
    if (isBooleanType(dataType)) return parseBoolean(quoted)
    if (isNumericType(dataType)) {
      const n = Number(quoted)
      return Number.isFinite(n) ? n : undefined
    }
    return quoted
  }

  if (isBooleanType(dataType)) return parseBoolean(value)
  if (isNumericType(dataType)) {
    const n = Number(value)
    return Number.isFinite(n) ? n : undefined
  }

  // 非字符串列没有引号时，只接受布尔/数字字面量；其余视为表达式，不猜。
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value)
  if (/^(?:true|false)$/i.test(value)) return value.toLowerCase() === 'true'
  return undefined
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
