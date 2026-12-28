// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 后端 `/definitions/:id/runs` 的形状（只取履历抽屉用得到的字段）。 */
export interface DefinitionRun {
  id: string
  status: string
  goal: string
  startedAt: string | null
  endedAt: string | null
  errorMessage: string | null
  createdAt: string
  /** 这一次落下了几件产物（文件/链接）。0 件时不显示 —— 有些任务本来就是只回话。 */
  artifactCount?: number
}

/** 结论 → 词条键 + 颜色。没登记的结论原样显示，不吞掉信息。 */
export const BRIEF_STATUS_KEYS: Record<string, { key: string; tone: string }> = {
  succeeded: { key: 'statusSucceeded', tone: 'text-master-green' },
  failed: { key: 'statusFailed', tone: 'text-master-red' },
  timeout: { key: 'statusTimeout', tone: 'text-master-red' },
  // 后端落库用的是单 l 的 `canceled`（见 agent-registry-runs-service 的终态集合），
  // 写 `cancelled` 会漏成一个英文原文，实测踩到过一次。
  canceled: { key: 'statusCanceled', tone: 'text-master-ink-faint' },
  cancelled: { key: 'statusCanceled', tone: 'text-master-ink-faint' },
  running: { key: 'statusRunning', tone: 'text-master-gold' },
  queued: { key: 'statusQueued', tone: 'text-master-ink-subtle' },
  paused: { key: 'statusPaused', tone: 'text-master-gold' },
  blocked: { key: 'statusBlocked', tone: 'text-master-gold' },
}
