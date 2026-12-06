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
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const STATE = join(ROOT, '.ihui-agent', 'state')
const REPORT = join(STATE, 'commit-loss-patrol.json')
const LOG = join(STATE, 'commit-loss-patrol.log')
const OUT_RAW = join(STATE, 'commit-loss-patrol.stdout.txt')
const ERR_RAW = join(STATE, 'commit-loss-patrol.stderr.txt')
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

/** 只读文件末尾 maxBytes：门体全量输出可达数十 MB，整份读进内存会把进程自己顶死。 */
function tailFile(path, maxBytes) {
  try {
    const size = statSync(path).size
    const start = Math.max(0, size - maxBytes)
    const len = size - start
    if (len <= 0) return ''
    const fd = openSync(path, 'r')
    try {
      const buf = Buffer.alloc(len)
      readSync(fd, buf, 0, len, start)
      return buf.toString('utf8')
    } finally {
      closeSync(fd)
    }
  } catch {
    return ''
  }
}

const startedAt = new Date().toISOString()
const t0 = Date.now()
let stdout = ''
let stderr = ''
let code = 0
let stdoutBytes = 0
let overflow = false
// 2026-12-06：原实现用 pipe + 64MB maxBuffer。门体在 1.1 万枚存量下逐枚点名，
// 输出超过 64MB ⇒ execFileSync 抛 ENOBUFS（此时 e.status 是 undefined）⇒ 落到
// `?? 2` 被记成"未判定"，而 stdout 停在半截的"未覆盖"列表里，连 UNDETERMINED
// 三个字都没打出来。★ 这条"未判定"是工具链的假象，不是门体没判成。★
// 改为 stdio 直写文件（不经内存 buffer），再从文件尾读回片段解析。
let fdOut = null
let fdErr = null
try {
  mkdirSync(STATE, { recursive: true })
  // 轮转：上一轮完整输出保留为 .prev。门体在 1.1 万枚存量下的明细可达 85MB，
  // 直接 open(...,'w') 会把上一轮证据无声截掉，出了事就再也回看不到原始点名。
  try {
    if (existsSync(OUT_RAW)) renameSync(OUT_RAW, `${OUT_RAW}.prev`)
  } catch {}
  try {
    if (existsSync(ERR_RAW)) renameSync(ERR_RAW, `${ERR_RAW}.prev`)
  } catch {}
  fdOut = openSync(OUT_RAW, 'w')
  fdErr = openSync(ERR_RAW, 'w')
  execFileSync(process.execPath, [GATE, '--blocking', '--filter-stash'], {
    cwd: ROOT,
    stdio: ['ignore', fdOut, fdErr],
    windowsHide: true,
  })
} catch (e) {
  // e.status 为 undefined 只可能有两种情况：信号杀死，或 stdio 层自身出错。
  // 这两种都不能冒充"门判了红/未判定"，单独记溢出标记，便于运维一眼分开看。
  if (typeof e?.status === 'number') code = e.status
  else {
    code = 2
    overflow = true
  }
  stderr = String(e?.message ?? e)
} finally {
  try {
    if (fdOut !== null) closeSync(fdOut)
  } catch {}
  try {
    if (fdErr !== null) closeSync(fdErr)
  } catch {}
}
try {
  stdoutBytes = statSync(OUT_RAW).size
} catch {}
stdout = tailFile(OUT_RAW, 1024 * 1024)
const stderrFile = tailFile(ERR_RAW, 256 * 1024)
const elapsedMs = Date.now() - t0

// 结论面：只摘 30a 自己的结论行，不在本器里另立第二套判据措辞
// 注意：stdout 是从文件尾读回的最后 1MB。门体在 1.1 万枚存量下的完整输出可达数十 MB，
// 结论行（✅/❌/⚠️）落在**最后**，所以取尾反而是对的；逐条明细在 commit-loss-patrol.stdout.txt 里。
const lines = `${stdout}\n${stderrFile}`.split('\n')
const pick = (re) => lines.filter((l) => re.test(l)).slice(0, 20)
const headline =
  lines.find((l) => /^(✅|❌|⚠️)/.test(l.trim()))?.trim() ??
  (code === 0 ? '✅ 通过' : code === 2 ? '❌ 未判定' : '❌ 判红')

// 未判定的确切出处（2026-12-06 补）：门体的 exit 2 只有两个来源——
//   ① 同秒并列删除无法定"最新状态"（undeterminedCoverage.size > 0）
//   ② 3b 取材失败（tagBackup.surfaceError 非空）
// 不把出处写进报告，运维只能看到"未判定"三个字，等于没有结论。
const stripAnsi = (s) => s.replace(/\u001b\[[0-9;]*m/g, '')
const nonEmpty = lines.filter((l) => l.trim())
const undetLine = nonEmpty.findIndex((l) => /UNDETERMINED/.test(stripAnsi(l)))
const undeterminedDetail = undetLine >= 0 ? nonEmpty.slice(undetLine, undetLine + 8).map((l) => stripAnsi(l).trim()) : []
const undeterminedKind = !undeterminedDetail.length
  ? ''
  : /同秒并列/.test(undeterminedDetail.join(' '))
    ? 'same-second'
    : /3b/.test(undeterminedDetail.join(' '))
      ? 'surface-3b'
      : /远程 tag/.test(undeterminedDetail.join(' '))
        ? 'remote-tag'
        : 'other'

const report = {
  lastRun: startedAt,
  elapsedMs,
  exitCode: code,
  // overflow=true 表示根本没拿到门体的退出码（stdio 层出错），与"门体判了 2"必须分开：
  // 前者是巡检自己没跑成，后者是门体真的说"未判定"。
  verdict: overflow ? 'harness-error' : code === 0 ? 'green' : code === 2 ? 'undetermined' : 'red',
  undeterminedKind,
  stdoutBytes,
  headline,
  unreachable: pick(/悬空 commit|unreachable/),
  windowLine: pick(/30 天窗|超出 30 天窗/),
  resetLine: pick(/reset/),
  unbackedSample: pick(/未备份:/).slice(0, 10),
  undeterminedDetail,
  tail: nonEmpty.slice(-60).map((l) => stripAnsi(l).trim()),
  stderrTail: stderrFile ? stderrFile.split('\n').slice(-20) : [],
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
