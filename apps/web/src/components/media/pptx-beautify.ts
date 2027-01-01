// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @font-doc PPTX 主题文档字族（导出文稿样式，不是 UI 字体栈）

/**
 * 演示文稿 · 演示模板与一键美化的纯函数（2026-12-26 立）。
 *
 * 只生成与现有编辑面板一致的文字样式、表格单元格样式与主题色，
 * 写回 PPTX 继续复用 pptx-edit-panel 的 styleDrafts / cellStyleDrafts /
 * backgroundDrafts / shapeDrafts，不新增后端与文件格式。
 */

import type { PptxTableCellStyle, PptxTextStyleState } from '@/lib/pptx-revision'

export type PptxBeautifyThemeId = 'business' | 'fresh' | 'warm' | 'minimal'
export type PptxBeautifyScope = 'current' | 'all'
export type PptxSlideTemplateId = 'cover' | 'agenda' | 'section' | 'points' | 'compare' | 'closing'

export interface PptxBeautifyTheme {
  readonly id: PptxBeautifyThemeId
  readonly labelKey: string
  /** 标题、表头与装饰条使用的主色。 */
  readonly primary: string
  /** 页面背景色。 */
  readonly background: string
  /** 表格隔行底色、浅色块。 */
  readonly surface: string
  /** 表格细边框颜色。 */
  readonly lineColor: string
  /** 正文字色。 */
  readonly text: string
  readonly fontFamily: string
}

export const PPTX_BEAUTIFY_THEMES: readonly PptxBeautifyTheme[] = [
  {
    id: 'business',
    labelKey: 'beautifyThemeBusiness',
    primary: '#1D4ED8',
    background: '#F8FAFC',
    surface: '#EFF6FF',
    lineColor: '#BFDBFE',
    text: '#1E293B',
    fontFamily: 'HarmonyOS Sans SC',
  },
  {
    id: 'fresh',
    labelKey: 'beautifyThemeFresh',
    primary: '#0F766E',
    background: '#F0FDFA',
    surface: '#CCFBF1',
    lineColor: '#99F6E4',
    text: '#134E4A',
    fontFamily: 'HarmonyOS Sans SC',
  },
  {
    id: 'warm',
    labelKey: 'beautifyThemeWarm',
    primary: '#B45309',
    background: '#FFFBEB',
    surface: '#FEF3C7',
    lineColor: '#FDE68A',
    text: '#78350F',
    fontFamily: 'HarmonyOS Sans SC',
  },
  {
    id: 'minimal',
    labelKey: 'beautifyThemeMinimal',
    primary: '#111827',
    background: '#FFFFFF',
    surface: '#F3F4F6',
    lineColor: '#D1D5DB',
    text: '#1F2937',
    fontFamily: 'HarmonyOS Sans SC',
  },
]

export interface PptxSlideTemplateSpec {
  readonly id: PptxSlideTemplateId
  readonly labelKey: string
  readonly title: string
  readonly body: string
}

/** 模板占位内容；插入后与普通空白页一样可继续改字、改样式和排序。 */
export const PPTX_SLIDE_TEMPLATES: readonly PptxSlideTemplateSpec[] = [
  {
    id: 'cover',
    labelKey: 'templateCover',
    title: '请输入演示标题',
    body: '副标题 / 汇报人 / 日期',
  },
  {
    id: 'agenda',
    labelKey: 'templateAgenda',
    title: '目录',
    body: '• 第一部分\n• 第二部分\n• 第三部分',
  },
  {
    id: 'section',
    labelKey: 'templateSection',
    title: '章节标题',
    body: '在这里输入本章节概述',
  },
  {
    id: 'points',
    labelKey: 'templatePoints',
    title: '核心要点',
    body: '• 要点一\n• 要点二\n• 要点三',
  },
  {
    id: 'compare',
    labelKey: 'templateCompare',
    title: '对比分析',
    body: '左侧：方案 A\n右侧：方案 B',
  },
  {
    id: 'closing',
    labelKey: 'templateClosing',
    title: '感谢聆听',
    body: '欢迎交流与指正',
  },
]

export interface PptxBeautifyTextBlockLike {
  readonly id: string
  readonly style: PptxTextStyleState
}

export interface PptxBeautifyCellLike {
  readonly id: string
  readonly row: number
  readonly style: PptxTableCellStyle
}

export interface PptxBeautifyTableLike {
  readonly cells: readonly PptxBeautifyCellLike[]
}

export interface PptxBeautifySlideLike {
  readonly blocks: readonly PptxBeautifyTextBlockLike[]
  readonly tables: readonly PptxBeautifyTableLike[]
}

export interface PptxSlideBeautifyPlan {
  readonly background: string
  readonly blocks: Readonly<Record<string, PptxTextStyleState>>
  readonly cells: Readonly<Record<string, PptxTableCellStyle>>
  readonly accentFill: string
}

export function beautifyThemeOf(id: PptxBeautifyThemeId): PptxBeautifyTheme {
  return PPTX_BEAUTIFY_THEMES.find((theme) => theme.id === id) ?? PPTX_BEAUTIFY_THEMES[0]!
}

export function slideTemplateOf(id: PptxSlideTemplateId): PptxSlideTemplateSpec {
  return PPTX_SLIDE_TEMPLATES.find((template) => template.id === id) ?? PPTX_SLIDE_TEMPLATES[0]!
}

function normalizedFontSize(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback
  if (value < min || value > max) return fallback
  return value
}

/** 标题页以外的第一块文字按标题处理，其余按正文处理，统一字体与配色层级。 */
export function beautifyTextStyle(
  base: PptxTextStyleState,
  role: 'title' | 'body',
  theme: PptxBeautifyTheme,
): PptxTextStyleState {
  if (role === 'title') {
    return {
      ...base,
      fontFamily: theme.fontFamily,
      fontSizePt: normalizedFontSize(base.fontSizePt, 28, 44, 32),
      bold: true,
      italic: false,
      underline: false,
      strike: false,
      color: theme.primary,
      highlight: null,
      lineSpacing: 110,
    }
  }
  return {
    ...base,
    fontFamily: theme.fontFamily,
    fontSizePt: normalizedFontSize(base.fontSizePt, 14, 22, 18),
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    color: theme.text,
    highlight: null,
    lineSpacing: 125,
  }
}

/** 表头使用主色底白字，数据行隔行浅色底，边框统一为主题浅色。 */
export function beautifyCellStyle(
  base: PptxTableCellStyle,
  row: number,
  theme: PptxBeautifyTheme,
): PptxTableCellStyle {
  const header = row === 0
  return {
    ...base,
    fontFamily: theme.fontFamily,
    color: header ? '#FFFFFF' : theme.text,
    bold: header ? true : base.bold,
    fill: header ? theme.primary : row % 2 === 1 ? theme.surface : '#FFFFFF',
    borderWidthPt: 0.75,
    borderColor: theme.lineColor,
  }
}

export function buildSlideBeautifyPlan(
  slide: PptxBeautifySlideLike,
  theme: PptxBeautifyTheme,
): PptxSlideBeautifyPlan {
  const blocks: Record<string, PptxTextStyleState> = {}
  for (const [index, block] of slide.blocks.entries()) {
    blocks[block.id] = beautifyTextStyle(block.style, index === 0 ? 'title' : 'body', theme)
  }
  const cells: Record<string, PptxTableCellStyle> = {}
  for (const table of slide.tables) {
    for (const cell of table.cells) {
      cells[cell.id] = beautifyCellStyle(cell.style, cell.row, theme)
    }
  }
  return { background: theme.background, blocks, cells, accentFill: theme.primary }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
