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
      if (ent.isDirectory()) {
        // `bak/` 是人工备份（历史读数副本），不是本次结果；扫进来会让 runs 虚高
        if (ent.name === 'bak') continue
        walk(full)
      } else if (ent.name.endsWith('.json') && !ent.name.startsWith('smoke-')) out.push(full)
    }
  }
  walk(root)
  return out
}

const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'))
const tol = Number(baseline.tolerance ?? 0.03)

/**
 * 同一键的多次结果聚合成一个读数（第二十轮：基准噪声实测 12.5~15pp 后改的）。
 * 单次读数在免费通道上会抖动，守门若只比单次，等于把噪声当成回归。
 * 口径：
 *   - 只取样本量最大的那一组（防止 3 条冒烟混进 40 条正式结果）；
 *   - selection / exact 各自取均值，同时算极差；
 *   - 判定容差 = max(基线 tolerance, 本次极差/2) —— 噪声大时自动放宽，
 *     噪声小（或只有一次）时仍按基线 tolerance 判，灵敏度不丢。
 */
function summarize(bucket) {
  const maxN = Math.max(...bucket.map((b) => b.n))
  const kept = bucket.filter((b) => b.n === maxN)
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
  const sel = kept.map((k) => k.selection)
  const ex = kept.map((k) => k.exact)
  const rangeOf = (xs) => Math.max(...xs) - Math.min(...xs)
  return {
    selection: mean(sel),
    exact: mean(ex),
    runs: kept.length,
    rangeSel: rangeOf(sel),
    rangeEx: rangeOf(ex),
    range: Math.max(rangeOf(sel), rangeOf(ex)),
    n: maxN,
  }
}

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
  // schema 口径也是口径的一部分：real / legacy 是两组数，不能塞进同一个 key
  const schemaMode = s.schemaMode === 'real' ? 'real' : 'legacy'
  const key = s.dataset
    ? `bfcl/${s.dataset}`
    : `selfbuilt/${s.arm ?? 'examples'}${schemaMode === 'real' ? '-real' : ''}`
  const n = s.scored ?? s.total ?? 0
  const bucket = actual.get(key) ?? []
  bucket.push({ selection: s.selectionAccuracy, exact: s.exactAccuracy, n })
  actual.set(key, bucket)
}

let fail = 0
let checked = 0
console.log('')
console.log(
  '  key'.padEnd(26) +
    'sel(base→now±range)'.padEnd(26) +
    'exact(base→now±range)'.padEnd(26) +
    'n/runs  判定',
)
console.log('  ' + '─'.repeat(88))
for (const entry of baseline.entries) {
  const bucket = actual.get(entry.key)
  if (!bucket) {
    console.log('  ' + entry.key.padEnd(24) + '(无本次结果)'.padEnd(50) + '     ⏭')
    continue
  }
  const got = summarize(bucket)
  checked += 1
  // 容差随本次极差放宽：噪声大时只有"远超噪声的下跌"才判红，噪声小仍按基线容差
  const tolFor = Math.max(tol, got.range / 2)
  const selDrop = entry.selection - got.selection
  const exDrop = entry.exact - got.exact
  const over = selDrop > tolFor || exDrop > tolFor
  const bad = over && !entry.advisory
  if (bad) fail += 1
  const fmt = (b, n, r) => `${(b * 100).toFixed(1)}→${(n * 100).toFixed(1)}±${(r * 100).toFixed(1)}`
  console.log(
    '  ' +
      entry.key.padEnd(24) +
      fmt(entry.selection, got.selection, got.rangeSel).padEnd(26) +
      fmt(entry.exact, got.exact, got.rangeEx).padEnd(26) +
      `${got.n}/${got.runs}`.padEnd(8) +
      (bad ? `✗ 掉出容差(${(tolFor * 100).toFixed(1)}pp)` : over ? 'ⓘ 参考项(超基线不判红)' : '✓'),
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
