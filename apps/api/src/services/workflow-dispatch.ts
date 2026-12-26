// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 工作流实例派发器（手动触发与定时触发共用唯一入口）。
 *
 * 负责把工作流定义展开为实例与可执行任务：解析超时、条件分支、延迟、循环与并行子步骤，
 * 并在没有可执行任务时直接收口为 completed。任务本身由 workflow-runner-worker 后台执行。
 */
import type { Workflow, WorkflowInstance, WorkflowTask } from '@ihui/database'
import {
  createInstance,
  createTasks,
  createLog,
  findInstanceById,
  updateInstanceStatus,
  type CreateTaskInput,
} from '../db/workflow-queries.js'

export const WORKFLOW_STEP_TYPES = [
  'echo',
  'skill',
  'llm',
  'condition',
  'delay',
  'loop',
  'parallel',
  'tool',
  'action',
] as const

export const EXECUTABLE_STEP_TYPES = ['echo', 'skill', 'llm', 'tool', 'action'] as const

/** 条件求值（简化版）：支持 "true" / "false" / "field==value"，其余字符串按真值判断。 */
export function evaluateCondition(condition: string, context: unknown): boolean {
  if (condition === 'true') return true
  if (condition === 'false') return false
  const match = condition.match(/^(\w+)\s*==\s*(.+)$/)
  if (match && context && typeof context === 'object') {
    const ctx = context as Record<string, unknown>
    const field = match[1] as string
    const value = match[2] as string
    return String(ctx[field]) === value.trim().replace(/^['"]|['"]$/g, '')
  }
  return Boolean(condition)
}

/** 任务输入：skill 需要保留技能标识，其余步骤原样带 input/config。 */
export function taskInputOf(step: Record<string, unknown>, type: string): unknown {
  const base = step.input ?? step.config
  if (type === 'skill') {
    return {
      skill: typeof step.skill === 'string' ? step.skill : '',
      input: base ?? '',
    }
  }
  return base
}

export interface DispatchWorkflowOptions {
  projectId?: string
  context?: unknown
  /** manual = 用户/总管手动触发；schedule = 定时调度自动触发。 */
  trigger?: 'manual' | 'schedule'
}

export interface DispatchWorkflowResult {
  instance: WorkflowInstance
  tasks: WorkflowTask[]
}

export async function dispatchWorkflowInstance(
  workflow: Workflow,
  options: DispatchWorkflowOptions = {},
): Promise<DispatchWorkflowResult> {
  const triggerSource = options.trigger ?? 'manual'
  const triggerConfig = (workflow.triggerConfig ?? {}) as Record<string, unknown>
  const suppliedContext =
    options.context && typeof options.context === 'object' && !Array.isArray(options.context)
      ? (options.context as Record<string, unknown>)
      : {}
  const triggerContext: Record<string, unknown> = {
    ...suppliedContext,
    triggerSource,
  }
  const instanceContext: Record<string, unknown> = { ...triggerContext }
  const timeoutMs =
    typeof triggerConfig.timeout === 'number' && triggerConfig.timeout > 0
      ? triggerConfig.timeout
      : null
  if (timeoutMs !== null) {
    instanceContext.timeout = timeoutMs
  }

  // 创建实例（初始 pending）
  const instance = await createInstance({
    workflowId: workflow.id,
    projectId: options.projectId,
    context: instanceContext,
  })

  // 配置了超时则进入 running 并记录开始时间，供超时检查端点判断
  if (timeoutMs !== null) {
    await updateInstanceStatus(instance.id, 'running', { startedAt: new Date() })
  }

  // 触发后按步骤定义派发任务（condition/delay/action/loop）
  const steps = Array.isArray(workflow.steps) ? (workflow.steps as unknown[]) : []
  const taskInputs: CreateTaskInput[] = []
  let stepIdx = 0

  for (const raw of steps) {
    const step = (raw ?? {}) as Record<string, unknown>
    const type =
      typeof step.type === 'string' &&
      (WORKFLOW_STEP_TYPES as readonly string[]).includes(step.type)
        ? step.type
        : 'echo'

    const stepName =
      typeof step.name === 'string' && step.name.length > 0 ? step.name : `step-${stepIdx + 1}`

    // echo / skill / llm / tool / action 均创建可执行任务
    if ((EXECUTABLE_STEP_TYPES as readonly string[]).includes(type)) {
      taskInputs.push({
        instanceId: instance.id,
        stepIndex: stepIdx++,
        name: stepName,
        type,
        input: taskInputOf(step, type),
      })
    } else if (type === 'condition') {
      const conditionStr = typeof step.condition === 'string' ? step.condition : ''
      const condResult = evaluateCondition(conditionStr, triggerContext)
      await createLog({
        instanceId: instance.id,
        level: 'info',
        message: `条件 ${conditionStr} = ${condResult}`,
      })
      const branchSteps = condResult ? step.thenSteps : step.elseSteps
      if (Array.isArray(branchSteps)) {
        for (const bs of branchSteps) {
          const b = (bs ?? {}) as Record<string, unknown>
          const bName =
            typeof b.name === 'string' && b.name.length > 0 ? b.name : `action-${stepIdx + 1}`
          const rawBType = typeof b.type === 'string' ? b.type : ''
          const bType = (EXECUTABLE_STEP_TYPES as readonly string[]).includes(rawBType)
            ? rawBType
            : 'action'
          taskInputs.push({
            instanceId: instance.id,
            stepIndex: stepIdx++,
            name: bName,
            type: bType,
            input: taskInputOf(b, bType),
          })
        }
      }
    } else if (type === 'delay') {
      const duration = typeof step.duration === 'number' ? step.duration : 0
      await createLog({
        instanceId: instance.id,
        level: 'info',
        message: `延迟 ${duration}ms`,
      })
    } else if (type === 'loop') {
      const count = typeof step.count === 'number' ? step.count : 0
      for (let i = 0; i < count; i++) {
        taskInputs.push({
          instanceId: instance.id,
          stepIndex: stepIdx++,
          name: `${stepName}[${i}]`,
          type: 'loop',
          input: taskInputOf(step, type),
        })
      }
    } else if (type === 'parallel' && Array.isArray(step.steps)) {
      let parallelCount = 0
      for (const subRaw of step.steps) {
        const subStep = (subRaw ?? {}) as Record<string, unknown>
        const subType =
          typeof subStep.type === 'string' &&
          (WORKFLOW_STEP_TYPES as readonly string[]).includes(subStep.type)
            ? subStep.type
            : 'echo'
        const subName =
          typeof subStep.name === 'string' && subStep.name.length > 0
            ? subStep.name
            : `parallel-${stepIdx + 1}`
        taskInputs.push({
          instanceId: instance.id,
          stepIndex: stepIdx++,
          name: subName,
          type: subType,
          input: taskInputOf(subStep, subType),
        })
        parallelCount++
      }
      await createLog({
        instanceId: instance.id,
        level: 'info',
        message: `并行执行 ${parallelCount} 个任务`,
      })
    }
  }

  const tasks = await createTasks(taskInputs)

  await createLog({
    instanceId: instance.id,
    level: 'info',
    message:
      triggerSource === 'schedule'
        ? `工作流 "${workflow.name}" 已按计划自动触发，共 ${tasks.length} 个任务`
        : `工作流 "${workflow.name}" 已被手动触发，共 ${tasks.length} 个任务`,
    data: { workflowId: workflow.id, taskCount: tasks.length, triggerSource },
  })

  // 只有条件/延迟等未派生出可执行任务的实例直接收口，避免永久停在 pending。
  if (tasks.length === 0) {
    await updateInstanceStatus(instance.id, 'completed', {
      startedAt: instance.startedAt ?? new Date(),
      completedAt: new Date(),
      error: null,
    })
    await createLog({
      instanceId: instance.id,
      level: 'info',
      message: '工作流没有需要后台执行的步骤，已直接完成',
    })
  }

  // 重新查询以反映 running/completed 状态变更。实例 id 来自本函数刚创建的对象。
  const finalInstance = await findInstanceById(instance.id)
  return { instance: finalInstance ?? instance, tasks }
}
