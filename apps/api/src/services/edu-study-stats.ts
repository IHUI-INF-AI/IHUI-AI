// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { z } from 'zod'
import { findCertificates } from '../db/certificate-queries.js'
import { getUserExamReportStats } from '../db/exam-queries.js'
import { getUserLessonReportStats } from '../db/learn-queries.js'

/** 学习报告日期参数单一来源：仅接受真实存在的 YYYY-MM-DD 日期，避免非法值进入数据库查询。 */
export const eduReportDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD')
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`)
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
  }, '无效日期')

export const eduReportDateRangeSchema = z
  .object({ start: eduReportDateSchema, end: eduReportDateSchema })
  .refine((range) => range.start <= range.end, {
    message: '开始日期不能晚于结束日期',
    path: ['end'],
  })

/** 同时提供起止日期且开始不晚于结束的通用校验，供各报表路由复用。 */
export function refineEduDateRange(
  value: { startDate?: string; endDate?: string },
  ctx: z.RefinementCtx,
): void {
  if (Boolean(value.startDate) !== Boolean(value.endDate)) {
    ctx.addIssue({
      code: 'custom',
      message: '开始日期和结束日期需同时提供',
      path: ['endDate'],
    })
    return
  }
  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    ctx.addIssue({ code: 'custom', message: '开始日期不能晚于结束日期', path: ['endDate'] })
  }
}

export interface EduCoreStudyStats {
  lessons: { total: number; completed: number; inProgress: number; avgProgress: number }
  exams: { total: number; passed: number; avgScore: number }
  certificates: { total: number }
}

/** 学员核心学习统计单一来源：课程/考试/证书均按数据库全量聚合，不截断前 100 条。 */
export async function getCoreStudyStats(userId: string): Promise<EduCoreStudyStats> {
  const [lessons, exams, certResult] = await Promise.all([
    getUserLessonReportStats(userId),
    getUserExamReportStats(userId),
    findCertificates({ page: 1, pageSize: 1, userId, status: 1 }),
  ])
  return {
    lessons,
    exams,
    certificates: { total: certResult.total },
  }
}
