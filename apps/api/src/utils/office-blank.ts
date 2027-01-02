// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
import {
  isOfficeTemplateForKind,
  type OfficeTemplateId,
} from '@ihui/shared/constants/office-templates'
import { applyHarmonyPptxThemeFont } from '@ihui/shared/design/pptx-theme-fonts'
import { buildDocx, buildEmptyDocx } from './docx-builder.js'
import { applyHarmonyExcelFont, buildHarmonyEmptyXlsxBuffer } from './excel-font.js'
import { applyHarmonyXlsxFontPackage } from './office-xlsx-font.js'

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

const DOCX_TEMPLATE_SPECS: Record<string, Parameters<typeof buildDocx>[0]> = {
  'weekly-report': {
    title: '工作周报',
    subtitle: '本周工作回顾与下周计划',
    brand: 'IHUI AI 办公模板',
    footer: '由 IHUI AI 统一办公系统生成',
    sections: [
      { heading: '一、本周完成', content: '1. 核心任务：\n2. 关键进展：\n3. 数据与成果：' },
      { heading: '二、下周计划', content: '1. 重点目标：\n2. 计划事项：\n3. 预期交付：' },
      { heading: '三、风险与需要支持', content: '1. 当前风险：\n2. 需要协调事项：\n3. 所需资源：' },
    ],
  },
  'meeting-minutes': {
    title: '会议纪要',
    subtitle: '会议主题 · 日期 · 记录人',
    brand: 'IHUI AI 办公模板',
    footer: '由 IHUI AI 统一办公系统生成',
    sections: [
      { heading: '一、会议信息', content: '时间：\n地点：\n参会人员：\n主持人：\n记录人：' },
      { heading: '二、讨论要点', content: '1. \n2. \n3. ' },
      { heading: '三、决议事项', content: '1. \n2. ' },
      { heading: '四、待办事项', content: '事项｜负责人｜截止时间\n\n\n' },
    ],
  },
  'project-plan': {
    title: '项目计划',
    subtitle: '项目目标、里程碑与任务拆解',
    brand: 'IHUI AI 办公模板',
    footer: '由 IHUI AI 统一办公系统生成',
    sections: [
      { heading: '一、项目概述', content: '项目背景：\n项目目标：\n成功标准：' },
      { heading: '二、里程碑计划', content: '阶段一：\n阶段二：\n阶段三：' },
      {
        heading: '三、任务拆解',
        content: '任务名称｜负责人｜截止日期｜状态\n\n\n',
      },
      { heading: '四、资源与风险', content: '所需资源：\n主要风险：\n应对措施：' },
    ],
  },
}

function styleSheetHeader(sheet: ExcelJS.Worksheet): void {
  const row = sheet.getRow(1)
  row.height = 24
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'HarmonyOS Sans SC', size: 11 }
  row.alignment = { vertical: 'middle', horizontal: 'center' }
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F7A5C' } }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    }
  })
}

async function buildBudgetXlsx(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'IHUI AI'
  workbook.lastModifiedBy = 'IHUI AI'
  workbook.created = new Date()
  workbook.modified = new Date()
  const sheet = workbook.addWorksheet('预算表', {
    views: [{ state: 'frozen', ySplit: 1 }],
  })
  sheet.columns = [
    { header: '类别', key: 'category', width: 16 },
    { header: '项目', key: 'item', width: 22 },
    { header: '预算金额', key: 'budget', width: 14 },
    { header: '实际金额', key: 'actual', width: 14 },
    { header: '差额', key: 'diff', width: 14 },
  ]
  const sampleRows: Array<[string, string, number, number]> = [
    ['市场推广', '广告投放', 50000, 32000],
    ['人员成本', '工资与社保', 120000, 120000],
    ['办公费用', '软件订阅', 8000, 5600],
    ['学习培训', '课程与书籍', 6000, 0],
    ['差旅交通', '出差预算', 10000, 4500],
  ]
  sampleRows.forEach(([category, item, budget, actual], index) => {
    const rowNumber = index + 2
    const row = sheet.addRow([category, item, budget, actual, null])
    row.getCell(5).value = {
      formula: `C${rowNumber}-D${rowNumber}`,
      result: budget - actual,
    }
    row.getCell(3).numFmt = '¥#,##0.00'
    row.getCell(4).numFmt = '¥#,##0.00'
    row.getCell(5).numFmt = '¥#,##0.00'
  })
  const totalBudget = sampleRows.reduce((sum, row) => sum + row[2], 0)
  const totalActual = sampleRows.reduce((sum, row) => sum + row[3], 0)
  const totalRow = sheet.addRow([
    '合计',
    '',
    { formula: 'SUM(C2:C6)', result: totalBudget },
    { formula: 'SUM(D2:D6)', result: totalActual },
    { formula: 'SUM(E2:E6)', result: totalBudget - totalActual },
  ])
  totalRow.font = { bold: true, name: 'HarmonyOS Sans SC' }
  totalRow.getCell(3).numFmt = '¥#,##0.00'
  totalRow.getCell(4).numFmt = '¥#,##0.00'
  totalRow.getCell(5).numFmt = '¥#,##0.00'
  styleSheetHeader(sheet)
  applyHarmonyExcelFont(sheet)
  sheet.autoFilter = 'A1:E6'
  const content = await workbook.xlsx.writeBuffer()
  const patched = applyHarmonyXlsxFontPackage(Buffer.isBuffer(content) ? content : Buffer.from(content))
  if (!patched) throw new Error('预算表模板生成失败：无法写入项目字体主题')
  return patched
}

async function buildProjectTrackerXlsx(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'IHUI AI'
  workbook.lastModifiedBy = 'IHUI AI'
  workbook.created = new Date()
  workbook.modified = new Date()
  const sheet = workbook.addWorksheet('项目进度表', {
    views: [{ state: 'frozen', ySplit: 1 }],
  })
  sheet.columns = [
    { header: '任务', key: 'task', width: 24 },
    { header: '负责人', key: 'owner', width: 14 },
    { header: '开始日期', key: 'start', width: 14 },
    { header: '截止日期', key: 'due', width: 14 },
    { header: '状态', key: 'status', width: 14 },
    { header: '进度', key: 'progress', width: 12 },
  ]
  const rows: Array<[string, string, string, string, string, number]> = [
    ['需求梳理', '向明', '2026-12-01', '2026-12-05', '已完成', 1],
    ['方案设计', '李华', '2026-12-06', '2026-12-10', '进行中', 0.6],
    ['开发实现', '王敏', '2026-12-11', '2026-12-20', '未开始', 0],
    ['测试验收', '赵敏', '2026-12-21', '2026-12-25', '未开始', 0],
    ['上线复盘', '向明', '2026-12-26', '2026-12-28', '未开始', 0],
  ]
  for (const values of rows) {
    const row = sheet.addRow(values)
    row.getCell(6).numFmt = '0%'
  }
  ;(
    sheet as unknown as { dataValidations: { add(range: string, options: unknown): void } }
  ).dataValidations.add('E2:E6', {
    type: 'list',
    allowBlank: true,
    formulae: ['"未开始,进行中,已完成,已延期"'],
  })
  styleSheetHeader(sheet)
  applyHarmonyExcelFont(sheet)
  sheet.autoFilter = 'A1:F6'
  const content = await workbook.xlsx.writeBuffer()
  const patched = applyHarmonyXlsxFontPackage(Buffer.isBuffer(content) ? content : Buffer.from(content))
  if (!patched) throw new Error('项目进度表模板生成失败：无法写入项目字体主题')
  return patched
}

async function writeHarmonyPptx(pptx: pptxgen): Promise<Buffer> {
  const raw = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer
  return Buffer.from(await applyHarmonyPptxThemeFont(raw))
}

function createDeck(title: string): pptxgen {
  const pptx = new pptxgen()
  pptx.layout = 'LAYOUT_16x9'
  pptx.author = 'IHUI AI'
  pptx.company = 'IHUI AI'
  pptx.title = title
  return pptx
}

function addDeckCover(pptx: pptxgen, title: string, subtitle: string): void {
  const slide = pptx.addSlide()
  slide.background = { color: '0F172A' }
  slide.addText(title, {
    x: 0.8,
    y: 1.5,
    w: 8.4,
    h: 1.2,
    fontSize: 36,
    bold: true,
    fontFace: 'HarmonyOS Sans SC',
    align: 'center',
    color: 'FFFFFF',
  })
  slide.addText(subtitle, {
    x: 1.0,
    y: 2.9,
    w: 8.0,
    h: 0.7,
    fontSize: 18,
    fontFace: 'HarmonyOS Sans SC',
    align: 'center',
    color: 'CBD5E1',
  })
}

function addDeckContent(pptx: pptxgen, title: string, bullets: readonly string[]): void {
  const slide = pptx.addSlide()
  slide.background = { color: 'FFFFFF' }
  slide.addText(title, {
    x: 0.8,
    y: 0.6,
    w: 8.4,
    h: 0.8,
    fontSize: 28,
    bold: true,
    fontFace: 'HarmonyOS Sans SC',
    color: '1F7A5C',
  })
  bullets.forEach((line, index) => {
    slide.addText(`• ${line}`, {
      x: 0.9,
      y: 1.7 + index * 0.75,
      w: 8.2,
      h: 0.55,
      fontSize: 18,
      fontFace: 'HarmonyOS Sans SC',
      color: '374151',
    })
  })
}

async function buildPitchDeckPptx(): Promise<Buffer> {
  const pptx = createDeck('项目路演')
  addDeckCover(pptx, '项目路演', '项目名称 · 汇报人 · 日期')
  addDeckContent(pptx, '问题与机会', [
    '目标用户与核心场景',
    '当前流程中的主要痛点',
    '市场机会与规模判断',
  ])
  addDeckContent(pptx, '解决方案', [
    '核心产品与差异化价值',
    '关键功能与体验亮点',
    '商业模式与增长路径',
  ])
  addDeckContent(pptx, '下一步计划', [
    '近期里程碑与时间节点',
    '所需资源与团队分工',
    '行动计划与预期成果',
  ])
  return writeHarmonyPptx(pptx)
}

async function buildQuarterlyReportPptx(): Promise<Buffer> {
  const pptx = createDeck('季度工作汇报')
  addDeckCover(pptx, '季度工作汇报', '季度 · 部门 · 汇报人')
  addDeckContent(pptx, '核心指标', [
    '目标完成率与关键数据',
    '新增客户与业务增长',
    '留存、复购与效率变化',
  ])
  addDeckContent(pptx, '重点进展', [
    '本季度完成的重要项目',
    '关键突破与经验沉淀',
    '存在的问题与改进动作',
  ])
  addDeckContent(pptx, '下季度计划', ['下季度核心目标', '重点任务与里程碑', '资源需求与风险预案'])
  return writeHarmonyPptx(pptx)
}

/** 生成空白 PPTX:16:9 单页,带标题与正文提示文字,直接可进入统一演示编辑器继续改。 */
async function buildEmptyPptx(): Promise<Buffer> {
  const pptx = createDeck('未命名演示文稿')
  const slide = pptx.addSlide()
  slide.addText('单击此处添加标题', {
    x: 0.8,
    y: 1.6,
    w: 8.4,
    h: 1.1,
    fontSize: 32,
    bold: true,
    fontFace: 'HarmonyOS Sans SC',
    align: 'center',
    color: '1F2937',
  })
  slide.addText('单击此处添加正文', {
    x: 1.2,
    y: 2.9,
    w: 7.6,
    h: 2.2,
    fontSize: 18,
    fontFace: 'HarmonyOS Sans SC',
    align: 'center',
    color: '6B7280',
  })
  return writeHarmonyPptx(pptx)
}

/** 生成空白 XLSX:一个空工作表,供电子表格编辑器打开后直接录入(默认字体 HarmonyOS Sans SC)。 */
async function buildEmptyXlsx(): Promise<Buffer> {
  return buildHarmonyEmptyXlsxBuffer()
}

export async function buildBlankOfficeFile(
  kind: BlankOfficeKind,
  template?: OfficeTemplateId,
): Promise<BlankOfficeFile> {
  if (template && !isOfficeTemplateForKind(kind, template)) {
    throw new Error('office template kind mismatch')
  }
  const meta = BLANK_OFFICE_META[kind]
  let buffer: Buffer
  if (kind === 'docx') {
    const spec = template ? DOCX_TEMPLATE_SPECS[template] : undefined
    buffer = spec ? buildDocx({ ...spec, generatedAt: new Date() }) : buildEmptyDocx()
  } else if (kind === 'xlsx') {
    buffer =
      template === 'budget'
        ? await buildBudgetXlsx()
        : template === 'project-tracker'
          ? await buildProjectTrackerXlsx()
          : await buildEmptyXlsx()
  } else {
    buffer =
      template === 'pitch-deck'
        ? await buildPitchDeckPptx()
        : template === 'quarterly-report'
          ? await buildQuarterlyReportPptx()
          : await buildEmptyPptx()
  }
  return { kind, buffer, mimeType: meta.mimeType, ext: meta.ext }
}

/** 规范化新建文件名:去非法字符、去重复扩展名,并补齐目标扩展名。 */
export function normalizeBlankFileName(input: string | undefined, kind: BlankOfficeKind): string {
  const fallback = kind === 'docx' ? '未命名文档' : kind === 'xlsx' ? '未命名表格' : '未命名演示'
  const trimmed = (input ?? '').trim()
  const stripped = trimmed.replace(/\.(docx|xlsx|pptx)$/i, '')
  const clean = stripped
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .trim()
    .slice(0, 80)
  const base = clean || fallback
  return `${base}.${kind}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
