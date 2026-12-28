// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​‌​‌​​​‍‍​‌​​‌​​​‍​‌​‌​‌​‌‍‍​‌​​​​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‌‌​‌‌​​​‌‍‌‌‌‌‍‌‍​⁠

/**
 * 工作区空白办公文件生成(2026-12-27 立)。
 *
 * 单一真相源:
 * - DOCX 复用 docx-builder 的 OOXML 打包与样式;
 * - XLSX 复用已安装的 exceljs;
 * - PPTX 复用已安装的 pptxgenjs(与 AI 导出同一套库)。
 * 生成结果必须是真实 Office Open XML,而不是 HTML/文本改后缀。
 */

import ExcelJS from 'exceljs'
import pptxgen from 'pptxgenjs'
import { buildEmptyDocx } from './docx-builder.js'

export const BLANK_OFFICE_KINDS = ['docx', 'xlsx', 'pptx'] as const
export type BlankOfficeKind = (typeof BLANK_OFFICE_KINDS)[number]

interface BlankOfficeMeta {
  ext: BlankOfficeKind
  mimeType: string
}

export const BLANK_OFFICE_META: Record<BlankOfficeKind, BlankOfficeMeta> = {
  docx: {
    ext: 'docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  xlsx: {
    ext: 'xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  pptx: {
    ext: 'pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
}

export function isBlankOfficeKind(value: unknown): value is BlankOfficeKind {
  return typeof value === 'string' && (BLANK_OFFICE_KINDS as readonly string[]).includes(value)
}

export interface BlankOfficeFile {
  kind: BlankOfficeKind
  buffer: Buffer
  mimeType: string
  ext: BlankOfficeKind
}

/** 生成空白 PPTX:16:9 单页,带标题与正文提示文字,直接可进入统一演示编辑器继续改。 */
async function buildEmptyPptx(): Promise<Buffer> {
  const pptx = new pptxgen()
  pptx.layout = 'LAYOUT_16x9'
  pptx.author = 'IHUI AI'
  pptx.company = 'IHUI AI'
  pptx.title = '未命名演示文稿'
  const slide = pptx.addSlide()
  slide.addText('单击此处添加标题', {
    x: 0.8,
    y: 1.6,
    w: 8.4,
    h: 1.1,
    fontSize: 32,
    bold: true,
    fontFace: '微软雅黑',
    align: 'center',
    color: '1F2937',
  })
  slide.addText('单击此处添加正文', {
    x: 1.2,
    y: 2.9,
    w: 7.6,
    h: 2.2,
    fontSize: 18,
    fontFace: '微软雅黑',
    align: 'center',
    color: '6B7280',
  })
  return (await pptx.write({ outputType: 'nodebuffer' })) as Buffer
}

/** 生成空白 XLSX:一个空工作表,供电子表格编辑器打开后直接录入。 */
async function buildEmptyXlsx(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'IHUI AI'
  workbook.lastModifiedBy = 'IHUI AI'
  workbook.created = new Date()
  workbook.modified = new Date()
  workbook.addWorksheet('工作表1')
  const content = await workbook.xlsx.writeBuffer()
  return Buffer.isBuffer(content) ? content : Buffer.from(content)
}

export async function buildBlankOfficeFile(kind: BlankOfficeKind): Promise<BlankOfficeFile> {
  const meta = BLANK_OFFICE_META[kind]
  let buffer: Buffer
  if (kind === 'docx') {
    buffer = buildEmptyDocx()
  } else if (kind === 'xlsx') {
    buffer = await buildEmptyXlsx()
  } else {
    buffer = await buildEmptyPptx()
  }
  return { kind, buffer, mimeType: meta.mimeType, ext: meta.ext }
}

/** 规范化新建文件名:去非法字符、去重复扩展名,并补齐目标扩展名。 */
export function normalizeBlankFileName(input: string | undefined, kind: BlankOfficeKind): string {
  const fallback = kind === 'docx' ? '未命名文档' : kind === 'xlsx' ? '未命名表格' : '未命名演示'
  const trimmed = (input ?? '').trim()
  const stripped = trimmed.replace(/\.(docx|xlsx|pptx)$/i, '')
  const clean = stripped.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 80)
  const base = clean || fallback
  return `${base}.${kind}`
}