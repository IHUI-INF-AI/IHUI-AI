import type * as XlsxTypes from 'xlsx'

/**
 * XLS（BIFF8）样式保真写回。
 *
 * 复用现有编辑面板 → patchSheetJsWorkbook 写回通道，不新建第二套编辑器或模型：
 * 直接复用原 XLS 的 OLE2 复合文档与 Workbook 流，在原工作表中替换改动单元格/合并记录，
 * 保留原有字体、填充、边框、对齐、数字格式等全部样式记录（XF/FONT/FORMAT/BORDER/FILL）
 * 以及未改动的数据记录，避免表格库社区版整本重写时只输出默认字体与数字格式。
 *
 * 边界（命中即返回 null，由调用方回退到现有整本重写：数据正确，样式不保留）：
 *  - 不在内置编号表中的函数、数组常量/命名区域等复杂公式语法；
 *  - 文件不是 OLE2/BIFF8、工作簿流缺失或解析失败。
 * 已支持：单元格字符串/数字/布尔/清空/同表及跨表公式编辑（自动补齐 SUPBOOK/EXTERNSHEET）、
 * 合并区域增删、工作表重命名/新增/删除，并保持原有字体、填充、边框、对齐、数字格式等样式记录与未改动数据不变。
 */

interface CfbEntry {
  readonly name: string
  content?: Uint8Array
}

interface CfbContainer {
  readonly FileIndex?: CfbEntry[]
}

interface CfbApi {
  read(data: Uint8Array, opts: { type: 'array' }): CfbContainer
  find(container: CfbContainer, path: string): CfbEntry | null
  write(container: CfbContainer, opts: { type: 'array' }): Uint8Array | ArrayBuffer
}

interface BiffRecord {
  readonly type: number
  readonly data: Uint8Array
}

interface BoundSheet {
  readonly name: string
  readonly position: number
  readonly grbit: number
  readonly dataOffsetInGlobals: number
}

interface CellTarget {
  readonly sheet: string
  readonly row: number
  readonly col: number
  readonly input:
    | { readonly kind: 'empty' }
    | { readonly kind: 'string'; readonly value: string }
    | { readonly kind: 'number'; readonly value: number }
    | { readonly kind: 'boolean'; readonly value: boolean }
    | { readonly kind: 'formula'; readonly value: string }
}

export interface XlsPatchPayload {
  readonly structure: {
    readonly rename: ReadonlyArray<{ readonly from: string; readonly to: string }>
    readonly add: readonly string[]
    readonly delete: readonly string[]
  }
  readonly cells: ReadonlyArray<{
    readonly sheet: string
    readonly ref: string
    readonly input: CellTarget['input']
  }>
  readonly merges: ReadonlyArray<{ readonly sheet: string; readonly merges: readonly string[] }>
}

const REC = {
  EOF: 0x000a,
  BOF: 0x0809,
  BOUNDSHEET: 0x0085,
  NUMBER: 0x0203,
  RK: 0x027e,
  MULRK: 0x00bd,
  LABELSST: 0x00fd,
  LABEL: 0x0204,
  RSTRING: 0x00d6,
  BOOLERR: 0x0205,
  BLANK: 0x0201,
  MULBLANK: 0x00be,
  FORMULA: 0x0006,
  STRING: 0x0207,
  MERGECELLS: 0x00e5,
  SUPBOOK: 0x01ae,
  NAME: 0x0018,
  EXTERNSHEET: 0x0017,
  SST: 0x00fc,
  INDEX: 0x020b,
  DBCELL: 0x00d7,
} as const

const CELL_RECORD_TYPES = new Set<number>([
  REC.NUMBER,
  REC.RK,
  REC.MULRK,
  REC.LABELSST,
  REC.LABEL,
  REC.RSTRING,
  REC.BOOLERR,
  REC.BLANK,
  REC.MULBLANK,
  REC.FORMULA,
])

const SINGLE_CELL_RECORD_TYPES = new Set<number>([
  REC.NUMBER,
  REC.RK,
  REC.LABELSST,
  REC.LABEL,
  REC.RSTRING,
  REC.BOOLERR,
  REC.BLANK,
  REC.FORMULA,
])

function u16(data: Uint8Array, offset: number): number {
  return data[offset]! | (data[offset + 1]! << 8)
}

function u32(data: Uint8Array, offset: number): number {
  return (data[offset]! | (data[offset + 1]! << 8) | (data[offset + 2]! << 16) | (data[offset + 3]! << 24)) >>> 0
}

function writeU16(data: Uint8Array, offset: number, value: number): void {
  data[offset] = value & 0xff
  data[offset + 1] = (value >>> 8) & 0xff
}

function writeU32(data: Uint8Array, offset: number, value: number): void {
  data[offset] = value & 0xff
  data[offset + 1] = (value >>> 8) & 0xff
  data[offset + 2] = (value >>> 16) & 0xff
  data[offset + 3] = (value >>> 24) & 0xff
}

function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]{1,3})([1-9]\d*)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  let col = 0
  for (const char of match[1]!) col = col * 26 + (char.charCodeAt(0) - 64)
  return { row: Number(match[2]) - 1, col: col - 1 }
}

function parseRecords(bytes: Uint8Array, start: number, end: number): BiffRecord[] | null {
  const records: BiffRecord[] = []
  let offset = start
  while (offset < end) {
    if (offset + 4 > end) return null
    const type = u16(bytes, offset)
    const length = u16(bytes, offset + 2)
    const dataStart = offset + 4
    const dataEnd = dataStart + length
    if (dataEnd > end) return null
    records.push({ type, data: bytes.slice(dataStart, dataEnd) })
    offset = dataEnd
  }
  return offset === end ? records : null
}

function serializeRecords(records: readonly BiffRecord[]): Uint8Array {
  let length = 0
  for (const record of records) length += 4 + record.data.length
  const out = new Uint8Array(length)
  let offset = 0
  for (const record of records) {
    writeU16(out, offset, record.type)
    writeU16(out, offset + 2, record.data.length)
    out.set(record.data, offset + 4)
    offset += 4 + record.data.length
  }
  return out
}

function decodeBiffString(data: Uint8Array, offset: number, cchLengthBytes: 1 | 2): string {
  const cch = cchLengthBytes === 1 ? data[offset]! : u16(data, offset)
  const flagOffset = offset + cchLengthBytes
  const highByte = (data[flagOffset]! & 0x01) === 1
  const start = flagOffset + 1
  let text = ''
  if (highByte) {
    for (let i = 0; i < cch; i += 1) {
      const code = u16(data, start + i * 2)
      text += String.fromCharCode(code)
    }
  } else {
    for (let i = 0; i < cch; i += 1) text += String.fromCharCode(data[start + i]!)
  }
  return text
}

function parseGlobalPart(bytes: Uint8Array): { endOffset: number; boundSheets: BoundSheet[] } | null {
  let offset = 0
  const boundSheets: BoundSheet[] = []
  while (offset + 4 <= bytes.length) {
    const type = u16(bytes, offset)
    const length = u16(bytes, offset + 2)
    const dataStart = offset + 4
    const dataEnd = dataStart + length
    if (dataEnd > bytes.length) return null
    if (type === REC.BOUNDSHEET) {
      if (length < 8) return null
      const data = bytes.subarray(dataStart, dataEnd)
      boundSheets.push({
        name: decodeBiffString(data, 6, 1),
        position: u32(data, 0),
        grbit: u16(data, 4),
        dataOffsetInGlobals: dataStart,
      })
    }
    offset = dataEnd
    if (type === REC.EOF) {
      return boundSheets.length > 0 ? { endOffset: offset, boundSheets } : null
    }
  }
  return null
}

/** 读取全局区 NAME 记录，按记录顺序生成 1 起始的定义名称索引（与 BIFF8 PtgName 约定一致）。 */
function collectDefinedNames(records: readonly BiffRecord[]): Map<string, number> {
  const names = new Map<string, number>()
  let ordinal = 0
  for (const record of records) {
    if (record.type !== REC.NAME) continue
    ordinal += 1
    const data = record.data
    if (data.length < 15) continue
    const cch = data[3]!
    const highByte = (data[14]! & 0x01) === 1
    const start = 15
    if (data.length < start + cch * (highByte ? 2 : 1)) continue
    let name = ''
    if (highByte) {
      for (let i = 0; i < cch; i += 1) name += String.fromCharCode(u16(data, start + i * 2))
    } else {
      for (let i = 0; i < cch; i += 1) name += String.fromCharCode(data[start + i]!)
    }
    const trimmed = name.trim().toUpperCase()
    if (trimmed && !names.has(trimmed)) names.set(trimmed, ordinal)
  }
  return names
}

function encodeUnicodeString(text: string): Uint8Array | null {
  if (text.length > 0x7fff) return null
  const bytes = new Uint8Array(3 + text.length * 2)
  writeU16(bytes, 0, text.length)
  bytes[2] = 0x01
  for (let i = 0; i < text.length; i += 1) writeU16(bytes, 3 + i * 2, text.charCodeAt(i))
  return bytes
}

function buildStringRecord(row: number, col: number, ixfe: number, text: string): Uint8Array | null {
  const encoded = encodeUnicodeString(text)
  if (!encoded) return null
  const data = new Uint8Array(6 + encoded.length)
  writeU16(data, 0, row)
  writeU16(data, 2, col)
  writeU16(data, 4, ixfe)
  data.set(encoded, 6)
  return data
}

function buildNumberRecord(row: number, col: number, ixfe: number, value: number): Uint8Array {
  const data = new Uint8Array(14)
  writeU16(data, 0, row)
  writeU16(data, 2, col)
  writeU16(data, 4, ixfe)
  new DataView(data.buffer, data.byteOffset + 6, 8).setFloat64(0, value, true)
  return data
}

function buildBooleanRecord(row: number, col: number, ixfe: number, value: boolean): Uint8Array {
  const data = new Uint8Array(8)
  writeU16(data, 0, row)
  writeU16(data, 2, col)
  writeU16(data, 4, ixfe)
  data[6] = value ? 1 : 0
  data[7] = 0
  return data
}

function buildBlankRecord(row: number, col: number, ixfe: number): Uint8Array {
  const data = new Uint8Array(6)
  writeU16(data, 0, row)
  writeU16(data, 2, col)
  writeU16(data, 4, ixfe)
  return data
}

const BIFF_FUNCTION_IDS: Readonly<Record<string, number>> = {
  COUNT: 0, IF: 1, ISNA: 2, ISERROR: 3, SUM: 4, AVERAGE: 5,
  MIN: 6, MAX: 7, ROW: 8, COLUMN: 9, NA: 10, NPV: 11,
  STDEV: 12, DOLLAR: 13, FIXED: 14, SIN: 15, COS: 16, TAN: 17,
  ATAN: 18, PI: 19, SQRT: 20, EXP: 21, LN: 22, LOG10: 23,
  ABS: 24, INT: 25, SIGN: 26, ROUND: 27, LOOKUP: 28, INDEX: 29,
  REPT: 30, MID: 31, LEN: 32, VALUE: 33, TRUE: 34, FALSE: 35,
  AND: 36, OR: 37, NOT: 38, MOD: 39, DCOUNT: 40, DSUM: 41,
  DAVERAGE: 42, DMIN: 43, DMAX: 44, DSTDEV: 45, VAR: 46, DVAR: 47,
  TEXT: 48, LINEST: 49, TREND: 50, LOGEST: 51, GROWTH: 52, GOTO: 53,
  HALT: 54, RETURN: 55, PV: 56, FV: 57, NPER: 58, PMT: 59,
  RATE: 60, MIRR: 61, IRR: 62, RAND: 63, MATCH: 64, DATE: 65,
  TIME: 66, DAY: 67, MONTH: 68, YEAR: 69, WEEKDAY: 70, HOUR: 71,
  MINUTE: 72, SECOND: 73, NOW: 74, AREAS: 75, ROWS: 76, COLUMNS: 77,
  OFFSET: 78, ABSREF: 79, RELREF: 80, ARGUMENT: 81, SEARCH: 82, TRANSPOSE: 83,
  ERROR: 84, STEP: 85, TYPE: 86, ECHO: 87, CALLER: 89, DEREF: 90,
  WINDOWS: 91, SERIES: 92, DOCUMENTS: 93, SELECTION: 95, RESULT: 96, ATAN2: 97,
  ASIN: 98, ACOS: 99, CHOOSE: 100, HLOOKUP: 101, VLOOKUP: 102, LINKS: 103,
  INPUT: 104, ISREF: 105, LOG: 109, EXEC: 110, CHAR: 111, LOWER: 112,
  UPPER: 113, PROPER: 114, LEFT: 115, RIGHT: 116, EXACT: 117, TRIM: 118,
  REPLACE: 119, SUBSTITUTE: 120, CODE: 121, NAMES: 122, DIRECTORY: 123, FIND: 124,
  CELL: 125, ISERR: 126, ISTEXT: 127, ISNUMBER: 128, ISBLANK: 129, T: 130,
  N: 131, FOPEN: 132, FCLOSE: 133, FSIZE: 134, FREADLN: 135, FREAD: 136,
  FWRITELN: 137, FWRITE: 138, FPOS: 139, DATEVALUE: 140, TIMEVALUE: 141, SLN: 142,
  SYD: 143, DDB: 144, REFTEXT: 146, TEXTREF: 147, INDIRECT: 148, REGISTER: 149,
  CALL: 150, CLEAN: 162, MDETERM: 163, MINVERSE: 164, MMULT: 165, FILES: 166,
  IPMT: 167, PPMT: 168, COUNTA: 169, FOR: 171, WHILE: 172, BREAK: 173,
  NEXT: 174, INITIATE: 175, REQUEST: 176, POKE: 177, EXECUTE: 178, TERMINATE: 179,
  RESTART: 180, HELP: 181, PRODUCT: 183, FACT: 184, DPRODUCT: 189, ISNONTEXT: 190,
  NOTE: 192, STDEVP: 193, VARP: 194, DSTDEVP: 195, DVARP: 196, TRUNC: 197,
  ISLOGICAL: 198, DCOUNTA: 199, UNREGISTER: 201, USDOLLAR: 204, FINDB: 205, SEARCHB: 206,
  REPLACEB: 207, LEFTB: 208, RIGHTB: 209, MIDB: 210, LENB: 211, ROUNDUP: 212,
  ROUNDDOWN: 213, ASC: 214, DBCS: 215, RANK: 216, ADDRESS: 219, DAYS360: 220,
  TODAY: 221, VDB: 222, ELSE: 223, MEDIAN: 227, SUMPRODUCT: 228, SINH: 229,
  COSH: 230, TANH: 231, ASINH: 232, ACOSH: 233, ATANH: 234, DGET: 235,
  VOLATILE: 237, INFO: 244, GROUP: 245, DB: 247, PAUSE: 248, RESUME: 251,
  FREQUENCY: 252, EVALUATE: 257, AVEDEV: 269, BETADIST: 270, GAMMALN: 271, BETAINV: 272,
  BINOMDIST: 273, CHIDIST: 274, CHIINV: 275, COMBIN: 276, CONFIDENCE: 277, CRITBINOM: 278,
  EVEN: 279, EXPONDIST: 280, FDIST: 281, FINV: 282, FISHER: 283, FISHERINV: 284,
  FLOOR: 285, GAMMADIST: 286, GAMMAINV: 287, CEILING: 288, HYPGEOMDIST: 289, LOGNORMDIST: 290,
  LOGINV: 291, NEGBINOMDIST: 292, NORMDIST: 293, NORMSDIST: 294, NORMINV: 295, NORMSINV: 296,
  STANDARDIZE: 297, ODD: 298, PERMUT: 299, POISSON: 300, TDIST: 301, WEIBULL: 302,
  SUMXMY2: 303, SUMX2MY2: 304, SUMX2PY2: 305, CHITEST: 306, CORREL: 307, COVAR: 308,
  FORECAST: 309, FTEST: 310, INTERCEPT: 311, PEARSON: 312, RSQ: 313, STEYX: 314,
  SLOPE: 315, TTEST: 316, PROB: 317, DEVSQ: 318, GEOMEAN: 319, HARMEAN: 320,
  SUMSQ: 321, KURT: 322, SKEW: 323, ZTEST: 324, LARGE: 325, SMALL: 326,
  QUARTILE: 327, PERCENTILE: 328, PERCENTRANK: 329, MODE: 330, TRIMMEAN: 331, TINV: 332,
  CONCATENATE: 336, POWER: 337, RADIANS: 342, DEGREES: 343, SUBTOTAL: 344, SUMIF: 345,
  COUNTIF: 346, COUNTBLANK: 347, ISPMT: 350, DATEDIF: 351, DATESTRING: 352, NUMBERSTRING: 353,
  ROMAN: 354, GETPIVOTDATA: 358, HYPERLINK: 359, PHONETIC: 360, AVERAGEA: 361, MAXA: 362,
  MINA: 363, STDEVPA: 364, VARPA: 365, STDEVA: 366, VARA: 367, BAHTTEXT: 368,
  THAIDAYOFWEEK: 369, THAIDIGIT: 370, THAIMONTHOFYEAR: 371, THAINUMSOUND: 372, THAINUMSTRING: 373, THAISTRINGLENGTH: 374,
  ISTHAIDIGIT: 375, ROUNDBAHTDOWN: 376, ROUNDBAHTUP: 377, THAIYEAR: 378, RTD: 379, CUBEVALUE: 380,
  CUBEMEMBER: 381, CUBEMEMBERPROPERTY: 382, CUBERANKEDMEMBER: 383, HEX2BIN: 384, HEX2DEC: 385, HEX2OCT: 386,
  DEC2BIN: 387, DEC2HEX: 388, DEC2OCT: 389, OCT2BIN: 390, OCT2HEX: 391, OCT2DEC: 392,
  BIN2DEC: 393, BIN2OCT: 394, BIN2HEX: 395, IMSUB: 396, IMDIV: 397, IMPOWER: 398,
  IMABS: 399, IMSQRT: 400, IMLN: 401, IMLOG2: 402, IMLOG10: 403, IMSIN: 404,
  IMCOS: 405, IMEXP: 406, IMARGUMENT: 407, IMCONJUGATE: 408, IMAGINARY: 409, IMREAL: 410,
  COMPLEX: 411, IMSUM: 412, IMPRODUCT: 413, SERIESSUM: 414, FACTDOUBLE: 415, SQRTPI: 416,
  QUOTIENT: 417, DELTA: 418, GESTEP: 419, ISEVEN: 420, ISODD: 421, MROUND: 422,
  ERF: 423, ERFC: 424, BESSELJ: 425, BESSELK: 426, BESSELY: 427, BESSELI: 428,
  XIRR: 429, XNPV: 430, PRICEMAT: 431, YIELDMAT: 432, INTRATE: 433, RECEIVED: 434,
  DISC: 435, PRICEDISC: 436, YIELDDISC: 437, TBILLEQ: 438, TBILLPRICE: 439, TBILLYIELD: 440,
  PRICE: 441, YIELD: 442, DOLLARDE: 443, DOLLARFR: 444, NOMINAL: 445, EFFECT: 446,
  CUMPRINC: 447, CUMIPMT: 448, EDATE: 449, EOMONTH: 450, YEARFRAC: 451, COUPDAYBS: 452,
  COUPDAYS: 453, COUPDAYSNC: 454, COUPNCD: 455, COUPNUM: 456, COUPPCD: 457, DURATION: 458,
  MDURATION: 459, ODDLPRICE: 460, ODDLYIELD: 461, ODDFPRICE: 462, ODDFYIELD: 463, RANDBETWEEN: 464,
  WEEKNUM: 465, AMORDEGRC: 466, AMORLINC: 467, CONVERT: 468, ACCRINT: 469, ACCRINTM: 470,
  WORKDAY: 471, NETWORKDAYS: 472, GCD: 473, MULTINOMIAL: 474, LCM: 475, FVSCHEDULE: 476,
  CUBEKPIMEMBER: 477, CUBESET: 478, CUBESETCOUNT: 479, IFERROR: 480, COUNTIFS: 481, SUMIFS: 482,
  AVERAGEIF: 483, AVERAGEIFS: 484,
}

const BIFF_BINARY_OPERATORS: Readonly<Record<string, number>> = {
  '+': 0x03,
  '-': 0x04,
  '*': 0x05,
  '/': 0x06,
  '^': 0x07,
  '&': 0x08,
  '<': 0x09,
  '<=': 0x0a,
  '=': 0x0b,
  '>=': 0x0c,
  '>': 0x0d,
  '<>': 0x0e,
}

const BIFF_SHEET_REF = /^(?:'((?:[^']|'')+)'|([A-Za-z0-9_\u4e00-\u9fff]+))!(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/
const BIFF_ERROR_CODES: Readonly<Record<string, number>> = {
  '#NULL!': 0x00,
  '#DIV/0!': 0x07,
  '#VALUE!': 0x0f,
  '#REF!': 0x17,
  '#NAME?': 0x1d,
  '#NUM!': 0x24,
  '#N/A': 0x2a,
}
const BIFF_ERROR_NAMES = Object.keys(BIFF_ERROR_CODES).sort((a, b) => b.length - a.length)

function parseRefParts(text: string): { row: number; col: number; colAbsolute: boolean; rowAbsolute: boolean } | null {
  const match = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(text)
  if (!match) return null
  let col = 0
  for (const char of match[2]!.toUpperCase()) col = col * 26 + (char.charCodeAt(0) - 64)
  const row = Number(match[4]) - 1
  if (col < 1 || col > 0x4000 || row < 0 || row > 0xffff) return null
  return { row, col: col - 1, colAbsolute: match[1] === '$', rowAbsolute: match[3] === '$' }
}

/** 编译常规 Excel 公式（同表/跨表单元格与区域引用、常量、运算符与常见函数）为 BIFF8 rgce 令牌。 */
class BiffFormulaCompiler {
  private readonly source: string
  private readonly output: number[] = []
  private readonly extra: number[] = []
  private readonly resolveSheet: ((name: string) => number | undefined) | undefined
  private readonly resolveName: ((name: string) => number | undefined) | undefined
  private index = 0

  constructor(
    formula: string,
    resolveSheet?: (name: string) => number | undefined,
    resolveName?: (name: string) => number | undefined,
  ) {
    const trimmed = formula.trim()
    this.source = trimmed.startsWith('=') ? trimmed.slice(1).trim() : trimmed
    this.resolveSheet = resolveSheet
    this.resolveName = resolveName
  }

  compile(): Uint8Array | null {
    try {
      this.skipSpaces()
      if (!this.source) return null
      this.parseComparison()
      this.skipSpaces()
      return this.index === this.source.length ? Uint8Array.from(this.output) : null
    } catch {
      return null
    }
  }

  private skipSpaces(): void {
    while (this.index < this.source.length && /\s/.test(this.source[this.index]!)) this.index += 1
  }

  private emitByte(value: number): void {
    this.output.push(value & 0xff)
  }

  private emitU16(value: number): void {
    this.output.push(value & 0xff, (value >>> 8) & 0xff)
  }

  private emitU32(value: number): void {
    this.output.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  }

  getExtraData(): Uint8Array {
    return Uint8Array.from(this.extra)
  }

  private matchOperator(operators: readonly string[]): string | null {
    this.skipSpaces()
    for (const op of operators) {
      if (this.source.startsWith(op, this.index)) {
        this.index += op.length
        return op
      }
    }
    return null
  }

  private parseComparison(): void {
    this.parseConcat()
    for (;;) {
      const op = this.matchOperator(['<=', '>=', '<>', '=', '<', '>'])
      if (!op) return
      this.parseConcat()
      this.emitByte(BIFF_BINARY_OPERATORS[op]!)
    }
  }

  private parseConcat(): void {
    this.parseAdditive()
    for (;;) {
      const op = this.matchOperator(['&'])
      if (!op) return
      this.parseAdditive()
      this.emitByte(BIFF_BINARY_OPERATORS[op]!)
    }
  }

  private parseAdditive(): void {
    this.parseMultiplicative()
    for (;;) {
      const op = this.matchOperator(['+', '-'])
      if (!op) return
      this.parseMultiplicative()
      this.emitByte(BIFF_BINARY_OPERATORS[op]!)
    }
  }

  private parseMultiplicative(): void {
    this.parsePower()
    for (;;) {
      const op = this.matchOperator(['*', '/'])
      if (!op) return
      this.parsePower()
      this.emitByte(BIFF_BINARY_OPERATORS[op]!)
    }
  }

  private parsePower(): void {
    this.parseUnary()
    const op = this.matchOperator(['^'])
    if (!op) return
    this.parsePower()
    this.emitByte(BIFF_BINARY_OPERATORS[op]!)
  }

  private parseUnary(): void {
    this.skipSpaces()
    const char = this.source[this.index]
    if (char === '+') {
      this.index += 1
      this.parseUnary()
      this.emitByte(0x12)
      return
    }
    if (char === '-') {
      this.index += 1
      this.parseUnary()
      this.emitByte(0x13)
      return
    }
    this.parsePostfix()
  }

  private parsePostfix(): void {
    this.parsePrimary()
    for (;;) {
      this.skipSpaces()
      if (this.source[this.index] !== '%') return
      this.index += 1
      this.emitByte(0x14)
    }
  }

  private parseNumber(): boolean {
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(this.source.slice(this.index))
    if (!match) return false
    const value = Number(match[0])
    if (!Number.isFinite(value)) throw new Error('bad number')
    this.index += match[0].length
    if (Number.isInteger(value) && value >= 0 && value <= 0xffff) {
      this.emitByte(0x1e)
      this.emitU16(value)
    } else {
      const bytes = new Uint8Array(9)
      bytes[0] = 0x1f
      new DataView(bytes.buffer).setFloat64(1, value, true)
      for (const byte of bytes) this.output.push(byte)
    }
    return true
  }

  private parseString(): boolean {
    if (this.source[this.index] !== '"') return false
    this.index += 1
    let text = ''
    let closed = false
    while (this.index < this.source.length) {
      const char = this.source[this.index]!
      if (char === '"') {
        if (this.source[this.index + 1] === '"') {
          text += '"'
          this.index += 2
          continue
        }
        this.index += 1
        closed = true
        break
      }
      text += char
      this.index += 1
    }
    if (!closed || text.length > 255) throw new Error('bad string')
    this.emitByte(0x17)
    this.emitByte(text.length)
    this.emitByte(0x01)
    for (let i = 0; i < text.length; i += 1) this.emitU16(text.charCodeAt(i))
    return true
  }

  private parseCellReference(): { row: number; col: number; colAbsolute: boolean; rowAbsolute: boolean; length: number } | null {
    const match = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)/.exec(this.source.slice(this.index))
    if (!match) return null
    const end = this.index + match[0].length
    const next = this.source[end] ?? ''
    if (/[A-Za-z0-9_(!]/.test(next)) return null
    let col = 0
    for (const char of match[2]!.toUpperCase()) col = col * 26 + (char.charCodeAt(0) - 64)
    const row = Number(match[4]) - 1
    if (col < 1 || col > 0x4000 || row < 0 || row > 0xffff) throw new Error('ref out of range')
    return { row, col: col - 1, colAbsolute: match[1] === '$', rowAbsolute: match[3] === '$', length: match[0].length }
  }

  private emitRefToken(token: number, row: number, col: number, colAbsolute: boolean, rowAbsolute: boolean): void {
    const colWord = col | (colAbsolute ? 0 : 0x4000) | (rowAbsolute ? 0 : 0x8000)
    this.emitByte(token)
    this.emitU16(row)
    this.emitU16(colWord)
  }

  private parseCellOrArea(): boolean {
    this.skipSpaces()
    const sheetMatch = this.source.slice(this.index).match(BIFF_SHEET_REF)
    if (sheetMatch) {
      const after = this.index + sheetMatch[0].length
      const nextChar = this.source[after] ?? ''
      if (/[A-Za-z0-9_(]/.test(nextChar)) throw new Error('bad sheet ref')
      const sheetName = (sheetMatch[1] ? sheetMatch[1].replace(/''/g, "'") : sheetMatch[2]!).trim()
      const resolveSheet = this.resolveSheet
      if (!resolveSheet) throw new Error('sheet ref unsupported')
      const ixti = resolveSheet(sheetName)
      if (ixti === undefined) throw new Error('unknown sheet')
      const startRef = parseRefParts(sheetMatch[3]!)
      if (!startRef) throw new Error('bad sheet start ref')
      this.index = after
      if (sheetMatch[4]) {
        const endRef = parseRefParts(sheetMatch[4])
        if (!endRef) throw new Error('bad sheet end ref')
        const areaStartRow = Math.min(startRef.row, endRef.row)
        const areaEndRow = Math.max(startRef.row, endRef.row)
        const areaStartCol = Math.min(startRef.col, endRef.col)
        const areaEndCol = Math.max(startRef.col, endRef.col)
        const startColWord = areaStartCol | (startRef.colAbsolute ? 0 : 0x4000) | (startRef.rowAbsolute ? 0 : 0x8000)
        const endColWord = areaEndCol | (endRef.colAbsolute ? 0 : 0x4000) | (endRef.rowAbsolute ? 0 : 0x8000)
        this.emitByte(0x3b)
        this.emitU16(ixti)
        this.emitU16(areaStartRow)
        this.emitU16(areaEndRow)
        this.emitU16(startColWord)
        this.emitU16(endColWord)
        return true
      }
      const colWord = startRef.col | (startRef.colAbsolute ? 0 : 0x4000) | (startRef.rowAbsolute ? 0 : 0x8000)
      this.emitByte(0x3a)
      this.emitU16(ixti)
      this.emitU16(startRef.row)
      this.emitU16(colWord)
      return true
    }
    const start = this.parseCellReference()
    if (!start) return false
    this.index += start.length
    const save = this.index
    this.skipSpaces()
    if (this.source[this.index] === ':') {
      this.index += 1
      this.skipSpaces()
      const end = this.parseCellReference()
      if (!end) throw new Error('bad area')
      this.index += end.length
      const areaStartRow = Math.min(start.row, end.row)
      const areaEndRow = Math.max(start.row, end.row)
      const areaStartCol = Math.min(start.col, end.col)
      const areaEndCol = Math.max(start.col, end.col)
      const startColWord = areaStartCol | (start.colAbsolute ? 0 : 0x4000) | (start.rowAbsolute ? 0 : 0x8000)
      const endColWord = areaEndCol | (end.colAbsolute ? 0 : 0x4000) | (end.rowAbsolute ? 0 : 0x8000)
      this.emitByte(0x25)
      this.emitU16(areaStartRow)
      this.emitU16(areaEndRow)
      this.emitU16(startColWord)
      this.emitU16(endColWord)
      return true
    }
    this.index = save
    this.emitRefToken(0x44, start.row, start.col, start.colAbsolute, start.rowAbsolute)
    return true
  }

  private parseFunctionCall(): boolean {
    const match = /^[A-Za-z_\u4e00-\u9fff][A-Za-z0-9_.\u4e00-\u9fff]*/.exec(this.source.slice(this.index))
    if (!match) return false
    const name = match[0].toUpperCase()
    let cursor = this.index + match[0].length
    while (cursor < this.source.length && /\s/.test(this.source[cursor]!)) cursor += 1
    if (this.source[cursor] !== '(') return false
    if (name === 'TRUE' || name === 'FALSE') {
      this.index = cursor + 1
      this.skipSpaces()
      if (this.source[this.index] !== ')') throw new Error('bad boolean')
      this.index += 1
      this.emitByte(0x1d)
      this.emitByte(name === 'TRUE' ? 1 : 0)
      return true
    }
    const functionId = BIFF_FUNCTION_IDS[name]
    if (functionId === undefined) throw new Error('unsupported function')
    this.index = cursor + 1
    let argc = 0
    this.skipSpaces()
    if (this.source[this.index] === ')') {
      this.index += 1
    } else {
      for (;;) {
        this.parseComparison()
        argc += 1
        this.skipSpaces()
        if (this.source[this.index] === ',') {
          this.index += 1
          continue
        }
        if (this.source[this.index] === ')') {
          this.index += 1
          break
        }
        throw new Error('bad args')
      }
    }
    if (argc > 0xff) throw new Error('too many args')
    this.emitByte(0x42)
    this.emitByte(argc)
    this.emitU16(functionId)
    return true
  }

  private tryParseErrorCode(): number | null {
    for (const name of BIFF_ERROR_NAMES) {
      if (this.source.startsWith(name, this.index)) {
        this.index += name.length
        return BIFF_ERROR_CODES[name]!
      }
    }
    return null
  }

  private parseArrayConstant(): boolean {
    if (this.source[this.index] !== '{') return false
    this.index += 1
    type ArrayValue =
      | { kind: 'number'; value: number }
      | { kind: 'boolean'; value: boolean }
      | { kind: 'string'; value: string }
      | { kind: 'error'; code: number }
    const rows: ArrayValue[][] = []
    let current: ArrayValue[] = []
    for (;;) {
      this.skipSpaces()
      let value: ArrayValue
      const errorCode = this.source[this.index] === '#' ? this.tryParseErrorCode() : null
      if (errorCode !== null) {
        value = { kind: 'error', code: errorCode }
      } else if (this.source[this.index] === '"') {
        this.index += 1
        let text = ''
        let closed = false
        while (this.index < this.source.length) {
          const char = this.source[this.index]!
          if (char === '"') {
            if (this.source[this.index + 1] === '"') {
              text += '"'
              this.index += 2
              continue
            }
            this.index += 1
            closed = true
            break
          }
          text += char
          this.index += 1
        }
        if (!closed || text.length > 0xffff) throw new Error('bad array string')
        value = { kind: 'string', value: text }
      } else if (this.source.startsWith('TRUE', this.index) && /^[,;}\s]/.test(this.source[this.index + 4] ?? '')) {
        value = { kind: 'boolean', value: true }
        this.index += 4
      } else if (this.source.startsWith('FALSE', this.index) && /^[,;}\s]/.test(this.source[this.index + 5] ?? '')) {
        value = { kind: 'boolean', value: false }
        this.index += 5
      } else {
        let sign = 1
        if (this.source[this.index] === '-') {
          sign = -1
          this.index += 1
        } else if (this.source[this.index] === '+') {
          this.index += 1
        }
        const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(this.source.slice(this.index))
        if (!match) throw new Error('bad array value')
        const numeric = Number(match[0]) * sign
        if (!Number.isFinite(numeric)) throw new Error('bad array number')
        value = { kind: 'number', value: numeric }
        this.index += match[0].length
      }
      current.push(value)
      this.skipSpaces()
      const sep = this.source[this.index]
      if (sep === ',') {
        this.index += 1
        continue
      }
      if (sep === ';') {
        this.index += 1
        rows.push(current)
        current = []
        continue
      }
      if (sep === '}') {
        this.index += 1
        rows.push(current)
        break
      }
      throw new Error('bad array syntax')
    }
    if (rows.length === 0 || rows.length > 0x10000) throw new Error('bad array rows')
    const cols = rows[0]!.length
    if (cols === 0 || cols > 0x100) throw new Error('bad array cols')
    for (const row of rows) if (row.length !== cols) throw new Error('ragged array')
    this.extra.push(cols - 1, (rows.length - 1) & 0xff, ((rows.length - 1) >>> 8) & 0xff)
    const f64 = new Uint8Array(8)
    const view = new DataView(f64.buffer)
    for (const row of rows) {
      for (const item of row) {
        if (item.kind === 'number') {
          this.extra.push(0x01)
          view.setFloat64(0, item.value, true)
          for (const byte of f64) this.extra.push(byte)
        } else if (item.kind === 'string') {
          this.extra.push(0x02, item.value.length & 0xff, (item.value.length >>> 8) & 0xff, 0x01)
          for (let i = 0; i < item.value.length; i += 1) {
            const code = item.value.charCodeAt(i)
            this.extra.push(code & 0xff, (code >>> 8) & 0xff)
          }
        } else if (item.kind === 'error') {
          this.extra.push(0x10, item.code, 0, 0, 0, 0, 0, 0, 0)
        } else {
          this.extra.push(0x04, item.value ? 1 : 0, 0, 0, 0, 0, 0, 0, 0)
        }
      }
    }
    this.emitByte(0x20)
    for (let i = 0; i < 7; i += 1) this.emitByte(0)
    return true
  }

  private parseNamedReference(): boolean {
    const match = /^[A-Za-z_\\\u4e00-\u9fff][A-Za-z0-9_.\\\u4e00-\u9fff]*/.exec(this.source.slice(this.index))
    if (!match) return false
    const cursor = this.index + match[0].length
    const next = this.source[cursor] ?? ''
    if (next === '(' || next === '!') return false
    const resolveName = this.resolveName
    if (!resolveName) return false
    const nameIndex = resolveName(match[0].toUpperCase())
    if (nameIndex === undefined) return false
    this.index = cursor
    this.emitByte(0x23)
    this.emitU32(nameIndex)
    return true
  }

  private parsePrimary(): void {
    this.skipSpaces()
    const char = this.source[this.index]
    if (char === '(') {
      this.index += 1
      this.parseComparison()
      this.skipSpaces()
      if (this.source[this.index] !== ')') throw new Error('missing rparen')
      this.index += 1
      this.emitByte(0x15)
      return
    }
    if (char === '#') {
      const errorCode = this.tryParseErrorCode()
      if (errorCode !== null) {
        this.emitByte(0x1c)
        this.emitByte(errorCode)
        return
      }
    }
    const booleanLiteral = /^(TRUE|FALSE)(?![A-Za-z0-9_.(])/.exec(this.source.slice(this.index))
    if (booleanLiteral) {
      this.index += booleanLiteral[1]!.length
      this.emitByte(0x1d)
      this.emitByte(booleanLiteral[1] === 'TRUE' ? 1 : 0)
      return
    }
    if (this.parseString()) return
    if (this.parseNumber()) return
    if (this.parseArrayConstant()) return
    if (this.parseCellOrArea()) return
    if (this.parseFunctionCall()) return
    if (this.parseNamedReference()) return
    throw new Error('unexpected token')
  }
}

function buildFormulaRecord(
  row: number,
  col: number,
  ixfe: number,
  formula: string,
  resolveSheet?: (name: string) => number | undefined,
  resolveName?: (name: string) => number | undefined,
): Uint8Array | null {
  const compiler = new BiffFormulaCompiler(formula, resolveSheet, resolveName)
  const tokens = compiler.compile()
  if (!tokens || tokens.length === 0 || tokens.length > 0xffff) return null
  const extra = compiler.getExtraData()
  const data = new Uint8Array(22 + tokens.length + extra.length)
  writeU16(data, 0, row)
  writeU16(data, 2, col)
  writeU16(data, 4, ixfe)
  writeU16(data, 20, tokens.length)
  data.set(tokens, 22)
  if (extra.length > 0) data.set(extra, 22 + tokens.length)
  return data
}

function buildCellData(
  target: CellTarget,
  ixfe: number,
  resolveSheet?: (name: string) => number | undefined,
  resolveName?: (name: string) => number | undefined,
): Uint8Array | null {
  switch (target.input.kind) {
    case 'empty':
      return buildBlankRecord(target.row, target.col, ixfe)
    case 'string':
      return buildStringRecord(target.row, target.col, ixfe, target.input.value)
    case 'number':
      return Number.isFinite(target.input.value)
        ? buildNumberRecord(target.row, target.col, ixfe, target.input.value)
        : null
    case 'boolean':
      return buildBooleanRecord(target.row, target.col, ixfe, target.input.value)
    case 'formula':
      return buildFormulaRecord(target.row, target.col, ixfe, target.input.value, resolveSheet, resolveName)
    default:
      return null
  }
}

function defaultCellStyle(records: readonly BiffRecord[]): number {
  const counts = new Map<number, number>()
  const bump = (ixfe: number) => counts.set(ixfe, (counts.get(ixfe) ?? 0) + 1)
  for (const record of records) {
    const data = record.data
    if (SINGLE_CELL_RECORD_TYPES.has(record.type) && data.length >= 6) {
      bump(u16(data, 4))
    } else if (record.type === REC.MULRK && data.length >= 12) {
      for (let offset = 4; offset < data.length - 2; offset += 6) bump(u16(data, offset))
    } else if (record.type === REC.MULBLANK && data.length >= 8) {
      for (let offset = 4; offset < data.length - 2; offset += 2) bump(u16(data, offset))
    }
  }
  let best = 15
  let bestCount = -1
  for (const [ixfe, count] of counts) {
    if (count > bestCount) {
      best = ixfe
      bestCount = count
    }
  }
  return best
}

function collectExistingStyles(records: readonly BiffRecord[], targets: ReadonlyMap<string, CellTarget>): Map<string, number> {
  const styles = new Map<string, number>()
  for (const record of records) {
    const data = record.data
    if (SINGLE_CELL_RECORD_TYPES.has(record.type) && data.length >= 6) {
      const key = `${u16(data, 0)}:${u16(data, 2)}`
      if (targets.has(key)) styles.set(key, u16(data, 4))
    } else if (record.type === REC.MULRK && data.length >= 12) {
      const row = u16(data, 0)
      const colFirst = u16(data, 2)
      const colLast = u16(data, data.length - 2)
      let col = colFirst
      for (let offset = 4; offset < data.length - 2 && col <= colLast; offset += 6, col += 1) {
        const key = `${row}:${col}`
        if (targets.has(key)) styles.set(key, u16(data, offset))
      }
    } else if (record.type === REC.MULBLANK && data.length >= 8) {
      const row = u16(data, 0)
      const colFirst = u16(data, 2)
      const colLast = u16(data, data.length - 2)
      let col = colFirst
      for (let offset = 4; offset < data.length - 2 && col <= colLast; offset += 2, col += 1) {
        const key = `${row}:${col}`
        if (targets.has(key)) styles.set(key, u16(data, offset))
      }
    }
  }
  return styles
}

function mergeRecordFromRefs(refs: readonly string[]): Uint8Array | null {
  const data = new Uint8Array(2 + refs.length * 8)
  writeU16(data, 0, refs.length)
  let offset = 2
  for (const ref of refs) {
    const parts = ref.trim().split(':')
    if (parts.length !== 2) return null
    const start = parseCellRef(parts[0]!)
    const end = parseCellRef(parts[1]!)
    if (!start || !end) return null
    writeU16(data, offset, Math.min(start.row, end.row))
    writeU16(data, offset + 2, Math.max(start.row, end.row))
    writeU16(data, offset + 4, Math.min(start.col, end.col))
    writeU16(data, offset + 6, Math.max(start.col, end.col))
    offset += 8
  }
  return data
}

function findInsertIndex(records: readonly BiffRecord[], row: number, col: number): number {
  for (let index = 1; index < records.length; index += 1) {
    const record = records[index]!
    if (record.type === REC.EOF) return index
    if (!CELL_RECORD_TYPES.has(record.type) || record.data.length < 4) continue
    const cellRow = u16(record.data, 0)
    const cellCol = u16(record.data, 2)
    if (cellRow > row || (cellRow === row && cellCol > col)) return index
  }
  return records.length
}

function patchWorksheetRecords(
  records: readonly BiffRecord[],
  targets: ReadonlyMap<string, CellTarget>,
  mergeRefs: readonly string[] | undefined,
  resolveSheet?: (name: string) => number | undefined,
  resolveName?: (name: string) => number | undefined,
): BiffRecord[] | null {
  const defaultIxfe = defaultCellStyle(records)
  const existingStyles = collectExistingStyles(records, targets)
  const replacements = new Map<string, Uint8Array>()
  for (const [key, target] of targets) {
    const data = buildCellData(target, existingStyles.get(key) ?? defaultIxfe, resolveSheet, resolveName)
    if (!data) return null
    replacements.set(key, data)
  }

  const next: BiffRecord[] = []
  const handled = new Set<string>()
  let skipString = false
  for (const record of records) {
    if (skipString) {
      skipString = false
      if (record.type === REC.STRING) continue
    }
    if (record.type === REC.INDEX || record.type === REC.DBCELL) continue
    const data = record.data
    if (record.type === REC.MULRK && data.length >= 12) {
      const row = u16(data, 0)
      const colFirst = u16(data, 2)
      const colLast = u16(data, data.length - 2)
      let col = colFirst
      for (let offset = 4; offset < data.length - 2 && col <= colLast; offset += 6, col += 1) {
        const key = `${row}:${col}`
        const replacement = replacements.get(key)
        if (replacement) {
          next.push({ type: replacementKind(targets.get(key)!), data: replacement })
          handled.add(key)
        } else {
          const rk = new Uint8Array(10)
          writeU16(rk, 0, row)
          writeU16(rk, 2, col)
          writeU16(rk, 4, u16(data, offset))
          rk.set(data.subarray(offset + 2, offset + 6), 6)
          next.push({ type: REC.RK, data: rk })
        }
      }
      continue
    }
    if (record.type === REC.MULBLANK && data.length >= 8) {
      const row = u16(data, 0)
      const colFirst = u16(data, 2)
      const colLast = u16(data, data.length - 2)
      let col = colFirst
      for (let offset = 4; offset < data.length - 2 && col <= colLast; offset += 2, col += 1) {
        const key = `${row}:${col}`
        const replacement = replacements.get(key)
        if (replacement) {
          next.push({ type: replacementKind(targets.get(key)!), data: replacement })
          handled.add(key)
        } else {
          next.push({ type: REC.BLANK, data: buildBlankRecord(row, col, u16(data, offset)) })
        }
      }
      continue
    }
    if (SINGLE_CELL_RECORD_TYPES.has(record.type) && data.length >= 6) {
      const key = `${u16(data, 0)}:${u16(data, 2)}`
      const replacement = replacements.get(key)
      if (replacement) {
        next.push({ type: replacementKind(targets.get(key)!), data: replacement })
        handled.add(key)
        if (record.type === REC.FORMULA) skipString = true
        continue
      }
    }
    next.push(record)
  }

  const pending = [...targets.keys()].filter((key) => !handled.has(key))
  pending.sort((a, b) => {
    const [rowA, colA] = a.split(':').map(Number) as [number, number]
    const [rowB, colB] = b.split(':').map(Number) as [number, number]
    return rowA - rowB || colA - colB
  })
  for (const key of pending) {
    const target = targets.get(key)!
    const data = replacements.get(key)!
    const index = findInsertIndex(next, target.row, target.col)
    next.splice(index, 0, { type: replacementKind(target), data })
  }

  if (mergeRefs !== undefined) {
    const withoutMerges = next.filter((record) => record.type !== REC.MERGECELLS)
    if (mergeRefs.length === 0) return withoutMerges
    const mergeData = mergeRecordFromRefs(mergeRefs)
    if (!mergeData) return null
    withoutMerges.splice(findInsertIndex(withoutMerges, 0xffff, 0xffff), 0, { type: REC.MERGECELLS, data: mergeData })
    return withoutMerges
  }
  return next
}

function replacementKind(target: CellTarget): number {
  switch (target.input.kind) {
    case 'empty':
      return REC.BLANK
    case 'string':
      return REC.LABEL
    case 'number':
      return REC.NUMBER
    case 'boolean':
      return REC.BOOLERR
    case 'formula':
      return REC.FORMULA
    default:
      return REC.BLANK
  }
}

function encodeBoundSheetName(name: string): Uint8Array | null {
  if (name.length < 1 || name.length > 255) return null
  const highByte = /[^\x00-\x7f]/.test(name)
  const bytes = new Uint8Array(2 + (highByte ? name.length * 2 : name.length))
  bytes[0] = name.length
  bytes[1] = highByte ? 0x01 : 0x00
  if (highByte) {
    for (let i = 0; i < name.length; i += 1) writeU16(bytes, 2 + i * 2, name.charCodeAt(i))
  } else {
    for (let i = 0; i < name.length; i += 1) bytes[2 + i] = name.charCodeAt(i)
  }
  return bytes
}

function buildBoundSheetData(position: number, grbit: number, name: string): Uint8Array | null {
  const encoded = encodeBoundSheetName(name)
  if (!encoded) return null
  const data = new Uint8Array(6 + encoded.length)
  writeU32(data, 0, position)
  writeU16(data, 4, grbit)
  data.set(encoded, 6)
  return data
}

function buildBlankSheetSegment(mod: typeof XlsxTypes, cfbApi: CfbApi): Uint8Array | null {
  try {
    const book = mod.utils.book_new()
    const sheet = mod.utils.aoa_to_sheet([['']])
    mod.utils.book_append_sheet(book, sheet, 'S')
    const output = mod.write(book, { type: 'array', bookType: 'biff8' })
    const bytes = output instanceof Uint8Array ? new Uint8Array(output) : new Uint8Array(output as ArrayBuffer)
    const container = cfbApi.read(bytes, { type: 'array' })
    const stream = cfbApi.find(container, 'Workbook') ?? cfbApi.find(container, 'Book')
    if (!stream?.content) return null
    const streamBytes = new Uint8Array(stream.content)
    const templateGlobal = parseGlobalPart(streamBytes)
    if (!templateGlobal || templateGlobal.boundSheets.length === 0) return null
    const segment = streamBytes.slice(templateGlobal.boundSheets[0]!.position)
    const records = parseRecords(segment, 0, segment.length)
    if (!records || records[0]?.type !== REC.BOF || records[0]!.data.length < 4) return null
    if (u16(records[0]!.data, 2) !== 0x0010) return null
    return segment
  } catch {
    return null
  }
}

export async function patchXlsWorkbookInPlace(
  bytes: Uint8Array,
  payload: XlsPatchPayload,
  mod: typeof XlsxTypes,
): Promise<Uint8Array | null> {
  const cfbApi = (mod as unknown as { CFB?: CfbApi }).CFB
  if (!cfbApi) return null
  try {
    const container = cfbApi.read(bytes, { type: 'array' })
    const stream = cfbApi.find(container, 'Workbook') ?? cfbApi.find(container, 'Book')
    if (!stream?.content) return null
    const originalStream = new Uint8Array(stream.content)
    const global = parseGlobalPart(originalStream)
    if (!global) return null
    const globalRecords = parseRecords(originalStream, 0, global.endOffset)
    if (!globalRecords) return null
    const definedNames = collectDefinedNames(globalRecords)
    const resolveName = (name: string): number | undefined => definedNames.get(name.toUpperCase())
    const bounds = [...global.boundSheets].sort((a, b) => a.position - b.position)
    if (bounds.length === 0 || bounds[0]!.position < global.endOffset || bounds[0]!.position > originalStream.length) return null
    for (let i = 1; i < bounds.length; i += 1) {
      if (bounds[i]!.position <= bounds[i - 1]!.position) return null
    }

    const targetsBySheet = new Map<string, Map<string, CellTarget>>()
    for (const cell of payload.cells) {
      const pos = parseCellRef(cell.ref)
      if (!pos) return null
      let map = targetsBySheet.get(cell.sheet)
      if (!map) {
        map = new Map()
        targetsBySheet.set(cell.sheet, map)
      }
      const key = `${pos.row}:${pos.col}`
      if (map.has(key)) return null
      map.set(key, { sheet: cell.sheet, row: pos.row, col: pos.col, input: cell.input })
    }
    const mergeBySheet = new Map<string, readonly string[]>()
    for (const item of payload.merges) {
      if (mergeBySheet.has(item.sheet)) return null
      mergeBySheet.set(item.sheet, item.merges)
    }

    const originalNames = new Set(global.boundSheets.map((item) => item.name))
    const deleteSet = new Set<string>()
    for (const name of payload.structure.delete) {
      if (!originalNames.has(name) || deleteSet.has(name)) return null
      deleteSet.add(name)
    }
    const renameMap = new Map<string, string>()
    const renameTargets = new Set<string>()
    for (const item of payload.structure.rename) {
      if (!originalNames.has(item.from) || deleteSet.has(item.from) || renameMap.has(item.from)) return null
      if (!item.to || renameTargets.has(item.to)) return null
      renameMap.set(item.from, item.to)
      renameTargets.add(item.to)
    }
    const finalNames = new Set<string>()
    for (const bound of global.boundSheets) {
      if (deleteSet.has(bound.name)) continue
      const finalName = renameMap.get(bound.name) ?? bound.name
      if (finalNames.has(finalName)) return null
      finalNames.add(finalName)
    }
    const addedNames: string[] = []
    for (const name of payload.structure.add) {
      if (!name || finalNames.has(name) || renameTargets.has(name)) return null
      finalNames.add(name)
      addedNames.push(name)
    }
    for (const name of targetsBySheet.keys()) if (!finalNames.has(name)) return null
    for (const name of mergeBySheet.keys()) if (!finalNames.has(name)) return null

    const finalOrder: string[] = []
    for (const bound of global.boundSheets) {
      if (!deleteSet.has(bound.name)) finalOrder.push(renameMap.get(bound.name) ?? bound.name)
    }
    finalOrder.push(...addedNames)
    const sheetIndexByName = new Map(finalOrder.map((name, index) => [name, index]))
    let supBookOrdinal = 0
    let internalSupBookOrdinal = -1
    let internalSupBookRecordIndex = -1
    for (let index = 0; index < globalRecords.length; index += 1) {
      const record = globalRecords[index]!
      if (record.type !== REC.SUPBOOK) continue
      if (internalSupBookOrdinal < 0 && record.data.length >= 4 && u16(record.data, 2) === 0x0401) {
        internalSupBookOrdinal = supBookOrdinal
        internalSupBookRecordIndex = index
      }
      supBookOrdinal += 1
    }
    const supBookIndex = internalSupBookOrdinal >= 0 ? internalSupBookOrdinal : supBookOrdinal
    let externSheetRecordIndex = -1
    const externEntries: Array<{ supBook: number; first: number; last: number }> = []
    for (let index = 0; index < globalRecords.length; index += 1) {
      const record = globalRecords[index]!
      if (record.type !== REC.EXTERNSHEET) continue
      if (externSheetRecordIndex >= 0) return null
      if (record.data.length < 2) return null
      const count = u16(record.data, 0)
      if (record.data.length !== 2 + count * 6) return null
      for (let entry = 0; entry < count; entry += 1) {
        const offset = 2 + entry * 6
        externEntries.push({ supBook: u16(record.data, offset), first: u16(record.data, offset + 2), last: u16(record.data, offset + 4) })
      }
      externSheetRecordIndex = index
    }
    let crossSheetUsed = false
    const resolveSheet = (name: string): number | undefined => {
      const sheetIndex = sheetIndexByName.get(name)
      if (sheetIndex === undefined) return undefined
      let xti = externEntries.findIndex((entry) => entry.supBook === supBookIndex && entry.first === sheetIndex && entry.last === sheetIndex)
      if (xti < 0) {
        xti = externEntries.length
        externEntries.push({ supBook: supBookIndex, first: sheetIndex, last: sheetIndex })
      }
      crossSheetUsed = true
      return xti
    }

    const existingSegments = new Map<string, Uint8Array>()
    for (let index = 0; index < bounds.length; index += 1) {
      const bound = bounds[index]!
      const start = bound.position
      const end = index + 1 < bounds.length ? bounds[index + 1]!.position : originalStream.length
      existingSegments.set(bound.name, originalStream.slice(start, end))
    }

    interface FinalSheet {
      readonly name: string
      readonly grbit: number
      segment: Uint8Array
    }
    const finalSheets: FinalSheet[] = []
    const patchSegment = (segment: Uint8Array, sheetName: string): Uint8Array | null => {
      const targets = targetsBySheet.get(sheetName)
      const mergeRefs = mergeBySheet.get(sheetName)
      if (!targets && mergeRefs === undefined) return segment
      const records = parseRecords(segment, 0, segment.length)
      if (!records || records.length < 2 || records[0]!.type !== REC.BOF || records[0]!.data.length < 4) return null
      if (u16(records[0]!.data, 2) !== 0x0010) return null
      const patched = patchWorksheetRecords(records, targets ?? new Map(), mergeRefs, resolveSheet, resolveName)
      return patched ? serializeRecords(patched) : null
    }
    for (const bound of global.boundSheets) {
      if (deleteSet.has(bound.name)) continue
      const finalName = renameMap.get(bound.name) ?? bound.name
      const patched = patchSegment(existingSegments.get(bound.name)!, finalName)
      if (!patched) return null
      finalSheets.push({ name: finalName, grbit: bound.grbit, segment: patched })
    }
    for (const addedName of addedNames) {
      const blank = buildBlankSheetSegment(mod, cfbApi)
      if (!blank) return null
      const patched = patchSegment(blank, addedName)
      if (!patched) return null
      finalSheets.push({ name: addedName, grbit: 0, segment: patched })
    }

    // 先按最终工作表清单重建全局区（含跨表公式所需 SUPBOOK/EXTERNSHEET）并写入新的 lbPlyPos，再把各工作表子流依序拼接。
    const encodeExternEntries = (): Uint8Array => {
      const data = new Uint8Array(2 + externEntries.length * 6)
      writeU16(data, 0, externEntries.length)
      externEntries.forEach((entry, index) => {
        const offset = 2 + index * 6
        writeU16(data, offset, entry.supBook)
        writeU16(data, offset + 2, entry.first)
        writeU16(data, offset + 4, entry.last)
      })
      return data
    }
    const structureChanged = deleteSet.size > 0 || renameMap.size > 0 || addedNames.length > 0
    const rebuiltGlobalRecords: BiffRecord[] = []
    let boundCursor = 0
    let lastBoundIndex = -1
    for (let index = 0; index < globalRecords.length; index += 1) {
      const record = globalRecords[index]!
      if (record.type === REC.BOUNDSHEET) {
        const bound = global.boundSheets[boundCursor]
        boundCursor += 1
        if (bound && deleteSet.has(bound.name)) continue
        const finalName = bound ? renameMap.get(bound.name) ?? bound.name : ''
        const data = buildBoundSheetData(0, bound?.grbit ?? 0, finalName)
        if (!data) return null
        rebuiltGlobalRecords.push({ type: REC.BOUNDSHEET, data })
        lastBoundIndex = rebuiltGlobalRecords.length - 1
        continue
      }
      if (index === internalSupBookRecordIndex && (crossSheetUsed || structureChanged)) {
        const data = record.data.slice()
        writeU16(data, 0, finalOrder.length)
        rebuiltGlobalRecords.push({ type: REC.SUPBOOK, data })
        continue
      }
      if (index === externSheetRecordIndex && crossSheetUsed) {
        rebuiltGlobalRecords.push({ type: REC.EXTERNSHEET, data: encodeExternEntries() })
        continue
      }
      rebuiltGlobalRecords.push(record)
    }
    if (lastBoundIndex < 0) return null
    const addedBoundRecords: BiffRecord[] = []
    for (const addedName of addedNames) {
      const data = buildBoundSheetData(0, 0, addedName)
      if (!data) return null
      addedBoundRecords.push({ type: REC.BOUNDSHEET, data })
    }
    rebuiltGlobalRecords.splice(lastBoundIndex + 1, 0, ...addedBoundRecords)
    const addedExternalRecords: BiffRecord[] = []
    if (crossSheetUsed && internalSupBookRecordIndex < 0) {
      const data = new Uint8Array(4)
      writeU16(data, 0, finalOrder.length)
      writeU16(data, 2, 0x0401)
      addedExternalRecords.push({ type: REC.SUPBOOK, data })
    }
    if (crossSheetUsed && externSheetRecordIndex < 0) {
      addedExternalRecords.push({ type: REC.EXTERNSHEET, data: encodeExternEntries() })
    }
    if (addedExternalRecords.length > 0) {
      const sstIndex = rebuiltGlobalRecords.findIndex((record) => record.type === REC.SST)
      const eofIndex = rebuiltGlobalRecords.findIndex((record) => record.type === REC.EOF)
      const insertIndex = sstIndex >= 0 ? sstIndex : eofIndex >= 0 ? eofIndex : rebuiltGlobalRecords.length
      rebuiltGlobalRecords.splice(insertIndex, 0, ...addedExternalRecords)
    }

    let globalLength = 0
    for (const record of rebuiltGlobalRecords) globalLength += 4 + record.data.length
    let position = globalLength
    const sheetPositions = new Map<string, number>()
    for (const sheet of finalSheets) {
      sheetPositions.set(sheet.name, position)
      position += sheet.segment.length
    }
    let finalBoundCursor = 0
    const finalGlobalRecords = rebuiltGlobalRecords.map((record) => {
      if (record.type !== REC.BOUNDSHEET) return record
      const sheet = finalSheets[finalBoundCursor]
      finalBoundCursor += 1
      if (!sheet) return record
      const data = buildBoundSheetData(sheetPositions.get(sheet.name) ?? 0, sheet.grbit, sheet.name)
      if (!data) throw new Error('bound data failed')
      return { type: REC.BOUNDSHEET, data }
    })
    if (finalBoundCursor !== finalSheets.length) return null
    const globalBytes = serializeRecords(finalGlobalRecords)
    if (globalBytes.length !== globalLength) return null

    const newStream = new Uint8Array(position)
    newStream.set(globalBytes, 0)
    let cursor = globalBytes.length
    for (const sheet of finalSheets) {
      newStream.set(sheet.segment, cursor)
      cursor += sheet.segment.length
    }
    stream.content = newStream
    const output = cfbApi.write(container, { type: 'array' })
    return output instanceof Uint8Array ? new Uint8Array(output) : new Uint8Array(output as ArrayBuffer)
  } catch {
    return null
  }
}
