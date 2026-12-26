/**
 * 社保/医保停保参保材料自动生成。
 *
 * 官方网上申报中部分停保事项要求上传参保登记表/停保申请材料。此前必须由用户
 * 自己找表格、填写、上传；这里改为直接根据已实名参保档案与本次停保申请信息
 * 生成标准 A4 PDF，由后端自动挂到代办任务上，用户无需手工准备表格。
 * 身份证照片等官方另需的原始证件仍可由用户在页面补充上传。
 */
import PDFKit from 'pdfkit'

import { makeDateTimePartTextReader } from '@ihui/shared/utils/date-utils'

import { pdfBodyFontName, pdfBoldFontName, registerPdfChineseFonts } from '../pdf-service.js'

/** 各类停保事项官方要求的参保材料上限（服务端唯一口径）。 */
const STOP_MATERIAL_LIMITS: Record<string, number> = {
  personnel_stop: 3,
  medical_stop: 3,
  resident_medical_stop: 3,
}

export function stopMaterialLimit(jobType: string): number {
  return STOP_MATERIAL_LIMITS[jobType] ?? 0
}

/** 该事项是否应由系统自动生成首份参保材料（需要材料且任务上还没有材料）。 */
export function shouldAutoGenerateStopMaterial(
  jobType: string,
  existingMaterialCount: number,
): boolean {
  return stopMaterialLimit(jobType) > 0 && existingMaterialCount === 0
}

interface StopApplicationMaterialInput {
  jobType: string
  jobLabel: string
  periodMonth: string
  subjectName: string
  subjectIdCard: string
  phone?: string | null
  regionName?: string | null
  stopReason?: string | null
  stopNote?: string | null
  stopDate?: string | null
  generatedAt?: Date
}

interface GeneratedStopMaterial {
  filename: string
  mimeType: 'application/pdf'
  buffer: Buffer
}

function documentTitle(input: StopApplicationMaterialInput): string {
  // 人社：平台要求上传解除或终止劳动合同证明书；医保：要求上传加盖公章的《职工基本医疗保险参保登记表》
  if (input.jobType === 'personnel_stop') return '单位职工停保登记申请材料'
  if (input.jobType === 'medical_stop') return '职工基本医疗保险参保登记表（暂停参保）'
  if (input.jobType === 'resident_medical_stop') return '城乡居民基本医疗保险停保申请材料'
  if (input.jobType === 'flexible_hrss_stop') return '灵活就业人员企业职工基本养老保险停保申请材料'
  if (input.jobType === 'flexible_medical_stop') return '灵活就业人员职工基本医疗保险停保申请材料'
  return `${input.jobLabel || '社保医保'}停保申请材料`
}

function applicationText(input: StopApplicationMaterialInput): string {
  if (input.jobType === 'personnel_stop') {
    return '申请办理单位职工停保登记（企业职工基本养老保险、失业保险、工伤保险暂停缴费）'
  }
  if (input.jobType === 'medical_stop') {
    return '申请办理单位职工基本医疗保险暂停参保（减员）'
  }
  if (input.jobType === 'resident_medical_stop') {
    return '申请办理城乡居民基本医疗保险暂停参保（停保）'
  }
  if (input.jobType === 'flexible_hrss_stop') {
    return '申请办理灵活就业人员企业职工基本养老保险暂停缴费（停保）'
  }
  if (input.jobType === 'flexible_medical_stop') {
    return '申请办理灵活就业人员职工基本医疗保险暂停缴费（停保）'
  }
  return `申请办理${input.jobLabel || '社保医保'}停保`
}

function insuredTypeText(input: StopApplicationMaterialInput): string {
  if (input.jobType === 'personnel_stop') return '单位职工（企业职工基本养老保险、失业保险、工伤保险）'
  if (input.jobType === 'medical_stop') return '单位职工（职工基本医疗保险、生育保险）'
  if (input.jobType === 'resident_medical_stop') return '城乡居民基本医疗保险'
  if (input.jobType === 'flexible_hrss_stop') return '灵活就业人员（企业职工基本养老保险）'
  if (input.jobType === 'flexible_medical_stop') return '灵活就业人员（职工基本医疗保险）'
  return input.jobLabel || '社会保险'
}

function safeFilenamePart(value: string): string {
  return (
    value
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
      .trim()
      .slice(0, 30) || '参保人'
  )
}

export function stopApplicationMaterialFilename(input: StopApplicationMaterialInput): string {
  return `停保申请材料-${safeFilenamePart(input.subjectName)}-${input.periodMonth}.pdf`
}

function formatDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const pick = makeDateTimePartTextReader(parts)
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

function renderStopMaterialPdf(input: StopApplicationMaterialInput): Promise<Buffer> {
  const generatedAt = input.generatedAt ?? new Date()
  const title = documentTitle(input)
  const bodyFont = pdfBodyFontName()
  const boldFont = pdfBoldFontName()
  const doc = new PDFKit({ size: 'A4', margin: 56, info: { Title: title } })
  const chunks: Buffer[] = []
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  registerPdfChineseFonts(doc)

  const left = 56
  const width = 483
  const labelColor = '#4b5563'
  const textColor = '#111827'
  const lineColor = '#cbd5e1'

  doc.font(boldFont).fontSize(20).fillColor(textColor).text(title, left, 64, {
    align: 'center',
    width,
  })
  doc
    .font(bodyFont)
    .fontSize(10.5)
    .fillColor(labelColor)
    .text('参保人信息与停保申请（依据本人已实名参保档案自动生成）', left, 96, {
      align: 'center',
      width,
    })
  doc
    .moveTo(left, 122)
    .lineTo(left + width, 122)
    .lineWidth(1)
    .strokeColor(lineColor)
    .stroke()

  let y = 142
  const section = (heading: string) => {
    doc.font(boldFont).fontSize(12.5).fillColor(textColor).text(heading, left, y)
    y += 22
  }
  const row = (label: string, value: string) => {
    const display = value.trim() || '—'
    doc.font(boldFont).fontSize(11).fillColor(labelColor).text(label, left, y, { width: 92 })
    const valueHeight = doc
      .font(bodyFont)
      .fontSize(11)
      .fillColor(textColor)
      .heightOfString(display, { width: width - 100, lineGap: 4 })
    doc
      .font(bodyFont)
      .fontSize(11)
      .fillColor(textColor)
      .text(display, left + 100, y, {
        width: width - 100,
        lineGap: 4,
      })
    y += Math.max(24, valueHeight + 11)
  }

  section('一、参保人基本信息')
  row('姓名', input.subjectName)
  row('身份证号', input.subjectIdCard)
  row('联系电话', input.phone ?? '')
  row('参保类型', insuredTypeText(input))
  row('参保地区', input.regionName ?? '')

  y += 8
  section('二、停保申请信息')
  row('申请事项', applicationText(input))
  row('停保原因', input.stopReason ?? '')
  row('停保日期', input.stopDate ?? '')
  row('备注', input.stopNote ?? '')

  y += 8
  section('三、申请人确认')
  const commitment =
    '本人确认以上信息与本人实名参保档案一致，自愿申请办理上述停保事项。本人已知悉停保生效后相关险种待遇将按规定暂停；今后如需继续参保，将另行办理参保登记。'
  doc.font(bodyFont).fontSize(11).fillColor(textColor).text(commitment, left, y, {
    width,
    lineGap: 5,
  })
  y += doc.heightOfString(commitment, { width, lineGap: 5 }) + 26
  doc
    .font(bodyFont)
    .fontSize(11)
    .fillColor(textColor)
    .text(`申请人（签名）：${input.subjectName}`, left, y)
  doc.text(`申请日期：${input.stopDate || formatDate(generatedAt)}`, left + 260, y)
  y += 36
  doc
    .font(bodyFont)
    .fontSize(9.5)
    .fillColor(labelColor)
    .text(`材料生成日期：${formatDate(generatedAt)} · 第 1 页 / 共 1 页`, left, 748, {
      align: 'center',
      width,
    })

  doc.end()
  return finished
}

/** 生成直接可上传官方网上申报系统的参保材料 PDF。 */
export async function generateStopApplicationMaterial(
  input: StopApplicationMaterialInput,
): Promise<GeneratedStopMaterial> {
  if (!input.subjectName.trim() || !input.subjectIdCard.trim()) {
    throw new Error('缺少参保人姓名或身份证号，无法自动生成停保申请材料')
  }
  const buffer = await renderStopMaterialPdf(input)
  if (buffer.length < 512 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('停保申请材料生成失败，未得到有效 PDF 文件')
  }
  return {
    filename: stopApplicationMaterialFilename(input),
    mimeType: 'application/pdf',
    buffer,
  }
}