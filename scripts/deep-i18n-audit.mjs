#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * i18n 深度审计（正式门禁只读聚合器）。
 *
 * 立因（2026-12-26 边界清零）：
 *   本脚本旧版维护了一套独立的启发式规则（大陆用词表、OpenCC 字形、英文术语对照、
 *   长度/助词猜测），与正式门禁重复且会产生大量误报（实测 2084 条，同期正式门禁全绿）。
 *   按项目「同类判据全仓一份」铁律，这里不再复制任何判据，只聚合七端五语的正式门禁，
 *   任何检查失败都原样归到对应正式脚本名下，避免二次解释与误报。
 *
 * 聚合的正式门禁（全部只读）：
 *   - verify-i18n.mjs                         词包解析与五语校验
 *   - check-i18n-icu-syntax.mjs --json        ICU 语法
 *   - check-i18n-glossary.mjs --json          术语一致性
 *   - check-i18n-parity.mjs                   全端五语 parity
 *   - i18n-report.mjs --fail-on-pending       待译看板
 *   - scan-i18n-zh-residue.mjs                七端 ja / ko / zh-TW 中文残留
 *   - check-i18n-broken-en.mjs                web / extension / shared 破碎英文
 *
 * 用法：
 *   node scripts/deep-i18n-audit.mjs           # 全量审校，任一正式门禁失败则 exit 1
 *   node scripts/deep-i18n-audit.mjs --quiet   # 仅输出汇总，不逐项打印
 *   node scripts/deep-i18n-audit.mjs --report  # 同时写出 JSON 报告到 .ihui-agent/goal-runtime/
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { VALID_TARGETS } from './lib/i18n-sync-core.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPTS_DIR = path.join(ROOT, 'scripts')
const REPORT_REL = '.ihui-agent/goal-runtime/deep-i18n-audit-report.json'
const RESIDUE_LOCALES = ['ja', 'ko', 'zh-TW']
const BROKEN_EN_TARGETS = ['web', 'extension', 'shared']

/**
 * 生成正式门禁聚合清单（单一来源：目标端读自 i18n-sync-core 的 VALID_TARGETS）。
 * @returns {Array<{id:string,label:string,script:string,args:string[]}>}
 */
export function buildChecks() {
  const checks = [
    { id: 'verify-i18n', label: '词包解析与五语校验', script: 'verify-i18n.mjs', args: [] },
    { id: 'icu-syntax', label: 'ICU 语法', script: 'check-i18n-icu-syntax.mjs', args: ['--json'] },
    { id: 'glossary', label: '术语一致性', script: 'check-i18n-glossary.mjs', args: ['--json'] },
    { id: 'parity', label: '全端五语 parity', script: 'check-i18n-parity.mjs', args: [] },
    {
      id: 'pending',
      label: '待译看板（阻断模式）',
      script: 'i18n-report.mjs',
      args: ['--target=all', '--json', '--fail-on-pending'],
    },
  ]

  for (const target of VALID_TARGETS) {
    for (const locale of RESIDUE_LOCALES) {
      checks.push({
        id: `residue-${locale}-${target}`,
        label: `${locale} 中文残留（${target}）`,
        script: 'scan-i18n-zh-residue.mjs',
        args: [locale, `--target=${target}`],
      })
    }
  }

  for (const target of BROKEN_EN_TARGETS) {
    checks.push({
      id: `broken-en-${target}`,
      label: `破碎英文（${target}）`,
      script: 'check-i18n-broken-en.mjs',
      args: [`--target=${target}`],
    })
  }

  return checks
}

function outputTail(text, max = 4000) {
  const normalized = String(text || '').trim()
  if (normalized.length <= max) return normalized
  return `…${normalized.slice(-max)}`
}

function runCheck(check) {
  const scriptPath = path.join(SCRIPTS_DIR, check.script)
  if (!fs.existsSync(scriptPath)) {
    return {
      ...check,
      ok: false,
      exitCode: 2,
      durationMs: 0,
      output: `官方门禁脚本不存在：${check.script}`,
    }
  }

  const startedAt = Date.now()
  const result = spawnSync(process.execPath, [scriptPath, ...check.args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 180_000,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  })
  const durationMs = Date.now() - startedAt
  const combined = [result.stdout, result.stderr].filter(Boolean).join('\n')
  const output = result.error ? `${result.error.message}\n${combined}` : combined

  return {
    ...check,
    ok: result.status === 0 && !result.error,
    exitCode: result.status ?? 2,
    durationMs,
    output: outputTail(output),
  }
}

export function buildReport(results) {
  const failures = results.filter((item) => !item.ok)
  const checks = results.map(({ output: _output, ...rest }) => rest)
  return {
    schemaVersion: 2,
    mode: 'official-gates',
    generatedAt: new Date().toISOString(),
    totalChecks: results.length,
    totalIssues: failures.length,
    scannedTargets: VALID_TARGETS,
    byRule: Object.fromEntries(failures.map((item) => [`official:${item.id}`, 1])),
    issues: failures.map((item) => ({
      rule: `official:${item.id}`,
      lang: '-',
      key: item.label,
      current: item.output,
      en: '',
      reason: `正式门禁 ${item.script} ${item.args.join(' ')} 未通过（退出码 ${item.exitCode}）`,
    })),
    checks,
  }
}

function writeReport(report) {
  const reportPath = path.join(ROOT, REPORT_REL)
  fs.mkdirSync(path.dirname(reportPath), { recursive: true })
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8')
  console.log(`报告已写出：${reportPath}`)
}

export function main(argv = process.argv.slice(2)) {
  const args = new Set(argv)
  const quiet = args.has('--quiet')
  const reportEnabled = args.has('--report')

  const checks = buildChecks()
  console.log(`[deep-i18n-audit] 正式门禁聚合审计（${checks.length} 项检查，只读）`)

  const results = []
  for (const check of checks) {
    const result = runCheck(check)
    results.push(result)
    if (!quiet) {
      console.log(`${result.ok ? '✅' : '❌'} ${result.label}（${result.durationMs}ms）`)
      if (!result.ok && result.output) {
        console.log(
          result.output
            .split(/\r?\n/)
            .map((line) => `   ${line}`)
            .join('\n'),
        )
      }
    }
  }

  const report = buildReport(results)
  if (reportEnabled) writeReport(report)

  if (report.totalIssues > 0) {
    console.error(`[deep-i18n-audit] ❌ ${report.totalIssues}/${report.totalChecks} 项正式门禁未通过`)
    for (const item of results.filter((entry) => !entry.ok)) {
      console.error(`  - ${item.label}：node scripts/${item.script} ${item.args.join(' ')}`.trimEnd())
    }
    process.exitCode = 1
    return report
  }

  console.log(`[deep-i18n-audit] ✅ 全部 ${report.totalChecks} 项正式门禁通过 — 0 个问题`)
  process.exitCode = 0
  return report
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  try {
    main()
  } catch (error) {
    console.error(`❌ ${error?.message ?? error}\n${error?.stack ?? ''}`)
    process.exit(2)
  }
}

export const __test__ = { buildChecks, buildReport }