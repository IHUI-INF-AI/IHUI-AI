// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { textareaClass as SHARED_TEXTAREA_CLASS } from '@ihui/shared/utils'
import { buildQs, eduApi, eduStudentRoster, getExams } from '@ihui/api-client'
import { unwrapApiResult } from '@/lib/api-result'

export { selectClass } from '@ihui/shared/utils'

/** 代码/JSON 输入：共享 textarea 外观 + 等宽字体（勿再抄一份类名字符串） */
export const textareaClass = `${SHARED_TEXTAREA_CLASS} font-mono`

export { eduApi, buildQs } from '@ihui/api-client'
export type { PageData } from '@ihui/api-client'

const OPTION_PAGE_SIZE = 100
/** 兜底上限：避免后端 total 异常时无限翻页（100 × 50 = 5000 条选项已足够覆盖下拉场景） */
const OPTION_MAX_PAGES = 50

async function fetchAllOptionPages<T>(
  loadPage: (page: number, pageSize: number) => Promise<{ list?: T[] | null; total?: number | null }>,
): Promise<T[]> {
  const all: T[] = []
  for (let page = 1; page <= OPTION_MAX_PAGES; page++) {
    const data = await loadPage(page, OPTION_PAGE_SIZE)
    const rows = data.list ?? []
    all.push(...rows)
    const total = Number(data.total ?? 0)
    if (rows.length < OPTION_PAGE_SIZE || (total > 0 && all.length >= total)) break
  }
  return all
}

/** 循环分页拉取全部公开考试，避免试卷下拉只拿第一页 100 条导致后面的试卷选不到。 */
export async function fetchAllExams<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>(async (page, pageSize) => {
    const r = await getExams({ page, pageSize })
    if (!r.success) throw new Error(r.error)
    const data = r.data as unknown as { list?: T[]; total?: number }
    return { list: data?.list, total: data?.total }
  })
}

/** 循环分页拉取后台全部试卷（含未发布），供后台下拉选项与试卷标题映射使用。 */
export async function fetchAllAdminExamPapers<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>((page, pageSize) =>
    eduApi<{ list?: T[]; total?: number }>(`/api/admin/exam/papers${buildQs({ page, pageSize })}`),
  )
}
/** 循环分页拉取后台全部学习课程，供下拉选项与标题映射使用。 */
export async function fetchAllLearnLessons<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>((page, pageSize) =>
    eduApi<{ list?: T[]; total?: number }>(`/api/admin/learn/lessons${buildQs({ page, pageSize })}`),
  )
}
/** 循环分页拉取后台全部证书模板，供颁发证书下拉复用。 */
export async function fetchAllCertTemplates<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>((page, pageSize) =>
    eduApi<{ list?: T[]; total?: number }>(`/api/admin/certificates/templates${buildQs({ page, pageSize })}`),
  )
}
/** 循环分页拉取全部可缴费学员名册，供登记缴费下拉复用。 */
export async function fetchAllStudentRoster<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>(async (page, pageSize) =>
    unwrapApiResult(
      await eduStudentRoster<{ list?: T[]; total?: number }>({ page, pageSize }),
    ),
  )
}
/** 循环分页拉取全部学期，供班级下拉筛选与新建班级使用。 */
export async function fetchAllTerms<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>((page, pageSize) =>
    eduApi<{ list?: T[]; total?: number }>(`/api/edu-ai-management/term${buildQs({ page, pageSize })}`),
  )
}
/** 循环分页拉取全部班级，供排课下拉选择使用。 */
export async function fetchAllClasses<T = unknown>(): Promise<T[]> {
  return fetchAllOptionPages<T>((page, pageSize) =>
    eduApi<{ list?: T[]; total?: number }>(`/api/admin/edu/classes${buildQs({ page, pageSize })}`),
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
