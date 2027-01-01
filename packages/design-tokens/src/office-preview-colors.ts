/**
 * 办公文档只读预览配色唯一真相源。
 *
 * 纸张是文档自身的模拟纸面，固定白纸深墨，不随应用明暗主题切换；
 * RN 办公预览组件只取本表，不再写 #111827 / #FFFFFF 字面量。
 */
export const OFFICE_PREVIEW_COLORS = {
  ink: '#111827',
  paper: '#FFFFFF',
  gridLine: 'rgba(0,0,0,0.12)',
  /** 文档查找当前命中底色（阅读层叠高亮，不随应用主题） */
  searchActive: 'rgba(245, 158, 11, 0.6)',
  /** 文档查找其余命中底色（阅读层叠高亮，不随应用主题） */
  searchMatch: 'rgba(250, 204, 21, 0.35)',
} as const

export type OfficePreviewColors = typeof OFFICE_PREVIEW_COLORS
