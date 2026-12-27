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
import { FONT_WEIGHTS, rnType } from '@ihui/design-tokens'

export const UNREAD_BADGE_MAX_COUNT = 999

/**
 * 角标视觉规格（Web 头像右上角角标、头像菜单 trailing、Windows 任务栏 overlay 唯一规格源）。
 *
 * `UnreadCountBadge` 直接消费本对象生成样式，不再在组件里另写一套 Tailwind 字面值；
 * Rust 侧 `apps/desktop/src-tauri/src/lib.rs` 的 `BADGE_*` 常量按本表对齐
 * （`unread-badge-spec.test.ts` 有跨端锁）：
 * - `height/minWidth/paddingX`：16px 基准画布、最小宽 16px、左右 4px（= `h-4 min-w-4 px-1`）；
 * - `radius`：6px（= `rounded-md`）；
 * - `ringWidth`：外圈描边 2px（= 头像处 `ring-2 ring-background`，总视觉 20px）；
 *   Windows 任务栏是固定 16px 槽位，Rust 按 20px→16px（×0.8）收进为 1.6/16，不另起规格；
 * - `fontSize/lineHeight/fontWeight`：10px / 1 / 600（= `text-badge leading-none font-semibold`）；
 *   Rust 用 Segoe UI Bold + 0.4/24 画布宽同色圆角描边复现 600 字重（纯 fill 的 GDI+ 字形更细）；
 * - `red`：`red-500` #EF4444；`ring`：light 主题 `--color-background` 兜底色 #F5F5F5
 *   （页面内优先读 CSS 变量，暗色主题自动跟随）；`text`：#FFFFFF。
 */
export const UNREAD_BADGE_STYLE = {
  height: 16,
  minWidth: 16,
  paddingX: 4,
  radius: 6,
  ringWidth: 2,
  fontSize: rnType.badge.size,
  lineHeight: 1,
  fontWeight: FONT_WEIGHTS.semibold,
  red: '#ef4444',
  ring: '#f5f5f5',
  text: '#ffffff',
} as const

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
