// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { findCertificates } from '../db/certificate-queries.js'
import { getUserExamReportStats } from '../db/exam-queries.js'
import { getUserLessonReportStats } from '../db/learn-queries.js'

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
