// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管前端共用的人类可读规则。
 *
 * 内部标识（e2e-xxx、ui-delete-check-xxx、UUID）只用于机器和日志，
 * 不应直接出现在用户的任务、审批或智能体列表里。
 *
 * 2026-12-15 收敛:纯判据/文案(11 项)的实现只在 `@ihui/shared` 的
 * `agent-registry/view.ts`,这里同源转出,Web 侧调用方不用改 import。
 * 本文件只保留 **Web 独有的颜色映射**(Tailwind 类名不该进共享层)与播报水位逻辑。
 */

import { TERMINAL_RUN_STATUSES } from '@ihui/shared'
import type { MasterRunView } from './master-types'

export {
  isTestDefinition,
  hasHan,
  stripInternalIds,
  readableAgentName,
  MASTER_STATUS_LABELS,
  masterStatusLabel,
  masterStageText,
  MASTER_ROLE_LABELS,
  masterRoleLabel,
  MASTER_LAST_RUN_LABELS,
  masterLastRunLabel,
  masterAgentSlug,
} from '@ihui/shared'

/**
 * 运行状态 → Web 色档(唯一映射)。
 *
 * 文案与状态集在共享层;这里只认 master-* 这几个 Web 独有颜色令牌,
 * 未登记状态由 `masterStatusStyle` 走中性档。
 */
export const MASTER_STATUS_STYLES: Record<string, string> = {
  queued: 'bg-master-soft text-master-ink-muted',
  running: 'bg-master-gold-soft text-master-gold',
  paused: 'bg-master-soft text-master-ink-muted',
  blocked: 'bg-master-red-soft text-master-red',
  succeeded: 'bg-master-green-soft text-master-green',
  failed: 'bg-master-red-soft text-master-red',
  canceled: 'bg-master-soft text-master-ink-faint',
  timeout: 'bg-master-soft text-master-ink-muted',
}

/** 状态色档；未登记的状态走中性档。 */
export function masterStatusStyle(status?: string | null): string {
  return MASTER_STATUS_STYLES[status ?? ''] ?? 'bg-master-soft text-master-ink-muted'
}

/**
 * 播报水位判据(2026-12-09 立,从 MasterNudge 抽出)。
 * 会话消息条与全局轻通知共用同一套「哪些任务算新完成」的判定,各写一份必然漂移。
 * 存储由调用方注入(通常是 window.localStorage),本层不碰全局,便于测试。
 */
export interface ReportWatermarkStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** 读水位:首访/坏值 → 写入当前时刻并返回 null(本轮不播报,避免进页面刷屏)。 */
export function readReportWatermark(storage: ReportWatermarkStorage, key: string): number | null {
  const nowIso = new Date().toISOString()
  let stored: string | null = null
  try {
    stored = storage.getItem(key)
  } catch {
    return null
  }
  if (!stored) {
    try {
      storage.setItem(key, nowIso)
    } catch {
      /* 隐私模式:写不进去就退化成每轮不播 */
    }
    return null
  }
  const since = Date.parse(stored)
  if (!Number.isFinite(since)) {
    try {
      storage.setItem(key, nowIso)
    } catch {
      /* 同上 */
    }
    return null
  }
  return since
}

/** 水位之后到达终态的顶层运行,新到旧排;子运行不单独播报。 */
export function pickFinishedRunsSince(
  runs: readonly MasterRunView[],
  sinceMs: number,
): MasterRunView[] {
  const terminal: ReadonlySet<string> = new Set(TERMINAL_RUN_STATUSES)
  return runs
    .filter((run) => !run.parentRunId && terminal.has(run.status) && run.endedAt)
    .filter((run) => {
      const at = Date.parse(run.endedAt ?? '')
      return Number.isFinite(at) && at > sinceMs
    })
    .sort((a, b) => Date.parse(b.endedAt ?? '') - Date.parse(a.endedAt ?? ''))
}

/** 水位推进到最近一次播报的 endedAt。 */
export function advanceReportWatermark(
  storage: ReportWatermarkStorage,
  key: string,
  endedAt: string,
): void {
  try {
    storage.setItem(key, endedAt)
  } catch {
    /* 隐私模式:下一轮可能重播,可接受 */
  }
}

/**
 * 等待时长 → 人话(2026-12-15)。
 *
 * 派活走同步等待，一两分钟很常见；只写「正在把这件事交给子智能体去做，可能要几分钟…」
 * 不动的界面会被当成卡死。这里只负责把秒数说清楚，计时由调用方按 5 秒一拍刷新。
 * 负值/NaN 返回空串，调用方据此不拼括号。
 */
export function formatMasterWait(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return ''
  const total = Math.floor(seconds)
  if (total < 60) return `${total} 秒`
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return rest === 0 ? `${minutes} 分` : `${minutes} 分 ${rest} 秒`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
