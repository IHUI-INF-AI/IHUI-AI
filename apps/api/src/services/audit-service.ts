// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { sql, lt } from 'drizzle-orm'
import { db } from '../db/index.js'
import { auditLogs } from '@ihui/database'
import { logger } from '../utils/logger.js'

interface AuditLogInput {
  userId?: string
  action: string
  resourceType?: string
  resourceId?: string
  details?: unknown
  ip?: string
  userAgent?: string
}

export interface AuditLogQuery {
  userId?: string
  action?: string
  resourceType?: string
  resourceId?: string
  startDate?: Date
  endDate?: Date
  page?: number
  pageSize?: number
}

/**
 * 记录业务审计日志（便捷函数）。
 * 失败时静默（审计写入不影响主业务），由调用方决定是否捕获。
 */
export async function logAction(input: AuditLogInput): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: input.userId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      details: input.details,
      ip: input.ip,
      userAgent: input.userAgent,
    })
  } catch (e) {
    logger.error('[audit-service] logAction failed', { error: (e as Error).message })
  }
}

/**
 * 多维度查询审计日志（支持日期范围、资源ID 筛选）。
 */

/** 单批删除上限:积压时避免一条 DELETE 全量删除(长事务/长锁/WAL 膨胀)。 */
const DELETE_OLD_LOGS_BATCH_SIZE = 5000
/** 单轮最多批次:防御异常数据导致死循环,剩余留待下一次清理。 */
const DELETE_OLD_LOGS_MAX_BATCHES = 1000

/**
 * 删除指定天数之前的旧审计日志(分批,每批最多 5000 行)。
 * 失败记 error(表名/已删数量/错误)后如实抛出,不再静默。
 * @returns 删除的记录数
 */
export async function deleteOldLogs(days = 90): Promise<number> {
  const cutoff = new Date(Date.now() - days * 86400_000)
  let deleted = 0
  for (let batch = 1; batch <= DELETE_OLD_LOGS_MAX_BATCHES; batch++) {
    try {
      const rows = await db
        .delete(auditLogs)
        .where(
          sql`${auditLogs.id} IN (SELECT ${auditLogs.id} FROM ${auditLogs} WHERE ${lt(auditLogs.createdAt, cutoff)} LIMIT ${DELETE_OLD_LOGS_BATCH_SIZE})`,
        )
        .returning({ one: sql<number>`1` })
      deleted += rows.length
      if (rows.length < DELETE_OLD_LOGS_BATCH_SIZE) return deleted
    } catch (e) {
      logger.error('[audit-service] deleteOldLogs 审计日志过期清理失败(批次中断)', {
        table: 'audit_logs',
        deleted,
        batch,
        error: errorMessage(e),
      })
      throw e
    }
  }
  logger.warn('[audit-service] deleteOldLogs 达到单轮批次上限,剩余留待下次清理', {
    table: 'audit_logs',
    deleted,
    maxBatches: DELETE_OLD_LOGS_MAX_BATCHES,
  })
  return deleted
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
