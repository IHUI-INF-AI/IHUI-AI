// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 同题对照：两份完整报告逐任务比通过率，给出 2x2 与 McNemar 精确检验。
// 用法：node benchmarks/brain/paired_compare.mjs --primary <agnes.json> --backup <minimax.json> --out <compare.json>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const args = process.argv.slice(2)
const get = (name) => {
  const idx = args.indexOf(name)
  return idx >= 0 ? args[idx + 1] : null
}
const primaryPath = get('--primary')
const backupPath = get('--backup')
const outPath = get('--out')
if (!primaryPath || !backupPath || !outPath) {
  console.error('用法：node paired_compare.mjs --primary <a.json> --backup <b.json> --out <out.json>')
  process.exit(2)
}

function taskPassMap(report) {
  const map = new Map()
  for (const task of report.results) {
    const trials = task.trials || []
    const pass = trials.length > 0 && trials.every((trial) => trial.verifyPass)
    map.set(task.id, pass)
  }
  return map
}

function combine(n, k) {
  if (k < 0 || k > n) return 0
  let value = 1
  for (let i = 1; i <= k; i += 1) value = (value * (n - k + i)) / i
  return value
}

// 双侧精确 McNemar：在 discordant 对子里，按 p=0.5 的二项分布算两侧尾概率。
function mcnemarExact(b, c) {
  const n = b + c
  if (n === 0) return 1
  const k = Math.min(b, c)
  let tail = 0
  for (let i = 0; i <= k; i += 1) tail += combine(n, i) / 2 ** n
  return Math.min(1, 2 * tail)
}

const primary = JSON.parse(readFileSync(resolve(primaryPath), 'utf8'))
const backup = JSON.parse(readFileSync(resolve(backupPath), 'utf8'))
const primaryMap = taskPassMap(primary)
const backupMap = taskPassMap(backup)
const common = [...primaryMap.keys()].filter((id) => backupMap.has(id)).sort()
const onlyPrimary = [...primaryMap.keys()].filter((id) => !backupMap.has(id))
const onlyBackup = [...backupMap.keys()].filter((id) => !primaryMap.has(id))
if (onlyPrimary.length || onlyBackup.length) {
  console.error(`任务集不一致：仅主档 ${onlyPrimary.join(',') || '-'}；仅备档 ${onlyBackup.join(',') || '-'}`)
  process.exit(1)
}

let bothPass = 0
let primaryOnly = 0
let backupOnly = 0
let bothFail = 0
const rows = []
for (const id of common) {
  const p = primaryMap.get(id)
  const b = backupMap.get(id)
  if (p && b) bothPass += 1
  else if (p && !b) primaryOnly += 1
  else if (!p && b) backupOnly += 1
  else bothFail += 1
  rows.push({ task: id, primaryPass: p, backupPass: b })
}

const primaryPass = bothPass + primaryOnly
const backupPass = bothPass + backupOnly
const n = common.length
const primaryRate = n ? Number(((primaryPass / n) * 100).toFixed(1)) : 0
const backupRate = n ? Number(((backupPass / n) * 100).toFixed(1)) : 0
const deltaPp = Number((backupRate - primaryRate).toFixed(1))
const pValue = mcnemarExact(primaryOnly, backupOnly)

const result = {
  generatedAt: new Date().toISOString(),
  primary: { path: resolve(primaryPath), model: primary.model || null, passed: primaryPass, total: n, passRate: primaryRate },
  backup: { path: resolve(backupPath), model: backup.model || null, passed: backupPass, total: n, passRate: backupRate },
  deltaPp,
  contingency: { bothPass, primaryOnly, backupOnly, bothFail },
  mcnemarExactP: Number(pValue.toFixed(4)),
  tasks: rows,
}

mkdirSync(dirname(resolve(outPath)), { recursive: true })
writeFileSync(resolve(outPath), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
