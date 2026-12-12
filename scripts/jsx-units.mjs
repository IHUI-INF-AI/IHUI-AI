#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// jsx-units —— 把巨型 TSX 里「语法完整、可整体搬走」的块连坐标带依赖列出来。
//
// 立因(2026-12-12):让模型自己通读 2395 行找可抽块,30 轮 141 万 tokens、写调用 0 次。
// 拆分票真正缺的不是模型能力,是**坐标**。本工具离线把坐标算好,票面直接引用。
// 与 component-split-plan.mjs 的分工:那个给「按行窗口 + 顶层声明」的粗方案,
// 这个给「AST 精确边界 + 嵌套层级 + 外部依赖」的精方案,专治窗口切在 JSX 中间的老毛病
// (实测 200 行窗口会切在元素中间,生成不可编译代码)。
//
// 用法:
//   node scripts/jsx-units.mjs <file.tsx> [--min 25] [--depth 2] [--json]
// 选项:
//   --min N     只列 ≥N 行的块(默认 25)
//   --depth N   最多展开 N 层嵌套(默认 2;0=只列最外层)
//   --json      机读输出
// 退出码:0 正常;2 输入异常
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'

const argv = process.argv.slice(2)
const file = argv.find((a) => !a.startsWith('--'))
if (!file) {
  console.error('用法: node scripts/jsx-units.mjs <file.tsx> [--min 25] [--depth 2] [--json]')
  process.exit(2)
}
const num = (flag, dflt) => {
  const i = argv.indexOf(flag)
  return i >= 0 ? Number(argv[i + 1]) : dflt
}
const MIN = num('--min', 25)
const MAX_DEPTH = num('--depth', 2)
const asJson = argv.includes('--json')

const abs = resolve(process.cwd(), file)
const sf = ts.createSourceFile(abs, readFileSync(abs, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const src = sf.getText(sf)
const lines = src.split('\n')
const lo = (p) => sf.getLineAndCharacterOfPosition(p).line + 1

// 主组件 = 行数最大的 var/function 声明
let comp = null
for (const st of sf.statements) {
  if (!ts.isVariableStatement(st) && !ts.isFunctionDeclaration(st)) continue
  const s = lo(st.getStart(sf))
  const e = lo(st.getEnd())
  if (!comp || e - s > comp.lines) comp = { node: st, start: s, end: e, lines: e - s + 1 }
}
if (!comp) {
  console.log('未找到主组件')
  process.exit(0)
}

const BUILTIN = new Set([
  'undefined', 'null', 'true', 'false', 'React', 'Math', 'Object', 'JSON', 'String', 'Number',
  'Boolean', 'Array', 'Date', 'Set', 'Map', 'console', 'window', 'document', 'Promise', 'props',
  'children', 'div', 'span', 'p', 'input', 'button', 'label', 'textarea', 'dl', 'dt', 'dd', 'ul',
  'li', 'ol', 'a', 'em', 'strong', 'code', 'pre', 'svg', 'path', 'br', 'hr', 'img', 'form',
])

/** 块内引用但块内没声明的标识符 = 需要从外面传进来的东西。 */
function externalDeps(node) {
  const used = new Set()
  const declared = new Set()
  const walk = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) declared.add(n.name.text)
    if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n)) && n.name) declared.add(n.name.text)
    if (ts.isParameter(n) && ts.isIdentifier(n.name)) declared.add(n.name.text)
    if (ts.isPropertyAccessExpression(n)) {
      if (ts.isIdentifier(n.expression)) used.add(n.expression.text)
      return
    }
    if (ts.isJsxAttribute(n) && ts.isIdentifier(n.name)) return
    if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name)) return
    if (ts.isIdentifier(n)) used.add(n.text)
    ts.forEachChild(n, walk)
  }
  ts.forEachChild(node, walk)
  return [...used].filter((n) => !declared.has(n) && !BUILTIN.has(n)).sort()
}

const units = []
const walk = (n, depth) => {
  if (ts.isJsxExpression(n) && n.expression) {
    const e = n.expression
    let kind = null
    let cond = ''
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
      kind = 'cond'
      cond = e.left.getText(sf).replace(/\s+/g, ' ')
    } else if (ts.isConditionalExpression(e)) {
      kind = 'ternary'
      cond = e.condition.getText(sf).replace(/\s+/g, ' ')
    } else if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === 'map') {
      kind = 'map'
      cond = e.expression.expression.getText(sf).replace(/\s+/g, ' ')
    }
    if (kind) {
      const start = lo(n.getStart(sf))
      const end = lo(n.getEnd())
      const len = end - start + 1
      if (len >= MIN && depth <= MAX_DEPTH) {
        const m = /<([A-Za-z][\w-]*)/.exec(n.getText(sf))
        units.push({
          kind,
          depth,
          tag: m ? m[1] : '?',
          start,
          end,
          lines: len,
          cond: cond.slice(0, 80),
          deps: externalDeps(n),
        })
      }
    }
  }
  ts.forEachChild(n, (c) => walk(c, depth + 1))
}
walk(comp.node, 0)
units.sort((a, b) => a.start - b.start || b.lines - a.lines)

if (asJson) {
  console.log(JSON.stringify({ file, main: { start: comp.start, end: comp.end, lines: comp.lines }, units }, null, 2))
} else {
  console.log(`文件 ${file} 共 ${lines.length} 行；主块 L${comp.start}–L${comp.end}（${comp.lines} 行）`)
  console.log(`可搬块(≥${MIN} 行, 嵌套≤${MAX_DEPTH} 层)共 ${units.length} 个：\n`)
  for (const u of units) {
    const ind = '  '.repeat(u.depth)
    const deps = u.deps.length > 8 ? `${u.deps.slice(0, 8).join(',')}…(+${u.deps.length - 8})` : u.deps.join(',')
    console.log(
      `${ind}L${u.start}–L${u.end} ${String(u.lines).padStart(4)}行 ${u.kind.padEnd(7)} <${u.tag}> ${u.cond ? `| ${u.cond}` : ''}`,
    )
    console.log(`${ind}        依赖 ${u.deps.length}: ${deps || '(无)'}`)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
