#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Function Call 基准守门（棘轮）
 *
 * 立因：基准跑完就丢在交付目录里，下次改动没有任何东西挡"分数悄悄掉下去"。
 * 这里把每次跑的 summary 与 scripts/data/fc-bench-baseline.json 比对：
 *   - 选择率 / 完全正确低于基线超过 tolerance ⇒ 判红（exit 1）
 *   - 没有结果文件 ⇒ 跳过（exit 0，CI 提示而不是阻断）
 *
 * 覆盖两类题：
 *   - 自建 40 条（fc-bench.mjs 产出，summary.arm 区分 examples/bare）
 *   - BFCL v4 官方子集（bfcl-bench.mjs 产出，summary.dataset 区分）
 *
 * 用法：
 *   node scripts/check-fc-bench-baseline.mjs
 *   node scripts/check-fc-bench-baseline.mjs --dir="C:\Users\...\fc-bench"
 *   node scripts/check-fc-bench-baseline.mjs --update   # 只打印，不写回（基线靠人工审）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BASELINE = path.join(HERE, 'data', 'fc-bench-baseline.json')

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  if (i >= 0 && process.argv[i + 1] !== undefined && !process.argv[i + 1].startsWith('--')) {
    return process.argv[i + 1]
  }
  const pref = `--${name}=`
  const hit = process.argv.find((a) => a.startsWith(pref))
  return hit ? hit.slice(pref.length) : fallback
}

const dir = arg('dir', '')
if (!dir) {
  console.log('⏭  fc-bench: 未提供结果目录（--dir）⇒ 跳过')
  process.exit(0)
}
if (!fs.existsSync(dir)) {
  // 传了路径却不存在 = 配置错误；不能和"没跑过基准"混为一谈，否则守门会静默失效
  console.error(`❌ fc-bench: --dir 指向的目录不存在 ⇒ ${dir}`)
  process.exit(1)
}

function listJson(root) {
  const out = []
  const walk = (p) => {
    for (const ent of fs.readdirSync(p, { withFileTypes: true })) {
      const full = path.join(p, ent.name)
      if (ent.isDirectory()) walk(full)
      else if (ent.name.endsWith('.json') && !ent.name.startsWith('smoke-')) out.push(full)
    }
  }
  walk(root)
  return out
}

const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'))
const tol = Number(baseline.tolerance ?? 0.03)

const actual = new Map()
for (const file of listJson(dir)) {
  let j
  try {
    j = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    continue
  }
  const s = j?.summary
  if (!s || typeof s.exactAccuracy !== 'number') continue
  // 只要 ernie 这一档（基线也是它）；换模型另建基线，不能混比
  if (baseline.model && s.model !== baseline.model) continue
  const key = s.dataset ? `bfcl/${s.dataset}` : `selfbuilt/${s.arm ?? 'examples'}`
  const prev = actual.get(key)
  const n = s.scored ?? s.total ?? 0
  // 同一键多次跑：取样本更大的那次（避免小样本冒烟覆盖正式结果）
  if (!prev || n > prev.n) {
    actual.set(key, { selection: s.selectionAccuracy, exact: s.exactAccuracy, n })
  }
}

let fail = 0
let checked = 0
console.log('')
console.log('  key'.padEnd(26) + 'sel(base→now)'.padEnd(22) + 'exact(base→now)'.padEnd(22) + 'n   判定')
console.log('  ' + '─'.repeat(78))
for (const entry of baseline.entries) {
  const got = actual.get(entry.key)
  if (!got) {
    console.log('  ' + entry.key.padEnd(24) + '(无本次结果)'.padEnd(44) + '      ⏭')
    continue
  }
  checked += 1
  const selDrop = entry.selection - got.selection
  const exDrop = entry.exact - got.exact
  const bad = selDrop > tol || exDrop > tol
  if (bad) fail += 1
  const fmt = (b, n) => `${(b * 100).toFixed(1)}→${(n * 100).toFixed(1)}`
  console.log(
    '  ' +
      entry.key.padEnd(24) +
      fmt(entry.selection, got.selection).padEnd(22) +
      fmt(entry.exact, got.exact).padEnd(22) +
      String(got.n).padEnd(5) +
      (bad ? '✗ 掉出容差' : '✓'),
  )
}

console.log('')
if (checked === 0) {
  console.log(`⏭  fc-bench: ${dir} 下没有可判的 summary ⇒ 跳过（不阻断）`)
  process.exit(0)
}
if (fail > 0) {
  console.log(`❌ fc-bench 基线守门：${fail} 项掉出容差（${(tol * 100).toFixed(0)}pp），请先查原因再改基线`)
  process.exit(1)
}
console.log(`✅ fc-bench 基线守门通过（${checked} 项，容差 ${(tol * 100).toFixed(0)}pp）`)
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
