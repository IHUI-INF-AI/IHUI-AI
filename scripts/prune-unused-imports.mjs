#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// prune-unused-imports —— 清掉"搬走代码后留下的死 import"。
//
// 立因(2026-12-12 实测):每次把 JSX 段抽成独立组件,父件都会留下一批不再使用的 import
// (O76b-3 留下 13 个:Copy/Check/RefreshCw/Eye/EyeOff/MessageMoreMenu/Tooltip…),
// tsc 随即报 TS6133。这步固定出现、纯机械,不该每次都由人补。
//
// 为什么不用 tsc 自己算:`tsc --noEmit` 跑这个单仓要 8GB 堆,默认直接 OOM
// (实测 `Mark-Compact ... allocation failure`),拿不到错误清单。所以这里在**文本层**判:
// 先把注释与字符串剥掉,再数每个 import 符号在正文里的整词出现次数,0 次即可删。
//
// 用法:
//   node scripts/prune-unused-imports.mjs <file.tsx> [--apply] [--json]
// 退出码:0 无死符号 / 已清理;1 有死符号且未 --apply(适合挂门)
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const argv = process.argv.slice(2)
const file = argv.find((a) => !a.startsWith('--'))
if (!file) {
  console.error('用法: node scripts/prune-unused-imports.mjs <file.tsx> [--apply] [--json]')
  process.exit(2)
}
const apply = argv.includes('--apply')
const asJson = argv.includes('--json')

const abs = resolve(process.cwd(), file)
const lines = readFileSync(abs, 'utf8').split('\n')

/** 剥掉注释与字符串字面量 —— 否则注释里提到某个名字会被当成"还在用"。 */
function stripNoise(text) {
  // 模板串必须第一个处理：只保留 ${...} 里的表达式，丢掉字面量部分。
  // 立因(2026-12-12 实测两次误删)：旧实现把整串替换成 ``，于是
  // `width: ${clampPercent(progress)}%` 里的 clampPercent 计数归零被判死，
  // tsc 随即 Cannot find name。MessageStepSections、clampPercent 都栽在这。
  const withoutTemplates = text.replace(/`(?:\\.|[^`\\])*`/g, (m) => {
    const exprs = []
    let depth = 0
    let start = -1
    for (let i = 0; i < m.length; i++) {
      if (m[i] === '$' && m[i + 1] === '{') {
        depth++
        if (depth === 1) start = i + 2
        i++
      } else if (m[i] === '}' && depth > 0) {
        depth--
        if (depth === 0 && start >= 0) {
          exprs.push(m.slice(start, i))
          start = -1
        }
      }
    }
    return ` ${exprs.join(' ')} `
  })
  return withoutTemplates
    .replace(/\/\*[\s\S]*?\*\//g, ' ') // 块注释(含 {/* ... */})
    .replace(/\/\/[^\n]*/g, ' ') // 行注释
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''") // 单引号串
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""') // 双引号串
}

// import 段 = 文件开头直到最后一个 import 语句结束
let bodyStart = 0
for (let i = 0; i < lines.length; i++) {
  if (/^import\s/.test(lines[i]) || /^}\s+from\s+/.test(lines[i])) bodyStart = i + 1
}
const body = stripNoise(lines.slice(bodyStart).join('\n'))

const syms = []
for (let i = 0; i < bodyStart; i++) {
  const t = lines[i].trim()
  const named = /^import\s+(?:type\s+)?\{([^}]*)\}/.exec(t)
  if (named) {
    for (const p of named[1].split(',').map((s) => s.trim()).filter(Boolean)) {
      const name = p.replace(/^type\s+/, '').split(/\s+as\s+/).pop().trim()
      if (name) syms.push({ name, line: i })
    }
    continue
  }
  const single = /^([A-Za-z_$][\w$]*),?$/.exec(t)
  if (single) syms.push({ name: single[1], line: i })
  const ns = /^import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+/.exec(t)
  if (ns) syms.push({ name: ns[1], line: i })
  const dflt = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+/.exec(t)
  if (dflt) syms.push({ name: dflt[1], line: i })
}

const dead = []
for (const { name, line } of syms) {
  const n = (body.match(new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) ?? []).length
  if (n === 0) dead.push({ name, line: line + 1 })
}

if (asJson) {
  console.log(JSON.stringify({ file, importSymbols: syms.length, dead }, null, 2))
} else if (dead.length === 0) {
  console.log(`${file}: 无死 import（import 符号 ${syms.length} 个）`)
} else {
  console.log(`${file}: import 符号 ${syms.length} 个，死符号 ${dead.length} 个`)
  for (const d of dead) console.log(`  L${d.line}  ${d.name}`)
}

if (!apply || dead.length === 0) process.exit(dead.length === 0 ? 0 : 1)

const drop = new Set(dead.map((d) => d.name))
const out = []
for (const line of lines) {
  const t = line.trim()
  const single = /^([A-Za-z_$][\w$]*),?$/.exec(t)
  if (single && drop.has(single[1])) continue
  const only = /^import\s+(?:type\s+)?\{\s*([A-Za-z_$][\w$]*)\s*\}\s+from\s+/.exec(t)
  if (only && drop.has(only[1])) continue
  const ns = /^import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+/.exec(t)
  if (ns && drop.has(ns[1])) continue
  const dflt = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+/.exec(t)
  if (dflt && drop.has(dflt[1])) continue
  const multi = /^import\s+(type\s+)?\{([^}]*)\}(\s+from\s+.+)$/.exec(t)
  if (multi) {
    const parts = multi[2].split(',').map((s) => s.trim()).filter(Boolean)
    const kept = parts.filter((p) => !drop.has(p.replace(/^type\s+/, '').split(/\s+as\s+/).pop().trim()))
    if (kept.length === 0) continue
    if (kept.length !== parts.length) {
      out.push(`import ${multi[1] ?? ''}{ ${kept.join(', ')} }${multi[3]}`)
      continue
    }
  }
  out.push(line)
}
writeFileSync(abs, out.join('\n'), 'utf8')
console.log(`已删 ${lines.length - out.length} 行，现 ${out.length} 行`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
