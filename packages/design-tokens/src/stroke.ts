// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌​‌‌‌​‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌​‌‌‌​‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​‌‌‌​‌​‍⁠

/**
 * 描边宽度唯一真相源(2026-12-17 立,全端共用)。
 *
 * 视觉层级只允许三档,不新增第四档:
 *  - hairline 0.5px:极小装饰点/极细分割,仅必要处使用;
 *  - base 1px:默认容器/输入框/卡片/按钮描边(小程序 2rpx);
 *  - emphasis 2px:聚焦/选中/强调描边(小程序 4rpx)。
 *
 * 颜色角色(12 个)在 packages/design-tokens/src/styles/tokens.css 的 --color-stroke-*;
 * 本表只负责「线有多粗」,不承担颜色语义。Web/Tailwind 用标准类 `border`(1px)与
 * `border-2`(2px);RN/UI-Native 取 `STROKE_WIDTH.*`;小程序 CSS 取 2rpx/4rpx 或
 * `STROKE_WIDTH_RPX.*`。守门 `scripts/check-border-system.mjs` 按本表逐值复核。
 */
export const STROKE_WIDTH = {
  hairline: 0.5,
  base: 1,
  emphasis: 2,
} as const

export type StrokeWidthToken = keyof typeof STROKE_WIDTH

/** 小程序 Taro 的 rpx 同源换算(1 逻辑 px = 2 rpx)。 */
export const STROKE_WIDTH_RPX = {
  hairline: STROKE_WIDTH.hairline * 2,
  base: STROKE_WIDTH.base * 2,
  emphasis: STROKE_WIDTH.emphasis * 2,
} as const
