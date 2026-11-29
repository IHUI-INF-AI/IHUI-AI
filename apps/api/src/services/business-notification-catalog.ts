// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 业务通知事件目录（2026-11-29 立）。
 *
 * 这里是"哪些事件必须让手机知道"的唯一清单；调用点只从本文件取 type / 标题 / 深链，
 * 不在路由里另写一套文案与 key。新增业务事件时先登记 EVENT_CATALOG，再接调用点。
 *
 * 统一约束：
 * - notificationType 用既有通知中心可过滤的 'system'（AI 任务/提问都落在"通知"页）；
 *   业务语义放 data.kind，客户端点击按 kind 跳转，不靠 title 猜。
 * - idempotencyKey 必须含业务主键 + 状态/attempt，保证"完成/失败/审批"各一次、
 *   重试代数不互相吞掉。
 * - data.conversationId / messageId / taskId 是移动端深链的稳定坐标。
 */

export const BUSINESS_NOTIFICATION_KINDS = {
  AI_TASK: 'ai_task',
  AI_QUESTION: 'ai_question',
  TASK_DISPATCH: 'task_dispatch',
  TASK_RESULT: 'task_result',
  TASK_APPROVAL: 'task_approval',
  SUBAGENT_TASK: 'subagent_task',
  AUTOMATION: 'automation',
  SYSTEM: 'system',
} as const

export type BusinessNotificationKind =
  (typeof BUSINESS_NOTIFICATION_KINDS)[keyof typeof BUSINESS_NOTIFICATION_KINDS]

export type DeviceTaskEvent = 'completed' | 'failed' | 'approval'
export type DispatchTaskEvent = 'assigned' | 'completed' | 'failed' | 'approval'
export type SubagentTaskEvent = 'completed' | 'failed'

export const EVENT_CATALOG = [
  { kind: 'ai_task', event: 'completed', title: 'AI 任务已完成' },
  { kind: 'ai_task', event: 'failed', title: 'AI 任务执行失败' },
  { kind: 'ai_task', event: 'approval', title: 'AI 任务等待你审批' },
  { kind: 'ai_question', event: 'asked', title: 'AI 需要你的回答' },
  { kind: 'task_dispatch', event: 'assigned', title: '新任务待处理' },
  { kind: 'task_dispatch', event: 'completed', title: '任务已完成' },
  { kind: 'task_dispatch', event: 'failed', title: '任务执行失败' },
  { kind: 'task_dispatch', event: 'approval', title: '任务等待你审批' },
  { kind: 'subagent_task', event: 'completed', title: '子任务已完成' },
  { kind: 'subagent_task', event: 'failed', title: '子任务执行失败' },
  { kind: 'automation', event: 'terminal', title: '自动化任务有新结果' },
  { kind: 'system', event: 'notice', title: '系统通知' },
] as const

const WEB_BASE = 'https://www.aizhs.top'

/** 截断用户/模型文本，避免一条系统通知被几万字撑爆。 */
export function clipText(raw: unknown, max = 120): string {
  if (typeof raw !== 'string') return ''
  const oneLine = raw.replace(/\s+/g, ' ').trim()
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine
}

function goalName(payload: unknown, fallback = 'AI 任务'): string {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return fallback
  const prompt = clipText((payload as { prompt?: unknown }).prompt, 60)
  return prompt || fallback
}

function chatUrl(conversationId?: string | null, messageId?: string | null): string | undefined {
  if (!conversationId) return undefined
  const params = new URLSearchParams({ conversationId })
  if (messageId) params.set('messageId', messageId)
  return `${WEB_BASE}/chat?${params.toString()}`
}

export interface DeviceTaskNotificationPayload {
  taskId: string
  attempt?: number | null
  conversationId?: string | null
  messageId?: string | null
  deviceId?: string | null
  deviceName?: string | null
  taskPayload?: unknown
  error?: string | null
  cancelled?: boolean
}

export function buildDeviceTaskNotification(
  event: DeviceTaskEvent,
  input: DeviceTaskNotificationPayload,
): {
  type: 'system'
  title: string
  content: string
  data: Record<string, unknown>
  idempotencyKey: string
} {
  const name = goalName(input.taskPayload)
  const baseData = {
    kind: BUSINESS_NOTIFICATION_KINDS.AI_TASK,
    event,
    taskId: input.taskId,
    ...(input.conversationId ? { conversationId: input.conversationId } : {}),
    ...(input.messageId ? { messageId: input.messageId } : {}),
    ...(input.deviceId ? { deviceId: input.deviceId } : {}),
    ...(input.deviceName ? { deviceName: input.deviceName } : {}),
    clickUrl: chatUrl(input.conversationId, input.messageId),
  }
  const attemptKey = `${input.taskId}:${input.attempt ?? 1}:${event}`
  if (event === 'completed') {
    return {
      type: 'system',
      title: 'AI 任务已完成',
      content: `${name} 已完成${input.deviceName ? `（${input.deviceName}）` : ''}，点开查看结果。`,
      data: baseData,
      idempotencyKey: `device-task:${attemptKey}`,
    }
  }
  if (event === 'approval') {
    return {
      type: 'system',
      title: 'AI 任务等待你审批',
      content: `${name} 已生成方案，批准后才会继续执行。`,
      data: baseData,
      idempotencyKey: `device-task:${attemptKey}`,
    }
  }
  const cancelled = input.cancelled === true
  const reason = clipText(input.error, 100)
  return {
    type: 'system',
    title: cancelled ? 'AI 任务已取消' : 'AI 任务执行失败',
    content: cancelled
      ? `${name} 已取消。`
      : `${name} 执行失败${reason ? `：${reason}` : ''}，点开查看原因。`,
    data: { ...baseData, cancelled },
    idempotencyKey: `device-task:${attemptKey}`,
  }
}

export interface AiQuestionNotificationPayload {
  conversationId: string
  questionId: string
  prompt: string
}

export function buildAiQuestionNotification(input: AiQuestionNotificationPayload): {
  type: 'system'
  title: string
  content: string
  data: Record<string, unknown>
  idempotencyKey: string
} {
  return {
    type: 'system',
    title: 'AI 需要你的回答',
    content: `${clipText(input.prompt, 100) || 'AI 正在等待你的回答。'}`,
    data: {
      kind: BUSINESS_NOTIFICATION_KINDS.AI_QUESTION,
      event: 'asked',
      conversationId: input.conversationId,
      questionId: input.questionId,
      clickUrl: chatUrl(input.conversationId),
    },
    idempotencyKey: `ai-question:${input.conversationId}:${input.questionId}`,
  }
}

export interface DispatchTaskNotificationPayload {
  taskId: string
  conversationId?: string | null
  title?: string | null
  error?: string | null
  cancelled?: boolean
}

export function buildDispatchTaskNotification(
  event: DispatchTaskEvent,
  input: DispatchTaskNotificationPayload,
): {
  type: 'system'
  title: string
  content: string
  data: Record<string, unknown>
  idempotencyKey: string
} {
  const name = clipText(input.title, 60) || '任务'
  const data = {
    kind: BUSINESS_NOTIFICATION_KINDS.TASK_DISPATCH,
    event,
    taskId: input.taskId,
    ...(input.conversationId ? { conversationId: input.conversationId } : {}),
    ...(input.conversationId ? { clickUrl: chatUrl(input.conversationId) } : {}),
  }
  const title =
    event === 'assigned'
      ? '新任务待处理'
      : event === 'approval'
        ? '任务等待你审批'
        : event === 'completed'
          ? '任务已完成'
          : input.cancelled === true
            ? '任务已取消'
            : '任务执行失败'
  const content =
    event === 'assigned'
      ? `${name} 已派发，等待处理。`
      : event === 'approval'
        ? `${name} 等待你确认后继续。`
        : event === 'completed'
          ? `${name} 已完成。`
          : input.cancelled === true
            ? `${name} 已取消。`
            : `${name} 执行失败${input.error ? `：${clipText(input.error, 100)}` : ''}。`
  return {
    type: 'system',
    title,
    content,
    data,
    idempotencyKey: `dispatch-task:${input.taskId}:${event}`,
  }
}

export interface SubagentTaskNotificationPayload {
  taskId: string
  name?: string | null
  conversationId?: string | null
  error?: string | null
}

export function buildSubagentTaskNotification(
  event: SubagentTaskEvent,
  input: SubagentTaskNotificationPayload,
): {
  type: 'system'
  title: string
  content: string
  data: Record<string, unknown>
  idempotencyKey: string
} {
  const name = clipText(input.name, 60) || '子任务'
  return {
    type: 'system',
    title: event === 'completed' ? '子任务已完成' : '子任务执行失败',
    content:
      event === 'completed'
        ? `${name} 已完成。`
        : `${name} 执行失败${input.error ? `：${clipText(input.error, 100)}` : ''}。`,
    data: {
      kind: BUSINESS_NOTIFICATION_KINDS.SUBAGENT_TASK,
      event,
      taskId: input.taskId,
      ...(input.conversationId ? { conversationId: input.conversationId } : {}),
      ...(input.conversationId ? { clickUrl: chatUrl(input.conversationId) } : {}),
    },
    idempotencyKey: `subagent-task:${input.taskId}:${event}`,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
