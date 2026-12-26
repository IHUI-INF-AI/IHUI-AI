// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 自定义自动化（/workflows）定时触发扫描器。
 *
 * 由 workflow-runner-worker 每轮调用：扫描已启用的 schedule 工作流，
 * 以数据库会话级咨询锁保证多实例部署时同一时刻只有一个进程触发；
 * 通过 workflow_instances 中带 triggerSource=schedule 的最近实例时间判重，
 * 触发后由同一个后台执行守护继续推进任务直到完成。
 */
import { and, eq, sql } from 'drizzle-orm'
import { workflows } from '@ihui/database'
import { db, dbClient } from '../db/index.js'
import { dispatchWorkflowInstance } from '../services/workflow-dispatch.js'
import { isScheduleDue } from '../services/workflow-schedule.js'

const SCHEDULE_LOCK_KEY = 'ihui-workflow-schedule-v1'
const MAX_SCHEDULES_PER_TICK = 20

export interface ScheduleScanResult {
  checked: number
  triggered: number
  errors: number
}

export async function triggerDueWorkflowSchedules(
  now: Date = new Date(),
): Promise<ScheduleScanResult> {
  if (process.env.WORKFLOW_SCHEDULER === '0') {
    return { checked: 0, triggered: 0, errors: 0 }
  }
  const reserved = await dbClient.reserve()
  let locked = false
  try {
    const lockRows =
      await reserved`SELECT pg_try_advisory_lock(hashtext(${SCHEDULE_LOCK_KEY})) AS ok`
    locked = Boolean(lockRows?.[0]?.ok)
    if (!locked) return { checked: 0, triggered: 0, errors: 0 }

    const list = await db
      .select()
      .from(workflows)
      .where(and(eq(workflows.triggerType, 'schedule'), eq(workflows.isActive, true)))
      .limit(MAX_SCHEDULES_PER_TICK)

    let triggered = 0
    let errors = 0
    for (const workflow of list) {
      try {
        const lastRows = (await db.execute(sql`
          SELECT MAX(created_at) AS last_run_at
          FROM workflow_instances
          WHERE workflow_id = ${workflow.id}
            AND context->>'triggerSource' = 'schedule'
        `)) as unknown as Array<{ last_run_at: Date | string | null }>
        const rawLast = lastRows?.[0]?.last_run_at
        const lastRunAt = rawLast ? new Date(rawLast) : null
        const validLastRunAt = lastRunAt && !Number.isNaN(lastRunAt.getTime()) ? lastRunAt : null
        if (!isScheduleDue(workflow.triggerConfig, now, validLastRunAt)) continue

        const config = (workflow.triggerConfig ?? {}) as Record<string, unknown>
        const extraContext =
          config.context && typeof config.context === 'object' && !Array.isArray(config.context)
            ? (config.context as Record<string, unknown>)
            : {}
        const result = await dispatchWorkflowInstance(workflow, {
          context: { ...extraContext, scheduledAt: now.toISOString() },
          trigger: 'schedule',
        })
        triggered++
        console.log(
          `[workflow-scheduler] 已按计划触发「${workflow.name}」，实例 ${result.instance.id}，共 ${result.tasks.length} 个任务`,
        )
      } catch (err) {
        errors++
        console.error(
          `[workflow-scheduler] 触发「${workflow.name}」失败:`,
          err instanceof Error ? err.message : err,
        )
      }
    }
    return { checked: list.length, triggered, errors }
  } finally {
    if (locked) {
      try {
        await reserved`SELECT pg_advisory_unlock(hashtext(${SCHEDULE_LOCK_KEY}))`
      } catch {
        // 连接释放时 PostgreSQL 会自动释放会话级咨询锁
      }
    }
    reserved.release()
  }
}
