// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 状态徽章颜色映射 - 统一规范，禁止使用蓝色 */
export const STATUS_COLORS: Record<string, string> = {
  // draft/未发布/archived → muted 灰
  draft: 'bg-muted text-muted-foreground',
  unpublished: 'bg-muted text-muted-foreground',
  archived: 'bg-muted text-muted-foreground',
  inactive: 'bg-muted text-muted-foreground',
  disabled: 'bg-muted text-muted-foreground',
  expired: 'bg-muted text-muted-foreground',

  // published/active/approved/paid/completed → emerald 绿
  published: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  active: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  approved: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  paid: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  completed: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  success: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  verified: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  enabled: 'bg-success-tint text-emerald-600 dark:text-emerald-400',

  // pending/processing → amber 琥珀
  pending: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  processing: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  reviewing: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  submitted: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  open: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  idle: 'bg-warning-tint text-amber-600 dark:text-amber-400',

  // rejected/failed/cancelled → red 红
  rejected: 'bg-danger-tint text-red-600 dark:text-red-400',
  failed: 'bg-danger-tint text-red-600 dark:text-red-400',
  cancelled: 'bg-danger-tint text-red-600 dark:text-red-400',
  error: 'bg-danger-tint text-red-600 dark:text-red-400',
  closed: 'bg-danger-tint text-red-600 dark:text-red-400',

  // refunded → primary
  refunded: 'bg-muted-soft text-primary',
}

/** 语义色调常量,供各 helpers 复用避免散布硬编码颜色字符串 */
export const TONE = {
  muted: 'bg-muted text-muted-foreground',
  amber: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  emerald: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  red: 'bg-danger-tint text-red-600 dark:text-red-400',
  primary: 'bg-muted-soft text-primary',
} as const

/** 获取状态颜色，未知状态默认返回 muted */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
