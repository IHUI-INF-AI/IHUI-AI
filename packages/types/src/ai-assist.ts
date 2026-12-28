// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 接力跨端契约(2026-12-06,O45):空态/错误态的「交给 AI」「AI 诊断」「一键修复计划」
 * 三件套的平台无关定义。web 端实现见 apps/web/src/components/ai/ai-assist.tsx(React DOM),
 * RN/小程序实现见 packages/app/src/features/ai-assist(props 注入式纯 UI)。
 *
 * 单一真相源:渠道枚举、上下文形状、计划执行器只在本文件定义一次,
 * 三端与后端 /api/ai-assist/diagnose 的受控词表以本文件为准(§22c)。
 */

export type AiAssistChannel = 'login' | 'upload' | 'payment' | 'search' | 'list' | 'generic'

/** 运行时校验与存档回读共用的渠道清单(顺序即展示顺序)。 */
export const AI_ASSIST_CHANNELS: readonly AiAssistChannel[] = [
  'login',
  'upload',
  'payment',
  'search',
  'list',
  'generic',
] as const

export interface AiAssistContext {
  channel: AiAssistChannel
  /** 业务错误码(oauth_denied / payment.failed / upload.failed …) */
  errorCode?: string
  /** 用户可见的错误原文 */
  errorText?: string
  /** ISO 时刻;缺省由组件在挂载时补当前时刻 */
  occurredAt?: string
}

export interface AiAssistDiagnosis {
  causeCode: string
  stepIds: string[]
  aiSummary: string | null
  source: 'ai' | 'rules'
  retryable: boolean
}

/**
 * 诊断卡可附带的「可确认动作」:AI 给出下一步之外,若页面有能直接执行的一步,
 * 由接入方以数据形式提供;写操作默认弹确认,只读/幂等动作可显式 confirm:false。
 */
export interface AiAssistAction {
  id: string
  label: string
  confirm?: boolean
  run: () => void | Promise<void>
}

/**
 * 跨页面动作编排(v1):一次诊断给出的「修复计划」可以串多步动作。
 * 权限边界沿用单步动作的拍板结论:只读步免确认,只要有写步就整单汇总确认一次;
 * 任一步失败立即停止,并对已执行(含失败步本身,可能部分生效)的步按逆序回滚。
 */
export interface AiAssistPlanStep {
  id: string
  label: string
  kind: 'read' | 'write'
  run: () => void | Promise<void>
  /** 写步应尽量提供;只读步可不提供。回滚失败会被如实记为 rollback-failed。 */
  rollback?: () => void | Promise<void>
}

export interface AiAssistPlan {
  id: string
  title: string
  steps: AiAssistPlanStep[]
}

export type AiAssistPlanStepState =
  'pending' | 'running' | 'done' | 'failed' | 'rolled-back' | 'rollback-failed'

export interface AiAssistPlanResult {
  planId: string
  status: 'done' | 'failed' | 'rolled-back' | 'rollback-failed'
  steps: Array<{ id: string; state: AiAssistPlanStepState }>
  failedStepId?: string
}

/** 未登录诊断上下文的存档键(web=sessionStorage / RN=AsyncStorage / Taro=storage,键统一)。 */
export const PENDING_ASSIST_KEY = 'ihui.ai-assist.pending'

/**
 * 纯执行器(不依赖 React,单测直接跑):
 * 顺序执行;失败即停;已执行步(含失败步)逆序回滚;任何回滚失败 → rollback-failed。
 */
export async function runAiAssistPlan(
  plan: AiAssistPlan,
  hooks?: { onStep?: (stepId: string, state: AiAssistPlanStepState) => void },
): Promise<AiAssistPlanResult> {
  const states = new Map<string, AiAssistPlanStepState>(
    plan.steps.map((step) => [step.id, 'pending']),
  )
  const mark = (stepId: string, state: AiAssistPlanStepState) => {
    states.set(stepId, state)
    hooks?.onStep?.(stepId, state)
  }
  const snapshot = (): Array<{ id: string; state: AiAssistPlanStepState }> =>
    plan.steps.map((step) => ({ id: step.id, state: states.get(step.id) ?? 'pending' }))

  const executed: AiAssistPlanStep[] = []
  let failedStepId: string | undefined

  for (const step of plan.steps) {
    mark(step.id, 'running')
    try {
      await step.run()
      mark(step.id, 'done')
      executed.push(step)
    } catch {
      mark(step.id, 'failed')
      failedStepId = step.id
      // 失败步可能已部分生效,一并纳入回滚(只有提供 rollback 才会真正执行)
      executed.push(step)
      break
    }
  }

  if (!failedStepId) return { planId: plan.id, status: 'done', steps: snapshot() }

  let rollbackFailed = false
  for (const step of [...executed].reverse()) {
    if (!step.rollback) continue
    try {
      await step.rollback()
      // 失败步本身保留 failed(它是失败点);其余已完成步标记为已回滚
      if (step.id !== failedStepId) mark(step.id, 'rolled-back')
    } catch {
      rollbackFailed = true
      mark(step.id, 'rollback-failed')
    }
  }

  return {
    planId: plan.id,
    status: rollbackFailed ? 'rollback-failed' : 'rolled-back',
    steps: snapshot(),
    failedStepId,
  }
}

/** 回读/存档的运行时守卫:把 unknown 收窄成合法上下文(三端共用)。 */
export function parseAiAssistContext(raw: unknown): AiAssistContext | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  if (typeof record.channel !== 'string') return null
  if (!(AI_ASSIST_CHANNELS as readonly string[]).includes(record.channel)) return null
  return {
    channel: record.channel as AiAssistChannel,
    errorCode: typeof record.errorCode === 'string' ? record.errorCode : undefined,
    errorText: typeof record.errorText === 'string' ? record.errorText : undefined,
    occurredAt: typeof record.occurredAt === 'string' ? record.occurredAt : undefined,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
