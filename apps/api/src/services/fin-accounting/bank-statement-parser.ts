// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 银行流水文本解析(2026-12-08 立,补"流水自动入库"缺的表头识别)。
 *
 * 立因:银企直连要签约收费、RPA 要授权,零成本可走的路只有一条——网银导出的
 * CSV/TSV/TXT 直接贴进来。各家银行列名各不相同(工行"交易金额"、建行"发生额"、
 * 招行"收入/支出"),原先前端只能整列手改。
 * 本服务按**列名别名 + 单元格内容类型**双重判定识别表头,输出系统字段,
 * 认不出的列原样点名,认不出方向的行走 skipped —— 不猜、不硬填。
 *
 * 编码说明:本层收的是已解码的字符串。GBK 导出的文件需调用方先转 UTF-8
 * (检测到 U+FFFD 替换符会明确提示,不静默出半张表)。
 */

export interface ParsedStatement {
  txnDate: string
  direction: 'in' | 'out'
  amount: string
  balance?: string
  counterparty?: string
  summary?: string
  serialNo?: string
  sourceRef?: string
}

export interface StatementParseResult {
  rows: ParsedStatement[]
  skipped: Array<{ line: number; reason: string; raw: string }>
  headerMap: Record<string, string>
  unknownColumns: string[]
  warnings: string[]
}

/** 列名别名(去空格、全角括号后比对)。按"越具体越靠前"排序。 */
const ALIASES: Record<string, string[]> = {
  txnDate: ['交易日期', '交易时间', '记账日期', '入账日期', '发生日期', '交易发生日', '记账日', '日期'],
  income: ['收入金额', '贷方发生额', '贷方金额', '存入金额', '收款金额', '入账金额', '收入'],
  expense: ['支出金额', '借方发生额', '借方金额', '支取金额', '付款金额', '出账金额', '支出'],
  amount: ['交易金额', '本次发生额', '发生金额', '交易额', '发生额', '金额'],
  // 2026-12-08:补 微信/支付宝 账单的「收/支」列(实测原始导出就是这三个字),
  // 以及各行的「收支」「收支类型」写法;值仍走 directionFromWord,认不出照样跳过。
  direction: [
    '收/支',
    '收付标志',
    '借贷标志',
    '收支标志',
    '收付方向',
    '借贷方向',
    '交易方向',
    '收支类型',
    '收支',
  ],
  balance: ['账户余额', '当前余额', '本次余额', '余额'],
  counterparty: [
    '对方账户名称',
    '对方户名',
    '对方单位名称',
    '收付款方名称',
    '交易对手',
    '对方名称',
    '对方单位',
  ],
  summary: ['交易摘要', '摘要说明', '业务摘要', '摘要', '用途', '附言', '备注'],
  serialNo: ['交易流水号', '流水号', '凭证序号', '凭证号', '交易序号', '业务编号', '序号'],
}

function normHeader(s: string): string {
  return s
    .replace(/[（(].*?[)）]/g, '')
    .replace(/[\s\u3000]/g, '')
    .replace(/["']/g, '')
    .trim()
}

/** RFC4180 风格解析:支持引号内逗号/换行、双引号转义。 */
export function splitDelimited(text: string, delimiter: ',' | '\t' | ';'): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else quoted = false
      } else cell += ch
      continue
    }
    if (ch === '"') {
      quoted = true
      continue
    }
    if (ch === delimiter) {
      row.push(cell)
      cell = ''
      continue
    }
    if (ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      continue
    }
    if (ch === '\r') continue
    cell += ch
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function detectDelimiter(text: string): ',' | '\t' | ';' {
  const first = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? ''
  const counts: Array<[',' | '\t' | ';', number]> = [
    [',', (first.match(/,/g) ?? []).length],
    ['\t', (first.match(/\t/g) ?? []).length],
    [';', (first.match(/;/g) ?? []).length],
  ]
  counts.sort((a, b) => b[1] - a[1])
  return counts[0]![1] > 0 ? counts[0]![0] : ','
}

/** 金额单元格:去符号/千分位;括号=负;纯数字才认。返回分整数或 null。 */
export function parseMoneyCell(raw: string): number | null {
  let s = raw.replace(/[¥￥$,\s\u3000]/g, '').replace(/[（(]/g, '-').replace(/[)）]/g, '')
  if (!s) return null
  if (s.endsWith('-')) s = `-${s.slice(0, -1)}`
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

export function normalizeTxnDate(raw: string): string | null {
  const s = raw.trim().replace(/^\uFEFF/, '')
  const dashed = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s)
  if (dashed) {
    const iso = `${dashed[1]}-${dashed[2]!.padStart(2, '0')}-${dashed[3]!.padStart(2, '0')}`
    const probe = new Date(`${iso}T00:00:00Z`)
    if (Number.isNaN(probe.getTime())) return null
    if (probe.getUTCMonth() + 1 !== Number(dashed[2]) || probe.getUTCDate() !== Number(dashed[3])) return null
    return iso
  }
  const compact = /^(\d{4})(\d{2})(\d{2})/.exec(s)
  if (compact) {
    const iso = `${compact[1]}-${compact[2]}-${compact[3]}`
    const probe = new Date(`${iso}T00:00:00Z`)
    if (Number.isNaN(probe.getTime())) return null
    if (probe.getUTCMonth() + 1 !== Number(compact[2]) || probe.getUTCDate() !== Number(compact[3])) return null
    return iso
  }
  return null
}

function directionFromWord(raw: string): 'in' | 'out' | null {
  const s = raw.trim()
  if (!s) return null
  if (/^[贷收＋+]$/.test(s) || /贷/.test(s) || /收/.test(s) || /^入/.test(s)) return 'in'
  if (/^[借付－-]$/.test(s) || /借/.test(s) || /付/.test(s) || /出/.test(s)) return 'out'
  return null
}

const SKIP_LINE = /^(合计|小计|总计|累计|备注[:：]|说明[:：]|温馨提示|打印时间|账户名称|开户行)/
/** 合计行可能不在首列(金额列才是"合计"),故逐格判 */
const TOTAL_CELL = /^(合计|小计|总计|累计)([:：].*)?$/

function fromCentsStr(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

/**
 * 主入口:识别表头 → 逐行映射。识别不出关键列的整表报错并点名缺什么。
 */
export function parseBankStatementText(
  text: string,
  opts: { sourceRef?: string; format?: 'csv' | 'tsv' } = {},
): StatementParseResult {
  const clean = text.replace(/^\uFEFF/, '')
  const warnings: string[] = []
  if (clean.includes('\uFFFD')) {
    warnings.push('文本含替换符 U+FFFD,疑似 GBK 导出未转码;请另存为 UTF-8 后重试')
  }
  const delimiter: ',' | '\t' | ';' = opts.format === 'tsv' ? '\t' : detectDelimiter(clean)
  const table = splitDelimited(clean, delimiter).filter((r) => r.some((c) => c.trim().length > 0))
  if (table.length === 0) {
    return { rows: [], skipped: [], headerMap: {}, unknownColumns: [], warnings: ['内容为空'] }
  }

  // 表头行:前 5 行里认列最多的那一行
  let headerRowIdx = -1
  let best = 0
  let bestMap: Record<string, string> = {}
  for (let r = 0; r < Math.min(5, table.length); r += 1) {
    const map: Record<string, string> = {}
    let hits = 0
    for (const cell of table[r]!) {
      const h = normHeader(cell)
      if (!h) continue
      for (const [field, names] of Object.entries(ALIASES)) {
        if (!map[field] && names.some((n) => h === n || h.startsWith(n))) {
          map[field] = cell
          hits += 1
          break
        }
      }
    }
    if (hits > best) {
      best = hits
      headerRowIdx = r
      bestMap = map
    }
  }

  const hasDirection = 'direction' in bestMap
  const hasSplit = 'income' in bestMap || 'expense' in bestMap
  const hasAmount = 'amount' in bestMap
  if (headerRowIdx < 0 || !('txnDate' in bestMap) || (!hasAmount && !hasSplit)) {
    throw new Error(
      `表头识别失败:需要"日期"列 + ("交易金额" 或 "收入/支出" 列),实际识别到 ${Object.keys(bestMap).join('/') || '无'}`,
    )
  }

  const header = table[headerRowIdx]!.map((c) => normHeader(c))
  const colOf = (field: string): number => {
    const col = bestMap[field]
    return col ? header.indexOf(normHeader(col)) : -1
  }
  const cols = {
    txnDate: colOf('txnDate'),
    income: colOf('income'),
    expense: colOf('expense'),
    amount: colOf('amount'),
    direction: colOf('direction'),
    balance: colOf('balance'),
    counterparty: colOf('counterparty'),
    summary: colOf('summary'),
    serialNo: colOf('serialNo'),
  }

  const known = new Set(Object.values(bestMap).map(normHeader))
  const unknownColumns = table[headerRowIdx]!
    .map((c) => c.trim())
    .filter((c) => c.length > 0 && !known.has(normHeader(c)))

  const rows: ParsedStatement[] = []
  const skipped: Array<{ line: number; reason: string; raw: string }> = []

  // 判断本表金额是否带符号(有负数 ⇒ 符号即方向)
  const amountIdx = cols.amount
  const signed = amountIdx >= 0 && table.slice(headerRowIdx + 1).some((r) => {
    const v = parseMoneyCell(r[amountIdx] ?? '')
    return v !== null && v < 0
  })

  for (let r = headerRowIdx + 1; r < table.length; r += 1) {
    const row = table[r]!
    const rawLine = row.join(delimiter)
    const joined = row.join('')
    if (!joined.trim()) continue
    if (SKIP_LINE.test(row[0]?.trim() ?? '') || row.some((c) => TOTAL_CELL.test(c.trim()))) {
      skipped.push({ line: r + 1, reason: '合计/说明行,不导入', raw: rawLine })
      continue
    }
    const date = normalizeTxnDate(row[cols.txnDate] ?? '')
    if (!date) {
      skipped.push({ line: r + 1, reason: '日期取不到', raw: rawLine })
      continue
    }

    let dir: 'in' | 'out' | null = null
    let amountCents: number | null = null

    if (hasDirection) {
      dir = directionFromWord(row[cols.direction] ?? '')
    }
    if (hasSplit) {
      const inc = cols.income >= 0 ? parseMoneyCell(row[cols.income] ?? '') : null
      const exp = cols.expense >= 0 ? parseMoneyCell(row[cols.expense] ?? '') : null
      if (inc !== null && inc > 0 && (exp === null || exp === 0)) {
        dir = 'in'
        amountCents = inc
      } else if (exp !== null && exp > 0 && (inc === null || inc === 0)) {
        dir = 'out'
        amountCents = Math.abs(exp)
      }
    }
    if (amountCents === null && amountIdx >= 0) {
      const v = parseMoneyCell(row[amountIdx] ?? '')
      if (v !== null) {
        amountCents = Math.abs(v)
        if (dir === null && signed) dir = v < 0 ? 'out' : 'in'
      }
    }
    if (amountCents === null) {
      skipped.push({ line: r + 1, reason: '金额取不到', raw: rawLine })
      continue
    }
    if (dir === null) {
      skipped.push({ line: r + 1, reason: '缺收付方向(无收付/借贷列且金额无符号)', raw: rawLine })
      continue
    }
    if (amountCents === 0) {
      skipped.push({ line: r + 1, reason: '金额为 0', raw: rawLine })
      continue
    }

    const row0: ParsedStatement = {
      txnDate: date,
      direction: dir,
      amount: fromCentsStr(amountCents),
      sourceRef: opts.sourceRef,
    }
    const balIdx = cols.balance
    if (balIdx >= 0) {
      const b = parseMoneyCell(row[balIdx] ?? '')
      if (b !== null) row0.balance = fromCentsStr(b)
    }
    const cp = cols.counterparty >= 0 ? (row[cols.counterparty] ?? '').trim() : ''
    if (cp) row0.counterparty = cp.slice(0, 200)
    const sm = cols.summary >= 0 ? (row[cols.summary] ?? '').trim() : ''
    if (sm) row0.summary = sm.slice(0, 500)
    const sn = cols.serialNo >= 0 ? (row[cols.serialNo] ?? '').trim() : ''
    if (sn) row0.serialNo = sn.slice(0, 100)
    rows.push(row0)
  }

  if (rows.length === 0) {
    warnings.push('没有可导入的数据行,请检查表头与列顺序')
  }
  const headerMapOut: Record<string, string> = {}
  for (const [field, col] of Object.entries(bestMap)) headerMapOut[field] = col.trim()
  return { rows, skipped, headerMap: headerMapOut, unknownColumns, warnings }
}
