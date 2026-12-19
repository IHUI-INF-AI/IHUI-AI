// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 数电票 XML 解析(2026-12-08 立,补"票源自动入库"缺的最后一环)。
 *
 * 立因:发票验真与票源采集卡在"没有外部查验接口、没有 OCR 预算"。
 * 但数电票(全电发票)本身是**结构化 XML**——邮箱/票夹下载到的 .xml 就是原始报文,
 * 里面发票号码、开票日期、购销方、金额、税额、税率全是字段,不需要 OCR、不需要联网。
 * 本服务只做一件事:把这份报文摊成系统发票台账的字段,确定性、零成本、可单测。
 *
 * 口径纪律:
 *   · 字段按"候选名列"取值(数电票 / 旧电子发票 / 部分服务商命名各不同),取不到不猜;
 *   · 金额全部走分整数,税额缺失时只用 价税合计−不含税 或 不含税×税率 两种恒等式补,
 *     补不出就跳过该票并说明缺哪一项;
 *   · 票号/日期/金额三者任一缺失 ⇒ 跳过(不生成一张"半个"发票);
 *   · 方向(进/销)由调用方给:报文里没有可靠的进销标记,不从票面猜。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { AppError } from '../../errors/AppError.js'
import { fromCents, toCents } from './money.js'

export interface ParsedInvoiceXml {
  direction: 'input' | 'output'
  invoiceType: 'special' | 'general' | 'electronic' | 'electronic_special'
  invoiceCode?: string
  invoiceNo: string
  invoiceDate: string
  period: string
  sellerName?: string
  sellerTaxNo?: string
  buyerName?: string
  buyerTaxNo?: string
  amountExclTax: string
  taxRate?: string
  taxAmount?: string
  totalAmount?: string
  source: 'import'
  sourceRef?: string
  remark?: string
}

export interface InvoiceXmlItem {
  name?: string
  xml: string
}

export interface InvoiceXmlBatchResult {
  invoices: ParsedInvoiceXml[]
  skipped: Array<{ name: string; reason: string }>
  warnings: string[]
}

/** 同名标签在报文里可能多处出现(明细行),这里只取第一处并按候选优先。 */
type TagIndex = Map<string, string[]>

const CANDIDATES: Record<string, string[]> = {
  invoiceNo: ['invoiceNumber', 'einvoiceNumber', 'invoiceNo', 'invoice_number', '发票号码', '票号'],
  invoiceDate: [
    'issueTime',
    'issuetime',
    'invoiceDate',
    'billingDate',
    'issueDate',
    'requesttime',
    '开票日期',
    '开票时间',
  ],
  sellerName: ['sellersimplename', 'sellername', 'sellerName', '销方名称', '销售方名称', '销售方'],
  sellerTaxNo: ['selleridnum', 'sellertaxnum', 'sellertaxno', '销方纳税人识别号', '销售方纳税人识别号'],
  buyerName: ['buyersimplename', 'buyername', 'buyerName', '购方名称', '购买方名称', '购买方'],
  buyerTaxNo: ['buyeridnum', 'buyertaxnum', 'buyertaxno', '购方纳税人识别号', '购买方纳税人识别号'],
  amountExclTax: [
    'totalamwithouttax',
    'amountwithouttax',
    'totalamountwithouttax',
    'je',
    '合计金额',
    '不含税金额',
    '金额',
  ],
  taxAmount: ['totaltaxam', 'totaltaxamount', 'totaltax', 'se', '合计税额', '税额'],
  totalAmount: [
    'totaltax-includedamount',
    'totaltaxincludedamount',
    'jshj',
    'totalamount',
    '价税合计',
    '价税合计金额',
  ],
  taxRate: ['taxrate', 'sl', '税率'],
  invoiceType: ['invoicetype', '发票票种', '票种'],
  invoiceCode: ['invoicecode', '发票代码', '代码'],
}

function localName(raw: string): string {
  const i = raw.indexOf(':')
  return (i >= 0 ? raw.slice(i + 1) : raw).toLowerCase()
}

function textOf(inner: string): string {
  return inner
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d)))
    .trim()
}

function buildIndex(xml: string): TagIndex {
  const idx: TagIndex = new Map()
  // 只取**叶子标签**的直连文本(到下一个 '<' 为止):
  // 容器标签(如 <EInvoiceData>)内含子标签,若用"配对开闭标签"的正则会一次吃掉整份文档,
  // 结果除根节点外一个字段也索引不到(2026-12-08 单测当场咬住的那一型)。
  const src = xml.replace(/<!\[CDATA\[/g, '').replace(/\]\]>/g, '')
  const re = /<([A-Za-z_][\w:.\-]*)(?:\s[^>]*)?>([^<]*)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src)) !== null) {
    const key = localName(m[1]!)
    const val = textOf(m[2]!)
    if (!val) continue
    const arr = idx.get(key)
    if (arr) arr.push(val)
    else idx.set(key, [val])
  }
  return idx
}

function pick(idx: TagIndex, key: string): string | undefined {
  for (const cand of CANDIDATES[key] ?? []) {
    const arr = idx.get(cand.toLowerCase())
    if (arr && arr.length > 0 && arr[0] && arr[0].trim()) return arr[0].trim()
  }
  return undefined
}

/** 20260105 / 2026/01/05 / 2026-01-05 10:20:30 ⇒ 2026-01-05 */
export function normalizeInvoiceDate(raw: string): string | null {
  const s = raw.trim()
  const dashed = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s)
  if (dashed) {
    const [, y, mo, d] = dashed
    const mm = mo!.padStart(2, '0')
    const dd = d!.padStart(2, '0')
    const iso = `${y}-${mm}-${dd}`
    const probe = new Date(`${iso}T00:00:00Z`)
    if (Number.isNaN(probe.getTime())) return null
    if (probe.getUTCMonth() + 1 !== Number(mm) || probe.getUTCDate() !== Number(dd)) return null
    return iso
  }
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(s)
  if (compact) {
    const iso = `${compact[1]}-${compact[2]}-${compact[3]}`
    const probe = new Date(`${iso}T00:00:00Z`)
    if (Number.isNaN(probe.getTime())) return null
    if (probe.getUTCMonth() + 1 !== Number(compact[2]) || probe.getUTCDate() !== Number(compact[3])) return null
    return iso
  }
  return null
}

function parseAmount(raw: string | undefined): number | null {
  if (!raw) return null
  const s = raw.replace(/[¥￥,，\s]/g, '')
  if (!s) return null
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null
  return toCents(s)
}

function detectType(idx: TagIndex, rootTag: string): ParsedInvoiceXml['invoiceType'] {
  const t = (pick(idx, 'invoiceType') ?? rootTag).replace(/\s/g, '')
  if (/专用/.test(t) || /special/i.test(t)) return 'electronic_special'
  if (/普通/.test(t) || /general/i.test(t)) return 'electronic'
  return 'electronic'
}

/**
 * 单票解析。缺票号/日期/金额一律抛错,由批量层收进 skipped 并带原文原因。
 */
export function parseEInvoiceXml(
  xml: string,
  opts: { direction: 'input' | 'output'; period?: string; sourceRef?: string },
): { invoice: ParsedInvoiceXml; warnings: string[] } {
  const text = xml.replace(/^\uFEFF/, '').trim()
  if (!text) throw new AppError('XML 为空', 400, 'FIN_INVOICE_XML_EMPTY')
  if (!text.startsWith('<') && !text.startsWith('{')) {
    throw new AppError('内容既不是 XML 也不是 JSON 报文', 400, 'FIN_INVOICE_XML_BAD_FORMAT')
  }

  const warnings: string[] = []
  const idx = buildIndex(text)
  const rootTag = (/<([A-Za-z_][\w:.\-]*)/.exec(text)?.[1] ?? '').toLowerCase()

  const invoiceNo = (pick(idx, 'invoiceNo') ?? '').replace(/\s/g, '')
  if (!invoiceNo) throw new AppError('报文里取不到发票号码', 409, 'FIN_INVOICE_XML_NO_NUMBER')
  if (!/^\d{8}$|^\d{20}$/.test(invoiceNo)) {
    warnings.push(`票号 ${invoiceNo} 不是 8/20 位,按原样落库但请人工确认`)
  }

  const dateRaw = pick(idx, 'invoiceDate')
  const invoiceDate = dateRaw ? normalizeInvoiceDate(dateRaw) : null
  if (!invoiceDate) {
    throw new AppError(
      dateRaw ? `开票日期 ${dateRaw} 无法归一化成 YYYY-MM-DD` : '报文里取不到开票日期',
      409,
      'FIN_INVOICE_XML_NO_DATE',
    )
  }

  let amountCents = parseAmount(pick(idx, 'amountExclTax'))
  let taxCents = parseAmount(pick(idx, 'taxAmount'))
  const totalCents = parseAmount(pick(idx, 'totalAmount'))

  // 只允许两种恒等式补算,不做任何"估计"
  if (amountCents === null && totalCents !== null && taxCents !== null) {
    amountCents = totalCents - taxCents
    warnings.push('不含税金额按 价税合计−税额 求得')
  }
  if (taxCents === null && totalCents !== null && amountCents !== null) {
    taxCents = totalCents - amountCents
    warnings.push('税额按 价税合计−不含税 求得')
  }
  if (taxCents === null && amountCents !== null) {
    const rateRaw = pick(idx, 'taxRate')
    const rate = rateRaw ? Number(rateRaw.replace('%', '')) : NaN
    if (Number.isFinite(rate) && rate >= 0 && rate <= 1) {
      taxCents = Math.round(amountCents * rate)
      warnings.push(`税额按 不含税×税率(${rate}) 求得`)
    }
  }
  if (amountCents === null) {
    throw new AppError('报文里取不到不含税金额', 409, 'FIN_INVOICE_XML_NO_AMOUNT')
  }

  let taxRate: string | undefined
  const rateRaw = pick(idx, 'taxRate')
  if (rateRaw) {
    const rate = Number(rateRaw.replace('%', ''))
    if (Number.isFinite(rate) && rate >= 0 && rate <= 1) taxRate = rate.toFixed(4)
    else if (Number.isFinite(rate) && rate > 1 && rate <= 100) taxRate = (rate / 100).toFixed(4)
  }

  const total = totalCents ?? amountCents + (taxCents ?? 0)
  if (taxCents !== null && Math.abs(amountCents + taxCents - total) > 2) {
    warnings.push(
      `价税合计 ${fromCents(total)} 与 不含税+税额 ${fromCents(amountCents + taxCents)} 差 ${fromCents(Math.abs(amountCents + taxCents - total))}`,
    )
  }

  const period = opts.period ?? invoiceDate.slice(0, 7)
  const invoice: ParsedInvoiceXml = {
    direction: opts.direction,
    invoiceType: detectType(idx, rootTag),
    invoiceNo,
    invoiceDate,
    period,
    sellerName: pick(idx, 'sellerName'),
    sellerTaxNo: pick(idx, 'sellerTaxNo'),
    buyerName: pick(idx, 'buyerName'),
    buyerTaxNo: pick(idx, 'buyerTaxNo'),
    amountExclTax: fromCents(amountCents),
    taxRate,
    taxAmount: taxCents === null ? undefined : fromCents(taxCents),
    totalAmount: fromCents(total),
    source: 'import',
    sourceRef: opts.sourceRef,
    remark: '数电票 XML 直接解析入库',
  }
  const code = pick(idx, 'invoiceCode')
  if (code) invoice.invoiceCode = code
  return { invoice, warnings }
}

/** 批量解析:单票失败只记 skipped,不影响同批其余票。 */
export function parseEInvoiceXmlBatch(
  items: ReadonlyArray<InvoiceXmlItem>,
  opts: { direction: 'input' | 'output'; period?: string },
): InvoiceXmlBatchResult {
  const invoices: ParsedInvoiceXml[] = []
  const skipped: Array<{ name: string; reason: string }> = []
  const warned: string[] = []
  for (const [i, item] of items.entries()) {
    const name = item.name?.trim() || `第 ${i + 1} 个报文`
    try {
      const r = parseEInvoiceXml(item.xml, {
        direction: opts.direction,
        period: opts.period,
        sourceRef: item.name,
      })
      invoices.push(r.invoice)
      for (const w of r.warnings) warned.push(`${name}:${w}`)
    } catch (err) {
      skipped.push({
        name,
        reason: err instanceof AppError ? err.message : errorMessage(err),
      })
    }
  }
  return { invoices, skipped, warnings: warned }
}
