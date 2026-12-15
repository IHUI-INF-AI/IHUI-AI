/**
 * 微信只读驱动的停止原因词表与回退推导。
 * OCR 驱动和 UIA 无障碍树驱动共用同一套停止语义,避免页数/空内容判定漂移。
 */

export const STOP_REASONS = new Set([
  'occluded',
  'scroll-stalled',
  'page-limit',
  'no-more-data',
  'error',
  'no-content',
])

/**
 * 帧未给可信 stopReason 时,按页数、动态内容数和上限推导停止原因。
 */
export function deriveStopReason({ frameStopReason, pages, maxPages, momentCount }) {
  if (frameStopReason && STOP_REASONS.has(frameStopReason)) return frameStopReason
  const limit = Number(maxPages) || 3
  if (Number.isFinite(pages) && pages >= limit) return 'page-limit'
  if (pages > 0 && (momentCount ?? 0) === 0) return 'no-content'
  return 'no-more-data'
}