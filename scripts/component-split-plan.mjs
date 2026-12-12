#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 巨组件拆分规划器(component-split-plan)。
//
// 立因(2026-12-12 实测):派单让模型「读完 2395 行再自己找可抽块」,
// 30 轮 / 141 万 prompt tokens / completionTokens=17,一次写调用都没有 —— 预算全耗在通读上。
// 拆分票的瓶颈不是模型能力,是「坐标不在模型手里」。本工具在本地把坐标算出来:
// 顶层声明表 + 主组件内部 JSX 大块边界 + 按目标行数给出可执行拆分方案,
// 票面直接引用行段,模型只需「读该段 → 搬文件 → 留 import → 跑 typecheck」。
//
// 用法:
//   node scripts/component-split-plan.mjs <file.tsx> [--target 1200] [--json]
// 退出码:0 正常;2 输入异常
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--'))
if (!file) {
  console.error('用法: node scripts/component-split-plan.mjs <file.tsx> [--target 1200] [--json]')
  process.exit(2)
}
const targetIdx = args.indexOf('--target')
const target = targetIdx >= 0 ? Number(args[targetIdx + 1]) : 1200
const asJson = args.includes('--json')

const abs = resolve(process.cwd(), file)
const src = readFileSync(abs, 'utf8')
const sf = ts.createSourceFile(abs, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const lines = src.split('\n')
const total = lines.length

/** 顶层声明(含 export),给出名字/种类/起止行/行数。 */
const topLevel = []
for (const st of sf.statements) {
  const start = sf.getLineAndCharacterOfPosition(st.getStart(sf)).line + 1
  const end = sf.getLineAndCharacterOfPosition(st.getEnd()).line + 1
  let name = '(匿名)'
  let kind = ts.SyntaxKind[st.kind]
  if (ts.isFunctionDeclaration(st) && st.name) name = st.name.text
  else if (ts.isVariableStatement(st)) {
    const d = st.declarationList.declarations[0]
    if (d && ts.isIdentifier(d.name)) name = d.name.text
    kind = 'var'
  } else if (ts.isInterfaceDeclaration(st)) name = st.name.text
  else if (ts.isTypeAliasDeclaration(st)) name = st.name.text
  else if (ts.isImportDeclaration(st)) name = String(st.moduleSpecifier.getText(sf)).slice(1, -1)
  topLevel.push({ name, kind, start, end, lines: end - start + 1 })
}

/** 主组件 = 行数最大的那个 function/var。 */
const comp = topLevel.filter((d) => d.lines > 100).sort((a, b) => b.lines - a.lines)[0]
if (!comp) {
  console.log('未找到 >100 行的复合块')
  process.exit(0)
}

/**
 * 主组件内部的可抽块:按「顶层缩进 2~4 格的 JSX 段落 + 其上方注释」切。
 * 判据保守:只认 JSX 注释块或空行 + 后续 4 空格缩进的 JSX 起始,
 * 以及内部具名箭头函数(可整体搬走)。不猜语义,只给坐标。
 */
const inner = []
const baseIndent = 2
for (let i = comp.start; i < comp.end; i++) {
  const line = lines[i - 1] ?? ''
  const trimmed = line.trim()
  // 内部具名组件/函数:const Xxx = (...) => (  或 function Xxx(
  const m = /^(?:const|function)\s+([A-Z][A-Za-z0-9]*)\s*[=(]/.exec(trimmed)
  if (m && (line.length - line.trimStart().length) >= baseIndent * 2) {
    // 找该声明结束(下一个同等缩进的声明或组件末尾)
    const indent = line.length - line.trimStart().length
    let j = i + 1
    for (; j < comp.end; j++) {
      const l2 = lines[j] ?? ''
      if (l2.trim() === '') continue
      const ind2 = l2.length - l2.trimStart().length
      if (ind2 <= indent && /^(?:const|function|return|\})/.test(l2.trim())) break
    }
    inner.push({ name: m[1], start: i, end: j, lines: j - i + 1, kind: 'inner-component' })
  }
}

/** 按 200 行窗口给粗粒度分段,标注是否含 hook 副作用(含则不优先抽)。 */
const windows = []
for (let s = comp.start; s <= comp.end; s += 200) {
  const e = Math.min(s + 199, comp.end)
  const text = lines.slice(s - 1, e).join('\n')
  const hooks = (text.match(/useEffect\(|useLayoutEffect\(|useRef\(/g) ?? []).length
  const memos = (text.match(/useMemo\(|useCallback\(/g) ?? []).length
  const jsx = (text.match(/<[A-Z][A-Za-z0-9]*/g) ?? []).length
  windows.push({ start: s, end: e, lines: e - s + 1, effects: hooks, memos, jsx })
}

/** 拆分方案:优先抽「无 useEffect、有 JSX」的窗口,直到父件能降到 target。 */
const needCut = comp.lines - (comp.start - 1) - (total - comp.end) - target
const sorted = [...windows].sort((a, b) => (a.effects - b.effects) || (b.jsx - a.jsx))
const plan = []
let cut = 0
for (const w of sorted) {
  if (cut >= needCut) break
  plan.push(w)
  cut += w.lines
}
plan.sort((a, b) => a.start - b.start)

const out = {
  file,
  totalLines: total,
  mainComponent: comp,
  target,
  needCut: Math.max(0, needCut),
  plannedCut: cut,
  topLevel: topLevel.filter((d) => d.lines >= 20),
  innerComponents: inner,
  windows,
  plan,
}

if (asJson) {
  console.log(JSON.stringify(out, null, 2))
} else {
  console.log(`文件: ${file}  共 ${total} 行`)
  console.log(`主块: ${comp.name}  L${comp.start}–L${comp.end}  ${comp.lines} 行`)
  console.log(`目标: ≤${target} 行 ⇒ 需抽走 ≥${Math.max(0, needCut)} 行；本方案抽 ${cut} 行`)
  console.log('\n— 顶层声明(≥20 行) —')
  for (const d of out.topLevel) console.log(`  L${d.start}–L${d.end}  ${d.lines}行  ${d.kind}  ${d.name}`)
  if (inner.length) {
    console.log('\n— 主块内部具名子组件(可整体搬走) —')
    for (const d of inner) console.log(`  L${d.start}–L${d.end}  ${d.lines}行  ${d.name}`)
  }
  console.log('\n— 推荐抽取窗口(按行) —')
  for (const w of plan) console.log(`  L${w.start}–L${w.end}  ${w.lines}行  effect=${w.effects} memo=${w.memos} jsx=${w.jsx}`)
  console.log('\n— 票面可直接引用 —')
  console.log(`  把 ${plan.map((w) => `L${w.start}–L${w.end}`).join('、')} 抽到同目录新文件，父件留 import；目标父件 ≤${target} 行。`)
  console.log('  最后一步必须是入库,否则并发腿会在几十秒内抹掉未入库改动(单独一条命令,不要串联)：')
  console.log('    node scripts/land-file.mjs <新文件> <父件> -m "refactor(x): <一句话>"')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
