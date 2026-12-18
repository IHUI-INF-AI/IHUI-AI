// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 发布历史的 URL 状态筛选归一化。
 *
 * 为什么单独抽出来：`/master` 的今日队列要直达“待确认草稿/失败待处理”，
 * 历史页就必须认 `?status=draft`，而且不能让任意字符串把筛选器打成空值。
 * 允许集合与 FilterBar、TaskCard 的状态口径保持一致。
 */
export const HISTORY_STATUS_FILTERS = [
  'all',
  'draft',
  'scheduled',
  'running',
  'success',
  'partial',
  'failed',
  'skipped',
  'cancelled',
] as const

export type HistoryStatusFilter = (typeof HISTORY_STATUS_FILTERS)[number]

export function normalizeHistoryStatusFilter(
  value: string | null | undefined,
): HistoryStatusFilter {
  const normalized = (value ?? '').trim().toLowerCase()
  return (HISTORY_STATUS_FILTERS as readonly string[]).includes(normalized)
    ? (normalized as HistoryStatusFilter)
    : 'all'
}

/**
 * 失败原因的中文标签(2026-12-03)。
 *
 * 与后端 `classify_failure_reason` 的 10 类一一对应;键不一致会落到"未归类",
 * 所以新增类别必须两边同笔改。
 */
export const FAILURE_KIND_LABELS: Record<string, string> = {
  selector_missing: '页面元素失效',
  auth_required: '账号登录失效',
  captcha_required: '需要人机验证',
  quota_exhausted: '平台配额用尽',
  verify_timeout: '发布后判定超时',
  platform_not_ready: '平台入口未就绪',
  risk_guard_blocked: '本机风控拦截',
  browser_missing: '浏览器缺失',
  content_rejected: '内容被平台拒收',
  unclassified: '未归类',
}

const FAILURE_KIND_FALLBACK = '未归类'

export function failureKindLabel(kind: string | null | undefined): string {
  const key = (kind ?? '').trim()
  return FAILURE_KIND_LABELS[key] ?? FAILURE_KIND_FALLBACK
}

/**
 * 草稿落库后的“去确认”要直达那一条，而不是只到草稿列表。
 *
 * 任务 id 由服务端生成，可能是数字也可能是字符串；这里只做长度约束和去空白，
 * 不猜格式。空值返回 null，页面就不会误展开别的卡片。
 */
export function normalizeHistoryTaskFocus(value: string | null | undefined): string | null {
  const normalized = (value ?? '').trim()
  if (!normalized) return null
  return normalized.slice(0, 80)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
