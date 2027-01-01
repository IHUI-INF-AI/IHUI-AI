#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * push-gate-preflight — 部署前对“本轮即将上线的提交面”重跑同一套主干检查。
 *
 * 本地推送中继门只能拦住走本机 git push 的推送；其他机器/接口直推的提交可能绕过中继。
 * 部署环在构建前用它复核 base..sha 之间的改动：失败时只花 1~2 秒就停手，不进入 next build。
 * 检查逻辑与接收端门禁共用 scripts/lib/push-gate-check.mjs（单一真相源）。
 */
import { execFileSync } from 'node:child_process'
import { checkPush } from './lib/push-gate-check.mjs'

function parseArgs(argv) {
  const out = { json: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') out.json = true
    else if (a === '--sha' || a === '--base') out[a.slice(2)] = argv[++i] || ''
    else if (a === '-h' || a === '--help') out.help = true
    else throw new Error(`未知参数: ${a}`)
  }
  return out
}

function git(args, cwd) {
  return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 }).trim()
}

function resolveCommit(cwd, rev) {
  if (!rev) return ''
  try {
    return git(['rev-parse', '--verify', `${rev}^{commit}`], cwd)
  } catch {
    return ''
  }
}

const opt = parseArgs(process.argv.slice(2))
if (opt.help) {
  console.log('用法: node scripts/push-gate-preflight.mjs [--sha <提交>] [--base <基线提交>] [--json]')
  process.exit(0)
}

const cwd = process.cwd()
const target = resolveCommit(cwd, opt.sha || 'HEAD')
if (!/^[0-9a-f]{40}$/.test(target)) {
  console.error('推送门预检未判定：目标提交解析失败')
  process.exit(2)
}

let base = resolveCommit(cwd, opt.base)
if (base && base !== target) {
  try {
    base = git(['merge-base', base, target], cwd)
  } catch {
    base = ''
  }
}
if (!base || base === target) {
  if (base === target) {
    const res = { ok: true, sha: target, base: '', errors: [], stats: { changed: 0, code: 0 } }
    if (opt.json) console.log(JSON.stringify(res))
    else console.log(`推送门预检通过 sha=${target.slice(0, 10)}（基线即目标，无待检改动）`)
    process.exit(0)
  }
  // 没有可用基线（首次部署/基线对象取不到）时退回到目标提交的父提交面复查。
  const parents = git(['rev-list', '--parents', '-n', '1', target], cwd).split(/\s+/).slice(1)
  base = parents[0] || '0'.repeat(40)
}

let result
try {
  result = await checkPush({ cwd, env: process.env, oldrev: base, newrev: target, ref: 'refs/heads/main' })
} catch (e) {
  console.error(`推送门预检未判定：${String(e && e.message ? e.message : e)}`)
  process.exit(2)
}

const payload = {
  ok: result.ok,
  sha: target,
  base,
  errors: result.errors || [],
  stats: result.stats || {},
}
if (opt.json) {
  console.log(JSON.stringify(payload))
} else if (result.ok) {
  console.log(`推送门预检通过 sha=${target.slice(0, 10)} base=${base.slice(0, 10)} 文件=${payload.stats.changed || 0} 代码=${payload.stats.code || 0}`)
} else {
  console.error(`推送门预检未通过 sha=${target.slice(0, 10)} base=${base.slice(0, 10)}（共 ${payload.errors.length} 条）`)
  for (const e of payload.errors.slice(0, 20)) console.error(`  - ${e}`)
  if (payload.errors.length > 20) console.error(`  - …另有 ${payload.errors.length - 20} 条`)
}
process.exit(result.ok ? 0 : 1)
