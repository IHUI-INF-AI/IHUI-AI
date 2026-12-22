// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 未读数字角标的唯一口径（2026-12-22 李总定档）。
 *
 * 头像右上角角标、头像菜单「站内消息」trailing、Windows 任务栏 overlay 角标
 * **必须同数字、同封顶、同后端字段**：
 * - 数字来源：`GET /notifications/unread-count` 的 `notification` 字段
 *   （经 `useNotificationStore.unreadCount`，WS 增量与状态翻转后由服务端值覆写）；
 * - 封顶规则：真实数字原样显示，1–999 不折；超过 999 统一显示 `999+`；
 * - 0 / 非有限值 / 负数 ⇒ 不显示（返回空串）。
 *
 * Rust 侧 `badge_glyphs` 与本模块的 `UNREAD_BADGE_MAX_COUNT` 对齐（999+ 四字形），
 * 改这里必须同步改 `apps/desktop/src-tauri/src/lib.rs` 的 `BADGE_MAX_UNREAD`。
 */
export const UNREAD_BADGE_MAX_COUNT = 999

/** 未读数归一：只接受有限正数，向下取整；其余按 0（不显示角标）。 */
export function normalizeUnreadCount(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** 角标文案（纯函数）：空串表示不显示，1–999 原样，>999 显示 `999+`。 */
export function formatUnreadBadgeText(count: number): string {
  const normalized = normalizeUnreadCount(count)
  if (normalized === 0) return ''
  return normalized > UNREAD_BADGE_MAX_COUNT ? `${UNREAD_BADGE_MAX_COUNT}+` : String(normalized)
}
