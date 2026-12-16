// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 运行控制面公共小层（2026-12-16 抽出）：
 * 原先只有 MasterRunControlPanel 会调 `/api/master/runs/{id}/pause|resume|talk|stop`，
 * 现在动态栏「正在跑」条目也要就地暂停/停止 —— 两处共用同一套请求与结果翻译，禁止各抄一份。
 */
'use client'

import { fetchApi } from '@ihui/api-client'

export interface RunControlResult {
  outcome?: string
  runStatus?: string
  checkpointId?: string | null
  detail?: string | null
  [key: string]: unknown
}

export type RunControlAction = 'pause' | 'resume' | 'stop' | 'talk'

/** 结果码 → 人话。没登记的码原样退到后端 detail，再不行说「操作已经生效了」。 */
export function describeRunControlResult(result: RunControlResult): string {
  const outcome = String(result.outcome ?? result.runStatus ?? '')
  const outcomeText: Record<string, string> = {
    paused: '已暂停，它会停在下一个检查点。',
    already_paused: '它本来就是暂停着的。',
    resumed: '已经继续跑起来了。',
    stopped: '已经停下。',
    stopped_hard: '已经强制停下。',
    steered: '话已经带到了，下一轮它会看到。',
    paused_requested: '暂停请求已收到，会在下一个检查点停下。',
    already_terminal: '这条任务已经结束，不能再操作。',
    not_running: '它现在没在跑。',
    unknown_session: '没找到这条任务。',
    forbidden: '这条任务不归你管。',
    checkpoint_unavailable: '暂停收到了，但恢复点没保住，需要人工看一下。',
    no_checkpoint: '没有可恢复的暂停点。',
    not_paused: '它现在不在暂停状态。',
    owner_unverifiable: '归属判不清，先人工确认。',
    needs_confirmation: '上一轮有副作用，需要确认后才能继续。',
    resume_failed: '继续失败了，稍后再试。',
  }
  return outcomeText[outcome] || result.detail || '操作已经生效。'
}

/** 哪些结果码算「确实达成」，给 toast 分成功/失败两档用。 */
const POSITIVE_OUTCOMES = new Set([
  'paused',
  'already_paused',
  'paused_requested',
  'resumed',
  'stopped',
  'stopped_hard',
  'steered',
])

export function isPositiveRunOutcome(result: RunControlResult): boolean {
  return POSITIVE_OUTCOMES.has(String(result.outcome ?? ''))
}

/**
 * 调显式控制面：`/api/master/runs/{runId}/{action}`。
 * 失败统一抛 `错误码: 原因`，由调用方决定怎么展示（运维面板原样显示，动态栏翻成提示）。
 */
export async function controlMasterRun(
  runId: string,
  action: RunControlAction,
  body?: Record<string, unknown>,
): Promise<RunControlResult> {
  const payload = await fetchApi<RunControlResult>(
    `/api/master/runs/${encodeURIComponent(runId)}/${action}`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    },
  )
  if (!payload.success || !payload.data) {
    const code = (payload.success ? undefined : payload.errorCode) || 'CONTROL_FAILED'
    const text = (payload.success ? undefined : payload.error) || '控制请求失败'
    throw new Error(`${code}: ${text}`)
  }
  return payload.data
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
