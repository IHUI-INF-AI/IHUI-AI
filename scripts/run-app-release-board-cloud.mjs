#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * run-app-release-board-cloud.mjs —— 生产端应用发布看板定时采集包装器。
 *
 * 由生产计划任务 IHUI-AppReleaseBoard-Collect-Cloud 每 5 分钟调用：
 * 1. 取状态目录 app-version.json、生产工作区 app-version.json 与生产仓库 HEAD 的最高版本，同步到状态目录；
 *    （生产工作区可能存在其他会话未提交内容，不能只信工作树文件，否则目标版本会停在旧值）
 * 2. 以隐藏窗口方式执行采集器并推送本机 API。
 */
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const base = process.env.IHUI_APP_RELEASE_STATE_BASE || 'C:\\DevEnv\\state\\app-release-board'
const repoRoot = process.env.IHUI_APP_RELEASE_REPO_ROOT || 'C:\\DevEnv\\ihui-prod'
const secrets = process.env.IHUI_APP_RELEASE_SECRETS || 'C:\\DevEnv\\secrets\\app-release-board'
const log = base + '\\collector.log'
const stamp = () => new Date().toISOString()
const semver = (v) => String(v || '').split('.').map((n) => Number(n) || 0)
const greater = (a, b) => {
  const x = semver(a)
  const y = semver(b)
  for (let i = 0; i < Math.max(x.length, y.length, 3); i += 1) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  }
  return false
}
const readRaw = (p) => {
  try {
    return readFileSync(p, 'utf8')
  } catch {
    return ''
  }
}
const versionOf = (raw) => {
  try {
    return JSON.parse(raw).version || ''
  } catch {
    return ''
  }
}
const gitHeadRaw = (() => {
  try {
    const r = spawnSync('git', ['-C', repoRoot, 'show', 'HEAD:app-version.json'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    })
    return r.status === 0 ? r.stdout : ''
  } catch {
    return ''
  }
})()
const verPath = base + '\\app-version.json'
const worktreeRaw = readRaw(repoRoot + '\\app-version.json')
const curV = versionOf(readRaw(verPath))
const worktreeV = versionOf(worktreeRaw)
const headV = versionOf(gitHeadRaw)
let bestV = ''
let bestRaw = ''
for (const [v, raw] of [
  [worktreeV, worktreeRaw],
  [headV, gitHeadRaw],
]) {
  if (v && (!bestV || greater(v, bestV))) {
    bestV = v
    bestRaw = raw
  }
}
if (bestV && (!curV || greater(bestV, curV))) {
  try {
    writeFileSync(verPath, bestRaw, 'utf8')
  } catch {}
}
process.env.IHUI_SECRETS_ROOT = secrets
process.env.IHUI_APP_RELEASE_IDENTITY_FILE = secrets + '\\identity.json'
process.env.IHUI_APP_RELEASE_WECHAT_DIR = secrets + '\\wechat'
process.env.IHUI_APP_RELEASE_OUT = base + '\\snapshot.json'
appendFileSync(log, `[cloud] start ${stamp()} cur=${curV} worktree=${worktreeV} head=${headV}\n`)
const mode = process.argv.includes('--push') ? '--push' : '--dry-run'
const r = spawnSync(
  process.execPath,
  [base + '\\scripts\\collect-app-release-board.mjs', '--api-base', 'http://127.0.0.1:8802', mode],
  {
    encoding: 'utf8',
    timeout: 8 * 60 * 1000,
    windowsHide: true,
    env: process.env,
  },
)
if (r.stdout) appendFileSync(log, r.stdout)
if (r.stderr) appendFileSync(log, r.stderr)
appendFileSync(
  log,
  `[cloud] end ${stamp()} status=${r.status} signal=${r.signal || ''} err=${r.error ? String(r.error) : ''}\n`,
)
process.exit(r.status ?? 2)
