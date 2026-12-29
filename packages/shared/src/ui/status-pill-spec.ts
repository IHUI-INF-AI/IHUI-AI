// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { rnSpacing } from '@ihui/design-tokens'

/**
 * 紧凑状态胶囊跨端唯一规格（2026-12-29 立，对齐 Web StatusPill）。
 *
 * Web（@ihui/ui-react StatusPill）、RN 与小程序（@ihui/ui-native StatusPill）共同消费本表：
 * 业务侧只传语义色调，圆角/内边距/间距/字阶一律由本表约束，不再各端手写一套几何类。
 */
export const STATUS_PILL_TONES = [
  'muted',
  'primary',
  'success',
  'warning',
  'danger',
  'info',
] as const

export type StatusPillTone = (typeof STATUS_PILL_TONES)[number]

export const STATUS_PILL_DEFAULT_TONE: StatusPillTone = 'muted'
/** 圆角档：md = 6px（与设计令牌 RADIUS_STEPS.md 同值）。 */
export const STATUS_PILL_RADIUS_TIER = 'md' as const
/** 横向内边距 = rnSpacing.sm（8px，对应 Web px-2 / RN px-2）。 */
export const STATUS_PILL_PADDING_X_PX = rnSpacing.sm
/** 纵向内边距 = rnSpacing['2xs']（2px，对应 Web py-0.5 / RN py-0.5）。 */
export const STATUS_PILL_PADDING_Y_PX = rnSpacing['2xs']
/** 图标与文字间距 = rnSpacing.xs（4px，对应 Web gap-1 / RN gap-1）。 */
export const STATUS_PILL_GAP_PX = rnSpacing.xs
/** 字号档：label（12px，对应 Web text-label / RN text-label）。 */
export const STATUS_PILL_TEXT_TIER = 'label' as const
