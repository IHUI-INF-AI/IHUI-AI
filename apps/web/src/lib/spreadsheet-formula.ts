// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  cellRefAt,
  displayValueFromRaw,
  formatNumberForStyle,
  type SpreadsheetCellStyle,
  type SpreadsheetSheetModel,
} from './spreadsheet-workbook'

export type FormulaScalar = number | string | boolean | null
export interface FormulaError {
  readonly error: string
}
type EvalValue = FormulaScalar | FormulaError
type EvalResult = EvalValue | { readonly range: readonly EvalValue[] }

type TokenType =
  | 'num'
  | 'str'
  | 'ident'
  | 'sheet'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'colon'
  | 'bang'
  | 'percent'
interface Token {
  readonly type: TokenType
  readonly value: string
}

type FormulaNode =
  | { readonly type: 'num'; readonly value: number }
  | { readonly type: 'str'; readonly value: string }
  | { readonly type: 'bool'; readonly value: boolean }
  | { readonly type: 'ref'; readonly row: number; readonly col: number; readonly sheet?: string }
  | {
      readonly type: 'range'
      readonly r1: number
      readonly c1: number
      readonly r2: number
      readonly c2: number
      readonly sheet?: string
    }
  | { readonly type: 'unary'; readonly op: '+' | '-'; readonly arg: FormulaNode }
  | { readonly type: 'percent'; readonly arg: FormulaNode }
  | {
      readonly type: 'binary'
      readonly op: string
      readonly left: FormulaNode
      readonly right: FormulaNode
    }
  | { readonly type: 'call'; readonly name: string; readonly args: readonly FormulaNode[] }

interface EvalContext {
  readonly sheet: SpreadsheetSheetModel
  readonly memo: Map<string, EvalValue>
  readonly visiting: Set<string>
  /** 整个工作簿的工作表快照，用于跨工作表公式引用。 */
  readonly sheets?: readonly SpreadsheetSheetModel[]
}

function errorOf(code: string): FormulaError {
  return { error: code }
}

function isError(value: unknown): value is FormulaError {
  return typeof value === 'object' && value !== null && 'error' in value
}

function isRange(value: EvalResult): value is { readonly range: readonly EvalValue[] } {
  return typeof value === 'object' && value !== null && 'range' in value
}

function parseRefToken(token: string): { row: number; col: number } | null {
  const match = /^\$?([A-Za-z]{1,3})\$?([1-9]\d*)$/.exec(token)
  if (!match) return null
  let col = 0
  for (const char of match[1]!.toUpperCase()) col = col * 26 + (char.charCodeAt(0) - 64)
  const row = Number(match[2])
  if (!Number.isFinite(row) || row < 1 || col < 1) return null
  return { row, col: col - 1 }
}

function tokenize(source: string): Token[] | null {
  const tokens: Token[] = []
  let index = 0
  while (index < source.length) {
    const char = source[index]!
    if (/\s/.test(char)) {
      index += 1
      continue
    }
    if (char === '"') {
      let cursor = index + 1
      let text = ''
      let closed = false
      while (cursor < source.length) {
        if (source[cursor] === '"') {
          if (source[cursor + 1] === '"') {
            text += '"'
            cursor += 2
            continue
          }
          closed = true
          cursor += 1
          break
        }
        text += source[cursor]
        cursor += 1
      }
      if (!closed) return null
      tokens.push({ type: 'str', value: text })
      index = cursor
      continue
    }
    if (char === "'") {
      let cursor = index + 1
      let text = ''
      let closed = false
      while (cursor < source.length) {
        if (source[cursor] === "'") {
          if (source[cursor + 1] === "'") {
            text += "'"
            cursor += 2
            continue
          }
          closed = true
          cursor += 1
          break
        }
        text += source[cursor]
        cursor += 1
      }
      if (!closed) return null
      tokens.push({ type: 'sheet', value: text })
      index = cursor
      continue
    }
    if (/[0-9.]/.test(char)) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(index))
      if (!match) return null
      tokens.push({ type: 'num', value: match[0] })
      index += match[0].length
      continue
    }
    if (/[A-Za-z_$\u4e00-\u9fff]/.test(char)) {
      const match = /^[A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$.\u4e00-\u9fff]*/.exec(source.slice(index))
      if (!match) return null
      tokens.push({ type: 'ident', value: match[0] })
      index += match[0].length
      continue
    }
    if (char === '<' || char === '>') {
      const two = source.slice(index, index + 2)
      if (two === '<=' || two === '>=' || two === '<>') {
        tokens.push({ type: 'op', value: two })
        index += 2
      } else {
        tokens.push({ type: 'op', value: char })
        index += 1
      }
      continue
    }
    if ('+-*/^&=<>'.includes(char)) {
      tokens.push({ type: 'op', value: char })
      index += 1
      continue
    }
    if (char === '%') {
      tokens.push({ type: 'percent', value: char })
      index += 1
      continue
    }
    if (char === '(') {
      tokens.push({ type: 'lparen', value: char })
      index += 1
      continue
    }
    if (char === ')') {
      tokens.push({ type: 'rparen', value: char })
      index += 1
      continue
    }
    if (char === ',') {
      tokens.push({ type: 'comma', value: char })
      index += 1
      continue
    }
    if (char === ':') {
      tokens.push({ type: 'colon', value: char })
      index += 1
      continue
    }
    if (char === '!') {
      tokens.push({ type: 'bang', value: char })
      index += 1
      continue
    }
    return null
  }
  return tokens
}

class FormulaParser {
  private index = 0

  constructor(private readonly tokens: readonly Token[]) {}

  parse(): FormulaNode | null {
    const node = this.parseComparison()
    if (!node || this.index !== this.tokens.length) return null
    return node
  }

  private peekOp(...ops: string[]): string | null {
    const token = this.tokens[this.index]
    if (token?.type === 'op' && ops.includes(token.value)) return token.value
    return null
  }

  private parseComparison(): FormulaNode | null {
    let left = this.parseConcat()
    if (!left) return null
    while (this.peekOp('=', '<>', '<', '>', '<=', '>=')) {
      const op = this.tokens[this.index]!.value
      this.index += 1
      const right = this.parseConcat()
      if (!right) return null
      left = { type: 'binary', op, left, right }
    }
    return left
  }

  private parseConcat(): FormulaNode | null {
    let left = this.parseAdditive()
    if (!left) return null
    while (this.peekOp('&')) {
      this.index += 1
      const right = this.parseAdditive()
      if (!right) return null
      left = { type: 'binary', op: '&', left, right }
    }
    return left
  }

  private parseAdditive(): FormulaNode | null {
    let left = this.parseMultiplicative()
    if (!left) return null
    while (this.peekOp('+', '-')) {
      const op = this.tokens[this.index]!.value
      this.index += 1
      const right = this.parseMultiplicative()
      if (!right) return null
      left = { type: 'binary', op, left, right }
    }
    return left
  }

  private parseMultiplicative(): FormulaNode | null {
    let left = this.parseUnary()
    if (!left) return null
    while (this.peekOp('*', '/')) {
      const op = this.tokens[this.index]!.value
      this.index += 1
      const right = this.parseUnary()
      if (!right) return null
      left = { type: 'binary', op, left, right }
    }
    return left
  }

  private parseUnary(): FormulaNode | null {
    const op = this.peekOp('+', '-')
    if (op) {
      this.index += 1
      const arg = this.parseUnary()
      if (!arg) return null
      return { type: 'unary', op: op as '+' | '-', arg }
    }
    return this.parsePower()
  }

  private parsePower(): FormulaNode | null {
    const base = this.parsePostfix()
    if (!base) return null
    if (this.peekOp('^')) {
      this.index += 1
      const exponent = this.parseUnary()
      if (!exponent) return null
      return { type: 'binary', op: '^', left: base, right: exponent }
    }
    return base
  }

  private parsePostfix(): FormulaNode | null {
    let node = this.parsePrimary()
    if (!node) return null
    while (this.tokens[this.index]?.type === 'percent') {
      this.index += 1
      node = { type: 'percent', arg: node }
    }
    return node
  }

  private parsePrimary(): FormulaNode | null {
    const token = this.tokens[this.index]
    if (!token) return null
    if (token.type === 'num') {
      this.index += 1
      const value = Number(token.value)
      return Number.isFinite(value) ? { type: 'num', value } : null
    }
    if (token.type === 'str') {
      this.index += 1
      return { type: 'str', value: token.value }
    }
    if (token.type === 'lparen') {
      this.index += 1
      const inner = this.parseComparison()
      if (!inner || this.tokens[this.index]?.type !== 'rparen') return null
      this.index += 1
      return inner
    }
    if (token.type === 'sheet') {
      this.index += 1
      if (this.tokens[this.index]?.type !== 'bang') return null
      this.index += 1
      return this.parseCellReference(token.value)
    }
    if (token.type !== 'ident') return null
    if (this.tokens[this.index + 1]?.type === 'bang') {
      this.index += 2
      return this.parseCellReference(token.value)
    }
    if (this.tokens[this.index + 1]?.type === 'lparen') {
      const name = token.value.toUpperCase()
      this.index += 2
      const args: FormulaNode[] = []
      if (this.tokens[this.index]?.type === 'rparen') {
        this.index += 1
        return { type: 'call', name, args }
      }
      while (this.index < this.tokens.length) {
        const arg = this.parseComparison()
        if (!arg) return null
        args.push(arg)
        const separator = this.tokens[this.index]
        if (separator?.type === 'comma') {
          this.index += 1
          continue
        }
        if (separator?.type === 'rparen') {
          this.index += 1
          return { type: 'call', name, args }
        }
        return null
      }
      return null
    }
    const refNode = this.parseCellReference()
    if (refNode) return refNode
    const upper = token.value.toUpperCase()
    if (upper === 'TRUE' || upper === 'FALSE') {
      this.index += 1
      return { type: 'bool', value: upper === 'TRUE' }
    }
    return null
  }

  private parseCellReference(sheet?: string): FormulaNode | null {
    const token = this.tokens[this.index]
    if (!token || token.type !== 'ident') return null
    const ref = parseRefToken(token.value)
    if (!ref) return null
    this.index += 1
    if (this.tokens[this.index]?.type === 'colon') {
      const endToken = this.tokens[this.index + 1]
      const end = endToken?.type === 'ident' ? parseRefToken(endToken.value) : null
      if (!end) return null
      this.index += 2
      return {
        type: 'range',
        r1: Math.min(ref.row, end.row),
        c1: Math.min(ref.col, end.col),
        r2: Math.max(ref.row, end.row),
        c2: Math.max(ref.col, end.col),
        sheet,
      }
    }
    return { type: 'ref', row: ref.row, col: ref.col, sheet }
  }
}

function staticValueFromRaw(raw: string): EvalValue {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("'")) return trimmed.slice(1)
  if (/^(true|false)$/i.test(trimmed)) return trimmed.toLowerCase() === 'true'
  const numeric = Number(trimmed)
  if (Number.isFinite(numeric)) return numeric
  return trimmed
}

function normalizeNumber(value: number): number {
  if (!Number.isFinite(value)) return value
  return Number(value.toPrecision(12))
}

function toNumber(value: EvalValue): number | FormulaError {
  if (isError(value)) return value
  if (value === null) return 0
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  const trimmed = value.trim()
  if (!trimmed) return 0
  const numeric = Number(trimmed)
  return Number.isFinite(numeric) ? numeric : errorOf('#VALUE!')
}

function toText(value: EvalValue): string | FormulaError {
  if (isError(value)) return value
  if (value === null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') return String(normalizeNumber(value))
  return value
}

function toBoolean(value: EvalValue): boolean | FormulaError {
  if (isError(value)) return value
  if (value === null) return false
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const upper = value.trim().toUpperCase()
  if (upper === 'TRUE') return true
  if (upper === 'FALSE' || upper === '') return false
  return errorOf('#VALUE!')
}

function compareValues(left: EvalValue, right: EvalValue, op: string): EvalValue {
  if (isError(left)) return left
  if (isError(right)) return right
  if (typeof left === 'string' && typeof right === 'string') {
    const a = left.toLowerCase()
    const b = right.toLowerCase()
    switch (op) {
      case '=':
        return a === b
      case '<>':
        return a !== b
      case '<':
        return a < b
      case '>':
        return a > b
      case '<=':
        return a <= b
      default:
        return a >= b
    }
  }
  const a = toNumber(left)
  if (isError(a)) return a
  const b = toNumber(right)
  if (isError(b)) return b
  switch (op) {
    case '=':
      return a === b
    case '<>':
      return a !== b
    case '<':
      return a < b
    case '>':
      return a > b
    case '<=':
      return a <= b
    default:
      return a >= b
  }
}

function resolveSheet(context: EvalContext, name: string): SpreadsheetSheetModel | undefined {
  if (!context.sheets) return undefined
  const lower = name.toLowerCase()
  return context.sheets.find(
    (sheet) => sheet.name.toLowerCase() === lower || sheet.originalName?.toLowerCase() === lower,
  )
}

function evalCellForSheet(
  context: EvalContext,
  sheet: SpreadsheetSheetModel,
  rowIndex: number,
  colIndex: number,
): EvalValue {
  const key = `${sheet.id}:${rowIndex}:${colIndex}`
  const cached = context.memo.get(key)
  if (cached !== undefined || context.memo.has(key)) return cached ?? null
  if (context.visiting.has(key)) return errorOf('#CIRC!')
  const raw = sheet.raws[rowIndex]?.[colIndex] ?? ''
  const trimmed = raw.trim()
  if (!trimmed.startsWith('=')) {
    const value = staticValueFromRaw(raw)
    context.memo.set(key, value)
    return value
  }
  context.visiting.add(key)
  const sheetContext = sheet === context.sheet ? context : { ...context, sheet }
  const tokens = tokenize(trimmed.slice(1))
  const ast = tokens ? new FormulaParser(tokens).parse() : null
  const value: EvalValue = ast ? evaluateScalar(ast, sheetContext) : errorOf('#NAME?')
  context.visiting.delete(key)
  context.memo.set(key, value)
  return value
}

function evalCell(context: EvalContext, rowIndex: number, colIndex: number): EvalValue {
  return evalCellForSheet(context, context.sheet, rowIndex, colIndex)
}

function evalRefOnSheet(
  context: EvalContext,
  sheet: SpreadsheetSheetModel,
  row: number,
  col: number,
): EvalValue {
  const r = row - 1 - sheet.startRow
  const c = col - sheet.startCol
  const rowLength = sheet.raws[r]?.length ?? 0
  if (r < 0 || r >= sheet.raws.length || c < 0 || c >= rowLength) return null
  return evalCellForSheet(context, sheet, r, c)
}

function evalRef(context: EvalContext, row: number, col: number, sheetName?: string): EvalValue {
  if (sheetName !== undefined) {
    const target = resolveSheet(context, sheetName)
    if (!target) return errorOf('#REF!')
    return evalRefOnSheet(context, target, row, col)
  }
  return evalRefOnSheet(context, context.sheet, row, col)
}

function evalRange(
  context: EvalContext,
  node: Extract<FormulaNode, { type: 'range' }>,
): EvalValue[] {
  if (node.sheet !== undefined && !resolveSheet(context, node.sheet)) return [errorOf('#REF!')]
  const values: EvalValue[] = []
  for (let row = node.r1; row <= node.r2; row += 1) {
    for (let col = node.c1; col <= node.c2; col += 1) {
      values.push(evalRef(context, row, col, node.sheet))
    }
  }
  return values
}

function evalResult(node: FormulaNode, context: EvalContext): EvalResult {
  if (node.type === 'num' || node.type === 'str' || node.type === 'bool') return node.value
  if (node.type === 'ref') return evalRef(context, node.row, node.col, node.sheet)
  if (node.type === 'range') return { range: evalRange(context, node) }
  return evaluateScalar(node, context)
}

function evaluateScalar(node: FormulaNode, context: EvalContext): EvalValue {
  if (node.type === 'num' || node.type === 'str' || node.type === 'bool') return node.value
  if (node.type === 'ref') return evalRef(context, node.row, node.col, node.sheet)
  if (node.type === 'range') return errorOf('#VALUE!')
  if (node.type === 'percent') {
    const arg = evalResult(node.arg, context)
    if (isRange(arg)) return errorOf('#VALUE!')
    const numeric = toNumber(arg)
    return isError(numeric) ? numeric : numeric / 100
  }
  if (node.type === 'unary') {
    const arg = evalResult(node.arg, context)
    if (isRange(arg)) return errorOf('#VALUE!')
    const numeric = toNumber(arg)
    if (isError(numeric)) return numeric
    return node.op === '-' ? -numeric : numeric
  }
  if (node.type === 'call') return evalFunction(node.name, node.args, context)
  const left = evalResult(node.left, context)
  if (isError(left)) return left
  if (isRange(left)) return errorOf('#VALUE!')
  const right = evalResult(node.right, context)
  if (isError(right)) return right
  if (isRange(right)) return errorOf('#VALUE!')
  if (node.op === '&') {
    const a = toText(left)
    if (isError(a)) return a
    const b = toText(right)
    if (isError(b)) return b
    return a + b
  }
  if (['=', '<>', '<', '>', '<=', '>='].includes(node.op)) {
    return compareValues(left, right, node.op)
  }
  const a = toNumber(left)
  if (isError(a)) return a
  const b = toNumber(right)
  if (isError(b)) return b
  let result: number
  switch (node.op) {
    case '+':
      result = a + b
      break
    case '-':
      result = a - b
      break
    case '*':
      result = a * b
      break
    case '/':
      if (b === 0) return errorOf('#DIV/0!')
      result = a / b
      break
    case '^':
      result = a ** b
      break
    default:
      return errorOf('#VALUE!')
  }
  return Number.isFinite(result) ? normalizeNumber(result) : errorOf('#NUM!')
}

function flattenValues(
  args: readonly FormulaNode[],
  context: EvalContext,
): EvalValue[] | FormulaError {
  const values: EvalValue[] = []
  for (const arg of args) {
    const evaluated = evalResult(arg, context)
    if (isRange(evaluated)) values.push(...evaluated.range)
    else if (isError(evaluated)) return evaluated
    else values.push(evaluated)
  }
  return values
}

function numericValues(values: readonly EvalValue[]): number[] | FormulaError {
  const numbers: number[] = []
  for (const value of values) {
    if (isError(value)) return value
    if (typeof value === 'number') numbers.push(value)
  }
  return numbers
}

function financialNumberArg(
  node: FormulaNode | undefined,
  context: EvalContext,
  fallback?: number,
): number | FormulaError {
  if (!node) return fallback ?? errorOf('#VALUE!')
  const value = firstValue(node, context)
  if (isError(value)) return value
  return toNumber(value)
}

function firstValue(node: FormulaNode | undefined, context: EvalContext): EvalValue | FormulaError {
  if (!node) return errorOf('#VALUE!')
  const evaluated = evalResult(node, context)
  if (isRange(evaluated)) return errorOf('#VALUE!')
  return evaluated
}

function evalRangeArg(node: FormulaNode, context: EvalContext): EvalValue[] | FormulaError {
  if (node.type === 'range') return evalRange(context, node)
  const value = firstValue(node, context)
  if (isError(value)) return value
  return [value]
}

function evalMatrix(node: FormulaNode, context: EvalContext): EvalValue[][] | FormulaError {
  if (node.type === 'range') {
    if (node.sheet !== undefined && !resolveSheet(context, node.sheet)) return errorOf('#REF!')
    const rows: EvalValue[][] = []
    for (let row = node.r1; row <= node.r2; row += 1) {
      const cells: EvalValue[] = []
      for (let col = node.c1; col <= node.c2; col += 1) {
        cells.push(evalRef(context, row, col, node.sheet))
      }
      rows.push(cells)
    }
    return rows
  }
  const value = firstValue(node, context)
  if (isError(value)) return value
  return [[value]]
}

function valuesEqual(left: EvalValue, right: EvalValue): boolean {
  if (isError(left) || isError(right)) return false
  if (typeof left === 'string' && typeof right === 'string') {
    return left.toLowerCase() === right.toLowerCase()
  }
  if (typeof left === 'number' && typeof right === 'number') return left === right
  return left === right
}

function wildcardMatches(text: string, pattern: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.')
  return new RegExp(`^${escaped}$`, 'i').test(text)
}

function matchCriteria(value: EvalValue, criteria: EvalValue): boolean | FormulaError {
  if (isError(criteria)) return criteria
  if (isError(value)) return false
  if (typeof criteria === 'string') {
    const match = /^(<=|>=|<>|=|<|>)([\s\S]*)$/.exec(criteria.trimStart())
    const op = match?.[1] ?? '='
    const rhs = match ? (match[2] ?? '') : criteria
    if (rhs === '') {
      const blank = value === null || value === ''
      if (op === '=') return blank
      if (op === '<>') return !blank
      return false
    }
    const numericTarget = Number(rhs)
    if (Number.isFinite(numericTarget)) {
      let numericValue: number
      if (typeof value === 'number') numericValue = value
      else if (typeof value === 'boolean') numericValue = value ? 1 : 0
      else if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value)
        if (!Number.isFinite(parsed)) return op === '<>'
        numericValue = parsed
      } else if (value === null) numericValue = 0
      else return op === '<>'
      switch (op) {
        case '=':
          return numericValue === numericTarget
        case '<>':
          return numericValue !== numericTarget
        case '<':
          return numericValue < numericTarget
        case '>':
          return numericValue > numericTarget
        case '<=':
          return numericValue <= numericTarget
        default:
          return numericValue >= numericTarget
      }
    }
    if ((op === '=' || op === '<>') && /[*?]/.test(rhs)) {
      const text = typeof value === 'string' ? value : value === null ? '' : String(value)
      const matched = wildcardMatches(text, rhs)
      return op === '=' ? matched : !matched
    }
    const text = value === null ? '' : typeof value === 'string' ? value : String(value)
    const a = text.toLowerCase()
    const b = rhs.toLowerCase()
    switch (op) {
      case '=':
        return a === b
      case '<>':
        return a !== b
      case '<':
        return a < b
      case '>':
        return a > b
      case '<=':
        return a <= b
      default:
        return a >= b
    }
  }
  return valuesEqual(value, criteria)
}

function compareForLookup(value: EvalValue, target: EvalValue): number | null {
  if (isError(value) || isError(target) || value === null || target === null) return null
  if (typeof value === 'number' && typeof target === 'number') {
    return value === target ? 0 : value < target ? -1 : 1
  }
  if (typeof value === 'string' && typeof target === 'string') {
    const a = value.toLowerCase()
    const b = target.toLowerCase()
    return a === b ? 0 : a < b ? -1 : 1
  }
  if (typeof value === 'boolean' && typeof target === 'boolean') {
    return value === target ? 0 : value ? 1 : -1
  }
  return null
}

function evalLookupFunction(
  name: string,
  args: readonly FormulaNode[],
  context: EvalContext,
): EvalValue | undefined {
  if (name === 'ISERROR') {
    if (!args[0]) return errorOf('#VALUE!')
    const result = evalResult(args[0], context)
    return !isRange(result) && isError(result)
  }
  if (name === 'ISBLANK' || name === 'ISNUMBER' || name === 'ISTEXT') {
    if (!args[0]) return errorOf('#VALUE!')
    const value = firstValue(args[0], context)
    if (isError(value)) return false
    if (name === 'ISBLANK') return value === null || value === ''
    if (name === 'ISNUMBER') return typeof value === 'number'
    return typeof value === 'string'
  }
  if (name === 'IFS') {
    if (args.length < 2 || args.length % 2 !== 0) return errorOf('#VALUE!')
    for (let index = 0; index < args.length; index += 2) {
      const condition = firstValue(args[index]!, context)
      if (isError(condition)) return condition
      const truthy = toBoolean(condition)
      if (isError(truthy)) return truthy
      if (truthy) return firstValue(args[index + 1]!, context)
    }
    return errorOf('#N/A')
  }
  if (name === 'SWITCH') {
    if (args.length < 3) return errorOf('#VALUE!')
    const expression = firstValue(args[0]!, context)
    if (isError(expression)) return expression
    let index = 1
    for (; index + 1 < args.length; index += 2) {
      const candidate = firstValue(args[index]!, context)
      if (isError(candidate)) return candidate
      if (valuesEqual(expression, candidate)) return firstValue(args[index + 1]!, context)
    }
    if (index < args.length) return firstValue(args[index]!, context)
    return errorOf('#N/A')
  }
  if (name === 'CHOOSE') {
    if (args.length < 2) return errorOf('#VALUE!')
    const indexValue = firstValue(args[0]!, context)
    if (isError(indexValue)) return indexValue
    const indexNumber = toNumber(indexValue)
    if (isError(indexNumber)) return indexNumber
    const index = Math.trunc(indexNumber)
    if (index < 1 || index >= args.length) return errorOf('#VALUE!')
    return firstValue(args[index]!, context)
  }
  if (name === 'XLOOKUP') {
    if (args.length < 3) return errorOf('#VALUE!')
    const lookup = firstValue(args[0]!, context)
    if (isError(lookup)) return lookup
    const lookupRange = evalRangeArg(args[1]!, context)
    if (isError(lookupRange)) return lookupRange
    const returnRange = evalRangeArg(args[2]!, context)
    if (isError(returnRange)) return returnRange
    if (lookupRange.length !== returnRange.length) return errorOf('#VALUE!')
    const matchModeValue = args[4] ? firstValue(args[4], context) : 0
    if (isError(matchModeValue)) return matchModeValue
    const matchModeRaw = toNumber(matchModeValue)
    if (isError(matchModeRaw)) return matchModeRaw
    const matchMode = Math.trunc(matchModeRaw)
    const searchModeValue = args[5] ? firstValue(args[5], context) : 1
    if (isError(searchModeValue)) return searchModeValue
    const searchModeRaw = toNumber(searchModeValue)
    if (isError(searchModeRaw)) return searchModeRaw
    const reverse = Math.trunc(searchModeRaw) === -1
    let bestIndex = -1
    const start = reverse ? lookupRange.length - 1 : 0
    const end = reverse ? -1 : lookupRange.length
    const step = reverse ? -1 : 1
    if (matchMode === 0 || matchMode === 2) {
      for (let index = start; index !== end; index += step) {
        const candidate = lookupRange[index] ?? null
        if (isError(candidate)) continue
        const matched =
          matchMode === 2 && typeof lookup === 'string' && /[*?]/.test(lookup)
            ? typeof candidate === 'string'
              ? wildcardMatches(candidate, lookup)
              : false
            : valuesEqual(candidate, lookup)
        if (matched) {
          bestIndex = index
          break
        }
      }
    } else if (matchMode === -1 || matchMode === 1) {
      let bestCandidate: EvalValue = null
      for (let index = 0; index < lookupRange.length; index += 1) {
        const candidate = lookupRange[index] ?? null
        const cmp = compareForLookup(candidate, lookup)
        if (cmp === null) continue
        if (cmp === 0) {
          bestIndex = index
          break
        }
        const qualifies = matchMode === -1 ? cmp < 0 : cmp > 0
        if (!qualifies) continue
        if (bestIndex < 0) {
          bestIndex = index
          bestCandidate = candidate
          continue
        }
        const better = compareForLookup(candidate, bestCandidate)
        if (better === null) continue
        if (matchMode === -1 ? better > 0 : better < 0) {
          bestIndex = index
          bestCandidate = candidate
        }
      }
    } else {
      return errorOf('#VALUE!')
    }
    if (bestIndex < 0) {
      return args[3] ? firstValue(args[3], context) : errorOf('#N/A')
    }
    return returnRange[bestIndex] ?? null
  }
  if (name === 'LOOKUP') {
    if (args.length < 2) return errorOf('#VALUE!')
    const lookup = firstValue(args[0]!, context)
    if (isError(lookup)) return lookup
    const lookupRange = evalRangeArg(args[1]!, context)
    if (isError(lookupRange)) return lookupRange
    const resultRange = args[2] ? evalRangeArg(args[2]!, context) : lookupRange
    if (isError(resultRange)) return resultRange
    let best = -1
    for (let index = 0; index < lookupRange.length; index += 1) {
      const cmp = compareForLookup(lookupRange[index] ?? null, lookup)
      if (cmp === null) continue
      if (cmp <= 0) best = index
      else break
    }
    return best >= 0 ? (resultRange[best] ?? null) : errorOf('#N/A')
  }
  if (name === 'ROWS' || name === 'COLUMNS') {
    if (!args[0]) return errorOf('#VALUE!')
    const matrix = evalMatrix(args[0], context)
    if (isError(matrix)) return matrix
    return name === 'ROWS' ? matrix.length : (matrix[0]?.length ?? 0)
  }
  if (name === 'RANK' || name === 'RANK.EQ') {
    if (args.length < 2) return errorOf('#VALUE!')
    const numberValue = firstValue(args[0]!, context)
    if (isError(numberValue)) return numberValue
    const number = toNumber(numberValue)
    if (isError(number)) return number
    const range = evalRangeArg(args[1]!, context)
    if (isError(range)) return range
    const numbers = numericValues(range)
    if (isError(numbers)) return numbers
    if (!numbers.some((value) => value === number)) return errorOf('#N/A')
    const orderValue = args[2] ? firstValue(args[2], context) : 0
    if (isError(orderValue)) return orderValue
    const orderRaw = toNumber(orderValue)
    if (isError(orderRaw)) return orderRaw
    const ascending = Math.trunc(orderRaw) !== 0
    const better = numbers.filter((value) => (ascending ? value < number : value > number))
    return better.length + 1
  }
  if (name === 'SUMIF' || name === 'COUNTIF' || name === 'AVERAGEIF') {
    if (!args[0] || !args[1]) return errorOf('#VALUE!')
    const range = evalRangeArg(args[0], context)
    if (isError(range)) return range
    const criteria = firstValue(args[1], context)
    if (isError(criteria)) return criteria
    const target = args[2] ? evalRangeArg(args[2], context) : range
    if (isError(target)) return target
    let total = 0
    let count = 0
    for (let index = 0; index < range.length; index += 1) {
      const matched = matchCriteria(range[index] ?? null, criteria)
      if (isError(matched)) return matched
      if (!matched) continue
      if (name === 'COUNTIF') {
        count += 1
        continue
      }
      const value = target[index] ?? null
      if (typeof value !== 'number') continue
      total += value
      count += 1
    }
    if (name === 'COUNTIF') return count
    if (name === 'AVERAGEIF') {
      return count > 0 ? normalizeNumber(total / count) : errorOf('#DIV/0!')
    }
    return normalizeNumber(total)
  }
  if (name === 'COUNTIFS' || name === 'SUMIFS' || name === 'AVERAGEIFS') {
    const start = name === 'COUNTIFS' ? 0 : 1
    if (args.length < start + 2 || (args.length - start) % 2 !== 0) return errorOf('#VALUE!')
    const sumRange = name === 'COUNTIFS' ? null : evalRangeArg(args[0]!, context)
    if (sumRange && isError(sumRange)) return sumRange
    const pairs: Array<{ readonly range: readonly EvalValue[]; readonly criteria: EvalValue }> = []
    for (let index = start; index < args.length; index += 2) {
      const range = evalRangeArg(args[index]!, context)
      if (isError(range)) return range
      const criteria = firstValue(args[index + 1]!, context)
      if (isError(criteria)) return criteria
      pairs.push({ range, criteria })
    }
    const firstLength = pairs[0]?.range.length ?? 0
    let total = 0
    let count = 0
    for (let index = 0; index < firstLength; index += 1) {
      let allMatch = true
      for (const pair of pairs) {
        const matched = matchCriteria(pair.range[index] ?? null, pair.criteria)
        if (isError(matched)) return matched
        if (!matched) {
          allMatch = false
          break
        }
      }
      if (!allMatch) continue
      if (name === 'COUNTIFS') {
        count += 1
        continue
      }
      const value = sumRange?.[index] ?? null
      if (typeof value !== 'number') continue
      total += value
      count += 1
    }
    if (name === 'COUNTIFS') return count
    if (name === 'AVERAGEIFS') {
      return count > 0 ? normalizeNumber(total / count) : errorOf('#DIV/0!')
    }
    return normalizeNumber(total)
  }
  if (name === 'VLOOKUP' || name === 'HLOOKUP') {
    if (args.length < 3) return errorOf('#VALUE!')
    const lookup = firstValue(args[0]!, context)
    if (isError(lookup)) return lookup
    const matrix = evalMatrix(args[1]!, context)
    if (isError(matrix)) return matrix
    const indexValue = firstValue(args[2]!, context)
    if (isError(indexValue)) return indexValue
    const indexNumber = toNumber(indexValue)
    if (isError(indexNumber)) return indexNumber
    const index = Math.trunc(indexNumber)
    const approximate = args[3] ? toBoolean(firstValue(args[3]!, context)) : true
    if (isError(approximate)) return approximate
    if (name === 'VLOOKUP') {
      if (index < 1 || (matrix[0]?.length ?? 0) < index) return errorOf('#REF!')
      let found: EvalValue | null = null
      for (const row of matrix) {
        const key = row[0] ?? null
        if (!approximate) {
          if (valuesEqual(key, lookup)) return row[index - 1] ?? null
          continue
        }
        const cmp = compareForLookup(key, lookup)
        if (cmp === null) continue
        if (cmp <= 0) found = row[index - 1] ?? null
        else break
      }
      return found ?? errorOf('#N/A')
    }
    if (index < 1 || matrix.length < index) return errorOf('#REF!')
    const header = matrix[0] ?? []
    let found: EvalValue | null = null
    for (let col = 0; col < header.length; col += 1) {
      const key = header[col] ?? null
      if (!approximate) {
        if (valuesEqual(key, lookup)) return matrix[index - 1]?.[col] ?? null
        continue
      }
      const cmp = compareForLookup(key, lookup)
      if (cmp === null) continue
      if (cmp <= 0) found = matrix[index - 1]?.[col] ?? null
      else break
    }
    return found ?? errorOf('#N/A')
  }
  if (name === 'MATCH') {
    if (!args[0] || !args[1]) return errorOf('#VALUE!')
    const lookup = firstValue(args[0], context)
    if (isError(lookup)) return lookup
    const range = evalRangeArg(args[1], context)
    if (isError(range)) return range
    const typeValue = args[2] ? firstValue(args[2], context) : 1
    if (isError(typeValue)) return typeValue
    const matchTypeRaw = toNumber(typeValue)
    if (isError(matchTypeRaw)) return matchTypeRaw
    const matchType = Math.trunc(matchTypeRaw)
    if (matchType === 0) {
      const index = range.findIndex((value) => valuesEqual(value, lookup))
      return index >= 0 ? index + 1 : errorOf('#N/A')
    }
    let best = -1
    for (let index = 0; index < range.length; index += 1) {
      const cmp = compareForLookup(range[index] ?? null, lookup)
      if (cmp === null) continue
      if (matchType > 0) {
        if (cmp <= 0) best = index
        else break
      } else if (cmp >= 0) {
        best = index
      } else {
        break
      }
    }
    return best >= 0 ? best + 1 : errorOf('#N/A')
  }
  if (name === 'INDEX') {
    if (!args[0] || !args[1]) return errorOf('#VALUE!')
    const matrix = evalMatrix(args[0], context)
    if (isError(matrix)) return matrix
    const rowValue = firstValue(args[1], context)
    if (isError(rowValue)) return rowValue
    const rowNumber = toNumber(rowValue)
    if (isError(rowNumber)) return rowNumber
    const rowIndex = Math.trunc(rowNumber)
    let colIndex = 1
    if (args[2]) {
      const colValue = firstValue(args[2], context)
      if (isError(colValue)) return colValue
      const colNumber = toNumber(colValue)
      if (isError(colNumber)) return colNumber
      colIndex = Math.trunc(colNumber)
    }
    if (rowIndex < 1 || rowIndex > matrix.length) return errorOf('#REF!')
    const row = matrix[rowIndex - 1] ?? []
    if (colIndex < 1 || colIndex > row.length) return errorOf('#REF!')
    return row[colIndex - 1] ?? null
  }
  if (name === 'IFNA') {
    const primary = firstValue(args[0], context)
    return isError(primary) && primary.error === '#N/A' ? firstValue(args[1], context) : primary
  }
  if (name === 'NA') return errorOf('#N/A')
  if (name === 'SUMPRODUCT') {
    if (args.length === 0) return errorOf('#VALUE!')
    const arrays: number[][] = []
    for (const arg of args) {
      const range = evalRangeArg(arg, context)
      if (isError(range)) return range
      if (arrays.length > 0 && range.length !== arrays[0]!.length) return errorOf('#VALUE!')
      const numbers: number[] = []
      for (const value of range) {
        if (isError(value)) return value
        numbers.push(typeof value === 'number' ? value : 0)
      }
      arrays.push(numbers)
    }
    let total = 0
    for (let index = 0; index < (arrays[0]?.length ?? 0); index += 1) {
      let product = 1
      for (const array of arrays) product *= array[index] ?? 0
      total += product
    }
    return normalizeNumber(total)
  }
  if (name === 'TEXTJOIN') {
    if (!args[0] || !args[1]) return errorOf('#VALUE!')
    const delimiter = firstValue(args[0], context)
    if (isError(delimiter)) return delimiter
    const delimiterText = toText(delimiter)
    if (isError(delimiterText)) return delimiterText
    const ignoreEmpty = toBoolean(firstValue(args[1], context))
    if (isError(ignoreEmpty)) return ignoreEmpty
    const values = flattenValues(args.slice(2), context)
    if (isError(values)) return values
    const pieces: string[] = []
    for (const value of values) {
      if (isError(value)) return value
      if (value === null || value === '') {
        if (ignoreEmpty) continue
        pieces.push('')
        continue
      }
      const text = toText(value)
      if (isError(text)) return text
      pieces.push(text)
    }
    return pieces.join(delimiterText)
  }
  if (name === 'LARGE' || name === 'SMALL') {
    if (!args[0] || !args[1]) return errorOf('#VALUE!')
    const range = evalRangeArg(args[0], context)
    if (isError(range)) return range
    const numbers = numericValues(range)
    if (isError(numbers)) return numbers
    const kValue = firstValue(args[1], context)
    if (isError(kValue)) return kValue
    const kRaw = toNumber(kValue)
    if (isError(kRaw)) return kRaw
    const k = Math.trunc(kRaw)
    if (k < 1 || k > numbers.length) return errorOf('#NUM!')
    const sorted = [...numbers].sort((a, b) => (name === 'LARGE' ? b - a : a - b))
    return normalizeNumber(sorted[k - 1]!)
  }
  if (name === 'PMT' || name === 'PV' || name === 'FV') {
    if (args.length < 3) return errorOf('#VALUE!')
    const rate = financialNumberArg(args[0], context)
    if (isError(rate)) return rate
    const nper = financialNumberArg(args[1], context)
    if (isError(nper)) return nper
    const third = financialNumberArg(args[2], context)
    if (isError(third)) return third
    const fourth = financialNumberArg(args[3], context, 0)
    if (isError(fourth)) return fourth
    const typeValue = financialNumberArg(args[4], context, 0)
    if (isError(typeValue)) return typeValue
    if (nper === 0 || rate <= -1) return errorOf('#NUM!')
    const type = typeValue !== 0 ? 1 : 0
    const growth = Math.pow(1 + rate, nper)
    let result: number
    if (Math.abs(rate) < 1e-12) {
      if (name === 'PMT') result = -(third + fourth) / nper
      else result = -(fourth + third * nper)
    } else if (name === 'PMT') {
      const denominator = (1 + rate * type) * (growth - 1)
      if (denominator === 0) return errorOf('#DIV/0!')
      result = -((third * growth + fourth) * rate) / denominator
    } else if (name === 'PV') {
      result = -(fourth + (third * (1 + rate * type) * (growth - 1)) / rate) / growth
    } else {
      result = -(fourth * growth + (third * (1 + rate * type) * (growth - 1)) / rate)
    }
    if (!Number.isFinite(result)) return errorOf('#NUM!')
    return normalizeNumber(result)
  }
  if (name === 'NPV') {
    if (args.length < 2) return errorOf('#VALUE!')
    const rate = financialNumberArg(args[0], context)
    if (isError(rate)) return rate
    if (rate <= -1) return errorOf('#NUM!')
    const values = flattenValues(args.slice(1), context)
    if (isError(values)) return values
    let total = 0
    let period = 1
    for (const value of values) {
      if (isError(value)) return value
      if (typeof value === 'number') {
        total += value / Math.pow(1 + rate, period)
        period += 1
      }
    }
    return normalizeNumber(total)
  }
  if (name === 'IRR') {
    if (!args[0]) return errorOf('#VALUE!')
    const range = evalRangeArg(args[0], context)
    if (isError(range)) return range
    const cashFlows = numericValues(range)
    if (isError(cashFlows)) return cashFlows
    if (
      cashFlows.length < 2 ||
      !cashFlows.some((value) => value > 0) ||
      !cashFlows.some((value) => value < 0)
    ) {
      return errorOf('#NUM!')
    }
    const guess = financialNumberArg(args[1], context, 0.1)
    if (isError(guess)) return guess
    if (guess <= -1) return errorOf('#NUM!')
    const presentValue = (r: number): number => {
      let total = 0
      for (let index = 0; index < cashFlows.length; index += 1) {
        total += cashFlows[index]! / Math.pow(1 + r, index)
      }
      return total
    }
    const derivative = (r: number): number => {
      let total = 0
      for (let index = 1; index < cashFlows.length; index += 1) {
        total -= (index * cashFlows[index]!) / Math.pow(1 + r, index + 1)
      }
      return total
    }
    const starts = [guess, 0.1, 0, -0.1, 0.5, 1]
    for (const start of starts) {
      let rate = start
      for (let iteration = 0; iteration < 80; iteration += 1) {
        const value = presentValue(rate)
        if (Math.abs(value) < 1e-10) return normalizeNumber(rate)
        const slope = derivative(rate)
        if (!Number.isFinite(slope) || Math.abs(slope) < 1e-12) break
        const next = rate - value / slope
        if (!Number.isFinite(next) || next <= -0.999999999) break
        if (Math.abs(next - rate) < 1e-12) {
          rate = next
          if (Math.abs(presentValue(rate)) < 1e-6) return normalizeNumber(rate)
          break
        }
        rate = next
      }
    }
    return errorOf('#NUM!')
  }
  return undefined
}

const SUPPORTED_FUNCTIONS = new Set([
  'IF',
  'IFERROR',
  'IFNA',
  'IFS',
  'SWITCH',
  'CHOOSE',
  'XLOOKUP',
  'LOOKUP',
  'ROWS',
  'COLUMNS',
  'RANK',
  'RANK.EQ',
  'NA',
  'SUMPRODUCT',
  'SUMIF',
  'COUNTIF',
  'AVERAGEIF',
  'SUMIFS',
  'COUNTIFS',
  'AVERAGEIFS',
  'VLOOKUP',
  'HLOOKUP',
  'MATCH',
  'INDEX',
  'SUM',
  'AVERAGE',
  'COUNT',
  'COUNTA',
  'MIN',
  'MAX',
  'PRODUCT',
  'ROUND',
  'ROUNDUP',
  'ROUNDDOWN',
  'ABS',
  'INT',
  'SQRT',
  'POWER',
  'MOD',
  'AND',
  'OR',
  'NOT',
  'CONCAT',
  'CONCATENATE',
  'LEN',
  'LEFT',
  'RIGHT',
  'MID',
  'UPPER',
  'LOWER',
  'TRIM',
  'TEXTJOIN',
  'SUBSTITUTE',
  'FIND',
  'SEARCH',
  'EXACT',
  'REPT',
  'VALUE',
  'MEDIAN',
  'COUNTBLANK',
  'LARGE',
  'SMALL',
  'PMT',
  'PV',
  'FV',
  'NPV',
  'IRR',
  'STDEV',
  'STDEV.S',
  'STDEV.P',
  'STDEVP',
  'VAR',
  'VAR.S',
  'VAR.P',
  'VARP',
  'ISBLANK',
  'ISNUMBER',
  'ISTEXT',
  'ISERROR',
  'TODAY',
])

function evalFunction(name: string, args: readonly FormulaNode[], context: EvalContext): EvalValue {
  if (!SUPPORTED_FUNCTIONS.has(name)) return errorOf('#NAME?')
  if (name === 'IF') {
    const condition = firstValue(args[0], context)
    if (isError(condition)) return condition
    const truthy = toBoolean(condition)
    if (isError(truthy)) return truthy
    if (truthy) return firstValue(args[1], context)
    return args[2] ? firstValue(args[2], context) : false
  }
  if (name === 'IFERROR') {
    const primary = firstValue(args[0], context)
    return isError(primary) ? firstValue(args[1], context) : primary
  }
  const lookupResult = evalLookupFunction(name, args, context)
  if (lookupResult !== undefined) return lookupResult
  const values = flattenValues(args, context)
  if (isError(values)) return values
  switch (name) {
    case 'SUM': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      return normalizeNumber(numbers.reduce((sum, value) => sum + value, 0))
    }
    case 'AVERAGE': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      if (numbers.length === 0) return errorOf('#DIV/0!')
      return normalizeNumber(numbers.reduce((sum, value) => sum + value, 0) / numbers.length)
    }
    case 'COUNT': {
      const numbers = numericValues(values)
      return isError(numbers) ? numbers : numbers.length
    }
    case 'COUNTA':
      return values.filter((value) => value !== null && value !== '').length
    case 'MIN': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      return numbers.length > 0 ? Math.min(...numbers) : 0
    }
    case 'MAX': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      return numbers.length > 0 ? Math.max(...numbers) : 0
    }
    case 'PRODUCT': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      return normalizeNumber(numbers.reduce((product, value) => product * value, 1))
    }
    case 'ROUND':
    case 'ROUNDUP':
    case 'ROUNDDOWN': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const digitsValue = args[1] ? firstValue(args[1], context) : 0
      if (isError(digitsValue)) return digitsValue
      const numeric = toNumber(value)
      if (isError(numeric)) return numeric
      const digitsRaw = toNumber(digitsValue)
      if (isError(digitsRaw)) return digitsRaw
      const factor = 10 ** Math.trunc(digitsRaw)
      const scaled = numeric * factor
      const rounded =
        name === 'ROUND'
          ? Math.round(scaled)
          : name === 'ROUNDUP'
            ? scaled < 0
              ? -Math.ceil(-scaled)
              : Math.ceil(scaled)
            : scaled < 0
              ? -Math.floor(-scaled)
              : Math.floor(scaled)
      return normalizeNumber(rounded / factor)
    }
    case 'ABS':
    case 'INT':
    case 'SQRT': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const numeric = toNumber(value)
      if (isError(numeric)) return numeric
      if (name === 'ABS') return Math.abs(numeric)
      if (name === 'INT') return Math.floor(numeric)
      if (numeric < 0) return errorOf('#NUM!')
      return normalizeNumber(Math.sqrt(numeric))
    }
    case 'POWER':
    case 'MOD': {
      const a = firstValue(args[0], context)
      if (isError(a)) return a
      const b = firstValue(args[1], context)
      if (isError(b)) return b
      const x = toNumber(a)
      if (isError(x)) return x
      const y = toNumber(b)
      if (isError(y)) return y
      if (name === 'POWER') {
        const result = x ** y
        return Number.isFinite(result) ? normalizeNumber(result) : errorOf('#NUM!')
      }
      if (y === 0) return errorOf('#DIV/0!')
      return normalizeNumber(x - y * Math.floor(x / y))
    }
    case 'AND':
    case 'OR': {
      let result = name === 'AND'
      for (const value of values) {
        const flag = toBoolean(value)
        if (isError(flag)) return flag
        result = name === 'AND' ? result && flag : result || flag
      }
      return result
    }
    case 'NOT': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const flag = toBoolean(value)
      return isError(flag) ? flag : !flag
    }
    case 'CONCAT':
    case 'CONCATENATE': {
      let text = ''
      for (const value of values) {
        if (value === null) continue
        const piece = toText(value)
        if (isError(piece)) return piece
        text += piece
      }
      return text
    }
    case 'LEN': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const text = toText(value)
      return isError(text) ? text : text.length
    }
    case 'LEFT':
    case 'RIGHT': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const text = toText(value)
      if (isError(text)) return text
      const countValue = args[1] ? firstValue(args[1], context) : 1
      if (isError(countValue)) return countValue
      const count = toNumber(countValue)
      if (isError(count)) return count
      const length = Math.max(0, Math.trunc(count))
      return name === 'LEFT' ? text.slice(0, length) : text.slice(-length || text.length)
    }
    case 'MID': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const startValue = firstValue(args[1], context)
      if (isError(startValue)) return startValue
      const lengthValue = firstValue(args[2], context)
      if (isError(lengthValue)) return lengthValue
      const text = toText(value)
      if (isError(text)) return text
      const start = toNumber(startValue)
      if (isError(start)) return start
      const length = toNumber(lengthValue)
      if (isError(length)) return length
      return text.slice(
        Math.max(0, Math.trunc(start) - 1),
        Math.max(0, Math.trunc(start) - 1) + Math.max(0, Math.trunc(length)),
      )
    }
    case 'UPPER':
    case 'LOWER':
    case 'TRIM': {
      const value = firstValue(args[0], context)
      if (isError(value)) return value
      const text = toText(value)
      if (isError(text)) return text
      if (name === 'UPPER') return text.toUpperCase()
      if (name === 'LOWER') return text.toLowerCase()
      return text.trim().replace(/\s+/g, ' ')
    }
    case 'MEDIAN': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      if (numbers.length === 0) return errorOf('#NUM!')
      const sorted = [...numbers].sort((a, b) => a - b)
      const middle = Math.floor(sorted.length / 2)
      return sorted.length % 2 === 0
        ? normalizeNumber((sorted[middle - 1]! + sorted[middle]!) / 2)
        : sorted[middle]!
    }
    case 'COUNTBLANK':
      return values.filter((value) => value === null || value === '').length
    case 'STDEV':
    case 'STDEV.S':
    case 'STDEV.P':
    case 'STDEVP':
    case 'VAR':
    case 'VAR.S':
    case 'VAR.P':
    case 'VARP': {
      const numbers = numericValues(values)
      if (isError(numbers)) return numbers
      const population =
        name === 'STDEV.P' || name === 'STDEVP' || name === 'VAR.P' || name === 'VARP'
      if (numbers.length < (population ? 1 : 2)) return errorOf('#DIV/0!')
      const mean = numbers.reduce((sum, value) => sum + value, 0) / numbers.length
      const squares = numbers.reduce((sum, value) => sum + (value - mean) ** 2, 0)
      const variance = squares / (population ? numbers.length : numbers.length - 1)
      if (name.startsWith('STDEV')) return normalizeNumber(Math.sqrt(variance))
      return normalizeNumber(variance)
    }
    case 'SUBSTITUTE': {
      if (args.length < 3) return errorOf('#VALUE!')
      const source = firstValue(args[0]!, context)
      const oldText = firstValue(args[1]!, context)
      const newText = firstValue(args[2]!, context)
      if (isError(source)) return source
      if (isError(oldText)) return oldText
      if (isError(newText)) return newText
      const text = toText(source)
      const oldValue = toText(oldText)
      const newValue = toText(newText)
      if (isError(text)) return text
      if (isError(oldValue)) return oldValue
      if (isError(newValue)) return newValue
      if (oldValue === '') return text
      if (args[3]) {
        const instanceValue = firstValue(args[3], context)
        if (isError(instanceValue)) return instanceValue
        const instanceRaw = toNumber(instanceValue)
        if (isError(instanceRaw)) return instanceRaw
        const instance = Math.trunc(instanceRaw)
        if (instance < 1) return errorOf('#VALUE!')
        let seen = 0
        let cursor = 0
        while (cursor <= text.length) {
          const next = text.indexOf(oldValue, cursor)
          if (next < 0) break
          seen += 1
          if (seen === instance) {
            return text.slice(0, next) + newValue + text.slice(next + oldValue.length)
          }
          cursor = next + oldValue.length
        }
        return text
      }
      return text.split(oldValue).join(newValue)
    }
    case 'FIND':
    case 'SEARCH': {
      if (args.length < 2) return errorOf('#VALUE!')
      const needleValue = firstValue(args[0]!, context)
      const haystackValue = firstValue(args[1]!, context)
      if (isError(needleValue)) return needleValue
      if (isError(haystackValue)) return haystackValue
      const needle = toText(needleValue)
      const haystack = toText(haystackValue)
      if (isError(needle)) return needle
      if (isError(haystack)) return haystack
      let startNumber = 1
      if (args[2]) {
        const startValue = firstValue(args[2], context)
        if (isError(startValue)) return startValue
        const parsed = toNumber(startValue)
        if (isError(parsed)) return parsed
        startNumber = Math.trunc(parsed)
      }
      if (startNumber < 1 || startNumber > haystack.length + 1) return errorOf('#VALUE!')
      const found =
        name === 'FIND'
          ? haystack.indexOf(needle, startNumber - 1)
          : haystack.toLowerCase().indexOf(needle.toLowerCase(), startNumber - 1)
      return found >= 0 ? found + 1 : errorOf('#VALUE!')
    }
    case 'EXACT': {
      if (args.length < 2) return errorOf('#VALUE!')
      const left = firstValue(args[0]!, context)
      const right = firstValue(args[1]!, context)
      if (isError(left)) return left
      if (isError(right)) return right
      const leftText = toText(left)
      const rightText = toText(right)
      if (isError(leftText)) return leftText
      if (isError(rightText)) return rightText
      return leftText === rightText
    }
    case 'REPT': {
      if (args.length < 2) return errorOf('#VALUE!')
      const source = firstValue(args[0]!, context)
      const countValue = firstValue(args[1]!, context)
      if (isError(source)) return source
      if (isError(countValue)) return countValue
      const text = toText(source)
      if (isError(text)) return text
      const countRaw = toNumber(countValue)
      if (isError(countRaw)) return countRaw
      const count = Math.trunc(countRaw)
      if (count < 0 || text.length * count > 32767) return errorOf('#VALUE!')
      return text.repeat(count)
    }
    case 'VALUE': {
      if (!args[0]) return errorOf('#VALUE!')
      const source = firstValue(args[0], context)
      if (isError(source)) return source
      if (typeof source === 'number') return source
      if (typeof source === 'boolean') return source ? 1 : 0
      if (source === null) return 0
      let text = source.trim()
      let percent = false
      if (text.endsWith('%')) {
        percent = true
        text = text.slice(0, -1).trim()
      }
      text = text.replace(/[,，\s]/g, '').replace(/^[¥$€£]/, '')
      const negativeParens = /^\(([\s\S]*)\)$/.exec(text)
      if (negativeParens) text = `-${negativeParens[1]}`
      const parsed = Number(text)
      if (!Number.isFinite(parsed)) return errorOf('#VALUE!')
      return normalizeNumber(percent ? parsed / 100 : parsed)
    }
    case 'TODAY':
      return new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date())
    default:
      return errorOf('#NAME?')
  }
}

function formatEvaluatedValue(value: EvalValue, style: SpreadsheetCellStyle | undefined): string {
  if (isError(value)) return value.error
  if (value === null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') {
    const normalized = Number.isInteger(value) ? String(value) : String(normalizeNumber(value))
    return formatNumberForStyle(normalized, style)
  }
  return value
}

export interface SpreadsheetRecalculateOptions {
  /** 整个工作簿的工作表快照；跨工作表引用（如 Sheet2!A1）从其中解析。 */
  readonly sheets?: readonly SpreadsheetSheetModel[]
}

function recalculateSheetWithContext(
  sheet: SpreadsheetSheetModel,
  sheets: readonly SpreadsheetSheetModel[],
  memo: Map<string, EvalValue>,
  visiting: Set<string>,
): SpreadsheetSheetModel {
  const context: EvalContext = { sheet, memo, visiting, sheets }
  const rows = sheet.raws.map((rawRow, rowIndex) =>
    rawRow.map((raw, colIndex) => {
      const style = sheet.styles[cellRefAt(sheet, rowIndex, colIndex)]
      if (!raw.trim().startsWith('=')) return displayValueFromRaw(raw, style)
      const value = evalCell(context, rowIndex, colIndex)
      if (isError(value) && value.error === '#NAME?') {
        const cachedDisplay = sheet.rows[rowIndex]?.[colIndex] ?? ''
        if (cachedDisplay && !cachedDisplay.startsWith('=')) return cachedDisplay
      }
      return formatEvaluatedValue(value, style)
    }),
  )
  const rowsUnchanged =
    rows.length === sheet.rows.length &&
    rows.every(
      (row, rowIndex) =>
        row.length === sheet.rows[rowIndex]?.length &&
        row.every((value, colIndex) => value === sheet.rows[rowIndex]?.[colIndex]),
    )
  return rowsUnchanged ? sheet : { ...sheet, rows }
}

/** 按当前原始值重新计算整张工作表：非公式保持原显示格式，公式支持常用函数、单元格引用、跨表引用与依赖重算。 */
export function recalculateSpreadsheetSheet(
  sheet: SpreadsheetSheetModel,
  options?: SpreadsheetRecalculateOptions,
): SpreadsheetSheetModel {
  const sheets = options?.sheets ?? [sheet]
  return recalculateSheetWithContext(sheet, sheets, new Map(), new Set())
}

/** 一次性重算整个工作簿，共享公式求值缓存并支持工作表之间互相引用。 */
export function recalculateSpreadsheetWorkbook(
  sheets: readonly SpreadsheetSheetModel[],
): SpreadsheetSheetModel[] {
  const memo = new Map<string, EvalValue>()
  const visiting = new Set<string>()
  return sheets.map((sheet) => recalculateSheetWithContext(sheet, sheets, memo, visiting))
}
