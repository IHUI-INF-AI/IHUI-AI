// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing } from '@ihui/design-tokens'

/**
 * 骨架屏(加载占位)几何唯一源 —— 跨端同形(2026-12-15 立,「多端同步一致」批次)。
 *
 * 两端坐标:
 * - Web `apps/web/src/components/ui/skeleton.tsx` 的 `Skeleton`(`PulseLine` = `animate-pulse rounded-md bg-muted`)
 * - RN  `packages/app/src/components/ScreenStates.tsx` 的 `ScreenSkeleton`(`Shimmer` = 呼吸透明度动画)
 *
 * 口径:以 Web 桌面形态为基准(李总定档「跨端 UI 以 Web 为基准」)。
 * Web 的 `bg-muted` = `--color-muted` #EBEBEB / 暗 #262626,与 RN `surface.muted` 同值、
 * 与 `rn-tokens.ts` 的 `surface.muted` 对齐,故底色一律取该档,不再用 `text.secondary` 叠加透明度。
 *
 * 档位差异属平台合理差异、不在本规格射程内:Web 有 `table-row` / `stat`(后台表格形态),RN 有 `grid`(图片网格)。
 */

/** 骨架块底色档:Web `bg-muted` / RN `tk.surface.muted`(#EBEBEB 亮、#262626 暗)。 */
export const SKELETON_BASE_TONE = 'muted'

/** 骨架块圆角档(两端同档:Web `rounded-md` / RN `rnRadius.md` = 6px)。 */
export const SKELETON_RADIUS_TIER = 'md'

/** RN 呼吸动画透明度下限(上限恒为 1,与 Web `animate-pulse` 峰值一致)。 */
export const SKELETON_OPACITY_MIN = 0.55
/** RN 呼吸动画透明度上限。 */
export const SKELETON_OPACITY_MAX = 1

/** 列表/卡片档头像块边长(px):Web `h-10 w-10`。 */
export const SKELETON_AVATAR_PX = 40
/** 列表档行间距(px):Web `space-y-3`。 */
export const SKELETON_ROW_GAP_PX = rnSpacing.md
/** 行内两行文字的间距(px):Web `space-y-2`。 */
export const SKELETON_LINE_GAP_PX = rnSpacing.sm
/** 主文字行高(px):Web `h-4`。 */
export const SKELETON_LINE_LG_HEIGHT_PX = 16
/** 次文字行高(px):Web `h-3`。 */
export const SKELETON_LINE_SM_HEIGHT_PX = 12
/** 骨架块外层留白(px):RN `skeletonWrap.padding`(`rnSpacing.lg`)。 */
export const SKELETON_SECTION_PADDING_PX = rnSpacing.lg
/** RN 网格档缩略图高度(px):Web 无此档,仅 RN 消费。 */
export const SKELETON_GRID_THUMB_HEIGHT_PX = 92
/** RN 网格档说明行宽度百分比:Web 无此档,仅 RN 消费。 */
export const SKELETON_GRID_LINE_WIDTH_PCT = 70
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
