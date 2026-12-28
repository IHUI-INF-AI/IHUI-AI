// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 自定义自动化定时配置输入（Web / RN 共用，2026-12-26）。
 *
 * 两端手工创建/编辑 schedule 工作流都从这里校验并生成 triggerConfig，
 * 避免界面各写一套分钟数校验收敛到单一来源；后端解析仍以
 * apps/api/src/services/workflow-schedule.ts 为准。
 */
export const WORKFLOW_SCHEDULE_INTERVAL_MIN = 1
export const WORKFLOW_SCHEDULE_INTERVAL_MAX = 43_200

const REPLACED_RULE_KEYS = [
  'everyMinutes',
  'minutes',
  'cron',
  'expression',
  'hour',
  'minute',
  'time',
  'dayOfWeek',
  'day_of_week',
  'at',
  'runAt',
  'run_at',
] as const

const RULE_KEYS = ['intervalMinutes', ...REPLACED_RULE_KEYS] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export type WorkflowScheduleIntervalParse =
  { ok: true; minutes: number } | { ok: false; reason: 'empty' | 'invalid' }

/** 解析界面输入的分钟数：只接受 1–43200 的整数。 */
export function parseWorkflowScheduleInterval(
  raw: string | number | null | undefined,
): WorkflowScheduleIntervalParse {
  const text = raw === null || raw === undefined ? '' : String(raw).trim()
  if (!text) return { ok: false, reason: 'empty' }
  if (!/^\d+$/.test(text)) return { ok: false, reason: 'invalid' }
  const minutes = Number(text)
  if (
    !Number.isSafeInteger(minutes) ||
    minutes < WORKFLOW_SCHEDULE_INTERVAL_MIN ||
    minutes > WORKFLOW_SCHEDULE_INTERVAL_MAX
  ) {
    return { ok: false, reason: 'invalid' }
  }
  return { ok: true, minutes }
}

/** 从已有定时配置中提取固定间隔分钟数文本；非间隔配置返回空字符串。 */
export function workflowScheduleIntervalText(config: unknown): string {
  if (!isRecord(config)) return ''
  for (const key of ['intervalMinutes', 'everyMinutes', 'minutes'] as const) {
    const parsed = parseWorkflowScheduleInterval(
      typeof config[key] === 'number' || typeof config[key] === 'string'
        ? (config[key] as string | number)
        : undefined,
    )
    if (parsed.ok) return String(parsed.minutes)
  }
  return ''
}

/** 判断已有配置里是否存在可用的定时规则（用于编辑时允许留空保留高级配置）。 */
export function hasWorkflowScheduleRule(config: unknown): boolean {
  if (!isRecord(config)) return false
  return RULE_KEYS.some((key) => {
    const value = config[key]
    return value !== undefined && value !== null && value !== ''
  })
}

/** 生成固定间隔触发配置：替换原定时规则，同时保留 context / timeout 等附加字段。 */
export function buildWorkflowIntervalTriggerConfig(
  existing: unknown,
  minutes: number,
): Record<string, unknown> {
  const base: Record<string, unknown> = isRecord(existing) ? { ...existing } : {}
  for (const key of REPLACED_RULE_KEYS) delete base[key]
  base.intervalMinutes = minutes
  return base
}
