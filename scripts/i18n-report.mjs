#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n-report：多语言翻译看板（只读）。
 *
 * 输出：各端每语种的覆盖情况、缺键/中文占位/源文变更数量、复用索引可复用与冲突统计。
 * 数据全部现读 packages/i18n/messages/** 与 scripts/data/i18n-sync-ledger.json.gz（若存在），不落第二份真相源。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { atomicWriteFileSync } from './lib/atomic-write.mjs'
import { TARGET_LANGS, ledgerTargetView, loadLedger } from './lib/i18n-source-ledger.mjs'
import { TARGET_DIRS, buildReuseIndex, loadAllMessages } from './lib/i18n-reuse-index.mjs'
import {
  VALID_TARGETS,
  applyReuseToPending,
  collectPending,
  hasTranslatableValue,
  loadTargetMessages,
} from './lib/i18n-sync-core.mjs'
import { collectLeafEntries } from './lib/i18n-tree.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function parseArgs(argv) {
  const out = {
    target: 'all',
    json: false,
    out: null,
    failOnPending: false,
    failOnLedgerGap: false,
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
      case '--json':
        out.json = true
        break
      case '--fail-on-pending':
        out.failOnPending = true
        break
      case '--fail-on-ledger-gap':
        out.failOnLedgerGap = true
        break
      case '--target': {
        const v = valueOf()
        if (v) out.target = v
        break
      }
      case '--out': {
        const v = valueOf()
        if (v) out.out = v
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

export function buildReport({ root = ROOT, target = 'all' } = {}) {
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
  let ledger = { version: 1, targets: {} }
  try {
    ledger = loadLedger(root)
  } catch {
    // 账本损坏时看板照常给语言包现状，并明确标记账本不可用
    ledger = { version: 1, targets: {}, invalid: true }
  }
  const reuseIndex = buildReuseIndex(loadAllMessages(root), { ledger })

  const rows = {}
  for (const t of targets) {
    let loaded
    try {
      loaded = loadTargetMessages(root, t)
    } catch (e) {
      rows[t] = { error: e?.message ?? String(e) }
      continue
    }
    const prevKeys = ledgerTargetView(ledger, t)
    const translatableKeys = collectLeafEntries(loaded.messages['zh-CN']).filter((e) =>
      hasTranslatableValue(e.value),
    )
    const ledgerMissing = translatableKeys.filter((e) => !(e.key in prevKeys)).length
    const pending = collectPending({ target: t, messages: loaded.messages, ledgerKeys: prevKeys })
    const reuse = applyReuseToPending(pending.items, reuseIndex)
    const baseKeys = pending.baseKeyCount
    const locales = {}
    for (const lang of TARGET_LANGS) {
      const presentMap = loaded.messages[lang]
      const presentCount = presentMap ? countStringLeaves(presentMap) : 0
      const missing =
        pending.stats.byLocale[lang] - countByType(pending.items, lang, ['untranslated', 'stale'])
      const untranslated = countByType(pending.items, lang, ['untranslated'])
      const stale = countByType(pending.items, lang, ['stale'])
      const translated = Math.max(0, baseKeys - missing - untranslated - stale)
      locales[lang] = {
        baseKeys,
        presentKeys: presentCount,
        missing,
        untranslated,
        stale,
        pendingTotal: pending.stats.byLocale[lang],
        translated,
        coverage: baseKeys ? Number((translated / baseKeys).toFixed(4)) : 1,
        reuseCandidate: Object.keys(reuse.reused[lang] ?? {}).length,
        reuseAvailableInIndex: reuseIndex.stats[lang]?.reusable ?? 0,
        reuseConflictSources: reuseIndex.stats[lang]?.conflictSources ?? 0,
      }
    }
    rows[t] = {
      messagesDir: loaded.dirRel,
      baseKeys,
      ledgerKeyCount: Object.keys(prevKeys).length,
      ledgerMissing,
      ledgerInvalid: Boolean(ledger.invalid),
      pendingTotal: pending.stats.total,
      byType: pending.stats.byType,
      reusedTotal: reuse.reusedCount,
      stillUnresolved: reuse.unresolved.length,
      locales,
    }
  }
  const totals = {
    targets: targets.length,
    baseKeys: Object.values(rows).reduce((s, r) => s + (r.baseKeys ?? 0), 0),
    pendingTotal: Object.values(rows).reduce((s, r) => s + (r.pendingTotal ?? 0), 0),
    reusedTotal: Object.values(rows).reduce((s, r) => s + (r.reusedTotal ?? 0), 0),
    ledgerMissing: Object.values(rows).reduce((s, r) => s + (r.ledgerMissing ?? 0), 0),
  }
  return {
    generatedAt: new Date().toISOString(),
    targets: rows,
    totals,
    reuseIndex: {
      byLocale: Object.fromEntries(
        TARGET_LANGS.map((l) => [
          l,
          { ...reuseIndex.stats[l], conflicts: Object.keys(reuseIndex.conflicts[l] ?? {}).length },
        ]),
      ),
    },
  }
}

function countStringLeaves(node) {
  let n = 0
  for (const v of Object.values(node ?? {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) n += countStringLeaves(v)
    else if (typeof v === 'string') n++
  }
  return n
}

function countByType(items, locale, types) {
  let n = 0
  for (const it of items) if (it.locale === locale && types.includes(it.type)) n++
  return n
}

function printTable(report) {
  console.log(
    `[i18n-report] ${report.generatedAt}  端数=${report.totals.targets}  基准键=${report.totals.baseKeys}  待处理=${report.totals.pendingTotal}  可直接复用=${report.totals.reusedTotal}`,
  )
  console.log('')
  console.log('端\t语种\t覆盖\t缺键\t中文占位\t源文变更\t可复用')
  for (const [t, row] of Object.entries(report.targets)) {
    if (row.error) {
      console.log(`${t}\t-\t错误: ${row.error}`)
      continue
    }
    for (const lang of TARGET_LANGS) {
      const l = row.locales[lang]
      console.log(
        `${t}\t${lang}\t${(l.coverage * 100).toFixed(2)}%\t${l.missing}\t${l.untranslated}\t${l.stale}\t${l.reuseCandidate}`,
      )
    }
    if (row.ledgerMissing > 0)
      console.log(
        `${t}\t账本覆盖\t缺 ${row.ledgerMissing} 个可翻译键（运行 node scripts/i18n-sync.mjs --target=${t} --baseline --apply）`,
      )
    if (row.ledgerInvalid)
      console.log(
        `${t}\t账本状态\t不可用（看板照常输出，请修复 scripts/data/i18n-sync-ledger.json.gz）`,
      )
  }
  console.log('')
  console.log(
    '复用索引（跨端全量，仅统计唯一译文；同源多译文冲突不复用；冲突数为全局口径，不分端）：',
  )
  for (const lang of TARGET_LANGS) {
    const s = report.reuseIndex.byLocale[lang]
    console.log(
      `  ${lang}: 可复用源文=${s.reusable}  冲突源文=${s.conflictSources}  占位符不一致跳过=${s.skippedPlaceholder}  未译占位跳过=${s.skippedUntranslated}`,
    )
  }
}

export async function main(argv = process.argv.slice(2)) {
  const { args, errors } = parseArgs(argv)
  if (args.help) {
    console.log(
      '用法: node scripts/i18n-report.mjs [--target=all|<端>] [--json] [--out=<file>] [--fail-on-pending] [--fail-on-ledger-gap] [--root=<目录>]',
    )
    return 0
  }
  if (errors.length) {
    for (const e of errors) console.error(`❌ [i18n-report] ${e}`)
    return 2
  }
  let report
  try {
    report = buildReport({ root: args.root, target: args.target })
  } catch (e) {
    console.error(`❌ [i18n-report] ${e?.message ?? e}`)
    return 2
  }
  if (args.out) {
    const outPath = path.isAbsolute(args.out) ? args.out : path.resolve(args.root, args.out)
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
    atomicWriteFileSync(outPath, JSON.stringify(report, null, 2) + '\n', { encoding: 'utf8' })
  }
  if (args.json) console.log(JSON.stringify(report, null, 2))
  else printTable(report)
  if (args.failOnPending && report.totals.pendingTotal > 0) return 1
  if (
    args.failOnLedgerGap &&
    (report.totals.ledgerMissing > 0 ||
      Object.values(report.targets).some((r) => r.ledgerInvalid || r.error))
  ) {
    console.error(
      `❌ [i18n-report] 源文账本未覆盖全部可翻译键（缺 ${report.totals.ledgerMissing} 个）或账本不可用，请先补齐账本`,
    )
    return 1
  }
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().then((code) => process.exit(code ?? 0))
}

export const __test__ = { parseArgs, countStringLeaves }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
