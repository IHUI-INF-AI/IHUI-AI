import { COLOR_BLACK } from '@ihui/design-tokens'

/** RN 办公只读预览的回退页面尺寸（文档模型未给出原始尺寸时使用）。 */
export const OFFICE_PREVIEW_EMPTY_VIEWPORT = { width: 0, height: 0 }
export const OFFICE_PREVIEW_FALLBACK_PPTX_SIZE = { width: 960, height: 540 }
export const OFFICE_PREVIEW_FALLBACK_XLSX_SIZE = { width: 320, height: 200 }
export const OFFICE_PREVIEW_FALLBACK_DOCX_SIZE = { width: 595.28, height: 841.89 }

/** Word 纸张与 PPT 幻灯片悬浮在灰阶画布上的层级投影（文档预览效果，非静息卡片投影）。 */
export const OFFICE_PREVIEW_PAGE_SHADOW = {
  // 豁免类别:文档纸张/幻灯片页面的悬浮投影效果(还原在画布上的层级),非静息卡片层级投影
  shadowColor: COLOR_BLACK,
  shadowOpacity: 0.28,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 5,
}

/** PPT 版式主题的「外阴影/发光」效果预览，按幻灯片主题条件显隐。 */
export const OFFICE_PREVIEW_THEME_SHADOW = {
  // 豁免类别:PPT 版式主题的「外阴影/发光」效果预览,按幻灯片主题条件显隐,不是静息容器层级投影
  shadowColor: COLOR_BLACK,
  shadowOpacity: 0.3,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
}

/** 空的图片裁剪四边值（与 @ihui/shared PptxImageCrop 结构一致）。 */
export const OFFICE_PREVIEW_EMPTY_CROP = { left: 0, top: 0, right: 0, bottom: 0 }

/** PPT 图片缩略图尺寸（4:3，与预览图/编辑图同源）。 */
export const OFFICE_PREVIEW_PENDING_IMAGE_SIZE = { width: 64, height: 48 }
export const OFFICE_PREVIEW_EDIT_IMAGE_SIZE = { width: 120, height: 90 }
export const OFFICE_PREVIEW_LAYOUT_PREVIEW_HEIGHT = 120
export const OFFICE_PREVIEW_FULL_INSET = { left: 0, top: 0, right: 0, bottom: 0 }
