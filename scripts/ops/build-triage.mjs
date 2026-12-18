#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 构建失败自诊断（2026-12-15 立）。
//
// 立因：auto-deploy-loop 每轮 `Remove-Item auto-build.log` 后重新重定向，真实错误被覆盖。
// 12-15 04:14~07:19 构建连挂十余轮，日志里只剩 "Creating an optimized production build ..."，
// 最后靠人工停服务、手工单跑 next build 才拿到 `The export TAB_ITEMS was not found`。
// 本脚本把「日志 → 结构化根因」固化成一步，并对 MISSING_EXPORT 直接定位到
// 「哪个提交把导出冲掉的」，让闭环自己就能说出根因，而不是盲重试。
//
// 用法：
//   node scripts/ops/build-triage.mjs                        # 读默认日志，打印一行结论
//   node scripts/ops/build-triage.mjs --log <path> --json     # 机器可读
//   node scripts/ops/build-triage.mjs --append                # 追加 .ihui-agent/state/build-triage.jsonl
//   node scripts/ops/build-triage.mjs --self-test             # 用内置样本验证分类器
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const args = process.argv.slice(2)
function arg(name, dflt = '') {
  const i = args.indexOf('--' + name)
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : dflt
}
const has = (name) => args.includes('--' + name)

const REPO = arg('repo', 'D:\\IHUI-AI')
const LOG = arg('log', 'D:\\DevEnv\\ihui-jobs\\auto-build.log')
const LEDGER = path.join(REPO, '.ihui-agent', 'state', 'build-triage.jsonl')

function readAll(p) {
  try {
    return fs.readFileSync(p, 'utf8')
  } catch {
    return ''
  }
}

function git(a) {
  const r = spawnSync('git', ['--no-optional-locks', '-C', REPO, ...a], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }
}

// 优先级即声明顺序：越"硬"、越能直接指向代码的排前面。
const SIGS = [
  { code: 'MISSING_EXPORT', re: /The export (\w+) was not found in module \[project\]\/([^\s\]]+)/, hard: true },
  { code: 'CLEAN_DIST_ENOTEMPTY', re: /ENOTEMPTY: directory not empty/, hard: true },
  { code: 'OOM', re: /JavaScript heap out of memory|ERR_WORKER_OUT_OF_MEMORY|Allocation failed/i, hard: true },
  { code: 'TYPESCRIPT', re: /Type error:|error TS\d{3,4}:/, hard: true },
  { code: 'MODULE_NOT_FOUND', re: /Module not found: Can't resolve '([^']+)'|Cannot find module '([^']+)'/, hard: true },
  // 2026-12-15 实证：构建期间热文件被并发改动时，日志尾部是 BUILD_DISCARDED_HOT_CHANGED，
  // 而同一份日志里可能还留着上一轮的 PKG_BUILD_FAIL rc=1；必须让「丢弃」优先，否则误判成包坏了。
  { code: 'FREEZE_FAIL', re: /BUILD_FREEZE_FAIL|BUILD_DISCARDED_HOT_CHANGED|changed-during-build/, hard: false },
  { code: 'PKG_BUILD_FAIL', re: /PKG_BUILD_FAIL rc=(\d+)/, hard: true },
  { code: 'ALIGN_FAIL', re: /ALIGN_FAIL rc=(\d+)/, hard: true },
  { code: 'NO_BUILD_ID', re: /BUILD_FAIL no-build-id/, hard: true },
  { code: 'DEFERRED_ACTIVE_WRITES', re: /BUILD_DEFERRED_ACTIVE_WRITES/, hard: false },
  { code: 'BUILD_LOCKED', re: /BUILD_LOCKED/, hard: false },
  { code: 'PORT_IN_USE', re: /EADDRINUSE/, hard: true },
]

const HINTS = {
  MISSING_EXPORT: '模块少了被引用的导出：按 suspect 提交找回定义补回，或回滚冲掉它的那次覆盖提交。',
  CLEAN_DIST_ENOTEMPTY: '构建目录删不干净：确认 auto-build.ps1 注入了 IHUI_SKIP_CLEAN_DIST=1，并由脚本自己 rd /s /q。',
  OOM: '内存不足：检查 NODE_OPTIONS=--max-old-space-size 与并发构建，是否有别的 next build 在抢内存。',
  TYPESCRIPT: '类型检查失败：按日志里的文件与行号改，或确认 IHUI_SKIP_TS_CHECK 的取值是否符合当前阶段。',
  MODULE_NOT_FOUND: '模块解析失败：检查 import 路径大小写、包 dist 是否滞后（先重建 packages/*/dist）。',
  PKG_BUILD_FAIL: '工作区包构建失败：先修该包自身，否则 web 端必然连带失败。',
  ALIGN_FAIL: '工作树对齐失败：查 align-worktree-head 的 remain_md 判据，常见是索引残留。',
  NO_BUILD_ID: '构建没产出 BUILD_ID：多半在收尾阶段被打断，看同目录 build-history 里的完整 stderr。',
  FREEZE_FAIL: '热文件在构建期间被改动，构建按保护丢弃（不是代码坏了）：等热区写入停止会自动重试；持续出现再查是谁在改生产构建源。',
  DEFERRED_ACTIVE_WRITES: '活跃写入保护：这是保护不是故障。若样本文件其实没在写，查它的 git status 是否 D+?? 同现。',
  BUILD_LOCKED: '构建锁被持有：查 Global\\IHUI-AUTO-BUILD-LOCK 的持有进程，是否有跨会话残留的 next build。',
  PORT_IN_USE: '端口占用：查 netstat -ano 对应 PID，是否是上一轮服务没退干净。',
  UNKNOWN: '未识别的失败形态：请把 build-history 里对应日志贴给维护者，并补充一条签名到本脚本。',
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function classify(text) {
  for (const sig of SIGS) {
    const m = text.match(sig.re)
    if (m) return { sig, m }
  }
  return { sig: { code: 'UNKNOWN', hard: false }, m: null }
}

// 在指定提交里该文件是否还导出 name
function hasExportAt(commit, file, name) {
  const r = git(['show', commit + ':' + file])
  if (!r.ok) return null // 文件不存在
  const re = new RegExp(
    'export\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|var|function|class|type|interface|enum|\\{)[^\\n]*\\b' +
      escapeRe(name) +
      '\\b',
    'm',
  )
  return re.test(r.out)
}

function suspectsFor(file, name, limit = 8) {
  const log = git(['log', '--format=%H|%h|%ad|%s', '--date=short', '-n', String(limit), '--', file])
  if (!log.ok || !log.out) return []
  const rows = log.out
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => {
      const [sha, short, date, ...rest] = l.split('|')
      return { sha, short, date, subject: rest.join('|') }
    })
  for (const r of rows) r.has = hasExportAt(r.sha, file, name)
  // 从旧到新找 有→无 的翻转点 = 冲掉导出的提交
  const chrono = [...rows].reverse()
  let remover = null
  let adder = null
  for (let i = 1; i < chrono.length; i++) {
    const prev = chrono[i - 1]
    const cur = chrono[i]
    if (prev.has === true && cur.has === false && !remover) remover = cur
    if (prev.has === false && cur.has === true && !adder) adder = cur
  }
  return { rows, remover, adder }
}

function run() {
  const stdout = readAll(LOG)
  const stderr = readAll(LOG + '.err')
  const text = stdout + '\n' + stderr
  const lines = text.split(/\r?\n/).filter(Boolean)
  const { sig, m } = classify(text)

  const rcM = text.match(/BUILD_ATTEMPT_FAIL n=(\d+) rc=(\d+)/g)
  let rc = null
  if (rcM && rcM.length) {
    const last = rcM[rcM.length - 1].match(/rc=(\d+)/)
    if (last) rc = Number(last[1])
  }

  const detail = {}
  if (sig.code === 'MISSING_EXPORT' && m) {
    const name = m[1]
    let file = m[2].replace(/\\/g, '/')
    const repoName = path.basename(REPO)
    if (file.startsWith(repoName + '/')) file = file.slice(repoName.length + 1)
    detail.exportName = name
    detail.file = file
    const head = git(['rev-parse', 'HEAD']).out
    detail.head = head
    detail.committedBroken = hasExportAt('HEAD', file, name) === false
    const s = suspectsFor(file, name)
    if (s && s.remover) detail.remover = { short: s.remover.short, date: s.remover.date, subject: s.remover.subject }
    if (s && s.adder) detail.adder = { short: s.adder.short, date: s.adder.date, subject: s.adder.subject }
    if (s && s.rows) detail.recent = s.rows.slice(0, 4).map((r) => ({ short: r.short, date: r.date, has: r.has, subject: r.subject }))
  } else if (sig.code === 'MODULE_NOT_FOUND' && m) {
    detail.module = m[1] || m[2] || ''
  } else if (sig.code === 'PKG_BUILD_FAIL' && m) {
    detail.package = m[1]
  } else if (sig.code === 'ALIGN_FAIL' && m) {
    detail.rc = m[1]
  }

  const result = {
    at: new Date().toISOString(),
    code: sig.code,
    hard: !!sig.hard,
    rc,
    log: LOG,
    hint: HINTS[sig.code] || HINTS.UNKNOWN,
    detail,
    tail: lines.slice(-6),
  }

  if (has('json')) {
    process.stdout.write(JSON.stringify(result) + '\n')
  } else {
    let line = 'TRIAGE ' + result.code
    if (result.rc !== null) line += ' rc=' + result.rc
    if (detail.exportName) line += ' export=' + detail.exportName + ' file=' + detail.file
    if (detail.committedBroken !== undefined) line += ' committedBroken=' + detail.committedBroken
    if (detail.remover) line += ' remover=' + detail.remover.short + '(' + detail.remover.date + ' ' + detail.remover.subject + ')'
    line += ' | ' + result.hint
    process.stdout.write(line + '\n')
  }

  if (has('append')) {
    try {
      fs.mkdirSync(path.dirname(LEDGER), { recursive: true })
      fs.appendFileSync(LEDGER, JSON.stringify(result) + '\n', 'utf8')
    } catch (e) {
      process.stderr.write('append ledger failed: ' + e.message + '\n')
    }
  }
  return 0
}

function selfTest() {
  const samples = [
    {
      name: 'MISSING_EXPORT',
      text: "The export TAB_ITEMS was not found in module [project]/IHUI-AI/apps/web/src/components/social-insurance/unit-workbench-shared.ts [app-ssr] (ecmascript).",
      want: 'MISSING_EXPORT',
    },
    {
      name: 'ENOTEMPTY',
      text: "Error: ENOTEMPTY: directory not empty, rmdir 'D:\\IHUI-AI\\apps\\web\\.next\\build\\chunks'",
      want: 'CLEAN_DIST_ENOTEMPTY',
    },
    { name: 'OOM', text: '<--- Last few GCs --->\nFATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory', want: 'OOM' },
    { name: 'TS', text: 'Type error: Property does not exist on type X', want: 'TYPESCRIPT' },
    { name: 'MODULE', text: "Module not found: Can't resolve '@/components/foo'", want: 'MODULE_NOT_FOUND' },
    { name: 'HOTCHG', text: 'HOT_NOTE apps/web/next-env.d.ts changed-during-build | BUILD_DISCARDED_HOT_CHANGED\nPKG_BUILD_FAIL rc=1', want: 'FREEZE_FAIL' },
    { name: 'DEFER', text: 'BUILD_DEFERRED_ACTIVE_WRITES', want: 'DEFERRED_ACTIVE_WRITES' },
    { name: 'LOCK', text: 'BUILD_LOCKED mutex-held', want: 'BUILD_LOCKED' },
  ]
  let pass = 0
  for (const s of samples) {
    const { sig } = classify(s.text)
    const ok = sig.code === s.want
    if (ok) pass++
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + s.name + ' → ' + sig.code + (ok ? '' : ' (want ' + s.want + ')'))
  }
  console.log('self-test ' + pass + '/' + samples.length)
  return pass === samples.length ? 0 : 1
}

if (has('self-test')) process.exit(selfTest())
else process.exit(run())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
