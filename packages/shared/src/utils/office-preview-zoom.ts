// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 办公只读预览缩放规则单一来源（Web 工作区/弹窗 + RN 阅读预览共用）。
 *
 * 口径（2027-01-01 抽取）：40%–200% 范围、10% 步进、「整页 / 适应宽度 / 实际大小」预设换算
 * 与按文件记忆的存储键，两端不得各写一份常量（此前 Web `docx-zoom-bar.tsx` 与 RN
 * `OfficePreviewZoomBar.tsx` 各抄了一套，改档位必然漂移）。
 */

/** 预览整体缩放范围：下限 40% 能整页看到四边悬浮，上限 200%。 */
export const OFFICE_PREVIEW_ZOOM_MIN = 0.4
export const OFFICE_PREVIEW_ZOOM_MAX = 2
/** 按钮 / 滚轮 / 捏合每步 10%。 */
export const OFFICE_PREVIEW_ZOOM_STEP = 0.1
/** 1 = 适应预览列宽度（默认）。 */
export const OFFICE_PREVIEW_ZOOM_DEFAULT = 1

/** 缩放条快捷预设：整页完整显示、适应宽度、实际大小（1:1）。 */
export type OfficePreviewZoomPreset = 'page' | 'width' | 'actual'
/** 存储键命名空间：docx 与 pptx/xlsx 沿用 Web 既有两套键名，避免两端共用同一文件时互相覆盖。 */
export type OfficePreviewZoomKind = 'docx' | 'office'

export interface OfficePreviewZoomMetrics {
  /** 纸张/画布自然尺寸（与 renderedWidth 同一量纲，通常是磅或 dp）。 */
  readonly naturalWidth: number
  readonly naturalHeight: number
  /** 当前 zoom 下的渲染宽度，用于反推容器「适应宽度」基准比例。 */
  readonly renderedWidth: number
  readonly currentZoom: number
  /** 预览可视区可用宽高（已扣除边距/安全区/缩放条避让）。 */
  readonly availableWidth: number
  readonly availableHeight: number
}

/** 夹到 [40%, 200%] 并保留两位小数（0.1 步进不会积累浮点误差）。 */
export function clampOfficePreviewZoom(value: number): number {
  if (!Number.isFinite(value)) return OFFICE_PREVIEW_ZOOM_DEFAULT
  return Math.min(
    OFFICE_PREVIEW_ZOOM_MAX,
    Math.max(OFFICE_PREVIEW_ZOOM_MIN, Math.round(value * 100) / 100),
  )
}

/** 解析本地存储里的缩放读数；缺失/非法值回落 100%。 */
export function normalizeOfficePreviewZoom(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') return OFFICE_PREVIEW_ZOOM_DEFAULT
  const value = typeof raw === 'number' ? raw : Number(raw)
  return clampOfficePreviewZoom(value)
}

/** 按方向步进一档（direction=1 放大 / -1 缩小），越界夹回边界。 */
export function stepOfficePreviewZoom(current: number, direction: 1 | -1): number {
  return clampOfficePreviewZoom(clampOfficePreviewZoom(current) + direction * OFFICE_PREVIEW_ZOOM_STEP)
}

/**
 * 双指捏合换算（RN 触摸屏的「滚轮等价物」）：以捏合起始距离为基准同比缩放，
 * 结果同样夹到 [40%, 200%]；起始或当前距离非法时保持起始缩放。
 */
export function pinchOfficePreviewZoom(
  start: { readonly zoom: number; readonly distance: number },
  distance: number,
): number {
  const base = clampOfficePreviewZoom(start.zoom)
  if (!(start.distance > 0) || !Number.isFinite(start.distance) || !Number.isFinite(distance)) {
    return base
  }
  return clampOfficePreviewZoom(base * (distance / start.distance))
}

/** 百分比整数显示值（如 0.4 → 40）。 */
export function officePreviewZoomPercent(zoom: number): number {
  return Math.round(clampOfficePreviewZoom(zoom) * 100)
}

/**
 * 把「整页 / 适应宽度 / 实际大小」换算成相对适应宽度的缩放倍数。
 * renderedWidth 是当前 zoom 下纸张占位宽度，可由它反推出容器适应宽度比例，避免重复测量。
 */
export function computeOfficePreviewPresetZoom(
  preset: OfficePreviewZoomPreset,
  metrics: OfficePreviewZoomMetrics,
): number {
  const current = clampOfficePreviewZoom(metrics.currentZoom)
  if (preset === 'width') return OFFICE_PREVIEW_ZOOM_DEFAULT
  const { naturalWidth, naturalHeight, renderedWidth, availableWidth, availableHeight } = metrics
  if (!(naturalWidth > 0 && naturalHeight > 0 && renderedWidth > 0)) return current
  const fitScale = renderedWidth / (naturalWidth * current)
  if (!Number.isFinite(fitScale) || fitScale <= 0) return current
  if (preset === 'actual') return clampOfficePreviewZoom(1 / fitScale)
  const pageScale = Math.min(
    Math.max(1, availableWidth) / naturalWidth,
    Math.max(1, availableHeight) / naturalHeight,
  )
  return clampOfficePreviewZoom(pageScale / fitScale)
}

/** 按文件记忆缩放比例的本地存储键（Web localStorage / RN AsyncStorage 同一口径）。 */
export function officePreviewZoomStorageKey(kind: OfficePreviewZoomKind, fileKey: string): string {
  return `ihui:file-viewer:${kind === 'docx' ? 'docx-zoom' : 'office-zoom'}:${fileKey}`
}

/** 按文件记忆 DOCX 滚动阅读位置的本地存储键（Web localStorage / RN AsyncStorage 同一口径）。 */
export function officePreviewScrollStorageKey(fileKey: string): string {
  return `ihui:file-viewer:docx-scroll:${fileKey}`
}
