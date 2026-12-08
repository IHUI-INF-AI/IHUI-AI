// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 把多组并行 benchmark 报告合并成一份完整报告；只合并不重算通过判定。
// 用法：node benchmarks/brain/merge_reports.mjs --out <out.json> <part1.json> <part2.json> ...
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const args = process.argv.slice(2)
const outIdx = args.indexOf('--out')
const outPath = outIdx >= 0 ? resolve(args[outIdx + 1]) : null
const inputs = args.filter((arg, index) => index !== outIdx && index !== outIdx + 1)

if (!outPath || inputs.length === 0) {
  console.error('用法：node merge_reports.mjs --out <out.json> <part1.json> ...')
  process.exit(2)
}

function percentile(values, p) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx]
}

function classifyFailure(trial, taskId) {
  const verifyText = trial.verifyOutput || ''
  const envPrecondition = /Python 大版本不符|需要 3\.12|不是 git 仓库|command not found|ENOENT/i.test(verifyText)
  // verify 已经跑出断言/异常 = 任务确实被作答了，属于能力失败；
  // 只有 verify 根本没跑（空输出）或网络/429/超时才单列 infra。
  const networkInfra = /fetch failed|网络异常|ECONN|ETIMEDOUT|429|rate limit|doom-loop|超时|timed out/i.test(verifyText)
  const hasVerifyOutput = verifyText.trim().length > 0
  const infra = envPrecondition || networkInfra || (!hasVerifyOutput && (trial.agentExit !== 0 || trial.stopReason === 'error'))
  return {
    task: taskId,
    class: infra ? 'infra' : 'capability',
    reason: envPrecondition ? 'environment-precondition' : infra ? 'agent-failure' : 'verify-failed',
    agentExit: trial.agentExit,
    stopReason: trial.stopReason,
    durationMs: trial.durationMs,
    verifyOutput: verifyText.split('\n').slice(0, 4).join('\n'),
  }
}

const byTask = new Map()
const sourceReports = []
for (const input of inputs) {
  const report = JSON.parse(readFileSync(resolve(input), 'utf8'))
  sourceReports.push({ path: resolve(input), total: report.total, passed: report.passed })
  for (const task of report.results) {
    if (byTask.has(task.id)) {
      console.error(`任务重复：${task.id} 同时出现在多份报告，拒绝合并`)
      process.exit(1)
    }
    byTask.set(task.id, task)
  }
}

const results = [...byTask.values()].sort((a, b) => a.id.localeCompare(b.id))
const trials = results.flatMap((task) => task.trials.map((trial) => ({ ...trial, task: task.id })))
const passed = trials.filter((trial) => trial.verifyPass).length
const failed = trials.filter((trial) => !trial.verifyPass)
const durations = trials.map((trial) => trial.durationMs).filter((n) => typeof n === 'number')
const iterations = trials.map((trial) => trial.iterations).filter((n) => typeof n === 'number')
const promptTokens = trials.map((trial) => trial.promptTokens).filter((n) => typeof n === 'number')
const stopReasons = {}
for (const trial of trials) stopReasons[trial.stopReason || 'unknown'] = (stopReasons[trial.stopReason || 'unknown'] || 0) + 1

const failures = failed.map((trial) => classifyFailure(trial, trial.task))
const merged = {
  date: new Date().toISOString(),
  model: process.env.BENCH_MODEL || null,
  home: process.env.BENCH_HOME || null,
  sourceReports,
  total: results.length,
  trialTotal: trials.length,
  trialPassed: passed,
  passed,
  passRate: trials.length ? Number(((passed / trials.length) * 100).toFixed(1)) : 0,
  avgIterations: iterations.length ? Number((iterations.reduce((a, b) => a + b, 0) / iterations.length).toFixed(2)) : null,
  avgPromptTokens: promptTokens.length ? Math.round(promptTokens.reduce((a, b) => a + b, 0) / promptTokens.length) : null,
  p50WallMs: percentile(durations, 50),
  p95WallMs: percentile(durations, 95),
  infraFails: failures.filter((f) => f.class === 'infra').length,
  capabilityFails: failures.filter((f) => f.class === 'capability').length,
  stopReasons,
  failures,
  results,
}

mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, JSON.stringify(merged, null, 2))
console.log(JSON.stringify({
  out: outPath,
  total: merged.total,
  trialTotal: merged.trialTotal,
  passed: merged.passed,
  passRate: merged.passRate,
  avgIterations: merged.avgIterations,
  avgPromptTokens: merged.avgPromptTokens,
  p50WallMs: merged.p50WallMs,
  p95WallMs: merged.p95WallMs,
  infraFails: merged.infraFails,
  capabilityFails: merged.capabilityFails,
}, null, 2))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
