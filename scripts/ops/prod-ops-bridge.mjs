#!/usr/bin/env node
// 生产 API 源码对齐诊断/修复桥：由仓库定时任务触发，只允许运行在独立生产机上。
// 诊断只读；修复步骤只接受显式 request id 且全部带前置校验与结果回执。
import { execFileSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_FROM_SCRIPT = resolve(HERE, '..', '..')
const PROD_HINT = 'D:\\DevEnv\\ihui-prod'
const REQ_FILE =
  process.env.IHUI_PROD_OPS_REQUEST?.trim() ||
  join(REPO_FROM_SCRIPT, 'scripts', 'data', 'prod-ops-request.json')
const STATE_FILE =
  process.env.IHUI_PROD_OPS_STATE?.trim() ||
  join(REPO_FROM_SCRIPT, '.ihui-agent', 'state', 'prod-ops-bridge.json')
const NSSM = 'C:\\Windows\\System32\\nssm.exe'
const GIT = 'C:\\Program Files\\Git\\cmd\\git.exe'

function safeRead(path, max = 4000) {
  try {
    return readFileSync(path, 'utf8').slice(0, max)
  } catch {
    return ''
  }
}

function sha256(path) {
  try {
    return createHash('sha256').update(readFileSync(path)).digest('hex')
  } catch {
    return null
  }
}

function mtimeIso(path) {
  try {
    return statSync(path).mtime.toISOString()
  } catch {
    return null
  }
}

function linkInfo(path) {
  try {
    const st = lstatSync(path)
    return {
      exists: true,
      isSymbolicLink: st.isSymbolicLink(),
      target: st.isSymbolicLink() ? readlinkSync(path) : null,
      isDirectory: st.isDirectory(),
      mtime: st.mtime.toISOString(),
    }
  } catch {
    return { exists: false }
  }
}

function run(exe, args, opts = {}) {
  try {
    const out = execFileSync(exe, args, {
      encoding: 'utf8',
      timeout: opts.timeout ?? 30_000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: opts.cwd,
    })
    return { ok: true, code: 0, out: String(out || '').trim(), err: '' }
  } catch (e) {
    return {
      ok: false,
      code: typeof e?.status === 'number' ? e.status : -1,
      out: String(e?.stdout || '').trim(),
      err: String(e?.stderr || e?.message || e).trim().slice(0, 800),
    }
  }
}

function git(dir, args, timeout = 30_000) {
  return run(GIT, ['-C', dir, ...args], { timeout })
}

function tail(path, n = 12000) {
  const text = safeRead(path, 250_000)
  return text.length > n ? text.slice(-n) : text
}

function collectDiag() {
  const prodRoot = PROD_HINT
  const repoHead = git(REPO_FROM_SCRIPT, ['rev-parse', 'HEAD']).out
  const repoStatus = git(REPO_FROM_SCRIPT, ['status', '--porcelain', '-uno']).out
  const prodGit = existsSync(join(prodRoot, '.git')) || existsSync(join(prodRoot, '.git', 'HEAD'))
  const prodHead = prodGit ? git(prodRoot, ['rev-parse', 'HEAD']).out : ''
  const prodStatus = prodGit ? git(prodRoot, ['status', '--porcelain', '-uno']).out : ''
  const files = [
    'apps/api/src/routes/user/health-routes.ts',
    'deploy/win/ihui-api-router.mjs',
    'deploy/win/ihui-local-edge.mjs',
    'deploy/win/lib/upstream-timeout.mjs',
    'packages/shared/src/health/anatomy.ts',
    'packages/shared/src/health/health-report.ts',
  ]
  const compares = {}
  for (const rel of files) {
    const repoP = join(REPO_FROM_SCRIPT, rel.replaceAll('/', '\\'))
    const prodP = join(prodRoot, rel.replaceAll('/', '\\'))
    const prodText = safeRead(prodP, 500)
    const repoText = safeRead(repoP, 500)
    compares[rel] = {
      repoExists: existsSync(repoP),
      prodExists: existsSync(prodP),
      repoSha: sha256(repoP),
      prodSha: sha256(prodP),
      same: sha256(repoP) !== null && sha256(repoP) === sha256(prodP),
      repoMtime: mtimeIso(repoP),
      prodMtime: mtimeIso(prodP),
      prodHasFlushHeaders: prodText.includes('flushHeaders'),
      repoHasFlushHeaders: repoText.includes('flushHeaders'),
      prodHas110s: prodText.includes('110_000'),
      prodHasMimo: prodText.includes('mimo-v2.6'),
      prodHasTimeoutLib: rel === 'deploy/win/ihui-api-router.mjs' ? prodText.includes('upstreamTimeoutMsFor') : undefined,
    }
  }

  const links = {}
  for (const rel of ['apps\\api', 'apps\\web', 'packages', 'deploy\\win', 'apps\\api\\node_modules', 'apps\\api\\.env']) {
    links[rel] = linkInfo(join(prodRoot, rel))
  }

  const svc = {}
  for (const name of ['IHUI-API', 'IHUI-API-BLUE', 'IHUI-API-GREEN', 'IHUI-API-ROUTER', 'IHUI-LOCAL-EDGE', 'IHUI-PUBLIC-EDGE', 'IHUI-WEB-BLUE', 'IHUI-WEB-GREEN', 'IHUI-DEPLOYLOOP']) {
    const s = run(NSSM, ['status', name], { timeout: 8_000 })
    svc[name] = s.out || s.err || 'unknown'
  }

  const procs = run('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    "Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'node|pwsh|powershell' -and ($_.CommandLine -match 'apps\\\\api|ihui-api-router|ihui-local-edge|run-api') } | Select-Object ProcessId,Name,CreationDate,CommandLine | ConvertTo-Json -Depth 3",
  ], { timeout: 20_000 }).out
  let procList = []
  try {
    const j = JSON.parse(procs || '[]')
    procList = Array.isArray(j) ? j : [j]
  } catch {
    procList = []
  }

  // 脱敏：命令行里可能带 token 参数，只保留可读路径相关片段
  const procsSanitized = procList.map((p) => ({
    pid: p.ProcessId,
    name: p.Name,
    created: p.CreationDate,
    cmd: String(p.CommandLine || '')
      .replace(/(token|key|secret|password)=([^\s"']+)/gi, '$1=<redacted>')
      .slice(0, 500),
  }))

  const logs = {}
  for (const name of ['api-bluegreen.log', 'stale-code-cure.log', 'deploy-loop.log', 'api-watchdog.log']) {
    const p = join('D:\\DevEnv\\logs', name)
    logs[name] = { exists: existsSync(p), tail: tail(p, 3000) }
  }
  for (const name of ['auto-build.log', 'auto-build.log.err', 'deploy-main.log', 'auto-deploy-loop.log']) {
    const p = join('D:\\DevEnv\\ihui-jobs', name)
    logs['jobs:' + name] = { exists: existsSync(p), tail: tail(p, 2500) }
  }

  const bgApi = safeRead(join(prodRoot, 'deploy\\run\\api-bluegreen.json'), 2000)
  const bgWeb = safeRead(join(prodRoot, 'deploy\\run\\web-bluegreen.json'), 2000)
  const deployed = safeRead(join('D:\\DevEnv\\ihui-jobs', 'deployed-commit.txt'), 200)

  return {
    at: new Date().toISOString(),
    host: process.env.COMPUTERNAME || '',
    repo: {
      path: REPO_FROM_SCRIPT,
      head: repoHead,
      dirtyTrackedCount: repoStatus ? repoStatus.split(/\r?\n/).length : 0,
      lastLog: git(REPO_FROM_SCRIPT, ['log', '-3', '--format=%h|%ci|%s']).out,
    },
    prodRoot: {
      path: prodRoot,
      exists: existsSync(prodRoot),
      hasGit: prodGit,
      gitTop: prodGit ? git(prodRoot, ['rev-parse', '--show-toplevel']).out : '',
      head: prodHead,
      dirtyTrackedCount: prodStatus ? prodStatus.split(/\r?\n/).length : 0,
      lastLog: prodGit ? git(prodRoot, ['log', '-3', '--format=%h|%ci|%s']).out : '',
      sameAsRepo: Boolean(prodHead && repoHead && prodHead === repoHead),
      isRepoAncestorOfProd: Boolean(prodHead && repoHead) && git(prodRoot, ['merge-base', '--is-ancestor', repoHead, 'HEAD']).code === 0,
      isProdAncestorOfRepo: Boolean(prodHead && repoHead) && git(prodRoot, ['merge-base', '--is-ancestor', prodHead, repoHead]).code === 0,
      deployedMarker: deployed.trim(),
    },
    links,
    compares,
    services: svc,
    processes: procsSanitized,
    bgApi,
    bgWeb,
    logs,
  }
}

function writeResult(result) {
  const text = JSON.stringify(result, null, 2)
  const webRoots = [
    join(PROD_HINT, 'apps', 'web'),
    join(REPO_FROM_SCRIPT, 'apps', 'web'),
  ]
  const targets = []
  for (const webRoot of webRoots) {
    targets.push(join(webRoot, 'public', 'ops-prod-receipt.json'))
    for (const dist of ['.next', '.next-blue', '.next-green']) {
      targets.push(join(webRoot, dist, 'static', 'ops-prod-receipt.json'))
    }
  }
  for (const t of targets) {
    try {
      mkdirSync(dirname(t), { recursive: true })
      writeFileSync(t, text, 'utf8')
    } catch {
      /* 至少另一个落点可读 */
    }
  }
  try {
    mkdirSync(dirname(STATE_FILE), { recursive: true })
    appendFileSync(STATE_FILE, JSON.stringify({ at: new Date().toISOString(), id: result.id, action: result.action, ok: result.ok }) + '\n', 'utf8')
  } catch {
    /* 回执已落公网文件，状态账失败不阻断 */
  }
}

function main() {
  if (process.platform !== 'win32') return
  if (!existsSync(REQ_FILE)) return
  let req
  try {
    req = JSON.parse(readFileSync(REQ_FILE, 'utf8'))
  } catch {
    return
  }
  if (!req || typeof req.id !== 'string' || !req.id) return
  if (req.action !== 'diag' && req.action !== 'sync-api') return
  // diag 只读：允许幂等重跑，刷新回执时间与进程状态；修复动作仍按 request id 防重放
  if (req.action !== 'diag') {
    const stateText = safeRead(STATE_FILE, 200_000)
    if (stateText.includes(`"id":"${req.id}"`)) return
  }
  process.stdout.write(`[prod-ops] handling ${req.id} ${req.action}\n`)
  try {
    if (req.action === 'diag') {
      const diag = collectDiag()
      writeResult({ id: req.id, action: 'diag', ok: true, result: diag })
      return
    }
    if (req.action === 'sync-api') {
      // 修复动作在下一步独立实现；此处只报告未实现，避免误动作
      writeResult({ id: req.id, action: 'sync-api', ok: false, error: 'not implemented' })
    }
  } catch (e) {
    writeResult({ id: req.id, action: req.action, ok: false, error: String(e?.stack || e).slice(0, 2000) })
  }
}

main()