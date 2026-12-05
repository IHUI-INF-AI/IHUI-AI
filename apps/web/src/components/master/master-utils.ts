// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管前端共用的人类可读规则。
 *
 * 内部标识（e2e-xxx、ui-delete-check-xxx、UUID）只用于机器和日志，
 * 不应直接出现在用户的任务、审批或智能体列表里。
 */

/** 自动化/验收专用定义名，不能进入用户列表。 */
export function isTestDefinition(name?: string | null): boolean {
  return Boolean(
    name && /^(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_]/i.test(name.trim()),
  )
}

/** 名称里是否有中文；没有中文的内部 slug 不直接展示。 */
export function hasHan(value?: string | null): boolean {
  return Boolean(value && /[\u3400-\u9fff]/u.test(value))
}

/** 去掉 goal/名称里的 e2e 测试标识和裸 UUID，避免用户看到乱码。 */
export function stripInternalIds(value: string): string {
  return value
    .replace(/\b(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_][\w-]*/gi, '测试任务')
    .replace(/\b[0-9a-f]{8,}(?:-[0-9a-f]{4,}){1,4}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 智能体展示名：优先中文展示名，其次中文原名的回退，不显示英文 slug。 */
export function readableAgentName(
  displayName?: string | null,
  fallback = '一个已停用或已删除的智能体',
): string {
  const display = String(displayName ?? '').trim()
  if (hasHan(display)) return display
  return fallback
}

/**
 * 运行状态 → 中文与色档的唯一真相源（2026-12-05 立）。
 *
 * 此前「我的任务」面板内部各存一份 LABELS/STYLES，状态条与对话任务坞再各抄一份，
 * 同一个「进行中」在不同卡片里会穿不同颜色。凡要展示运行状态，一律走这里。
 * 活跃集合不在这里另列：直接用共享契约 `ACTIVE_RUN_STATUSES`（queued/running/paused/blocked）。
 */
export const MASTER_STATUS_LABELS: Record<string, string> = {
  queued: '排队中',
  running: '进行中',
  paused: '已暂停',
  blocked: '等确认',
  succeeded: '已成功',
  failed: '没跑成',
  canceled: '已取消',
  timeout: '超时',
}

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

/** 状态中文名；未知状态显式说「状态未知」，不猜。 */
export function masterStatusLabel(status?: string | null): string {
  return MASTER_STATUS_LABELS[status ?? ''] ?? '状态未知'
}

/** 状态色档；未登记的状态走中性档。 */
export function masterStatusStyle(status?: string | null): string {
  return MASTER_STATUS_STYLES[status ?? ''] ?? 'bg-master-soft text-master-ink-muted'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
