// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍‍​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方个人网厅「缴费/欠费」与「办件结果」文本解析(2026-12-20)。
 *
 * 只做纯文本规则解析,不连浏览器、不写库:
 *   · 从已登录页面正文中识别按月缴费记录、欠费险种与金额;
 *   · 从办件查询/办理进度页面正文中识别审核通过、审核中、退回及原因。
 *
 * 识别原则:宁可少认,不把菜单字、表头或别处数字当成金额和结论。
 */

export type OfficialInsuranceKind = 'pension' | 'medical' | 'both'
export type OfficialPaymentStatus = 'paid' | 'arrears' | 'pending'

export interface OfficialPaymentRecord {
  periodMonth: string
  pensionAmount?: number
  medicalAmount?: number
  totalAmount?: number
  status: OfficialPaymentStatus
  insurance: OfficialInsuranceKind
  paidAt?: string
  voucherNo?: string
  /** 页面原文摘录,供界面核对,不参与金额计算 */
  snippet: string
}

export interface OfficialArrearsItem {
  periodMonth: string
  insurance: OfficialInsuranceKind
  label: string
  amount: number | null
  guidance: string
}

export interface OfficialPaymentParseResult {
  records: OfficialPaymentRecord[]
  arrears: OfficialArrearsItem[]
}

const MONTH_TOKEN = /^(20\d{2})\s*(?:[-/.年])\s*(\d{1,2})\s*月?$/
const DATE_TOKEN = /^20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}$/
const AMOUNT_TOKEN = /^(?:[¥￥]\s*)?(\d{1,7}(?:,\d{3})*(?:\.\d{1,2})?)(?:元)?$/

function normalizePeriod(raw: string): string | null {
  const matched = raw.trim().match(/^(20\d{2})\s*(?:[-/.年])\s*(\d{1,2})\s*月?$/)
  if (!matched) return null
  const year = Number(matched[1])
  const month = Number(matched[2])
  if (!Number.isInteger(year) || year < 1990 || year > 2100 || month < 1 || month > 12) return null
  return `${year}-${String(month).padStart(2, '0')}`
}

function normalizeDate(raw: string): string | undefined {
  const matched = raw.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/)
  if (!matched) return undefined
  const year = Number(matched[1])
  const month = Number(matched[2])
  const day = Number(matched[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function detectInsurance(text: string): OfficialInsuranceKind {
  const pension = /养老|基本养老保险|职工养老|城乡居民养老/.test(text)
  const medical = /医疗|医保|基本医疗保险|职工医疗|居民医保/.test(text)
  if (pension && medical) return 'both'
  if (medical) return 'medical'
  if (pension) return 'pension'
  return 'both'
}

function toAmount(raw: string | undefined): number | undefined {
  if (!raw) return undefined
  const value = Number(raw.replace(/,/g, ''))
  if (!Number.isFinite(value) || value < 0 || value > 99_999_999) return undefined
  return Math.round(value * 100) / 100
}

function amountBeforeLabel(window: string, labels: string[]): number | undefined {
  for (const label of labels) {
    const pattern = new RegExp(`${label}\\s*[:：]?\\s*[¥￥]?\\s*([\\d,]+(?:\\.\\d{1,2})?)`, 'i')
    const value = toAmount(pattern.exec(window)?.[1])
    if (value !== undefined) return value
  }
  return undefined
}

function voucherFrom(window: string): string | undefined {
  const matched = window.match(
    /(?:税票号码|票据号码|凭证号|缴款书号|流水号|业务流水号)\s*[:：]?\s*([A-Za-z0-9-]{6,40})/,
  )
  return matched?.[1]
}

function containsNegatedArrears(text: string): boolean {
  return /(?:无欠费|不欠费|没有欠费|无欠缴)/.test(text)
}

function statusFrom(window: string): OfficialPaymentStatus | null {
  const cleaned = window.replace(/实缴金额|应缴金额|缴费金额/g, '金额')
  if (!containsNegatedArrears(cleaned) && /(?:欠费|欠缴|未缴|应缴未缴)/.test(cleaned)) return 'arrears'
  if (/(?:待缴|未到账|待入账)/.test(cleaned) && !/(?:已缴|已入库|已到账)/.test(cleaned)) return 'pending'
  if (/(?:已缴|已缴费|已入库|已到账|缴费成功|代缴成功)/.test(cleaned)) return 'paid'
  return null
}

function parseRecordWindow(periodMonth: string, window: string): OfficialPaymentRecord | null {
  const status = statusFrom(window)
  if (!status) return null
  const insurance = detectInsurance(window)
  const totalExplicit = amountBeforeLabel(window, [
    '缴费合计',
    '实缴合计',
    '实缴金额',
    '缴费金额',
    '实缴总额',
    '合计',
    '总金额',
    '应缴金额',
  ])
  const pensionAmount = amountBeforeLabel(window, ['养老(?:保险)?(?:实缴|缴费)?金额', '养老(?:保险)?费'])
  const medicalAmount = amountBeforeLabel(window, ['医疗(?:保险)?(?:实缴|缴费)?金额', '医疗(?:保险)?费'])
  const tokens = window.split(/[|\n\t ]+/).filter(Boolean)
  const numeric: number[] = []
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]!
    if (DATE_TOKEN.test(token) || MONTH_TOKEN.test(token)) continue
    const prev = tokens[i - 1] ?? ''
    if (/基数|比例|费率/.test(prev)) continue
    const matched = token.match(AMOUNT_TOKEN)
    if (!matched) continue
    const value = toAmount(matched[1])
    if (value === undefined) continue
    if (!token.includes('.') && value < 100) continue
    numeric.push(value)
  }
  // 没有字段标签的多列表格:基数在前、实缴金额在后,取状态前最后一个数值,避免把基数当缴费额
  const guessed = numeric.length ? numeric[numeric.length - 1] : undefined
  const totalAmount = totalExplicit ?? guessed
  const inferredPension =
    pensionAmount ?? (totalExplicit === undefined && insurance === 'pension' ? guessed : undefined)
  const inferredMedical =
    medicalAmount ?? (totalExplicit === undefined && insurance === 'medical' ? guessed : undefined)
  const paidAtMatch = window.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/)
  const paidAt = paidAtMatch ? normalizeDate(paidAtMatch[0]) : undefined
  if (totalAmount === undefined && inferredPension === undefined && inferredMedical === undefined) {
    return null
  }
  return {
    periodMonth,
    pensionAmount: inferredPension,
    medicalAmount: inferredMedical,
    totalAmount:
      totalAmount ?? Math.round(((inferredPension ?? 0) + (inferredMedical ?? 0)) * 100) / 100,
    status,
    insurance,
    paidAt,
    voucherNo: voucherFrom(window),
    snippet: window.replace(/\s+/g, ' ').trim().slice(0, 180),
  }
}

function mergePaymentRecords(records: OfficialPaymentRecord[]): OfficialPaymentRecord[] {
  const byMonth = new Map<string, OfficialPaymentRecord[]>()
  for (const record of records) {
    const list = byMonth.get(record.periodMonth) ?? []
    list.push(record)
    byMonth.set(record.periodMonth, list)
  }
  const merged: OfficialPaymentRecord[] = []
  for (const [periodMonth, list] of byMonth) {
    let status: OfficialPaymentStatus = 'paid'
    if (list.some((item) => item.status === 'arrears')) status = 'arrears'
    else if (list.some((item) => item.status === 'pending')) status = 'pending'
    const pensionValues = list
      .filter((item) => item.insurance === 'pension' || item.insurance === 'both')
      .map((item) => item.pensionAmount)
      .filter((value): value is number => value !== undefined)
    const medicalValues = list
      .filter((item) => item.insurance === 'medical' || item.insurance === 'both')
      .map((item) => item.medicalAmount)
      .filter((value): value is number => value !== undefined)
    const explicitTotals = list
      .map((item) => item.totalAmount)
      .filter((value): value is number => value !== undefined)
    let pensionAmount = pensionValues.length ? Math.max(...pensionValues) : undefined
    let medicalAmount = medicalValues.length ? Math.max(...medicalValues) : undefined
    const totalExplicit = explicitTotals.length ? Math.max(...explicitTotals) : undefined
    if (pensionAmount === undefined && medicalAmount === undefined && totalExplicit !== undefined) {
      const kinds = new Set(list.map((item) => item.insurance))
      if (kinds.size === 1 && kinds.has('medical')) medicalAmount = totalExplicit
      else if (kinds.size === 1 && kinds.has('pension')) pensionAmount = totalExplicit
    }
    const computed =
      (pensionAmount ?? 0) + (medicalAmount ?? 0) > 0
        ? (pensionAmount ?? 0) + (medicalAmount ?? 0)
        : undefined
    const totalAmount = computed ?? totalExplicit
    if (computed !== undefined) {
      if (pensionAmount === undefined) pensionAmount = 0
      if (medicalAmount === undefined) medicalAmount = 0
    }
    const paid = list.find((item) => item.status === 'paid')
    const ref = list.find((item) => item.voucherNo)
    merged.push({
      periodMonth,
      pensionAmount,
      medicalAmount,
      totalAmount,
      status,
      insurance: detectInsurance(list.map((item) => item.snippet).join(' ')),
      paidAt: paid?.paidAt ?? list.find((item) => item.paidAt)?.paidAt,
      voucherNo: ref?.voucherNo,
      snippet: list[0]?.snippet ?? '',
    })
  }
  return merged.sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))
}

export function arrearsGuidance(insurance: OfficialInsuranceKind): string {
  if (insurance === 'medical') {
    return '医保欠费请通过微信或支付宝“吉林税务社保缴费”补缴，或联系参保地医保经办确认；欠费期间医保待遇可能受影响，补缴到账以官方为准。'
  }
  if (insurance === 'pension') {
    return '养老保险欠费请通过微信或支付宝“吉林税务社保缴费”补缴，或联系参保地社保经办确认；灵活就业人员请在当期缴费截止日前完成。'
  }
  return '请通过微信或支付宝“吉林税务社保缴费”按险种和属期补缴欠费，或联系参保地社保、医保经办确认；补缴到账以官方为准。'
}

function findPeriodMatches(line: string): { index: number; end: number; periodMonth: string }[] {
  const out: { index: number; end: number; periodMonth: string }[] = []
  const pattern = /(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*月?/g
  let matched: RegExpExecArray | null
  while ((matched = pattern.exec(line))) {
    const after = line.slice(matched.index + matched[0].length)
    if (/^[-/.]\d{1,2}/.test(after)) continue
    const periodMonth = normalizePeriod(`${matched[1]}-${matched[2]}`)
    if (!periodMonth) continue
    out.push({ index: matched.index, end: matched.index + matched[0].length, periodMonth })
  }
  return out
}

export function parseOfficialPaymentRecords(text: string): OfficialPaymentParseResult {
  const normalized = text
    .replace(/：/g, ':')
    .replace(/[￥¥]/g, '¥')
    .replace(/\u00a0/g, ' ')
  const raw: OfficialPaymentRecord[] = []
  const lines = normalized.split(/\n+/)
  for (const line of lines) {
    const matches = findPeriodMatches(line)
    if (matches.length === 0) continue
    if (matches.length === 1) {
      const record = parseRecordWindow(matches[0]!.periodMonth, line)
      if (record) raw.push(record)
      continue
    }
    // 整张表被 innerText 挤到一行:按每个“所属期”切成单行记录,避免相邻月份串行
    for (let i = 0; i < matches.length; i += 1) {
      const item = matches[i]!
      const next = matches[i + 1]?.index ?? line.length
      const record = parseRecordWindow(item.periodMonth, line.slice(item.index, next))
      if (record) raw.push(record)
    }
  }
  if (raw.length === 0) {
    // 单元格各占一行的版面:按月令牌向后读取,遇到下一个月令牌即截断
    const tokens = normalized.split(/[\s|]+/).filter(Boolean)
    const periodIndexes: { index: number; periodMonth: string }[] = []
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i]!
      if (DATE_TOKEN.test(token)) continue
      const periodMonth = normalizePeriod(token) ?? normalizePeriod(token.replace(/年|月/g, ''))
      if (periodMonth) periodIndexes.push({ index: i, periodMonth })
    }
    for (let k = 0; k < periodIndexes.length; k += 1) {
      const current = periodIndexes[k]!
      const nextIndex = periodIndexes[k + 1]?.index ?? tokens.length
      const start = Math.max(k === 0 ? 0 : periodIndexes[k - 1]!.index + 1, current.index - 3)
      const window = tokens.slice(start, Math.min(nextIndex, current.index + 14)).join(' | ')
      const record = parseRecordWindow(current.periodMonth, window)
      if (record) raw.push(record)
    }
  }
  const records = mergePaymentRecords(raw)
  const arrears: OfficialArrearsItem[] = records
    .filter((record) => record.status === 'arrears' || record.status === 'pending')
    .map((record) => {
      const insurance = record.insurance
      const label =
        insurance === 'medical' ? '医疗保险' : insurance === 'pension' ? '养老保险' : '社保医保'
      return {
        periodMonth: record.periodMonth,
        insurance,
        label,
        amount: record.totalAmount ?? null,
        guidance: arrearsGuidance(insurance),
      }
    })
  return { records, arrears }
}

export type OfficialJobResultState = 'approved' | 'pending' | 'rejected' | 'unknown'

export interface OfficialJobResultInfo {
  state: OfficialJobResultState
  statusText: string | null
  officialRef: string | null
  reason: string | null
  summary: string | null
}

export interface OfficialJobResultQuery {
  jobLabel?: string | null
  officialRef?: string | null
  subjectName?: string | null
  periodMonth?: string | null
  jobType?: string | null
}

const REJECT_WORDS = /退回|不予受理|审核不通过|审核未通过|未通过|办理失败|申请失败|已撤销|已作废|已拒绝|不符合条件/
const APPROVE_WORDS = /已办结|办理成功|审核通过|审批通过|已通过|已生效|已完成|办结完成|终止成功|暂停成功/
const PENDING_WORDS = /待审核|审核中|受理中|办理中|处理中|待受理|已受理|已提交|在办|待办理|等待审核/

function contextAround(text: string, anchors: string[]): string | null {
  for (const anchor of anchors) {
    if (!anchor) continue
    const index = text.indexOf(anchor)
    if (index < 0) continue
    const start = Math.max(0, index - 400)
    const end = Math.min(text.length, index + 700)
    return text.slice(start, end)
  }
  return null
}

function findRejectReason(context: string): string | null {
  const lines = context
    .split(/[\n。；;]+/)
    .map((raw) => raw.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const explicit = lines.find(
    (line) => /(?:退回|驳回|不予受理|未通过|审核不通过|失败)原因|原因\s*[:：]/.test(line),
  )
  if (explicit) {
    return explicit
      .replace(/^.*?(?:退回|驳回|不予受理|未通过|审核不通过|失败)?原因\s*[:：]?\s*/u, '')
      .trim()
      .slice(0, 160)
  }
  for (const line of lines) {
    if (!REJECT_WORDS.test(line)) continue
    const cleaned = line
      .replace(/^(?:办理结果|审核结果|办件状态|状态|结果)\s*[:：]?\s*/u, '')
      .trim()
    return cleaned.slice(0, 160)
  }
  return null
}

export function parseOfficialJobResult(
  text: string,
  query: OfficialJobResultQuery,
): OfficialJobResultInfo {
  const compact = text.replace(/\u00a0/g, ' ')
  const anchors = [query.officialRef?.trim(), query.subjectName?.trim(), query.periodMonth?.trim(), query.jobLabel?.trim()]
    .filter((value): value is string => Boolean(value && value.length >= 2))
  const context = contextAround(compact, anchors) ?? (!anchors.length && compact.length <= 5000 ? compact : null)
  if (!context) {
    return { state: 'unknown', statusText: null, officialRef: null, reason: null, summary: null }
  }
  const statusSentences = context
    .split(/[\n。；;]+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0 && line.length <= 200)
  const matchedLine = (pattern: RegExp) =>
    statusSentences.find((line) => pattern.test(line) && /办理|审核|状态|受理|办结|退回|通过|失败/.test(line)) ?? null
  const rejectLine = matchedLine(REJECT_WORDS)
  const approveLine = matchedLine(APPROVE_WORDS)
  const pendingLine = matchedLine(PENDING_WORDS)
  let state: OfficialJobResultState = 'unknown'
  let statusText: string | null = null
  if (rejectLine) {
    state = 'rejected'
    statusText = rejectLine
  } else if (approveLine) {
    state = 'approved'
    statusText = approveLine
  } else if (pendingLine) {
    state = 'pending'
    statusText = pendingLine
  }
  if (state === 'unknown') {
    // 单行正文（例如“审核结果：通过”）没有换行,直接按关键词兜底
    if (REJECT_WORDS.test(context)) {
      state = 'rejected'
      statusText = context.replace(/\s+/g, ' ').trim().slice(0, 160)
    } else if (APPROVE_WORDS.test(context)) {
      state = 'approved'
      statusText = context.replace(/\s+/g, ' ').trim().slice(0, 160)
    } else if (PENDING_WORDS.test(context)) {
      state = 'pending'
      statusText = context.replace(/\s+/g, ' ').trim().slice(0, 160)
    }
  }
  const refMatch = context.match(
    /(?:受理编号|申请编号|业务编号|办件编号|流水号)\s*[:：]?\s*([A-Za-z0-9-]{6,40})/,
  )
  const officialRef = refMatch?.[1] ?? (query.officialRef?.trim() || null)
  const reason = state === 'rejected' ? findRejectReason(context) ?? statusText : null
  const summary = statusText ? statusText.slice(0, 500) : null
  return { state, statusText, officialRef, reason, summary }
}