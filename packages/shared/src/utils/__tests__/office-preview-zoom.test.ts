// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  OFFICE_PREVIEW_ZOOM_DEFAULT,
  OFFICE_PREVIEW_ZOOM_MAX,
  OFFICE_PREVIEW_ZOOM_MIN,
  OFFICE_PREVIEW_ZOOM_STEP,
  clampOfficePreviewZoom,
  computeOfficePreviewPresetZoom,
  normalizeOfficePreviewZoom,
  officePreviewScrollStorageKey,
  officePreviewZoomPercent,
  officePreviewZoomStorageKey,
  pinchOfficePreviewZoom,
  stepOfficePreviewZoom,
} from '../office-preview-zoom'

describe('office-preview-zoom 共用缩放规则', () => {
  it('范围 40%–200%、步进 10%、默认 100% 是两端唯一档位', () => {
    expect(OFFICE_PREVIEW_ZOOM_MIN).toBe(0.4)
    expect(OFFICE_PREVIEW_ZOOM_MAX).toBe(2)
    expect(OFFICE_PREVIEW_ZOOM_STEP).toBe(0.1)
    expect(OFFICE_PREVIEW_ZOOM_DEFAULT).toBe(1)
  })

  it('夹取越界值并按百分比两位小数取整', () => {
    expect(clampOfficePreviewZoom(0.1)).toBe(0.4)
    expect(clampOfficePreviewZoom(9)).toBe(2)
    expect(clampOfficePreviewZoom(1.234)).toBe(1.23)
    expect(clampOfficePreviewZoom(0.4 + 0.1)).toBe(0.5)
    expect(clampOfficePreviewZoom(Number.NaN)).toBe(1)
  })

  it('解析存储读数：非法与空值回落 100%，越界夹回边界', () => {
    expect(normalizeOfficePreviewZoom(null)).toBe(1)
    expect(normalizeOfficePreviewZoom('')).toBe(1)
    expect(normalizeOfficePreviewZoom('abc')).toBe(1)
    expect(normalizeOfficePreviewZoom('0.75')).toBe(0.75)
    expect(normalizeOfficePreviewZoom('5')).toBe(2)
    expect(normalizeOfficePreviewZoom(0.2)).toBe(0.4)
  })

  it('步进放大/缩小在边界处停住', () => {
    expect(stepOfficePreviewZoom(1, 1)).toBe(1.1)
    expect(stepOfficePreviewZoom(1, -1)).toBe(0.9)
    expect(stepOfficePreviewZoom(1.95, 1)).toBe(2)
    expect(stepOfficePreviewZoom(0.45, -1)).toBe(0.4)
    expect(officePreviewZoomPercent(0.75)).toBe(75)
    expect(officePreviewZoomPercent(2)).toBe(200)
  })

  it('预设换算：适宽恒为 1，1:1 与整页按容器基准比例反推', () => {
    // 纸张 595×842pt，适应宽度基准渲染 360 宽 → 基准比例约 0.605；整页可用区 500×640
    const metrics = {
      naturalWidth: 595,
      naturalHeight: 842,
      renderedWidth: 360,
      currentZoom: 1,
      availableWidth: 500,
      availableHeight: 640,
    }
    expect(computeOfficePreviewPresetZoom('width', metrics)).toBe(1)
    // 1:1 = 1pt 对应 1dp：zoom = 1 / (360/595) ≈ 1.65
    expect(computeOfficePreviewPresetZoom('actual', metrics)).toBe(1.65)
    // 整页：取宽高都装下的较小缩放 ≈ 640/842 ≈ 0.76 ÷ 0.605 ≈ 1.26
    expect(computeOfficePreviewPresetZoom('page', metrics)).toBe(1.26)
    // 极端容器下整页也不会低于 40%
    expect(
      computeOfficePreviewPresetZoom('page', {
        ...metrics,
        availableWidth: 40,
        availableHeight: 40,
      }),
    ).toBe(0.4)
  })

  it('预设换算遇到无效尺寸时保持当前缩放', () => {
    expect(
      computeOfficePreviewPresetZoom('page', {
        naturalWidth: 0,
        naturalHeight: 0,
        renderedWidth: 0,
        currentZoom: 1.2,
        availableWidth: 300,
        availableHeight: 500,
      }),
    ).toBe(1.2)
  })

  it('存储键：两端共用同一命名空间，docx 与 office 互不覆盖', () => {
    expect(officePreviewZoomStorageKey('docx', 'file-1')).toBe('ihui:file-viewer:docx-zoom:file-1')
    expect(officePreviewZoomStorageKey('office', 'file-1')).toBe(
      'ihui:file-viewer:office-zoom:file-1',
    )
    expect(officePreviewScrollStorageKey('file-1')).toBe('ihui:file-viewer:docx-scroll:file-1')
    expect(officePreviewZoomStorageKey('docx', 'a.docx')).not.toBe(
      officePreviewZoomStorageKey('office', 'a.docx'),
    )
  })

  it('双指捏合：以起始距离为基准同比缩放并夹回 40%–200%', () => {
    expect(pinchOfficePreviewZoom({ zoom: 1, distance: 100 }, 150)).toBe(1.5)
    expect(pinchOfficePreviewZoom({ zoom: 1.5, distance: 100 }, 50)).toBe(0.75)
    // 放大到越界夹到 200%，缩小到越界夹到 40%
    expect(pinchOfficePreviewZoom({ zoom: 1, distance: 100 }, 400)).toBe(2)
    expect(pinchOfficePreviewZoom({ zoom: 1, distance: 100 }, 10)).toBe(0.4)
    // 距离不变保持起始缩放；起始/当前距离非法时不炸，保持起始缩放
    expect(pinchOfficePreviewZoom({ zoom: 1.3, distance: 80 }, 80)).toBe(1.3)
    expect(pinchOfficePreviewZoom({ zoom: 1.3, distance: 0 }, 80)).toBe(1.3)
    expect(pinchOfficePreviewZoom({ zoom: 1.3, distance: 80 }, Number.NaN)).toBe(1.3)
  })
})
