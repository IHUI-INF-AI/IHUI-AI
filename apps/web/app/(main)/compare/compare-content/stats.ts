import type { CellValue, CompareRow } from './types'

const NEGATIVE = /^(无|否|不支持|不提供|未支持|暂无)/

/**
 * IHUI 侧的“覆盖项”计数。
 * 历史实现只统计布尔 true，导致用描述性字符串表达能力的对比页（如 LangChain、
 * Flowise）出现 “0/11 项支持” 的错误结论。字符串能力值只要不是明确的否定语，
 * 都应视为已覆盖。
 */
export function isCovered(value: CellValue): boolean {
  if (value === true) return true
  if (value === false) return false
  return !NEGATIVE.test(value.trim())
}

export function countIhuiCovered(rows: CompareRow[]): number {
  return rows.filter((row) => isCovered(row.ihui)).length
}
