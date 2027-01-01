#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * push-peer-sync — 双远端最终一致兜底工人。
 * 由 push-gate-hook.mjs 在主远端已接受、对端暂时不可达/冷却跳过时后台拉起；
 * 只做快进补推（绝不 force），网络恢复后把 GitHub 追平到同一 newrev。
 * 零弹窗：由 hook 以 detached+windowsHide+stdio ignore 拉起；每次最多补推 20 轮(~10 分钟)。
 */
import { isPidAlive as pidAlive } from './lib/script-utils.mjs'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const MAIN_REPO = path.resolve(HERE, '..')
const LOG_FILE = path.join(MAIN_REPO, 'deploy', 'run', 'push-gate.log')
const EMPTY_GITCONFIG = path.join(MAIN_REPO, 'deploy', 'run', 'push-gate', 'empty.gitconfig')
const PENDING_FILE = path.join(MAIN_REPO, '.ihui-agent', 'state', 'push-gate-peer-pending.json')
const LOCK_FILE = path.join(MAIN_REPO, '.ihui-agent', 'state', 'push-peer-sync.lock')
const sleepBuf = new Int32Array(new SharedArrayBuffer(4))
const sleep = (ms) => Atomics.wait(sleepBuf, 0, 0, ms)

function log(line) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true })
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${line}\n`, 'utf8')
  } catch {}
}
function readPending() {
  try {
    const o = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8'))
    return o && typeof o === 'object' ? o : {}
  } catch {
    return {}
  }
}
function writePending(map) {
  try {
    fs.mkdirSync(path.dirname(PENDING_FILE), { recursive: true })
    const tmp = `${PENDING_FILE}.tmp-${process.pid}`
    fs.writeFileSync(tmp, JSON.stringify(map, null, 2), 'utf8')
    fs.renameSync(tmp, PENDING_FILE)
  } catch {}
}
function settlePending(key, attemptedNewrev, outcome, detail) {
  // 写回前重新读取磁盘：补推期间新推送可能已把同一 key 的 newrev 推进，
  // 旧 worker 绝不能拿内存里的旧快照覆盖新待办（否则对端会停在旧提交）。
  const fresh = readPending()
  const cur = fresh[key]
  if (!cur) return 'gone'
  if (cur.newrev !== attemptedNewrev) return 'superseded'
  if (outcome === 'ok' || outcome === 'conflict') {
    delete fresh[key]
    writePending(fresh)
    return outcome
  }
  cur.attempts = Number(cur.attempts || 0) + 1
  cur.lastDetail = String(detail || '').slice(0, 300)
  cur.lastAttemptAt = new Date().toISOString()
  writePending(fresh)
  return 'failed'
}

function acquireLock() {
  try {
    fs.mkdirSync(path.dirname(LOCK_FILE), { recursive: true })
    const fd = fs.openSync(LOCK_FILE, 'wx')
    try {
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }))
    } finally {
      fs.closeSync(fd)
    }
    process.once('exit', () => {
      try {
        const cur = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'))
        if (cur && cur.pid === process.pid) fs.unlinkSync(LOCK_FILE)
      } catch {}
    })
    return true
  } catch (e) {
    if (e?.code !== 'EEXIST') return false
    try {
      const cur = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'))
      if (pidAlive(cur?.pid)) return false
      fs.unlinkSync(LOCK_FILE)
      return acquireLock()
    } catch {
      return false
    }
  }
}
const GIT_LOCAL_ENV_KEYS = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
  'GIT_QUARANTINE_PATH',
  'GIT_NAMESPACE',
  'GIT_PREFIX',
  'GIT_CEILING_DIRECTORIES',
]
function cleanGitEnv(extra = {}) {
  // 由 pre-receive 钩子拉起时会继承 GIT_DIR=. 等局部变量，必须剥离，否则 git push 误判当前目录不是仓库
  const e = { ...process.env, ...extra }
  for (const k of GIT_LOCAL_ENV_KEYS) delete e[k]
  return e
}
function pushTo(url, refspec) {
  try {
    fs.mkdirSync(path.dirname(EMPTY_GITCONFIG), { recursive: true })
    if (!fs.existsSync(EMPTY_GITCONFIG)) fs.writeFileSync(EMPTY_GITCONFIG, '', 'utf8')
  } catch {}
  const started = Date.now()
  const r = spawnSync(
    'git',
    [
      '-c',
      'credential.helper=store',
      '-c',
      'credential.interactive=never',
      'push',
      '--no-verify',
      '-q',
      url,
      refspec,
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: MAIN_REPO,
      env: cleanGitEnv({
        GIT_CONFIG_GLOBAL: fs.existsSync(EMPTY_GITCONFIG)
          ? EMPTY_GITCONFIG
          : process.env.GIT_CONFIG_GLOBAL,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_TERMINAL_PROMPT: '0',
        GIT_ASKPASS: process.env.GIT_ASKPASS || '',
      }),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: 25000,
      killSignal: 'SIGKILL',
      windowsHide: true,
    },
  )
  const detail = [
    r.error ? `spawn_error=${r.error.code || r.error.message}` : '',
    `${r.stderr || ''}\n${r.stdout || ''}`.trim(),
  ]
    .filter(Boolean)
    .join('\n')
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-8)
    .join(' | ')
  return { ok: r.status === 0, detail, ms: Date.now() - started }
}
function isNetworkFailure(detail) {
  return /spawn_error=ETIMEDOUT|spawn_error=ENOTFOUND|spawn_error=ECONNRESET|Could not connect|Failed to connect|timed out|Connection reset|Connection timed out/i.test(
    detail || '',
  )
}

if (!process.argv.includes('--once')) sleep(8000)
if (!acquireLock()) process.exit(0)
const maxAttempts = process.argv.includes('--once') ? 1 : 20
let attempts = 0
while (attempts < maxAttempts) {
  attempts += 1
  const pending = readPending()
  const entries = Object.entries(pending)
  if (!entries.length) process.exit(0)
  for (const [key, item] of entries) {
    if (!item?.url || !item?.ref || !item?.newrev) {
      const fresh = readPending()
      const cur = fresh[key]
      if (cur && (!cur.url || !cur.ref || !cur.newrev)) {
        delete fresh[key]
        writePending(fresh)
      }
      continue
    }
    const refspec = `${item.newrev}:${item.ref}`
    const r = pushTo(item.url, refspec)
    if (r.ok) {
      const st = settlePending(key, item.newrev, 'ok')
      log(
        `PEER-BG-OK ${item.ref} ${String(item.newrev).slice(0, 10)} ${r.ms}ms -> ${item.url}${st === 'superseded' ? ' (superseded)' : ''}`,
      )
      continue
    }
    if (
      !isNetworkFailure(r.detail) &&
      /non-fast-forward|\[rejected\]|Updates were rejected|fetch first|behind/i.test(r.detail || '')
    ) {
      // 对端已被别的会话推进：不能 force；撤下该条避免空转，下次正常推送会先 fetch/合并再补对端。
      const st = settlePending(key, item.newrev, 'conflict')
      if (st === 'conflict') {
        log(
          `PEER-BG-CONFLICT ${item.ref} ${String(item.newrev).slice(0, 10)} -> ${item.url} :: ${r.detail.slice(0, 400)}`,
        )
      }
      continue
    }
    settlePending(key, item.newrev, 'fail', r.detail)
  }
  if (!Object.keys(readPending()).length) process.exit(0)
  if (process.argv.includes('--once')) process.exit(0)
  sleep(30000)
}
log('PEER-BG-GIVEUP 补推达上限，保留待办等待下次推送/人工补推')
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
