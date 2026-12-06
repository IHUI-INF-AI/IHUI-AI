#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具面文档漂移自检（FC-A07）。
 *
 * 为什么要有它：README 的「当前基线」表写着 156 枚 / 50,063 tokens / 12-156，
 * 而代码现读已是 177 枚 / 59,761 tokens —— 文档比代码旧 21 枚工具、近 1 万 tokens。
 * 人读到的是旧数，就会按旧数做决策。这里把「现读读数」和「文档声明」逐项对齐，
 * 不一致就报出来；--fix 只改那几行表格数字，不改任何叙述文字。
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const argValue = (name) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const PYTHON =
  argValue('--python') ||
  (process.platform === 'win32'
    ? join(REPO, 'apps', 'ai-service', '.venv', 'Scripts', 'python.exe')
    : 'python3')
const README = argValue('--readme') || join(REPO, 'benchmarks', 'tool-use', 'README.md')
const BASELINE = argValue('--baseline') || join(REPO, 'benchmarks', 'tool-use', 'reports', 'tool-surface-baseline.json')
const FIX = args.includes('--fix')
const QUIET = args.includes('--quiet')

const n = (value) => Number(value).toLocaleString('en-US')
const pct = (value) => `${(value * 100).toFixed(1)}%`
const normalize = (line) => line.replace(/\s+/g, ' ').trim()

if (!existsSync(README)) {
  console.error(`[tool-doc-drift] README not found: ${README}`)
  process.exit(2)
}
if (!existsSync(BASELINE)) {
  console.error(`[tool-doc-drift] baseline not found: ${BASELINE}（先跑 audit_tool_surface.py）`)
  process.exit(2)
}

const tempDir = mkdtempSync(join(tmpdir(), 'tool-doc-drift-'))
const currentFile = join(tempDir, 'current.json')
try {
  const audit = spawnSync(
    PYTHON,
    [
      join(REPO, 'benchmarks', 'tool-use', 'audit_tool_surface.py'),
      '--json',
      currentFile,
      '--md',
      join(tempDir, 'current.md'),
      '--quiet',
    ],
    { cwd: REPO, encoding: 'utf8' },
  )
  if (audit.status !== 0 || !existsSync(currentFile)) {
    console.error('[tool-doc-drift] audit failed')
    console.error((audit.stderr || audit.stdout || '').slice(-1500))
    process.exit(2)
  }

  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
  const current = JSON.parse(readFileSync(currentFile, 'utf8'))
  let text = readFileSync(README, 'utf8')

  const rows = [
    {
      field: 'tool_count',
      label: '内置工具',
      render: (data) => `| 内置工具 | ${data.tool_count} |`,
      pattern: /^\|\s*内置工具\s*\|.*\|$/m,
    },
    {
      field: 'schema_tokens',
      label: '全量 schema tokens',
      render: (data) => `| 全量 schema tokens（cl100k_base） | ${n(data.schema_tokens)} |`,
      pattern: /^\|\s*全量 schema tokens（cl100k_base）\s*\|.*\|$/m,
    },
    {
      field: 'deferral_tokens',
      label: 'deferral 后 tokens',
      render: (data) => `| deferral 后 tokens | ${n(data.deferral_tokens)}（省 ${pct(data.deferral_saved_ratio)}） |`,
      pattern: /^\|\s*deferral 后 tokens\s*\|.*\|$/m,
    },
    {
      field: 'strict',
      label: 'strict 兼容',
      render: (data) =>
        `| strict 兼容（全 required + additionalProperties=false） | ${data.strict_compatible} / ${data.tool_count}（${pct(data.strict_ratio)}） |`,
      pattern: /^\|\s*strict 兼容（全 required \+ additionalProperties=false）\s*\|.*\|$/m,
    },
    {
      field: 'param_description_coverage',
      label: '参数说明覆盖率',
      render: (data) => `| 参数说明覆盖率 | ${pct(data.param_description_coverage)} |`,
      pattern: /^\|\s*参数说明覆盖率\s*\|.*\|$/m,
    },
    {
      field: 'output_schema',
      label: '带 outputSchema / 工具示例',
      render: (data) => `| 带 outputSchema / 工具示例 | ${data.tools_with_output_schema} / ${data.tools_with_examples} |`,
      pattern: /^\|\s*带 outputSchema \/ 工具示例\s*\|.*\|$/m,
    },
  ]

  const drifts = []
  for (const row of rows) {
    if (!row.pattern.test(text)) {
      drifts.push({ ...row, reason: 'README 里找不到这一行' })
      continue
    }
    const expected = row.render(current)
    const actual = text.match(row.pattern)[0].trim()
    if (normalize(actual) !== normalize(expected)) {
      drifts.push({ label: row.label, actual: normalize(actual), expected: normalize(expected), reason: '文档行与现读读数不一致' })
    }
  }

  const staleBaseline = []
  for (const key of [
    'tool_count',
    'schema_tokens',
    'strict_compatible',
    'tools_with_output_schema',
    'tools_with_examples',
    'truncated',
    'deferral_tokens',
  ]) {
    if (baseline[key] !== current[key]) {
      staleBaseline.push({ key, baseline: baseline[key], current: current[key] })
    }
  }

  if (!QUIET) {
    console.log(`[tool-doc-drift] 现读：${current.tool_count} 枚 / ${n(current.schema_tokens)} tokens / strict ${current.strict_compatible}`)
    for (const item of drifts) {
      console.log(`  ✗ ${item.label}: 文档=${item.actual ?? '缺失'} → 应为=${item.expected ?? '?'}`)
    }
    for (const item of staleBaseline) {
      console.log(`  ✗ 基线过期 ${item.key}: ${item.baseline} → ${item.current}`)
    }
  }

  if (FIX && drifts.length > 0) {
    for (const row of rows) {
      const expected = row.render(current)
      if (row.pattern.test(text)) {
        text = text.replace(row.pattern, expected)
      }
    }
    writeFileSync(README, text, 'utf8')
    if (!QUIET) console.log(`[tool-doc-drift] 已把 ${README} 的基线表改成现读读数`)
  }

  const remaining = FIX
    ? drifts.filter((item) => !item.expected || !normalize(text).includes(item.expected))
    : drifts
  if (remaining.length > 0 || (staleBaseline.length > 0 && !FIX)) {
    if (FIX && staleBaseline.length > 0 && !QUIET) {
      console.log('[tool-doc-drift] 基线仍比现读旧：确认无回归后重跑 audit 生成新基线')
    }
    process.exit(1)
  }
  if (!QUIET) console.log('[tool-doc-drift] 文档与现读一致')
  process.exit(0)
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
