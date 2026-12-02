// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Clawdbot Task Executor - 任务执行器
 *
 * 任务调度、执行、结果收集。
 */
import { EventEmitter } from 'node:events'
import { randomBytes } from 'node:crypto'
import { logger } from './logger.js'
import { getToolExecutor, type ToolContext } from './tools.js'
import { evaluateSafeCondition } from './safe-condition.js'

/** wait 步骤单次最长等待,避免 `toolParams.ms = 2^31` 类输入把任务挂死。 */
const MAX_WAIT_MS = 60_000
/** 任务表上限:终态任务按创建时间淘汰,避免 tasks Map 无界增长。 */
const MAX_TRACKED_TASKS = 1000

export type TaskType = 'single' | 'sequential' | 'parallel' | 'conditional'
export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'paused'
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent'

export interface TaskStep {
  id: string
  name: string
  type: 'tool' | 'condition' | 'loop' | 'wait' | 'human_input' | 'ai_decision'
  toolName?: string
  toolParams?: Record<string, unknown>
  condition?: string
  outputKey?: string
  timeout?: number
}

export interface Task {
  id: string
  name: string
  description: string
  type: TaskType
  status: TaskStatus
  priority: TaskPriority
  createdAt: number
  startedAt?: number
  completedAt?: number
  steps: TaskStep[]
  currentStepIndex: number
  context: Record<string, unknown>
  result?: TaskResult
  retryCount: number
  maxRetries: number
  timeout?: number
  parentTaskId?: string
  childTaskIds?: string[]
  dependsOn?: string[]
}

export interface TaskResult {
  success: boolean
  outputs: Record<string, unknown>
  error?: string
  stepResults: Array<{ stepId: string; success: boolean; output?: unknown; error?: string }>
}

export class TaskExecutor extends EventEmitter {
  private tasks = new Map<string, Task>()
  private running = new Set<string>()
  // 2026-12-02 并发调优：原写死 5，Agent 任务扇出会被这一层卡住。
  // 允许 IHUI_CLAWDBOT_TASK_MAX_CONCURRENT 覆盖，缺省仍 5（不改存量行为）。
  private maxConcurrent = (() => {
    const raw = Number(process.env.IHUI_CLAWDBOT_TASK_MAX_CONCURRENT ?? '')
    return Number.isInteger(raw) && raw >= 1 ? raw : 5
  })()

  create(params: {
    name: string
    description: string
    type?: TaskType
    priority?: TaskPriority
    steps: TaskStep[]
    context?: Record<string, unknown>
    maxRetries?: number
    timeout?: number
    dependsOn?: string[]
    parentTaskId?: string
  }): Task {
    const task: Task = {
      // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成任务 ID
      // 风险:Math.random 可预测 → 攻击者可枚举其他用户的任务 ID
      id: `task_${Date.now()}_${randomBytes(4).toString('hex')}`,
      name: params.name,
      description: params.description,
      type: params.type ?? 'sequential',
      status: 'pending',
      priority: params.priority ?? 'normal',
      createdAt: Date.now(),
      steps: params.steps,
      currentStepIndex: 0,
      context: params.context ?? {},
      retryCount: 0,
      maxRetries: params.maxRetries ?? 3,
      timeout: params.timeout,
      dependsOn: params.dependsOn,
      parentTaskId: params.parentTaskId,
    }
    this.pruneTerminalTasks()
    this.tasks.set(task.id, task)
    logger.info({ taskId: task.id, name: task.name }, '[Task] Created')
    this.emit('created', task)
    return task
  }

  async execute(taskId: string, context?: ToolContext): Promise<TaskResult> {
    const task = this.tasks.get(taskId)
    if (!task) throw new Error(`Task "${taskId}" not found`)
    if (task.status === 'running') throw new Error('Task already running')

    if (task.dependsOn?.length) {
      for (const depId of task.dependsOn) {
        const dep = this.tasks.get(depId)
        if (!dep || dep.status !== 'completed') {
          task.status = 'pending'
          logger.info({ taskId, depId }, '[Task] Waiting for dependency')
          return { success: false, outputs: {}, error: 'Waiting for dependencies', stepResults: [] }
        }
      }
    }

    if (this.running.size >= this.maxConcurrent) {
      task.status = 'pending'
      return { success: false, outputs: {}, error: 'Max concurrent tasks reached', stepResults: [] }
    }

    task.status = 'running'
    task.startedAt = Date.now()
    this.running.add(taskId)
    this.emit('started', task)

    const toolExecutor = getToolExecutor()
    const outputs: Record<string, unknown> = { ...task.context }
    const stepResults: TaskResult['stepResults'] = []
    const deadline = task.timeout ? task.startedAt + task.timeout : null

    for (let i = 0; i < task.steps.length; i++) {
      // 取消后立即停止:不再跑后续步骤,也不允许把状态覆写成 completed/failed
      if ((task.status as string) === 'cancelled') {
        this.running.delete(taskId)
        const cancelled: TaskResult = {
          success: false,
          outputs,
          error: '任务已取消',
          stepResults,
        }
        task.result ??= cancelled
        return task.result
      }
      if (deadline !== null && Date.now() >= deadline) {
        task.status = 'failed'
        task.completedAt = Date.now()
        task.result = { success: false, outputs, error: '任务执行超时', stepResults }
        this.running.delete(taskId)
        this.emit('failed', task)
        return task.result
      }
      task.currentStepIndex = i
      const step = task.steps[i]
      if (!step) continue

      if (step.type === 'condition' && step.condition) {
        const matched = this.evaluateCondition(step.condition, outputs)
        stepResults.push({ stepId: step.id, success: true, output: matched })
        if (!matched) continue
      }

      if (step.type === 'wait') {
        const requested = Number(step.toolParams?.ms ?? 1000)
        const waitMs = Number.isFinite(requested) ? Math.max(0, requested) : 1000
        const remaining = deadline !== null ? Math.max(0, deadline - Date.now()) : MAX_WAIT_MS
        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(waitMs, MAX_WAIT_MS, remaining)),
        )
        stepResults.push({ stepId: step.id, success: true })
        continue
      }

      if (step.toolName) {
        const params = this.resolveParams(step.toolParams ?? {}, outputs)
        const result = await toolExecutor.execute(step.toolName, params, context)
        // 工具已产生副作用、但任务被取消:如实返回取消结果,不继续后续步骤
        if ((task.status as string) === 'cancelled') {
          this.running.delete(taskId)
          const cancelled: TaskResult = {
            success: false,
            outputs,
            error: '任务已取消',
            stepResults,
          }
          task.result ??= cancelled
          return task.result
        }
        stepResults.push({
          stepId: step.id,
          success: result.success,
          output: result.output,
          error: result.error,
        })
        if (!result.success) {
          task.status = 'failed'
          task.completedAt = Date.now()
          task.result = { success: false, outputs, error: result.error, stepResults }
          this.running.delete(taskId)
          this.emit('failed', task)
          return task.result
        }
        if (step.outputKey) outputs[step.outputKey] = result.output
      }
    }

    // 最后一个步骤执行期间被取消:不能在循环结束后覆写成 completed
    if ((task.status as string) === 'cancelled') {
      this.running.delete(taskId)
      const cancelled: TaskResult = { success: false, outputs, error: '任务已取消', stepResults }
      task.result ??= cancelled
      return task.result
    }
    // wait 会被夹到剩余时限,恰好跑满 timeout 也算超时(否则超时形同虚设)
    if (deadline !== null && Date.now() >= deadline) {
      task.status = 'failed'
      task.completedAt = Date.now()
      task.result = { success: false, outputs, error: '任务执行超时', stepResults }
      this.running.delete(taskId)
      this.emit('failed', task)
      return task.result
    }
    task.status = 'completed'
    task.completedAt = Date.now()
    task.result = { success: true, outputs, stepResults }
    this.running.delete(taskId)
    logger.info({ taskId, duration: task.completedAt - (task.startedAt ?? 0) }, '[Task] Completed')
    this.emit('completed', task)
    return task.result
  }

  cancel(taskId: string): boolean {
    const task = this.tasks.get(taskId)
    if (!task) return false
    task.status = 'cancelled'
    task.completedAt = Date.now()
    this.running.delete(taskId)
    this.emit('cancelled', task)
    return true
  }

  get(taskId: string): Task | undefined {
    return this.tasks.get(taskId)
  }

  list(filter?: { status?: TaskStatus; priority?: TaskPriority }): Task[] {
    let tasks = Array.from(this.tasks.values())
    if (filter?.status) tasks = tasks.filter((t) => t.status === filter.status)
    if (filter?.priority) tasks = tasks.filter((t) => t.priority === filter.priority)
    return tasks.sort((a, b) => b.createdAt - a.createdAt)
  }

  /** 任务表超过上限时按创建时间淘汰:先终态、再最老的 pending(不动 running)。 */
  private pruneTerminalTasks(): void {
    if (this.tasks.size < MAX_TRACKED_TASKS) return
    const ordered = Array.from(this.tasks.values())
      .filter((t) => t.status !== 'running')
      .sort((a, b) => a.createdAt - b.createdAt)
    const evictable = [
      ...ordered.filter((t) => t.status !== 'pending'),
      ...ordered.filter((t) => t.status === 'pending'),
    ]
    let overflow = this.tasks.size - MAX_TRACKED_TASKS + 1
    for (const task of evictable) {
      if (overflow <= 0) break
      this.tasks.delete(task.id)
      if (task.status === 'pending') {
        logger.warn({ taskId: task.id }, '[Task] 任务表达上限,淘汰最老 pending 任务')
      }
      overflow--
    }
  }

  private evaluateCondition(condition: string, context: Record<string, unknown>): boolean {
    // 2026-07-21 安全审计加固:用 safe-condition 替代 new Function 防止 RCE
    return evaluateSafeCondition(condition, context)
  }

  private resolveParams(
    params: Record<string, unknown>,
    context: Record<string, unknown>,
  ): Record<string, unknown> {
    const resolved: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string' && value.startsWith('${') && value.endsWith('}')) {
        const path = value.slice(2, -1)
        resolved[key] = path
          .split('.')
          .reduce<unknown>(
            (obj: unknown, k: string) => (obj as Record<string, unknown>)?.[k],
            context,
          )
      } else {
        resolved[key] = value
      }
    }
    return resolved
  }

  getStatus() {
    const tasks = Array.from(this.tasks.values())
    return {
      totalTasks: tasks.length,
      runningTasks: this.running.size,
      pendingTasks: tasks.filter((t) => t.status === 'pending').length,
      completedTasks: tasks.filter((t) => t.status === 'completed').length,
      failedTasks: tasks.filter((t) => t.status === 'failed').length,
    }
  }
}

let instance: TaskExecutor | null = null

export function getTaskExecutor(): TaskExecutor {
  if (!instance) instance = new TaskExecutor()
  return instance
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
