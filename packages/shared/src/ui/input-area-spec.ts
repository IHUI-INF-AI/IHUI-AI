// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 跨端输入区几何档：只放两端共用的具名档与派生投影档，不再挂任何单端专属档。
// 单端专属几何留在对应端组件内并从设计令牌取值；两端共用的几何必须在这里只有一份。
// 由 scripts/check-cross-end-ui-parity.mjs 与 input-area-wiring.test.ts 钉住。

/** 每端注入的单位换算(一个逻辑 px 到该平台数值)；泛型把单位类型带出来。 */
import { STROKE_WIDTH, ICON_SIZES, rnType, rnSpacingFor, rnSpacing } from '@ihui/design-tokens'

export type GeometryUnit<U extends string | number> = (px: number) => U

/** 字符计数浮层距底 6：两端输入区计数浮层共用。 */
export const INPUT_AREA_COUNTER_BOTTOM_PX = 6

/** 缩略图底部文件名条高度 16：两端共用。 */
export const INPUT_AREA_DOC_NAME_STRIP_PX = 16

/** 输入框正文字号 14：两端 input 正文共用。 */
export const INPUT_AREA_INPUT_FONT_PX = rnType.body.size

/** 容器横向留白：取页面留白角色 SPACING_ROLES.pagePadX，两端共用。 */
export const INPUT_AREA_CONTAINER_PADDING_X_PX = rnSpacingFor.pagePadX

/** 浮层控件右内缩 8：两端计数浮层共用。 */
export const INPUT_AREA_CONTROL_RIGHT_PX = 8

/** 控件字形档 14：两端输入区操作图标共用。 */
export const INPUT_AREA_CONTROL_GLYPH_PX = ICON_SIZES.sm

/** 输入行最小高 48：两端输入行共用。 */
export const INPUT_AREA_INPUT_MIN_HEIGHT_PX = 48

/** 缩略图行图标墨迹 24：两端附件/缩略图图标共用。 */
export const INPUT_AREA_THUMB_GLYPH_PX = ICON_SIZES['2xl']

/** 附件缩略图方盒 72×72：两端图片/视频/文档缩略图共用。 */
export const INPUT_AREA_THUMB_PX = 72

/** 输入框自动撑高上限 148：两端输入框共用。 */
export const INPUT_AREA_INPUT_MAX_HEIGHT_PX = 148

/** 大输入框外壳描边 1：INPUT_AREA_SHELL_HEIGHT_PX 的派生输入。 */
export const INPUT_AREA_SHELL_BORDER_PX = STROKE_WIDTH.base

/** 底部栏/输入外壳单行静态高 62：由共享档派生，供 tab-bar-spec 取数。 */
export const INPUT_AREA_SHELL_HEIGHT_PX =
  INPUT_AREA_INPUT_MIN_HEIGHT_PX + rnSpacing['xs-loose'] * 2 + INPUT_AREA_SHELL_BORDER_PX * 2
