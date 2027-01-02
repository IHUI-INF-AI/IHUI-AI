// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 运行控制面公共小层（2026-12-16 抽出）：
 * 原先只有 MasterRunControlPanel 会调 `/api/master/runs/{id}/pause|resume|talk|stop`，
 * 现在动态栏「正在跑」条目也要就地暂停/停止 —— 两处共用同一套请求与结果翻译，禁止各抄一份。
 */
'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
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
type RunControlT = (key: string, values?: Record<string, string | number>) => string

export function describeRunControlResult(result: RunControlResult, t: RunControlT): string {
  const outcome = String(result.outcome ?? result.runStatus ?? '')
  const outcomeKey: Record<string, string> = {
    paused: 'outcomePaused',
    already_paused: 'outcomeAlreadyPaused',
    resumed: 'outcomeResumed',
    stopped: 'outcomeStopped',
    stopped_hard: 'outcomeStoppedHard',
    steered: 'outcomeSteered',
    paused_requested: 'outcomePausedRequested',
    already_terminal: 'outcomeAlreadyTerminal',
    not_running: 'outcomeNotRunning',
    unknown_session: 'outcomeUnknownSession',
    forbidden: 'outcomeForbidden',
    checkpoint_unavailable: 'outcomeCheckpointUnavailable',
    no_checkpoint: 'outcomeNoCheckpoint',
    not_paused: 'outcomeNotPaused',
    owner_unverifiable: 'outcomeOwnerUnverifiable',
    needs_confirmation: 'outcomeNeedsConfirmation',
    resume_failed: 'outcomeResumeFailed',
  }
  const key = outcomeKey[outcome]
  return (key ? t(key) : '') || result.detail || t('outcomeDefault')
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
 * 控制面失败结论码 → 人话（2026-12-19）。
 * 原先失败只把 `AGENT_RUN_PAUSE_UNSUPPORTED: 团队协作（team）与分段递归（recursive）…`
 * 这种「大写码 + 英文模式名」原样丢给用户；这里把常见结论码翻成一句能看懂的话，
 * 运维面板仍可把原始码附在括号里排查。没登记的码退到后端 detail 原文。
 */
const ERROR_KEYS: Record<string, string> = {
  AGENT_RUN_PAUSE_UNSUPPORTED: 'errorPauseUnsupported',
  AGENT_RUN_ALREADY_TERMINAL: 'errorAlreadyTerminal',
  AGENT_RUN_NOT_PAUSED: 'errorNotPaused',
  AGENT_RUN_NOT_FOUND: 'errorNotFound',
  AGENT_RUN_SESSION_MISSING: 'errorSessionMissing',
  AGENT_RUN_ID_REQUIRED: 'errorIdRequired',
  AGENT_MESSAGE_REQUIRED: 'errorMessageRequired',
  AGENT_RUN_NOT_RETRYABLE: 'errorNotRetryable',
  AGENT_RETRY_SNAPSHOT_MISSING: 'errorRetrySnapshotMissing',
  AGENT_REASSIGN_UNSUPPORTED: 'errorReassignUnsupported',
  AGENT_DEFINITION_NOT_FOUND: 'errorDefinitionNotFound',
}

export function describeRunControlError(
  error: unknown,
  t: RunControlT,
): { code: string; text: string } {
  const raw = toFriendlyOr(error, t('requestFailed'))
  const matched = /^([A-Z][A-Z0-9_]+):\s*([\s\S]*)$/.exec(raw)
  const code = matched?.[1] ?? ''
  const detail = (matched?.[2] ?? raw).trim()
  const key = code ? ERROR_KEYS[code] : undefined
  const text = (key ? t(key) : '') || detail || t('requestFailed')
  return { code, text }
}

/**
 * 调显式控制面：`/api/master/runs/{runId}/{action}`。
 * 失败统一抛 `错误码: 原因`，由调用方决定怎么展示（运维面板原样显示，动态栏翻成提示）。
 */
export async function controlMasterRun(
  runId: string,
  action: RunControlAction,
  body: Record<string, unknown> | undefined,
  t: RunControlT,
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
    const text = (payload.success ? undefined : payload.error) || t('requestFailed')
    throw new Error(`${code}: ${text}`)
  }
  return payload.data
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 原样重试 / 换人重跑失败运行：与 pause/resume 同一条控制面，失败仍抛 `错误码: 原因`。 */
export async function retryMasterRun(
  runId: string,
  reassignTo?: string,
): Promise<RunControlResult> {
  const target = (reassignTo ?? '').trim()
  const payload = await fetchApi<RunControlResult>(
    `/api/master/runs/${encodeURIComponent(runId)}/retry`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: target ? JSON.stringify({ reassignTo: target }) : undefined,
    },
  )
  if (!payload.success || !payload.data) {
    const code = (payload.success ? undefined : payload.errorCode) || 'RETRY_FAILED'
    const text = (payload.success ? undefined : payload.error) || 'RETRY_FAILED'
    throw new Error(`${code}: ${text}`)
  }
  return payload.data
}
