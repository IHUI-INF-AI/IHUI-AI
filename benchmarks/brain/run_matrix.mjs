// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// W1-2 脑力榜：同一批任务、同一套 CLI/工具面，串行跑多个模型档位。
// 前置：benchmarks/brain/openai_shim.mjs 已在本机 127.0.0.1:8812 运行，
// 且 BENCH_HOME 指向一个隔离的 HOME（内含 .ihui/settings.json 指向 shim）。
// 用法：node benchmarks/brain/run_matrix.mjs
// 环境：BENCH_MODELS=a,b,c；BENCH_TASKS=id1,id2（可选，默认全部发现到的任务）
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..', '..')
const reportsDir = join(here, 'reports')
mkdirSync(reportsDir, { recursive: true })

const models = (process.env.BENCH_MODELS || 'agnes/agnes-3.0-flash,nvidia/minimaxai/minimax-m3.1-flash,@cf/meta/llama-4-scout-17b-16e-instruct')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const tasks = (process.env.BENCH_TASKS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const dateTag = new Date().toISOString().slice(0, 10)
const startedAt = new Date().toISOString()
const modelResults = []

function percentile(values, p) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx]
}

function classifyFailure(trial, taskId) {
  const verifyText = trial.verifyOutput || ''
  // 环境前置不满足（如测试要求 Python 3.12，本机只有 3.13）不是模型能力问题，
  // 与历史口径一致，单列 infra，不能把环境缺口算进脑力分。
  const envPrecondition =
    /Python 大版本不符|需要 3\.12|不是 git 仓库|command not found|ENOENT/i.test(verifyText)
  // verify 有断言/异常输出 = 任务被作答但结果错，归能力失败；
  // 只有 verify 没跑（空输出）或网络/429/超时才归 infra。
  const networkInfra = /fetch failed|网络异常|ECONN|ETIMEDOUT|429|rate limit|doom-loop|超时|timed out/i.test(verifyText)
  const hasVerifyOutput = verifyText.trim().length > 0
  const infra = envPrecondition || networkInfra || (!hasVerifyOutput && (trial.agentExit !== 0 || trial.stopReason === 'error'))
  return {
    task: taskId,
    class: infra ? 'infra' : 'capability',
    reason: envPrecondition ? 'environment-precondition' : networkInfra ? 'network' : infra ? 'agent-failure' : 'verify-failed',
    agentExit: trial.agentExit,
    stopReason: trial.stopReason,
    durationMs: trial.durationMs,
    verifyOutput: verifyText.split('\n').slice(0, 4).join('\n'),
  }
}

const baseHome = process.env.BENCH_BASE_HOME || join(here, 'home')

for (const model of models) {
  // 每个模型独立 HOME：settings.json 的 defaultModel 与 BENCH_MODEL 同时锁定，
  // 避免串行批量时 CLI 仍读基础 HOME 的 defaultModel（实测会静默跑成 Agnes）。
  const slug = model.replace(/[^a-zA-Z0-9._-]+/g, '_')
  const modelHome = join(here, `home-${slug}`)
  if (existsSync(baseHome)) {
    mkdirSync(modelHome, { recursive: true })
    cpSync(baseHome, modelHome, { recursive: true, force: true })
  }
  const settingsPath = join(modelHome, '.ihui', 'settings.json')
  mkdirSync(join(modelHome, '.ihui'), { recursive: true })
  let settings = {}
  if (existsSync(settingsPath)) {
    try {
      settings = JSON.parse(readFileSync(settingsPath, 'utf8'))
    } catch {
      settings = {}
    }
  }
  settings.defaultModel = model
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2))

  const env = {
    ...process.env,
    BENCH_MODEL: model,
    BENCH_HOME: modelHome,
    BENCH_REPORT: join(reportsDir, `raw-${slug}.json`),
    BENCH_CHECKPOINT: join(reportsDir, `checkpoint-${slug}.json`),
    BENCH_SKIP_LOGIN: '1',
    BENCH_TRIALS: '1',
    BENCH_TIMEOUT_MS: process.env.BENCH_TIMEOUT_MS || '300000',
    BENCH_GAP_MS: process.env.BENCH_GAP_MS || '1500',
  }
  // 任务验收器明确要求 Python 3.12（本机 PATH 默认 3.13）。把 3.12 放到最前，
  // 否则 08/09/10/11/23/25 六条会因“大版本不符”误判成模型能力失败。
  const py312 = 'C:\\Users\\Administrator\\AppData\\Local\\Programs\\Python\\Python312'
  if (existsSync(join(py312, 'python.exe'))) env.PATH = `${py312};${process.env.PATH || ''}`
  const args = ['benchmarks/run.mjs']
  if (tasks.length) args.push('--task', tasks.join(','))
  const runStarted = Date.now()
  console.log(`\n===== [brain] ${model} 开始 =====`)
  const run = spawnSync(process.execPath, args, {
    cwd: repoRoot,
    env,
    stdio: 'inherit',
    windowsHide: true,
    timeout: Number(process.env.BENCH_MATRIX_MODEL_TIMEOUT_MS || 6 * 3600 * 1000),
  })
  const wallMs = Date.now() - runStarted
  const reportPath = env.BENCH_REPORT
  if (!existsSync(reportPath)) {
    console.error(`[brain] ${model} 没有产出报告（退出码 ${run.status}）`)
    modelResults.push({ model, error: `no report, status=${run.status}`, wallMs })
    continue
  }
  const report = JSON.parse(readFileSync(reportPath, 'utf8'))
  const trials = report.results.flatMap((task) => task.trials.map((trial) => ({ ...trial, task: task.id })))
  const passed = trials.filter((trial) => trial.verifyPass).length
  const failed = trials.filter((trial) => !trial.verifyPass)
  const durations = trials.map((trial) => trial.durationMs).filter((n) => typeof n === 'number')
  const iterations = trials.map((trial) => trial.iterations).filter((n) => typeof n === 'number')
  const promptTokens = trials.map((trial) => trial.promptTokens).filter((n) => typeof n === 'number')
  const failures = failed.map((trial) => classifyFailure(trial, trial.task))
  const stopReasons = {}
  for (const trial of trials) stopReasons[trial.stopReason || 'unknown'] = (stopReasons[trial.stopReason || 'unknown'] || 0) + 1
  const result = {
    model,
    wallMs,
    total: trials.length,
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
    tasks: report.results.map((task) => ({ id: task.id, passCount: task.passCount, failCount: task.failCount })),
  }
  modelResults.push(result)
  console.log(`[brain] ${model} 完成：${passed}/${trials.length} (${result.passRate}%)`)
}

const summary = {
  date: dateTag,
  startedAt,
  finishedAt: new Date().toISOString(),
  models,
  taskFilter: tasks.length ? tasks : 'all',
  results: modelResults,
}
const jsonPath = join(reportsDir, `brain-${dateTag.replace(/-/g, '')}.json`)
writeFileSync(jsonPath, JSON.stringify(summary, null, 2))

const lines = [
  `# 脑力榜 ${dateTag}`,
  '',
  `任务范围：${tasks.length ? tasks.join(', ') : '全部编码任务'}；每档 1 trial；串行执行。`,
  '',
  '| 模型 | 通过率 | 通过/总数 | 平均迭代 | 平均 prompt tokens | P50 墙钟 | P95 墙钟 | infra 失败 | 能力失败 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
]
for (const result of modelResults) {
  if (result.error) {
    lines.push(`| ${result.model} | 未产出 | - | - | - | - | - | - | - |`)
    continue
  }
  lines.push(
    `| ${result.model} | ${result.passRate}% | ${result.passed}/${result.total} | ${result.avgIterations ?? '-'} | ${result.avgPromptTokens ?? '-'} | ${result.p50WallMs ?? '-'}ms | ${result.p95WallMs ?? '-'}ms | ${result.infraFails} | ${result.capabilityFails} |`,
  )
}
lines.push('', '## 失败明细', '')
for (const result of modelResults) {
  if (result.error) continue
  const failed = result.failures || []
  if (!failed.length) {
    lines.push(`- ${result.model}：无失败`)
    continue
  }
  for (const failure of failed) {
    lines.push(`- ${result.model} · ${failure.task} · ${failure.class} · exit=${failure.agentExit} · ${failure.stopReason || 'unknown'}`)
    if (failure.verifyOutput) lines.push(`  - ${failure.verifyOutput.replace(/\n/g, ' / ')}`)
  }
}
lines.push('', `原始逐档报告：${reportsDir}`)
const mdPath = join(reportsDir, `brain-${dateTag.replace(/-/g, '')}.md`)
writeFileSync(mdPath, lines.join('\n'))
console.log(`\n[brain] 汇总：${jsonPath}`)
console.log(`[brain] 可读版：${mdPath}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
