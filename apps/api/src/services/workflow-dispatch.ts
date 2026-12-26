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

/** 单次触发最多展开的任务数，避免误配超大循环把实例队列打爆。 */
const MAX_EXPANDED_TASKS = 200

interface ExpandState {
  instanceId: string
  triggerContext: Record<string, unknown>
  taskInputs: CreateTaskInput[]
  nextStep: number
  truncated: boolean
}

interface ExpandOptions {
  depth: number
  prefix?: string
  /** 顶层未知类型按 echo 兜底；条件分支/循环内部按 action 兜底（与历史行为一致）。 */
  fallbackType: 'echo' | 'action'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function subStepsOf(step: Record<string, unknown>): unknown[] {
  if (Array.isArray(step.steps)) return step.steps
  if (Array.isArray(step.subSteps)) return step.subSteps
  return []
}

/**
 * 递归展开步骤列表为可执行任务。
 * - echo/skill/llm/tool/action：生成真实任务；
 * - condition：按触发上下文求值后展开命中的分支（支持再嵌套条件/循环/并行）；
 * - loop：按次数展开 steps 内的子步骤，满足 `name[i]-子步骤名` 命名；
 * - parallel：展开 steps 内的子步骤（复合节点同样递归展开）；
 * - delay/trigger：仅记录日志，不生成会卡住的任务。
 */
async function expandStepList(
  steps: unknown[],
  state: ExpandState,
  options: ExpandOptions,
): Promise<void> {
  if (options.depth > 8) {
    await createLog({
      instanceId: state.instanceId,
      level: 'warn',
      message: `步骤嵌套超过 8 层，已忽略更深层子步骤`,
    })
    return
  }
  for (const raw of steps) {
    if (state.taskInputs.length >= MAX_EXPANDED_TASKS) {
      state.truncated = true
      return
    }
    const step = isRecord(raw) ? raw : {}
    const rawType = typeof step.type === 'string' ? step.type : ''
    const type = (WORKFLOW_STEP_TYPES as readonly string[]).includes(rawType)
      ? rawType
      : options.fallbackType
    const baseName =
      typeof step.name === 'string' && step.name.trim().length > 0
        ? step.name.trim()
        : options.fallbackType === 'echo'
          ? `step-${state.nextStep + 1}`
          : `action-${state.nextStep + 1}`
    const stepName = options.prefix ? `${options.prefix}-${baseName}` : baseName

    if ((EXECUTABLE_STEP_TYPES as readonly string[]).includes(type)) {
      state.taskInputs.push({
        instanceId: state.instanceId,
        stepIndex: state.nextStep++,
        name: stepName,
        type,
        input: taskInputOf(step, type),
      })
      continue
    }

    if (type === 'condition') {
      const conditionStr = typeof step.condition === 'string' ? step.condition : ''
      const condResult = evaluateCondition(conditionStr, state.triggerContext)
      await createLog({
        instanceId: state.instanceId,
        level: 'info',
        message: `条件 ${conditionStr} = ${condResult}`,
      })
      const branchSteps = condResult ? step.thenSteps : step.elseSteps
      if (Array.isArray(branchSteps)) {
        await expandStepList(branchSteps, state, {
          depth: options.depth + 1,
          prefix: options.prefix,
          fallbackType: 'action',
        })
      }
      continue
    }

    if (type === 'delay') {
      const duration = typeof step.duration === 'number' ? step.duration : 0
      await createLog({
        instanceId: state.instanceId,
        level: 'info',
        message: `延迟 ${duration}ms`,
      })
      continue
    }

    if (type === 'loop') {
      const rawCount = typeof step.count === 'number' ? step.count : 0
      const count = Math.max(0, Math.trunc(rawCount))
      const children = subStepsOf(step)
      await createLog({
        instanceId: state.instanceId,
        level: 'info',
        message:
          children.length > 0
            ? `循环 ${stepName} 执行 ${count} 次，每次 ${children.length} 个子步骤`
            : `循环 ${stepName} 未配置子步骤，跳过 ${count} 次迭代`,
      })
      if (children.length === 0) continue
      for (let i = 0; i < count; i++) {
        await expandStepList(children, state, {
          depth: options.depth + 1,
          prefix: `${stepName}[${i}]`,
          fallbackType: 'action',
        })
        if (state.truncated) return
      }
      continue
    }

    if (type === 'parallel') {
      const children = subStepsOf(step)
      await createLog({
        instanceId: state.instanceId,
        level: 'info',
        message: `并行执行 ${children.length} 个任务`,
      })
      if (children.length > 0) {
        await expandStepList(children, state, {
          depth: options.depth + 1,
          prefix: options.prefix,
          fallbackType: 'echo',
        })
      }
    }
  }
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

  // 触发后按步骤定义递归展开任务；条件分支/循环/并行里的可执行子步骤都落成真实任务，
  // 避免再把 loop/condition/delay 这类复合节点当成可执行任务写入队列导致永久 pending。
  const steps = Array.isArray(workflow.steps) ? (workflow.steps as unknown[]) : []
  const state: ExpandState = {
    instanceId: instance.id,
    triggerContext,
    taskInputs: [],
    nextStep: 0,
    truncated: false,
  }
  await expandStepList(steps, state, { depth: 0, fallbackType: 'echo' })
  if (state.truncated) {
    await createLog({
      instanceId: instance.id,
      level: 'warn',
      message: `步骤展开数量超过上限 ${MAX_EXPANDED_TASKS}，多余步骤已忽略`,
    })
  }
  const taskInputs = state.taskInputs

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
