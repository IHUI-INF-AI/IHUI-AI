// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 共享屏中文硬编码台账 + 差值棘轮(门 335)。
//
// 背景:三端共用 packages/app/src/features/** 后,屏里写死的中文字面量会跟着带到
// RN / 小程序 —— 非中文界面下这些字不跟随语言。全量改写会一次性破坏 300+ 屏的
// 运行时文案(key 未登记 ⇒ 屏上显示 key),所以按 §12e「存量只报数、只拦新增」:
//   · 基线台账 scripts/data/screen-literal-i18n-baseline.json 记每个文件的存量条数
//   · 本次比基线多出条数(或新增文件带字面量)⇒ exit 1
//   · 存量减少 ⇒ 通过并提示 --update-baseline
//
// 用法:
//   node scripts/check-screen-literal-i18n.mjs                  # 对基线判(默认面:工作区)
//   node scripts/check-screen-literal-i18n.mjs --staged         # 对索引面判
//   node scripts/check-screen-literal-i18n.mjs --update-baseline # 重写基线(存量减少后)
//   node scripts/check-screen-literal-i18n.mjs --list           # 逐文件列存量(Top N)
//
// 刻意不进提交链(存量红不得拦提交,§12e);由 guardian 周期腿与人工巡检调用。
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { stripTsComments } from './lib/scan-utils.mjs'

const ROOT = process.cwd()
const FEATURES = path.join(ROOT, 'packages/app/src/features')
const BASELINE = path.join(ROOT, 'scripts/data/screen-literal-i18n-baseline.json')

const CJK = /[\u4e00-\u9fa5]/
/** 字符串字面量(单引号/双引号/模板串),内容含中文即计一条 */
const LITERAL = /(['"`])((?:\\.|(?!\1)[^\\])*?)\1/g

const args = process.argv.slice(2)
const STAGED = args.includes('--staged')
const UPDATE = args.includes('--update-baseline')
const LIST = args.includes('--list')

/** 逐文件数「含中文的字符串字面量」条数 */
function countFile(abs) {
  const src = stripTsComments(readFileSync(abs, 'utf8'))
  let n = 0
  const hits = []
  for (const m of src.matchAll(LITERAL)) {
    const body = m[2]
    if (!CJK.test(body)) continue
    // 先剥注释再扫,避免注释里带引号的中文示例被误计成界面字面量
    if (body.trim().length === 0) continue
    n++
    if (LIST && hits.length < 6) hits.push(body.slice(0, 40))
  }
  return { n, hits }
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name)
    if (name.isDirectory()) {
      // 测试目录按项目惯例整体豁免(断言里的中文不属产品文案)
      if (name.name === '__tests__') continue
      walk(p, acc)
    } else if (name.name.endsWith('.tsx') || name.name.endsWith('.ts')) {
      acc.push(p)
    }
  }
  return acc
}

/** 索引面读法:git show :<rel>,取不到回落工作区并标注 */
function readStaged(rel) {
  try {
    return execFileSync('git', ['show', `:${rel}`], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    })
  } catch {
    return null
  }
}

function countStaged(rel) {
  const raw = readStaged(rel)
  if (raw === null) return null
  const src = stripTsComments(raw)
  let n = 0
  for (const m of src.matchAll(LITERAL)) {
    if (CJK.test(m[2]) && m[2].trim().length > 0) n++
  }
  return n
}

if (!existsSync(FEATURES)) {
  console.error(`未判定:找不到 ${path.relative(ROOT, FEATURES)}(判定面残缺)`)
  process.exit(2)
}

const files = walk(FEATURES)
const current = {}
const top = []
for (const abs of files) {
  const rel = path.relative(ROOT, abs).split(path.sep).join('/')
  const r = STAGED ? countStaged(rel) : null
  const n = r === null ? countFile(abs).n : r
  if (n > 0) current[rel] = n
  const sample = LIST ? countFile(abs).hits : []
  if (n > 0) top.push({ rel, n, sample })
}

const baselineRaw = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : null
if (!baselineRaw) {
  if (!UPDATE) {
    console.error('未判定:基线台账不存在,先跑 --update-baseline 建基线')
    process.exit(2)
  }
}
const base = baselineRaw?.files ?? {}

const totalNow = Object.values(current).reduce((a, b) => a + b, 0)
const totalBase = Object.values(base).reduce((a, b) => a + b, 0)

const added = []
const removed = []
for (const [rel, n] of Object.entries(current)) {
  const b = base[rel] ?? 0
  if (n > b) added.push({ rel, now: n, base: b })
  else if (n < b) removed.push({ rel, now: n, base: b })
}
for (const [rel, b] of Object.entries(base)) {
  if (!(rel in current)) removed.push({ rel, now: 0, base: b })
}

if (UPDATE) {
  const out = {
    $schema: 'ihui.screen-literal-i18n-baseline/v1',
    note: '共享屏(非测试)含中文字面量条数的存量快照。只拦新增,存量减少后跑 --update-baseline 收缩基线。',
    generatedAt: new Date().toISOString().slice(0, 10),
    files: Object.fromEntries(Object.entries(current).sort(([a], [b]) => a.localeCompare(b))),
    total: totalNow,
  }
  writeFileSync(BASELINE, JSON.stringify(out, null, 2) + '\n')
  console.log(`基线已写:${Object.keys(current).length} 个文件 / ${totalNow} 条`)
  process.exit(0)
}

console.log(
  `判定面=${STAGED ? '索引(--staged)' : '工作区'} 扫描文件=${files.length} 面=packages/app/src/features(不含 __tests__)`,
)
console.log(`存量合计=${totalNow} 条 / 基线=${totalBase} 条`)
if (LIST) {
  top.sort((a, b) => b.n - a.n)
  for (const t of top.slice(0, 15)) {
    console.log(`  ${String(t.n).padStart(4)}  ${t.rel}`)
    if (t.sample.length) console.log(`        例:${t.sample.join(' | ')}`)
  }
}
console.log(`新增超基线=${added.length} 个文件 / 减少=${removed.length} 个文件`)

if (added.length > 0) {
  console.error('\n✗ 本次把中文硬编码加回屏里(要么走 t(),要么把该键登记进五语言词包):')
  for (const a of added.slice(0, 20)) console.error(`  ${a.rel}  基线=${a.base} 现在=${a.now}`)
  process.exit(1)
}

if (removed.length > 0) {
  console.log('\n提示:存量已减少,跑 --update-baseline 收缩基线:')
  for (const r of removed.slice(0, 10)) console.log(`  ${r.rel}  ${r.base} → ${r.now}`)
}

console.log('\n✅ 结论:未把中文硬编码加回共享屏')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
