// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 数据库工作流执行守护（/workflows 页面与总管 company_ops 管理的自定义自动化）。
 *
 * 此前触发工作流只创建 pending 实例与任务，没有后台执行器，任务永远停在 pending。
 * 本守护每 5 秒原子认领一条待执行任务，按顺序执行：
 *   echo → 返回输入；llm → 调大模型补全；skill → 取技能模板后调大模型；
 *   tool/action → 以工作流属主身份调 MCP 工具。
 * 实例全部任务完成后置 completed，任一步失败则置 failed 并跳过后续待执行任务。
 * 多实例部署靠数据库行锁（FOR UPDATE SKIP LOCKED）保证同一条任务只被一个进程执行。
 */
import type { FastifyBaseLogger } from 'fastify'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { users, workflowTasks } from '@ihui/database'
import { db } from '../db/index.js'
import {
  findInstanceById,
  findWorkflowById,
  updateInstanceStatus,
  createLog,
} from '../db/workflow-queries.js'
import { executeWorkflowTask } from '../services/workflow-task-executor.js'
import { getUserAccessToken } from '../utils/system-access-token.js'
import { triggerDueWorkflowSchedules } from './workflow-schedule-runner.js'
import { enforceWorkflowInstanceTimeouts } from '../services/workflow-timeout.js'

interface ClaimedTask {
  id: string
  instance_id: string
  step_index: number
  name: string
  type: string
  input: unknown
}

const TERMINAL_INSTANCE_STATUSES = new Set(['completed', 'failed', 'cancelled', 'timeout'])
const MAX_TASKS_PER_TICK = 5
const DEFAULT_STALE_MINUTES = 15

let timer: NodeJS.Timeout | null = null
let running = false

function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

async function writeLog(
  instanceId: string,
  level: 'info' | 'warn' | 'error',
  message: string,
  data?: unknown,
  taskId?: string,
): Promise<void> {
  try {
    await createLog({ instanceId, level, message, data, taskId })
  } catch {
    // 日志写失败不阻断任务状态落库
  }
}

/** 原子认领一条待执行任务：同实例必须无 running 任务，保证步骤顺序。 */
async function claimNextTask(): Promise<ClaimedTask | null> {
  const rows = (await db.execute(sql`
    WITH next_task AS (
      SELECT t2.id
      FROM workflow_tasks AS t2
      JOIN workflow_instances AS i ON i.id = t2.instance_id
      WHERE t2.status = 'pending'
        AND i.status IN ('pending', 'running')
        AND NOT EXISTS (
          SELECT 1
          FROM workflow_tasks AS r
          WHERE r.instance_id = t2.instance_id AND r.status = 'running'
        )
      ORDER BY t2.created_at ASC, t2.step_index ASC
      LIMIT 1
      FOR UPDATE OF t2 SKIP LOCKED
    )
    UPDATE workflow_tasks AS t
    SET status = 'running',
        started_at = COALESCE(t.started_at, NOW()),
        error = NULL
    FROM next_task
    WHERE t.id = next_task.id
    RETURNING t.id, t.instance_id, t.step_index, t.name, t.type, t.input
  `)) as unknown as ClaimedTask[]
  return rows?.[0] ?? null
}

/** 把实例置为失败，并把尚未执行的 pending 任务标记为 skipped。 */
async function failInstance(instanceId: string, message: string): Promise<void> {
  await db
    .update(workflowTasks)
    .set({ status: 'skipped', error: '前序步骤失败，未执行', completedAt: new Date() })
    .where(and(eq(workflowTasks.instanceId, instanceId), eq(workflowTasks.status, 'pending')))
  const instance = await findInstanceById(instanceId)
  if (!instance || TERMINAL_INSTANCE_STATUSES.has(instance.status)) return
  await updateInstanceStatus(instanceId, 'failed', {
    completedAt: new Date(),
    error: message.slice(0, 1000),
  })
  await writeLog(instanceId, 'error', `工作流执行失败：${message.slice(0, 300)}`)
}

/** 处理进程中断遗留的 running 任务，避免实例永久卡住。 */
async function recoverStaleTasks(): Promise<void> {
  const rawMinutes = Number(process.env.WORKFLOW_TASK_STALE_MINUTES)
  const staleMinutes =
    Number.isFinite(rawMinutes) && rawMinutes > 0
      ? Math.min(Math.floor(rawMinutes), 24 * 60)
      : DEFAULT_STALE_MINUTES
  const rows = (await db.execute(sql`
    UPDATE workflow_tasks AS t
    SET status = 'failed',
        completed_at = NOW(),
        error = '执行超时或服务中断'
    WHERE t.status = 'running'
      AND t.started_at IS NOT NULL
      AND t.started_at < NOW() - (${staleMinutes} * INTERVAL '1 minute')
    RETURNING t.instance_id
  `)) as unknown as Array<{ instance_id: string }>
  const instanceIds = new Set((rows ?? []).map((r) => r.instance_id))
  for (const instanceId of instanceIds) {
    await failInstance(instanceId, '任务执行超时或服务中断')
  }
}

/** 一条任务成功后检查实例是否已全部结束。 */
async function finalizeAfterTask(instanceId: string): Promise<void> {
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(workflowTasks)
    .where(
      and(
        eq(workflowTasks.instanceId, instanceId),
        inArray(workflowTasks.status, ['pending', 'running']),
      ),
    )
  if (Number(rows[0]?.count ?? 0) > 0) return
  const instance = await findInstanceById(instanceId)
  if (!instance || TERMINAL_INSTANCE_STATUSES.has(instance.status)) return
  const failedRows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(workflowTasks)
    .where(and(eq(workflowTasks.instanceId, instanceId), eq(workflowTasks.status, 'failed')))
  if (Number(failedRows[0]?.count ?? 0) > 0) {
    await failInstance(instanceId, '部分步骤执行失败')
    return
  }
  await updateInstanceStatus(instanceId, 'completed', { completedAt: new Date(), error: null })
  await writeLog(instanceId, 'info', '工作流全部步骤执行完成')
}

/** 执行已认领的一条任务。 */
async function runClaimedTask(task: ClaimedTask): Promise<'completed' | 'failed' | 'skipped'> {
  const instance = await findInstanceById(task.instance_id)
  if (!instance || !['pending', 'running'].includes(instance.status)) {
    await db
      .update(workflowTasks)
      .set({ status: 'skipped', error: '实例已结束', completedAt: new Date() })
      .where(eq(workflowTasks.id, task.id))
    return 'skipped'
  }
  const workflow = await findWorkflowById(instance.workflowId)
  if (!workflow) {
    await db
      .update(workflowTasks)
      .set({ status: 'failed', error: '所属工作流不存在', completedAt: new Date() })
      .where(eq(workflowTasks.id, task.id))
    await failInstance(instance.id, '所属工作流不存在')
    return 'failed'
  }
  if (instance.status === 'pending') {
    await updateInstanceStatus(instance.id, 'running', {
      startedAt: instance.startedAt ?? new Date(),
    })
  }
  await writeLog(instance.id, 'info', `开始执行步骤「${task.name}」`, { type: task.type }, task.id)
  try {
    const userRows = await db
      .select({ roleId: users.roleId })
      .from(users)
      .where(eq(users.id, workflow.createdBy))
      .limit(1)
    const token = await getUserAccessToken(workflow.createdBy, Number(userRows[0]?.roleId ?? 0))
    const result = await executeWorkflowTask(
      { name: task.name, type: task.type, input: task.input },
      { token },
    )
    await db
      .update(workflowTasks)
      .set({
        status: 'completed',
        output: result.output as never,
        error: null,
        completedAt: new Date(),
      })
      .where(eq(workflowTasks.id, task.id))
    await writeLog(
      instance.id,
      'info',
      `步骤「${task.name}」执行完成`,
      { type: task.type },
      task.id,
    )
    await finalizeAfterTask(instance.id)
    return 'completed'
  } catch (err) {
    const message = errMessage(err)
    await db
      .update(workflowTasks)
      .set({ status: 'failed', error: message.slice(0, 2000), completedAt: new Date() })
      .where(eq(workflowTasks.id, task.id))
    await writeLog(
      instance.id,
      'error',
      `步骤「${task.name}」执行失败：${message.slice(0, 300)}`,
      { type: task.type },
      task.id,
    )
    await failInstance(instance.id, message)
    return 'failed'
  }
}

/** 单轮扫描执行；导出给测试与运维手动触发。 */
export async function processWorkflowTasksOnce(): Promise<{
  processed: number
  completed: number
  failed: number
  scheduledTriggered: number
  timedOut: number
}> {
  if (running) return { processed: 0, completed: 0, failed: 0, scheduledTriggered: 0, timedOut: 0 }
  running = true
  let processed = 0
  let completed = 0
  let failed = 0
  let scheduledTriggered = 0
  let timedOut = 0
  try {
    // 先触发到点的定时自动化，让它们新建的任务有机会在同一轮被认领执行。
    try {
      const scheduled = await triggerDueWorkflowSchedules()
      scheduledTriggered = scheduled.triggered
    } catch (err) {
      console.error('[workflow-runner] 定时调度扫描异常:', err instanceof Error ? err.message : err)
    }
    try {
      const timeoutResult = await enforceWorkflowInstanceTimeouts()
      timedOut = timeoutResult.count
    } catch (err) {
      console.error('[workflow-runner] 实例超时扫描异常:', err instanceof Error ? err.message : err)
    }
    await recoverStaleTasks()
    for (let i = 0; i < MAX_TASKS_PER_TICK; i++) {
      const task = await claimNextTask()
      if (!task) break
      processed++
      const status = await runClaimedTask(task)
      if (status === 'completed') completed++
      else if (status === 'failed') failed++
    }
    return { processed, completed, failed, scheduledTriggered, timedOut }
  } finally {
    running = false
  }
}

/** 启动工作流执行守护；WORKFLOW_RUNNER=0 可关，间隔默认 5 秒。 */
export function startWorkflowRunnerWorker(log: FastifyBaseLogger): boolean {
  if (process.env.WORKFLOW_RUNNER === '0') return false
  if (timer) return true
  const intervalMs = Math.max(2000, Number(process.env.WORKFLOW_RUNNER_INTERVAL_MS ?? 5000))
  const run = () => {
    void processWorkflowTasksOnce()
      .then((r) => {
        if (r.processed > 0 || r.scheduledTriggered > 0 || r.timedOut > 0) {
          log.info(
            {
              processed: r.processed,
              completed: r.completed,
              failed: r.failed,
              scheduledTriggered: r.scheduledTriggered,
              timedOut: r.timedOut,
            },
            'workflow runner: 本轮任务执行完成',
          )
        }
      })
      .catch((err: unknown) => log.error({ err }, 'workflow runner: 轮询异常'))
  }
  run()
  timer = setInterval(run, intervalMs)
  timer.unref?.()
  log.info({ intervalMs }, 'workflow runner: 自定义自动化执行守护已启动')
  return true
}

export function stopWorkflowRunnerWorker(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}
