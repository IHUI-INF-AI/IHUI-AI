#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 提交丢失存量巡检腿（2026-12-06 立）。
//
// 为什么有这条腿：门 30a（check-commit-loss-guard.mjs）判的是**仓库级存量**——
// reflog 里的 reset 记录、悬空 commit、lost-commit tag 指向的未清偿路径。这份存量与本笔
// 提交改了什么零关系，却要每笔重付实测 221.9s（detectUnreachable 136s + path-coverage 45s
// + derive 40s），而门链 600s 看门狗先杀 ⇒ 每笔提交白付 600s，且 mode=warn 从不阻断。
// 2026-12-06 起 30a 的 stagedTriggers 收窄到「能改变这份存量」的面（门体/注册表/判据库/
// 门链数据/钩子），存量巡检搬到本腿：每 30 分钟全量跑一次，结论落盘可查。
//
// 判据零复算：本器不重写任何一条判定，只调 30a 自己的出口 ——
//   node scripts/check-commit-loss-guard.mjs --blocking --filter-stash
// 30a 的 exit 码原样保留在报告里（0 绿 / 1 红 / 2 未判定），但**本器一律 exit 0**：
// 计划任务的红不该靠任务失败来表达，它该靠报告里的字段。真正要人看的红由
// dangling-commit-autotag 的保活动作和 30a 在提交口（触及受保护面时）继续承担。
//
// 用法：
//   node scripts/commit-loss-patrol.mjs            # 跑一轮并落报告
//   node scripts/commit-loss-patrol.mjs --json     # 末行附机读 JSON
//
// 报告：.ihui-agent/state/commit-loss-patrol.json（每轮覆盖，保留 lastRun/结论/耗时/明细摘要）
// 日志：.ihui-agent/state/commit-loss-patrol.log（追加，2MB 轮转）

import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const STATE = join(ROOT, '.ihui-agent', 'state')
const REPORT = join(STATE, 'commit-loss-patrol.json')
const LOG = join(STATE, 'commit-loss-patrol.log')
const GATE = join(ROOT, 'scripts', 'check-commit-loss-guard.mjs')

function appendLog(text) {
  try {
    mkdirSync(STATE, { recursive: true })
    try {
      if (existsSync(LOG) && statSync(LOG).size > 2 * 1024 * 1024) renameSync(LOG, `${LOG}.1`)
    } catch {
      /* 轮转失败不影响本次落盘 */
    }
    appendFileSync(LOG, `[${new Date().toISOString()}] ${text}\n`, 'utf8')
  } catch {
    /* 日志写不进去不能影响巡检本身 */
  }
}

const startedAt = new Date().toISOString()
const t0 = Date.now()
let stdout = ''
let stderr = ''
let code = 0
try {
  const out = execFileSync(process.execPath, [GATE, '--blocking', '--filter-stash'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  stdout = out
} catch (e) {
  code = typeof e?.status === 'number' ? e.status : 2
  stdout = typeof e?.stdout === 'string' ? e.stdout : ''
  stderr = typeof e?.stderr === 'string' ? e.stderr : String(e?.message ?? e)
}
const elapsedMs = Date.now() - t0

// 结论面：只摘 30a 自己的结论行，不在本器里另立第二套判据措辞
const lines = `${stdout}\n${stderr}`.split('\n')
const pick = (re) => lines.filter((l) => re.test(l)).slice(0, 20)
const headline =
  lines.find((l) => /^(✅|❌|⚠️)/.test(l.trim()))?.trim() ??
  (code === 0 ? '✅ 通过' : code === 2 ? '❌ 未判定' : '❌ 判红')

const report = {
  lastRun: startedAt,
  elapsedMs,
  exitCode: code,
  verdict: code === 0 ? 'green' : code === 2 ? 'undetermined' : 'red',
  headline,
  unreachable: pick(/悬空 commit|unreachable/),
  windowLine: pick(/30 天窗|超出 30 天窗/),
  resetLine: pick(/reset/),
  unbackedSample: pick(/未备份:/).slice(0, 10),
  stderrTail: stderr ? stderr.split('\n').slice(-20) : [],
}

try {
  mkdirSync(STATE, { recursive: true })
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
} catch {
  /* 报告写不进去时日志仍有记录 */
}

appendLog(
  `exit=${code} ${report.verdict} ${Math.round(elapsedMs / 1000)}s :: ${headline}`,
)

if (process.argv.includes('--json')) console.log(JSON.stringify(report))
else {
  console.log(`[patrol] ${report.verdict} exit=${code} 耗时=${Math.round(elapsedMs / 1000)}s`)
  console.log(`[patrol] ${headline}`)
  for (const l of report.windowLine) console.log(`  ${l.trim()}`)
}
// 巡检腿恒 exit 0：红靠报告字段表达，不靠任务失败（任务失败只表示"巡检自己没跑成"）
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
