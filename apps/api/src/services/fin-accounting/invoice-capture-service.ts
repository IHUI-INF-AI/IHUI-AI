// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 票据拍照录入(2026-12-25 补)。
 *
 * 链路：图片 → 本机文字识别 → 确定性字段抽取 → 返回可编辑草稿；
 * 用户确认后才写发票台账，并复用既有发票自动制单生成草稿凭证。
 *
 * 边界：
 *   · 不在识别阶段直接写库，不自动申报、不自动过账；
 *   · 金额/税额/税率尽量从票面原文抽取，算不平就明确提示，不猜；
 *   · 只支持图片（PNG/JPG/WebP），PDF/OFD/XML 走既有导入渠道。
 */

import { AppError } from '../../errors/AppError.js'
import { ocrReceiptText } from '../receipt-ocr.js'
import { createInvoice } from './invoice-service.js'
import { autoVoucherForInvoices } from './invoice-auto-voucher.js'
import { ymd } from '../../utils/ymd.js'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const DATA_URI_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i
const MONEY_RE = /\d[\d,]*(?:\.\d{1,2})?/g

export type CapturedInvoiceType = 'special' | 'general' | 'electronic' | 'electronic_special'

export interface InvoiceCaptureParseOptions {
  companyTaxNo?: string | null
  /** 小规模纳税人取得的专票不得抵扣,草稿里直接置为不可抵扣 */
  taxpayerType?: string | null
  today?: string
}

export interface InvoiceCaptureDraft {
  direction: 'input' | 'output'
  invoiceType: CapturedInvoiceType
  invoiceCode: string | null
  invoiceNo: string
  invoiceDate: string
  period: string
  sellerName: string | null
  sellerTaxNo: string | null
  buyerName: string | null
  buyerTaxNo: string | null
  amountExclTax: string
  taxRate: string
  taxAmount: string
  totalAmount: string
  deductible: boolean
  confidence: number
  warnings: string[]
  looksLikeInvoice: boolean
}

function clean(value: string | null | undefined, maxLen = 200): string | null {
  if (!value) return null
  const text = value.replace(/\s+/g, ' ').trim()
  return text ? text.slice(0, maxLen) : null
}

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[：]/g, ':')
    .replace(/[，]/g, ',')
    .replace(/[（）]/g, (m) => (m === '（' ? '(' : ')'))
}

function toCents(value: number): number {
  return Math.round(value * 100)
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2)
}

function parseMoneyToken(token: string | undefined | null): number | null {
  if (!token) return null
  const n = Number(token.replace(/[,\s¥￥]/g, ''))
  if (!Number.isFinite(n) || n < 0) return null
  return n
}

function normalizeDate(y: string, m: string, d: string): string | null {
  const yy = Number(y)
  const mm = Number(m)
  const dd = Number(d)
  if (!Number.isInteger(yy) || !Number.isInteger(mm) || !Number.isInteger(dd)) return null
  if (yy < 2000 || yy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null
  const date = new Date(Date.UTC(yy, mm - 1, dd))
  if (
    date.getUTCFullYear() !== yy ||
    date.getUTCMonth() !== mm - 1 ||
    date.getUTCDate() !== dd
  ) {
    return null
  }
  return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
}

function findInvoiceDate(text: string): string | null {
  const label = /开票日期\s*:?\s*(\d{4})\s*[年\-/.]\s*(\d{1,2})\s*[月\-/.]\s*(\d{1,2})/.exec(text)
  if (label) return normalizeDate(label[1]!, label[2]!, label[3]!)
  const any = /(\d{4})\s*[年\-/.]\s*(\d{1,2})\s*[月\-/.]\s*(\d{1,2})/.exec(text)
  return any ? normalizeDate(any[1]!, any[2]!, any[3]!) : null
}

function findTaxId(segment: string): string | null {
  const labeled = /纳税人识别号\s*:?\s*([0-9A-Z]{15,20})/i.exec(segment)
  if (labeled?.[1]) return labeled[1].toUpperCase()
  const unified = /\b([0-9A-Z]{18})\b/i.exec(segment)
  return unified?.[1] ? unified[1].toUpperCase() : null
}

function findName(segment: string): string | null {
  const labeled = /名称\s*:?\s*([^\n]{2,80})/.exec(segment)
  if (!labeled?.[1]) return null
  return clean(labeled[1].split(/(?:纳税人识别号|统一社会信用代码|地址|电话|开户行)/)[0] ?? '')
}

function buyerSellerSegments(text: string): { buyer: string; seller: string } {
  const sellerAt = text.search(/(?:销售方|销方)(?:信息)?/)
  if (sellerAt <= 0) return { buyer: text, seller: '' }
  return { buyer: text.slice(0, sellerAt), seller: text.slice(sellerAt) }
}

function extractTotal(text: string): number | null {
  const patterns = [
    /价税合计\s*(?:\(小写\)|小写)?\s*[¥￥]?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/,
    /\(小写\)\s*[¥￥]?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/,
    /价税合计[^\n]{0,40}?[¥￥]\s*([0-9][0-9,]*(?:\.\d{1,2})?)/,
  ]
  for (const re of patterns) {
    const m = re.exec(text)
    const n = parseMoneyToken(m?.[1])
    if (n !== null && n > 0) return n
  }
  return null
}

function extractTaxRate(text: string): number | null {
  const labeled = /(?:税率|征收率)\s*:?\s*(\d{1,2})\s*%/.exec(text)
  const raw = labeled?.[1]
  if (!raw) return null
  const rate = Number(raw) / 100
  return Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : null
}

function extractLabeledAmount(text: string, labels: string[]): number | null {
  for (const label of labels) {
    const re = new RegExp(`${label}\\s*:?\\s*[¥￥]?\\s*([0-9][0-9,]*(?:\\.\\d{1,2})?)`)
    const m = re.exec(text)
    const n = parseMoneyToken(m?.[1])
    if (n !== null) return n
  }
  return null
}

function extractAmountAndTax(
  text: string,
  total: number | null,
  rate: number | null,
): { amount: number | null; tax: number | null; warning: string | null } {
  let amount = extractLabeledAmount(text, ['不含税金额', '金额'])
  let tax = extractLabeledAmount(text, ['税额'])

  // 发票表格下方常见「合计 ¥100.00 ¥6.00」：取“合计”与“价税合计”之间的两个金额。
  const start = text.indexOf('合计')
  const end = text.indexOf('价税合计')
  if (start >= 0) {
    const block = text.slice(start, end > start ? end : start + 120)
    const nums = block.match(MONEY_RE)?.map(parseMoneyToken).filter((n): n is number => n !== null) ?? []
    if (nums.length >= 2) {
      if (amount === null) amount = nums[0]!
      if (tax === null) tax = nums[1]!
    }
  }

  if (total !== null && tax !== null && tax <= total) {
    amount = total - tax
  }
  if (amount !== null && rate !== null && tax === null) {
    tax = amount * rate
  }
  if (total !== null && rate !== null && amount === null) {
    amount = total / (1 + rate)
    tax = total - amount
  }
  if (tax === null && total !== null && amount !== null) {
    tax = total - amount
  }
  if (amount !== null && total !== null && Math.abs(amount + (tax ?? 0) - total) > 0.011) {
    tax = total - amount
  }

  const nonNegative = (v: number) => (Number.isFinite(v) && v >= 0 ? v : null)
  const resultAmount = amount === null ? null : nonNegative(amount)
  const resultTax = tax === null ? null : nonNegative(tax)
  if (resultTax === null) {
    return { amount: resultAmount, tax: null, warning: '未识别到税额，请人工核对或补填' }
  }
  return { amount: resultAmount, tax: resultTax, warning: null }
}

function inferInvoiceType(text: string): CapturedInvoiceType {
  const hasSpecial = /专用发票/.test(text)
  const hasElectronic = /电子|数电|全电/.test(text)
  if (hasSpecial) return hasElectronic ? 'electronic_special' : 'special'
  if (hasElectronic) return 'electronic'
  return 'general'
}

/**
 * 纯函数：把票据 OCR 原文解析成可编辑草稿。
 * 解析失败不抛错，以 warnings 和较低 confidence 交给页面人工确认。
 */
export function parseInvoiceText(
  rawText: string,
  options: InvoiceCaptureParseOptions = {},
): InvoiceCaptureDraft {
  const text = normalizeText(rawText)
  const warnings: string[] = []
  const invoiceNo = /发票号码\s*:?\s*([0-9]{8,20})/.exec(text)?.[1] ?? ''
  const invoiceCode = /发票代码\s*:?\s*([0-9]{10,12})/.exec(text)?.[1] ?? null
  const parsedDate = findInvoiceDate(text)
  const today = options.today ?? ymd(new Date())
  const invoiceDate = parsedDate ?? today
  if (!parsedDate) warnings.push('未识别到开票日期，已暂用今天日期，请核对')
  if (!invoiceNo) warnings.push('未识别到发票号码，请手动填写后再保存')

  const { buyer, seller } = buyerSellerSegments(text)
  const buyerName = findName(buyer)
  const sellerName = findName(seller || text)
  const buyerTaxNo = findTaxId(buyer)
  const sellerTaxNo = findTaxId(seller)
  const companyTaxNo = options.companyTaxNo?.trim().toUpperCase() || null
  const direction: 'input' | 'output' =
    companyTaxNo && sellerTaxNo && companyTaxNo === sellerTaxNo ? 'output' : 'input'

  const invoiceType = inferInvoiceType(text)
  const total = extractTotal(text)
  const rate = extractTaxRate(text)
  const { amount, tax, warning } = extractAmountAndTax(text, total, rate)
  if (warning) warnings.push(warning)
  if (total === null) warnings.push('未识别到价税合计，请核对金额')
  if (rate === null && (amount === null || tax === null)) {
    warnings.push('未识别到税率/征收率，请核对')
  }

  const resolvedTotal = total ?? (amount !== null && tax !== null ? amount + tax : null)
  const resolvedAmount =
    amount ?? (resolvedTotal !== null && tax !== null ? resolvedTotal - tax : null)
  const resolvedTax = tax ?? (resolvedTotal !== null && resolvedAmount !== null ? resolvedTotal - resolvedAmount : null)
  const resolvedRate =
    rate ??
    (resolvedAmount && resolvedTax !== null ? resolvedTax / resolvedAmount : 0)

  if (resolvedAmount === null || resolvedAmount <= 0) {
    warnings.push('未识别到有效的不含税金额，请手动填写')
  }
  if (resolvedTax !== null && resolvedAmount && resolvedAmount > 0) {
    const expected = resolvedAmount * resolvedRate
    if (Math.abs(expected - resolvedTax) > 0.011) {
      warnings.push('识别出的税额与金额×税率不一致，请核对税率或金额')
    }
  }
  if (!buyerTaxNo) warnings.push('未识别到购买方税号，请核对')
  if (!sellerTaxNo) warnings.push('未识别到销售方税号，请核对')

  const looksLikeInvoice =
    /发票/.test(text) && (Boolean(invoiceNo) || total !== null || /价税合计/.test(text))
  if (!looksLikeInvoice) {
    warnings.push('这张图片可能不是发票，请确认后手工填写或换一张清晰图片')
  }

  const confidenceParts = [
    invoiceNo ? 25 : 0,
    parsedDate ? 15 : 0,
    resolvedTotal !== null ? 20 : 0,
    resolvedTax !== null ? 10 : 0,
    buyerName || sellerName ? 10 : 0,
    buyerTaxNo || sellerTaxNo ? 10 : 0,
    /发票/.test(text) ? 10 : 0,
  ]
  const confidence = Math.max(
    0,
    Math.min(100, confidenceParts.reduce((a, b) => a + b, 0) - (looksLikeInvoice ? 0 : 20)),
  )

  return {
    direction,
    invoiceType,
    invoiceCode,
    invoiceNo,
    invoiceDate,
    period: invoiceDate.slice(0, 7),
    sellerName,
    sellerTaxNo,
    buyerName,
    buyerTaxNo,
    amountExclTax: fromCents(toCents(resolvedAmount ?? 0)),
    taxRate: resolvedRate.toFixed(4),
    taxAmount: fromCents(toCents(resolvedTax ?? 0)),
    totalAmount: fromCents(toCents(resolvedTotal ?? (resolvedAmount ?? 0) + (resolvedTax ?? 0))),
    deductible:
      options.taxpayerType !== 'small' &&
      direction === 'input' &&
      (invoiceType === 'special' || invoiceType === 'electronic_special'),
    confidence,
    warnings,
    looksLikeInvoice,
  }
}

function imageBytes(image: string): number {
  const comma = image.indexOf(',')
  if (comma < 0) return 0
  const b64 = image.slice(comma + 1).replace(/\s+/g, '')
  return Math.floor((b64.length * 3) / 4)
}

/** 识别一张票据图片，返回草稿；本机 OCR 不可用时明确报错，不偷偷调用付费模型。 */
export async function analyzeInvoiceImage(
  image: string,
  options: InvoiceCaptureParseOptions = {},
): Promise<{ draft: InvoiceCaptureDraft; engine: 'local-ocr' }> {
  if (!DATA_URI_RE.test(image)) {
    throw new AppError('仅支持 PNG、JPG、WebP 格式的票据图片', 400, 'INVOICE_IMAGE_INVALID')
  }
  if (imageBytes(image) > MAX_IMAGE_BYTES) {
    throw new AppError('图片不能超过 8MB，请压缩后再试', 400, 'INVOICE_IMAGE_TOO_LARGE')
  }
  const ocr = await ocrReceiptText(image)
  const text = ocr?.text?.trim() ?? ''
  if (!text) {
    throw new AppError(
      '图片里没有识别到文字，请靠近一点、保持光线均匀后重拍',
      422,
      'INVOICE_OCR_EMPTY',
    )
  }
  return { draft: parseInvoiceText(text, options), engine: 'local-ocr' }
}

export interface SaveCapturedInvoiceInput {
  direction: 'input' | 'output'
  invoiceType?: CapturedInvoiceType | undefined
  invoiceCode?: string | undefined
  invoiceNo: string
  invoiceDate: string
  period: string
  sellerName?: string | undefined
  sellerTaxNo?: string | undefined
  buyerName?: string | undefined
  buyerTaxNo?: string | undefined
  amountExclTax: string | number
  taxRate?: string | number | undefined
  taxAmount?: string | number | undefined
  totalAmount?: string | number | undefined
  deductible?: boolean | undefined
}

/**
 * 保存用户确认后的票据，并生成草稿凭证（不直接过账）。
 * 发票写入失败（例如重复票号）直接返回明确错误；凭证生成失败不影响已保存的发票。
 */
export async function saveCapturedInvoice(
  ledgerId: string,
  input: SaveCapturedInvoiceInput,
  userId?: string | null,
) {
  const invoice = await createInvoice(
    ledgerId,
    {
      ...input,
      source: 'manual',
      remark: 'AI票据拍照识别，用户确认后保存',
    },
    userId ?? null,
  )
  const voucherResult = await autoVoucherForInvoices(ledgerId, [invoice.id], userId ?? null)
  const voucherId = voucherResult.created[0] ?? null
  const voucherError = voucherResult.failed[0]?.message ?? null
  return { invoice, voucherId, voucherError }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
