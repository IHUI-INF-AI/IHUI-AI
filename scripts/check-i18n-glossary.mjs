#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-i18n-glossary：界面术语一致性校验（只拦新增，存量走基线）。
 *
 * 唯一术语表来源 = scripts/brand-glossary.json 的 uiTerms（strict 条目）；
 * 复用 i18n-glossary 的同一判据与 i18n-tree 的叶子扫描，不复制第二套匹配逻辑。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { atomicWriteFileSync } from './lib/atomic-write.mjs'
import { collectLeafEntries } from './lib/i18n-tree.mjs'
import { ALL_LOCALES, TARGET_LANGS } from './lib/i18n-source-ledger.mjs'
import { TARGET_DIRS } from './lib/i18n-reuse-index.mjs'
import { VALID_TARGETS, loadTargetMessages } from './lib/i18n-sync-core.mjs'
import { GLOSSARY_REL, glossaryViolationsForValue, loadGlossary } from './lib/i18n-glossary.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE_REL = 'scripts/data/i18n-glossary-baseline.json'

function parseArgs(argv) {
  const out = {
    target: 'all',
    updateBaseline: false,
    baseline: null,
    json: false,
    root: ROOT,
    help: false,
  }
  const errors = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const eq = arg.indexOf('=')
    const flag = arg.startsWith('--') ? (eq >= 0 ? arg.slice(0, eq) : arg) : arg
    const inline = arg.startsWith('--') && eq >= 0 ? arg.slice(eq + 1) : undefined
    const valueOf = () => {
      if (inline !== undefined && inline !== '') return inline
      const next = argv[i + 1]
      if (next === undefined || next === '' || next.startsWith('-')) {
        errors.push(`${flag} 缺值`)
        return null
      }
      i++
      return next
    }
    switch (flag) {
      case '--help':
      case '-h':
        out.help = true
        break
      case '--update-baseline':
        out.updateBaseline = true
        break
      case '--json':
        out.json = true
        break
      case '--target': {
        const v = valueOf()
        if (v) out.target = v
        break
      }
      case '--baseline': {
        const v = valueOf()
        if (v) out.baseline = v
        break
      }
      case '--root': {
        const v = valueOf()
        if (v) out.root = path.resolve(v)
        break
      }
      default:
        errors.push(`未识别参数 ${arg}`)
    }
  }
  return { args: out, errors }
}

/**
 * 扫描指定端术语违规。
 * @returns {{errors: Array<{id:string,target:string,locale:string,key:string,term:string,expected:string[],actual:unknown}>, scanned:number, glossaryLoaded:boolean}}
 */
export function collectGlossaryErrors({ root = ROOT, target = 'all', glossary } = {}) {
  const g = glossary === undefined ? loadGlossary(root) : glossary
  if (!g) {
    return { errors: [], scanned: 0, glossaryLoaded: false }
  }
  let targets
  if (target === 'all') {
    targets = VALID_TARGETS.filter((t) => fs.existsSync(path.join(root, TARGET_DIRS[t])))
  } else {
    if (!VALID_TARGETS.includes(target)) {
      throw new Error(
        `未知 --target=${JSON.stringify(target)}，可用：${VALID_TARGETS.join(' / ')} / all`,
      )
    }
    targets = [target]
  }
  const errors = []
  let scanned = 0
  for (const t of targets) {
    const { messages } = loadTargetMessages(root, t)
    const baseEntries = collectLeafEntries(messages[ALL_LOCALES[0]] ?? {})
    const baseMap = new Map(baseEntries.map((e) => [e.key, e.value]))
    for (const locale of TARGET_LANGS) {
      const obj = messages[locale]
      if (!obj || typeof obj !== 'object') continue
      for (const { key, value } of collectLeafEntries(obj)) {
        if (!baseMap.has(key)) continue
        scanned++
        const violations = glossaryViolationsForValue(g, locale, baseMap.get(key), value)
        for (const v of violations) {
          const pathSuffix = v.path && v.path !== v.term ? `:${v.path}` : ''
          errors.push({
            id: `${t}/${locale}/${key}${pathSuffix}:${v.term}`,
            target: t,
            locale,
            key,
            term: v.term,
            expected: v.expected,
            actual: value,
          })
        }
      }
    }
  }
  errors.sort((a, b) => a.id.localeCompare(b.id))
  return { errors, scanned, glossaryLoaded: true }
}

function baselinePath(root, custom) {
  if (!custom) return path.join(root, BASELINE_REL)
  return path.isAbsolute(custom) ? custom : path.resolve(root, custom)
}

function readBaseline(file) {
  if (!fs.existsSync(file)) return null
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!raw || raw.version !== 1 || !Array.isArray(raw.entries)) {
    throw new Error(`术语基线结构不合法：${file}（需要 version=1 与 entries 数组）`)
  }
  return { ...raw, entrySet: new Set(raw.entries) }
}

export async function main(argv = process.argv.slice(2)) {
  const { args, errors } = parseArgs(argv)
  if (args.help) {
    console.log(
      '用法: node scripts/check-i18n-glossary.mjs [--target=all|<端>] [--update-baseline] [--baseline=<file>] [--json] [--root=<目录>]',
    )
    return 0
  }
  if (errors.length) {
    for (const e of errors) console.error(`❌ [i18n-glossary] ${e}`)
    return 2
  }
  let result
  try {
    result = collectGlossaryErrors({ root: args.root, target: args.target })
  } catch (e) {
    console.error(`❌ [i18n-glossary] ${e?.message ?? e}`)
    return 2
  }
  if (!result.glossaryLoaded) {
    console.error(`❌ [i18n-glossary] 术语表不存在或不可读：${GLOSSARY_REL}（未判定，不记绿）`)
    return 2
  }
  const file = baselinePath(args.root, args.baseline)
  if (args.updateBaseline) {
    const payload = {
      version: 1,
      generatedAt: new Date().toISOString(),
      glossary: GLOSSARY_REL,
      count: result.errors.length,
      entries: result.errors.map((e) => e.id),
    }
    fs.mkdirSync(path.dirname(file), { recursive: true })
    atomicWriteFileSync(file, JSON.stringify(payload, null, 2) + '\n', { encoding: 'utf8' })
    if (args.json)
      console.log(JSON.stringify({ updated: true, baseline: file, count: payload.count }))
    else
      console.log(
        `[i18n-glossary] 基线已更新：${path.relative(args.root, file)}，存量违规 ${payload.count} 条（扫描 ${result.scanned} 条译文）`,
      )
    return 0
  }
  let baseline
  try {
    baseline = readBaseline(file)
  } catch (e) {
    console.error(`❌ [i18n-glossary] ${e?.message ?? e}`)
    return 2
  }
  if (!baseline) {
    console.error(
      `❌ [i18n-glossary] 基线不存在或不可读：${path.relative(args.root, file)}；请先运行 --update-baseline 生成并评审存量清单（未判定，不记绿）`,
    )
    return 2
  }
  const currentIds = new Set(result.errors.map((e) => e.id))
  const newErrors = result.errors.filter((e) => !baseline.entrySet.has(e.id))
  const fixedCount = [...baseline.entrySet].filter((id) => !currentIds.has(id)).length
  const out = {
    baselineCount: baseline.entrySet.size,
    currentCount: result.errors.length,
    scanned: result.scanned,
    newCount: newErrors.length,
    fixedCount,
    newErrors: newErrors.slice(0, 50),
  }
  if (args.json) console.log(JSON.stringify(out, null, 2))
  else if (newErrors.length > 0) {
    console.error(
      `❌ [i18n-glossary] 新增 ${newErrors.length} 条术语不一致（基线 ${baseline.entrySet.size} 条，存量已减少 ${fixedCount} 条）：`,
    )
    for (const e of newErrors.slice(0, 20)) {
      console.error(`   · ${e.id}（期望：${e.expected.join(' / ')}）`)
    }
    if (newErrors.length > 20) console.error(`   … 其余 ${newErrors.length - 20} 条见 --json`)
  } else {
    console.log(
      `✅ [i18n-glossary] 通过：扫描 ${result.scanned} 条，存量 ${result.errors.length}/${baseline.entrySet.size} 条（本次无新增${fixedCount ? `，可更新基线减少 ${fixedCount} 条` : ''}）`,
    )
  }
  return newErrors.length > 0 ? 1 : 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().then((code) => process.exit(code ?? 0))
}

export const __test__ = { parseArgs, baselinePath, collectGlossaryErrors }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
