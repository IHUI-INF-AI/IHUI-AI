#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * master-eval-summary.mjs — 总管 100 条评测结果汇总（2026-12-30 立，效能面板数据读法）。
 *
 * 现状：只读 `benchmarks/tool-use/reports/` 下文件名含 `master` 的 `*-summary.json`，
 * 按文件修改时间倒序，给出最新一条（通过率、平均耗时、基础设施报错、幻觉完成数等）与最近若干条历史。
 * 「总管效能面板」和「评测定时自动回归」将来都从这一份读法取数，不另写第二套解析。
 * ⚠️ 尚未接 Web/手机端面板，也尚未挂到任何定时调度（未接不写成已接）。
 *
 * 用法：
 *   node scripts/master-eval-summary.mjs               # 人读摘要
 *   node scripts/master-eval-summary.mjs --json        # 机读 JSON（面板/脚本用）
 *   node scripts/master-eval-summary.mjs --limit 5     # 历史条数（默认 10）
 *   node scripts/master-eval-summary.mjs --reports-dir <dir>
 * 退出码：0 有数据 / 2 找不到任何评测总结（不报绿）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DEFAULT_REPORTS_DIR = path.join(ROOT, 'benchmarks', 'tool-use', 'reports')

function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  return null
}

/** 单份 summary JSON → 归一化卡片；缺 total/passed 的旧件不算评测总结。 */
export function normalizeMasterEvalSummary(raw, file, mtimeMs) {
  if (!raw || typeof raw !== 'object') return null
  const total = toNumber(raw.total)
  const passed = toNumber(raw.passed)
  if (total === null || passed === null) return null
  const passRate =
    typeof raw.pass_rate === 'number' && Number.isFinite(raw.pass_rate)
      ? raw.pass_rate
      : total > 0
        ? passed / total
        : null
  return {
    runId: typeof raw.run_id === 'string' ? raw.run_id : null,
    file,
    endedAt: mtimeMs ? new Date(mtimeMs).toISOString() : null,
    total,
    passed,
    passRate,
    infraErrors: toNumber(raw.infra_errors),
    avgDurationMs: toNumber(raw.avg_duration_ms),
    hallucinatedCompletions: toNumber(raw.hallucinated_completions),
    machineFallbackRuns: toNumber(raw.machine_fallback_runs),
    model: typeof raw.model === 'string' ? raw.model : null,
  }
}

/**
 * 读目录并挑出总管评测总结（文件名同时含 master 与 summary，扩展名 .json），按修改时间倒序。
 * 目录不存在或没有合法件时返回空数组，由调用方向外报「未判定」。
 */
export function pickMasterEvalSummaries(reportsDir = DEFAULT_REPORTS_DIR) {
  let names
  try {
    names = fs.readdirSync(reportsDir)
  } catch {
    return []
  }
  const out = []
  for (const name of names) {
    if (!/\.json$/i.test(name) || !/summary/i.test(name) || !/master/i.test(name)) continue
    const full = path.join(reportsDir, name)
    let raw
    let stat
    try {
      stat = fs.statSync(full)
      if (!stat.isFile()) continue
      raw = JSON.parse(fs.readFileSync(full, 'utf8'))
    } catch {
      continue
    }
    const item = normalizeMasterEvalSummary(raw, name, stat.mtimeMs)
    if (item) out.push({ ...item, mtimeMs: stat.mtimeMs })
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs)
  return out.map(({ mtimeMs: _mtimeMs, ...rest }) => rest)
}

export function summarizeMasterEvals(reportsDir = DEFAULT_REPORTS_DIR, { limit = 10 } = {}) {
  const all = pickMasterEvalSummaries(reportsDir)
  return {
    sourceDir: reportsDir,
    candidateCount: all.length,
    latest: all[0] ?? null,
    history: all.slice(0, Math.max(1, limit)),
  }
}

function formatHuman(summary) {
  const l = summary.latest
  if (!l) return '（没有找到任何总管评测总结：未判定，不报绿）'
  const pct = l.passRate === null ? 'n/a' : `${(l.passRate * 100).toFixed(1)}%`
  const sec = l.avgDurationMs === null ? 'n/a' : `${(l.avgDurationMs / 1000).toFixed(1)}s`
  return [
    `最新：${l.file}`,
    `  通过 ${l.passed}/${l.total}（${pct}） | 平均耗时 ${sec} | 基础设施报错 ${l.infraErrors ?? 'n/a'} | 幻觉完成 ${l.hallucinatedCompletions ?? 'n/a'} | 机器兜底 ${l.machineFallbackRuns ?? 'n/a'}`,
    `  模型：${l.model ?? 'n/a'}`,
    `  时间：${l.endedAt ?? 'n/a'}`,
    `历史：共 ${summary.candidateCount} 份总结`,
  ].join('\n')
}

function main(argv) {
  const limitArg = argv.indexOf('--limit')
  const limit = limitArg >= 0 ? Number(argv[limitArg + 1]) || 10 : 10
  const dirArg = argv.indexOf('--reports-dir')
  const dir = dirArg >= 0 ? argv[dirArg + 1] : DEFAULT_REPORTS_DIR
  const summary = summarizeMasterEvals(dir, { limit })
  if (argv.includes('--json')) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
  } else {
    console.log(formatHuman(summary))
  }
  process.exit(summary.latest ? 0 : 2)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2))
}
