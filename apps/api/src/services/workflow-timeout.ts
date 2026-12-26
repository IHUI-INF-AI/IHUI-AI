// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 自定义自动化实例超时收口（2026-12-26）。
 *
 * 触发工作流时，triggerConfig.timeout（毫秒）会写入实例上下文的 timeout。
 * 过去只有 GET /workflows/instances/timeout 会手动扫描并改实例状态，后台守护不执行，
 * 且 pending/running 任务会残留在队列里。本服务同时供后台执行守护与接口复用：
 * 统一把超时实例置为 timeout，并把未完成任务收口为 skipped。
 */
import { and, eq, inArray, sql } from 'drizzle-orm'
import { workflowTasks } from '@ihui/database'
import { db } from '../db/index.js'
import { createLog } from '../db/workflow-queries.js'

export interface WorkflowTimeoutResult {
  count: number
  instanceIds: string[]
}

/** 扫描并收口所有已超过实例上下文 timeout（毫秒）仍在运行的实例。 */
export async function enforceWorkflowInstanceTimeouts(): Promise<WorkflowTimeoutResult> {
  const rows = (await db.execute(sql`
    WITH expired AS (
      SELECT id
      FROM workflow_instances
      WHERE status = 'running'
        AND started_at IS NOT NULL
        AND jsonb_typeof(context -> 'timeout') = 'number'
        AND (context ->> 'timeout')::double precision > 0
        AND EXTRACT(EPOCH FROM (NOW() - started_at)) * 1000 > (context ->> 'timeout')::double precision
      FOR UPDATE SKIP LOCKED
    )
    UPDATE workflow_instances AS i
    SET status = 'timeout',
        completed_at = NOW(),
        error = '实例执行超时'
    FROM expired
    WHERE i.id = expired.id
    RETURNING i.id, i.started_at, i.context
  `)) as unknown as Array<{
    id: string
    started_at: Date | string | null
    context: Record<string, unknown> | null
  }>

  const instances = rows ?? []
  if (instances.length === 0) return { count: 0, instanceIds: [] }

  const now = new Date()
  for (const instance of instances) {
    await db
      .update(workflowTasks)
      .set({ status: 'skipped', error: '实例已超时，未执行', completedAt: now })
      .where(
        and(
          eq(workflowTasks.instanceId, instance.id),
          inArray(workflowTasks.status, ['pending', 'running']),
        ),
      )
    const timeout = Number(instance.context?.timeout ?? 0)
    const startedAt = instance.started_at ? new Date(instance.started_at).getTime() : null
    const elapsed = startedAt ? now.getTime() - startedAt : null
    await createLog({
      instanceId: instance.id,
      level: 'warn',
      message: `实例超时 (${elapsed ?? '未知'}ms > ${timeout}ms)`,
      data: { elapsed, timeout },
    })
  }

  return { count: instances.length, instanceIds: instances.map((item) => item.id) }
}
