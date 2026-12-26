// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { fetchApi } from '@/lib/api'
import { downloadBlob } from '@/lib/download'

export interface ExportColumn {
  key: string
  title: string
  formatter?: (value: unknown, row: Record<string, unknown>) => string
}

// G-823:单元格可携带不可信的 assistant 生成文本,以 = + - @ 开头(含前导空白/制表符)的值
// 会被 Excel 当公式执行(公式注入)。前缀 ' 令其按文本解析;' 本身不是触发字符 ⇒ 天然幂等。
// 数字原始值是机器生成的正当用法,不得因 -5 以 - 开头被中和。
const FORMULA_INJECTION_RE = /^(?:[\t\r\n]|\s*[=+\-@])/

export function neutralizeFormulaCell(value: unknown): string {
  if (typeof value === 'number') return String(value)
  const text = typeof value === 'string' ? value : String(value ?? '')
  return FORMULA_INJECTION_RE.test(text) ? `'${text}` : text
}

export function exportToExcel(
  filename: string,
  columns: ExportColumn[],
  data: Record<string, unknown>[],
  t?: (key: string) => string,
): void {
  const headers = columns.map((c) => (t ? t(c.title) : c.title)).join('\t')
  const rows = data.map((row) =>
    columns
      .map((c) => {
        const val = row[c.key]
        const formatted = c.formatter ? c.formatter(val, row) : String(val ?? '')
        const translated = t && formatted ? t(formatted) : formatted
        // 收口点:先中和再走既有的分隔符清洗(顺序不得反,否则前缀被后续处理吞掉)
        const safe = typeof val === 'number' ? translated : neutralizeFormulaCell(translated)
        return safe.replace(/\t/g, ' ').replace(/\n/g, ' ')
      })
      .join('\t'),
  )
  const csv = '\uFEFF' + [headers, ...rows].join('\n')
  downloadBlob(
    new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8' }),
    `${filename}.xls`,
  )
}

export async function exportFromApi(
  url: string,
  filename: string,
  columns: ExportColumn[],
  t?: (key: string) => string,
): Promise<boolean> {
  const res = await fetchApi<{ list: Record<string, unknown>[] }>(url)
  if (!res.success) return false
  exportToExcel(filename, columns, res.data.list ?? [], t)
  return true
}

export interface ExportAllOptions {
  /** 查询参数名：多数接口用 page，少数遗留接口用 pageNum */
  pageParam?: 'page' | 'pageNum'
  /** 每页条数，不得超过后端上限 100（默认 100） */
  pageSize?: number
  /** 循环翻页兜底上限，避免后端 total 异常时无限请求（默认 50 页） */
  maxPages?: number
  /** 固定筛选条件，会与分页参数一起拼到查询串 */
  params?: Record<string, string | number | undefined | null>
}

/** 从列表查询参数中剔除页码与每页条数，保留筛选条件供全量导出复用 */
export function stripPagingParams(params: Record<string, string>): Record<string, string> {
  const filters: Record<string, string> = {}
  for (const [key, value] of Object.entries(params)) {
    if (key === 'page' || key === 'pageNum' || key === 'pageSize') continue
    filters[key] = value
  }
  return filters
}

/**
 * 循环分页拉全后导出，避免用超大 pageSize 被后端上限拒绝或静默截断。
 * 仅用于返回 `{ list, total? }` 的列表接口；任一页失败返回 false，不导出半截数据。
 */
export async function exportAllFromApi(
  baseUrl: string,
  filename: string,
  columns: ExportColumn[],
  t?: (key: string) => string,
  options: ExportAllOptions = {},
): Promise<boolean> {
  const pageParam = options.pageParam ?? 'page'
  const pageSize = Math.min(Math.max(1, options.pageSize ?? 100), 100)
  const maxPages = Math.max(1, options.maxPages ?? 50)
  const rows: Record<string, unknown>[] = []
  for (let page = 1; page <= maxPages; page += 1) {
    const qs = new URLSearchParams()
    for (const [key, value] of Object.entries(options.params ?? {})) {
      if (value === undefined || value === null || value === '') continue
      qs.set(key, String(value))
    }
    qs.set(pageParam, String(page))
    qs.set('pageSize', String(pageSize))
    const joiner = baseUrl.includes('?') ? '&' : '?'
    const res = await fetchApi<{ list?: Record<string, unknown>[]; total?: number }>(
      `${baseUrl}${joiner}${qs.toString()}`,
    )
    if (!res.success) return false
    const list = res.data?.list ?? []
    rows.push(...list)
    const total = Number(res.data?.total ?? 0)
    if (list.length < pageSize || (total > 0 && rows.length >= total)) break
  }
  exportToExcel(filename, columns, rows, t)
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
