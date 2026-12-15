// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 会话空闲看门狗:模型端不发工具调用、进程 CPU 长时间不动时,主动杀掉会话并落哨兵。
// 父进程仍是 spawnSync,所以必须用独立进程监控;父进程结束后 stop() 会杀掉看门狗自身。
// 跑法:node scripts/lib/session-idle-watchdog.mjs --self-test
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SYSTEM32 = join(process.env.SystemRoot || 'C:\\Windows', 'System32')
const POWERSHELL = join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe',
)
const TASKKILL = join(SYSTEM32, 'taskkill.exe')

/**
 * 纯判据:是否该杀。
 * - seen=false:还没看到会话进程,继续等(启动期不算空闲)
 * - maxMs:总时长到顶,先杀
 * - idleMs:CPU 连续不动到顶,杀
 * - cpu 增长 >0.01s 视为真活动;模型等 token 时 CPU 不动,正是要抓的形态。
 */
export function decideWatchdog({
  now = Date.now(),
  startedAt = now,
  lastActivity = now,
  cpu = 0,
  prevCpu = null,
  idleMs = 240_000,
  maxMs = 900_000,
  seen = true,
} = {}) {
  if (!seen) return { action: 'wait', reason: 'not-seen' }
  if (now - startedAt >= maxMs) return { action: 'kill', reason: 'max' }
  if (now - lastActivity >= idleMs) return { action: 'kill', reason: 'idle' }
  if (prevCpu === null || cpu > prevCpu + 0.01) return { action: 'active', reason: 'cpu' }
  return { action: 'wait', reason: 'steady' }
}

function argValue(argv, name, dflt = '') {
  const i = argv.indexOf(name)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt
}

function sessionPids(promptBase) {
  const script =
    `$ErrorActionPreference='SilentlyContinue';` +
    `Get-CimInstance Win32_Process -Filter "Name='node.exe'" |` +
    ` Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*${promptBase}*' } |` +
    ` ForEach-Object { $p=Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue;` +
    ` if($p){ '{0} {1}' -f $_.ProcessId, $p.CPU } }`
  try {
    const out = execFileSync(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
    })
    return out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [pid, cpu] = l.split(/\s+/)
        return { pid: Number(pid), cpu: Number(cpu) || 0 }
      })
      .filter((p) => Number.isFinite(p.pid) && p.pid > 0 && p.pid !== process.pid)
  } catch {
    return []
  }
}

function killTree(pids) {
  for (const pid of pids) {
    try {
      execFileSync(TASKKILL, ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        timeout: 10_000,
        windowsHide: true,
      })
    } catch {
      /* 已经退出就算了 */
    }
  }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    let ok = true
    const a = (name, cond) => {
      if (!cond) ok = false
      console.log(`${cond ? 'ok' : 'FAIL'} ${name}`)
    }
    a('未看到进程时等待', decideWatchdog({ seen: false }).action === 'wait')
    a('CPU 增长视为活动', decideWatchdog({ cpu: 1.5, prevCpu: 1.0, lastActivity: Date.now() }).action === 'active')
    a('空闲到顶即杀', decideWatchdog({ now: 300_000, startedAt: 0, lastActivity: 0, idleMs: 240_000 }).reason === 'idle')
    a('总时长到顶即杀', decideWatchdog({ now: 900_000, startedAt: 0, lastActivity: 899_000, maxMs: 900_000 }).reason === 'max')
    a(
      '稳定但未到顶继续等',
      decideWatchdog({ now: 10_000, startedAt: 0, lastActivity: 9_000, cpu: 0.1, prevCpu: 0.1, idleMs: 240_000 }).action === 'wait',
    )
    process.exit(ok ? 0 : 1)
  }

  const promptFile = argValue(argv, '--prompt')
  const root = argValue(argv, '--root', process.cwd())
  const sentinel = argValue(argv, '--sentinel')
  const idleMs = Number(argValue(argv, '--idle-ms', '240000'))
  const maxMs = Number(argValue(argv, '--max-ms', '900000'))
  if (!promptFile || !sentinel) return 2
  try {
    mkdirSync(dirname(sentinel), { recursive: true })
  } catch {
    /* 目录建不出也要继续,写哨兵时再兜底 */
  }
  const promptBase = promptFile.split(/[\\/]/).pop()

  const startedAt = Date.now()
  let lastActivity = startedAt
  let lastCpu = null
  let emptyPolls = 0
  for (;;) {
    const procs = sessionPids(promptBase)
    const seen = procs.length > 0
    if (!seen) {
      emptyPolls += 1
      if (emptyPolls >= 3) return 0
      sleep(15_000)
      continue
    }
    emptyPolls = 0
    const cpu = procs.reduce((n, p) => n + p.cpu, 0)
    const decision = decideWatchdog({
      now: Date.now(),
      startedAt,
      lastActivity,
      cpu,
      prevCpu: lastCpu,
      idleMs,
      maxMs,
      seen,
    })
    if (decision.action === 'active') lastActivity = Date.now()
    if (decision.action === 'kill') {
      try {
        writeFileSync(
          sentinel,
          JSON.stringify(
            {
              reason: decision.reason,
              idleMs,
              maxMs,
              pid: process.pid,
              sessionPids: procs.map((p) => p.pid),
              cpu,
              at: new Date().toISOString(),
            },
            null,
            2,
          ),
          'utf8',
        )
      } catch {
        /* 哨兵写不出也要杀,父进程按超时兜底 */
      }
      killTree(procs.map((p) => p.pid))
      return 0
    }
    lastCpu = cpu
    sleep(15_000)
  }
}

/**
 * 父进程调用:启动看门狗并返回 stop()。stop() 杀看门狗并读它是否留下 stalled 哨兵。
 * idleMs 默认 4 分钟;maxMs 由 gates.maxSessionMinutes 控制。
 */
export function startSessionWatchdog({
  promptFile,
  root,
  idleMs = 240_000,
  maxMs = 900_000,
  scriptPath = join(dirname(fileURLToPath(import.meta.url)), 'session-idle-watchdog.mjs'),
} = {}) {
  const id = createHash('sha1').update(String(promptFile)).digest('hex').slice(0, 12)
  const dir = join(root, '.ihui-agent', 'state', 'session-watchdog')
  mkdirSync(dir, { recursive: true })
  const sentinel = join(dir, `${id}.stalled.json`)
  try {
    rmSync(sentinel, { force: true })
  } catch {
    /* 旧哨兵删不掉就下次覆盖 */
  }
  const child = spawn(
    process.execPath,
    [scriptPath, '--prompt', promptFile, '--root', root, '--sentinel', sentinel, '--idle-ms', String(idleMs), '--max-ms', String(maxMs)],
    { detached: true, stdio: 'ignore', windowsHide: true },
  )
  child.unref()
  return {
    id,
    pid: child.pid,
    sentinel,
    stop() {
      try {
        process.kill(child.pid)
      } catch {
        /* 已经退出 */
      }
      let stalled = null
      try {
        stalled = JSON.parse(readFileSync(sentinel, 'utf8'))
      } catch {
        /* 正常结束/无哨兵 */
      }
      return { id, pid: child.pid, sentinel, stalled }
    },
  }
}

const invokedDirectly =
  Boolean(process.argv[1]) && pathToFileURL(process.argv[1]).href === import.meta.url
if (invokedDirectly) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(`❌ session-idle-watchdog: ${e?.message ?? e}`)
    process.exitCode = 2
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
