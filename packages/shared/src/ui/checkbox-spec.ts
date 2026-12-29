// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { rnSpacing } from '@ihui/design-tokens'

/**
 * Checkbox 跨端唯一规格（2026-12-29 立）。
 *
 * Web（@ihui/ui-react Checkbox）与 RN / 小程序（@ihui/ui-native Checkbox）共用同一份几何档：
 * - 勾选框 16×16、内勾图形盒 12×12、圆角 md=6px（rnRadiusFor.control 同档）、描边 1px；
 * - RN 独立点击时命中热区 8px。
 * 勾号本体两端各用平台原语呈现（Web 用 SVG 折线 strokeWidth=3，RN 用双边框折线），
 * 只共享占位尺寸，不再在两处各写一套 16/12/6/1 数字。
 */
export const CHECKBOX_BOX_PX = rnSpacing.lg
export const CHECKBOX_MARK_PX = rnSpacing.md
export const CHECKBOX_RADIUS_TIER = 'md' as const
export const CHECKBOX_BORDER_WIDTH_PX = 1
export const CHECKBOX_HIT_SLOP_PX = rnSpacing.sm
