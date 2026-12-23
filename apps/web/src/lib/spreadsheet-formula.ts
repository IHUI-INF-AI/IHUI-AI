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
  'num' | 'str' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma' | 'colon' | 'percent'
interface Token {
  readonly type: TokenType
  readonly value: string
}

type FormulaNode =
  | { readonly type: 'num'; readonly value: number }
  | { readonly type: 'str'; readonly value: string }
  | { readonly type: 'bool'; readonly value: boolean }
  | { readonly type: 'ref'; readonly row: number; readonly col: number }
  | {
      readonly type: 'range'
      readonly r1: number
      readonly c1: number
      readonly r2: number
      readonly c2: number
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
    if (/[0-9.]/.test(char)) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(index))
      if (!match) return null
      tokens.push({ type: 'num', value: match[0] })
      index += match[0].length
      continue
    }
    if (/[A-Za-z_$]/.test(char)) {
      const match = /^[A-Za-z_$][A-Za-z0-9_$.]*/.exec(source.slice(index))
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
    if (token.type !== 'ident') return null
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
    const ref = parseRefToken(token.value)
    if (ref) {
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
        }
      }
      return { type: 'ref', row: ref.row, col: ref.col }
    }
    const upper = token.value.toUpperCase()
    if (upper === 'TRUE' || upper === 'FALSE') {
      this.index += 1
      return { type: 'bool', value: upper === 'TRUE' }
    }
    return null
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

function evalCell(context: EvalContext, rowIndex: number, colIndex: number): EvalValue {
  const key = `${rowIndex}:${colIndex}`
  const cached = context.memo.get(key)
  if (cached !== undefined || context.memo.has(key)) return cached ?? null
  if (context.visiting.has(key)) return errorOf('#CIRC!')
  const raw = context.sheet.raws[rowIndex]?.[colIndex] ?? ''
  const trimmed = raw.trim()
  if (!trimmed.startsWith('=')) {
    const value = staticValueFromRaw(raw)
    context.memo.set(key, value)
    return value
  }
  context.visiting.add(key)
  const tokens = tokenize(trimmed.slice(1))
  const ast = tokens ? new FormulaParser(tokens).parse() : null
  const value: EvalValue = ast ? evaluateScalar(ast, context) : errorOf('#NAME?')
  context.visiting.delete(key)
  context.memo.set(key, value)
  return value
}

function evalRef(context: EvalContext, row: number, col: number): EvalValue {
  const r = row - 1 - context.sheet.startRow
  const c = col - context.sheet.startCol
  const rowLength = context.sheet.raws[r]?.length ?? 0
  if (r < 0 || r >= context.sheet.raws.length || c < 0 || c >= rowLength) return null
  return evalCell(context, r, c)
}

function evalRange(
  context: EvalContext,
  node: Extract<FormulaNode, { type: 'range' }>,
): EvalValue[] {
  const values: EvalValue[] = []
  for (let row = node.r1; row <= node.r2; row += 1) {
    for (let col = node.c1; col <= node.c2; col += 1) values.push(evalRef(context, row, col))
  }
  return values
}

function evalResult(node: FormulaNode, context: EvalContext): EvalResult {
  if (node.type === 'num' || node.type === 'str' || node.type === 'bool') return node.value
  if (node.type === 'ref') return evalRef(context, node.row, node.col)
  if (node.type === 'range') return { range: evalRange(context, node) }
  return evaluateScalar(node, context)
}

function evaluateScalar(node: FormulaNode, context: EvalContext): EvalValue {
  if (node.type === 'num' || node.type === 'str' || node.type === 'bool') return node.value
  if (node.type === 'ref') return evalRef(context, node.row, node.col)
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

function firstValue(node: FormulaNode | undefined, context: EvalContext): EvalValue | FormulaError {
  if (!node) return errorOf('#VALUE!')
  const evaluated = evalResult(node, context)
  if (isRange(evaluated)) return errorOf('#VALUE!')
  return evaluated
}

const SUPPORTED_FUNCTIONS = new Set([
  'IF',
  'IFERROR',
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

/** 按当前原始值重新计算整张工作表：非公式保持原显示格式，公式支持常用函数、单元格引用与依赖重算。 */
export function recalculateSpreadsheetSheet(sheet: SpreadsheetSheetModel): SpreadsheetSheetModel {
  const context: EvalContext = { sheet, memo: new Map(), visiting: new Set() }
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
  return { ...sheet, rows }
}
