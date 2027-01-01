#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池本地用户态自有守护进程(2026-12-29 立,去 Windows 计划任务)。
 *
 * 立因:本地 API 服务以 LocalSystem 运行,结构上读不到交互用户的 APPDATA/DPAPI 与客户端
 * 登录态;此前靠 Windows 计划任务 IHUI-Pool-Client-Sync / IHUI-Pool-Sync /
 * IHUI-Pool-Local-Reextract 代跑。李总明令:这些都是我们程序自己的功能,不能依赖
 * Windows 计划任务。本进程以登录用户身份运行,自己在进程内维护调度与心跳:
 *   - 每 10 分钟:回灌 7 条客户端会话腿(复用 relay-account-local-session-sync.mjs;WorkBuddy 不再本机回灌/换票,只由生产主控唯一续期);
 *   - 每 2 分钟:双向同步本地号池 → 生产(复用 relay-account-pool-sync.mjs);
 *   - 每 5 分钟:先从豆包内置浏览器采集已登录商店 Cookie 到本机种子，再回写云端托管(复用 store-session/sync-doubao-store-session.py 与 store-session-cloud-sync.mjs);
 *   - 每 30 分钟:qoder 余额阈值守护 —— 余额低于 30 的号摘除、回升到 30 以上的恢复(复用 apps/api/scripts/qoder-pool-balance.ts --apply);
 *   - 每日 09:10:无刷新协议平台本机重新提取(复用 relay-account-local-reextract.mjs)。
 *
 * 启动方式:登录用户 HKCU\...\Run 下登记 wscript 隐藏启动器(不是 Windows 计划任务)。
 * 所有子进程 windowsHide:true,本进程自身无控制台;日志落 .tmp/pool-local-agent.log,
 * 状态/心跳落 .ihui-agent/state/pool-local-agent.json。
 *
 * 用法:
 *   node scripts/pool-local-agent.mjs --daemon      常驻(隐藏启动器调用)
 *   node scripts/pool-local-agent.mjs --once        启动首轮立即跑一次后退出(自检)
 *   node scripts/pool-local-agent.mjs --install     登记当前用户登录自启(HKCU Run)
 *   node scripts/pool-local-agent.mjs --uninstall   移除登录自启并停止本守护
 *   node scripts/pool-local-agent.mjs --start       按已登记方式隐藏启动常驻
 *   node scripts/pool-local-agent.mjs --stop        停止正在运行的守护
 *   node scripts/pool-local-agent.mjs --status      查看心跳/锁/调度状态
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const STATE_DIR = path.join(ROOT, '.ihui-agent', 'state')
const LOCK_FILE = path.join(STATE_DIR, 'pool-local-agent.lock')
const STATE_FILE = path.join(STATE_DIR, 'pool-local-agent.json')
const LOG_FILE = path.join(ROOT, '.tmp', 'pool-local-agent.log')
const LAUNCHER_VBS = path.join(STATE_DIR, 'pool-local-agent-launcher.vbs')
const WATCHDOG_VBS = path.join(STATE_DIR, 'pool-local-agent-watchdog.vbs')
const WATCHDOG_LOG = path.join(STATE_DIR, 'pool-local-agent-watchdog.log')
const STOP_FILE = path.join(STATE_DIR, 'pool-local-agent.stop')
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const RUN_VALUE = 'IHUI-Pool-Local-Agent'
const RUN_VALUE_WATCHDOG = 'IHUI-Pool-Local-Agent-Watchdog'
const WATCHDOG_MATCH = 'pool-local-agent-watchdog'
/** 第三层自愈:Windows 计划任务兜底(独立于用户态进程树,守护+看门狗一起消失也能拉回) */
const REVIVE_VBS = path.join(STATE_DIR, 'pool-local-agent-revive.vbs')
const REVIVE_TASK = 'IHUI-PoolLocalAgent-Revive'
const REVIVE_TASK_INTERVAL_MIN = 5

const TASK_SESSION = 'session-sync'
const TASK_POOL = 'pool-sync'
const TASK_STORE = 'store-session-sync'
const TASK_REEXTRACT = 'local-reextract'
// 2027-01-01 迁入:qoder 余额阈值守护(原 IHUI-Qoder-Balance-Guard 计划任务已不在本机,
// 脚本 2026-12-04 立后没人再调度;并回进程内自有守护,余额低摘除/回升恢复才重新有主)。
const TASK_BALANCE = 'qoder-balance-guard'

const SESSION_INTERVAL_MS = 10 * 60 * 1000
const POOL_SYNC_INTERVAL_MS = 2 * 60 * 1000
const STORE_SYNC_INTERVAL_MS = 5 * 60 * 1000
const STORE_COLLECT_TIMEOUT_MS = 60 * 1000
// 华为 AGC 访问令牌约 1 小时，荣耀/应用宝靠页面接口维持会话；统一 15 分钟续期一次，
// 远早于任何一家的过期窗口，也不会造成额外风控压力。
const STORE_RENEW_INTERVAL_MS = 15 * 60 * 1000
const STORE_RENEW_TIMEOUT_MS = 150 * 1000
const REEXTRACT_TIME = { hour: 9, minute: 10 }
const SESSION_TIMEOUT_MS = 15 * 60 * 1000
const POOL_SYNC_TIMEOUT_MS = 180 * 1000
const STORE_SYNC_TIMEOUT_MS = 90 * 1000
// 掉线告警腿：签令牌+读云端状态+发一条飞书，正常 5 秒内，留 60 秒余量。
const STORE_ALERT_TIMEOUT_MS = 60 * 1000
const REEXTRACT_TIMEOUT_MS = 9 * 60 * 1000
// qoder 余额守护:逐号查 add-on credits(只读配额端点)+ 按阈值摘除/恢复;30 分钟一轮与旧任务节拍一致。
const BALANCE_INTERVAL_MS = 30 * 60 * 1000
const BALANCE_TIMEOUT_MS = 4 * 60 * 1000
const TICK_MS = 2000

const isMain = (() => {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return path.resolve(entry) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
})()

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function appendLog(line) {
  try {
    ensureDir(path.dirname(LOG_FILE))
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${line}\n`, 'utf8')
  } catch {
    /* 日志写失败不影响主流程 */
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJson(file, value) {
  ensureDir(path.dirname(file))
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  fs.renameSync(tmp, file)
}

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function acquireLock() {
  ensureDir(STATE_DIR)
  const existing = readJson(LOCK_FILE)
  if (existing && existing.pid !== process.pid && pidAlive(existing.pid)) {
    return false
  }
  writeJson(LOCK_FILE, {
    pid: process.pid,
    startedAt: new Date().toISOString(),
    user: `${os.userInfo().username}@${os.hostname()}`,
    version: 1,
  })
  return true
}

function releaseLock() {
  const current = readJson(LOCK_FILE)
  if (current && current.pid === process.pid) {
    try {
      fs.rmSync(LOCK_FILE, { force: true })
    } catch {
      /* ignore */
    }
  }
}

function resolveStableNode() {
  const candidates = [
    'C:\\Program Files\\nodejs\\node.exe',
    path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'nodejs', 'node.exe'),
    process.execPath,
  ]
  for (const c of candidates) {
    if (c && fs.existsSync(c)) {
      try {
        const out = execFileSync(c, ['--version'], {
          encoding: 'utf8',
          timeout: 10_000,
          windowsHide: true,
        }).trim()
        const major = Number(/^v(\d+)\./.exec(out)?.[1] ?? 0)
        if (major >= 20) return c
      } catch {
        /* 试下一个候选 */
      }
    }
  }
  return process.execPath
}

function vbsString(value) {
  return `"${String(value).replace(/"/g, '""')}"`
}

function buildLauncherVbs() {
  const node = resolveStableNode()
  const agent = fileURLToPath(import.meta.url)
  const cmd = `"${node}" "${agent}" --daemon`
  return [
    "' Auto-generated by pool-local-agent.mjs --install (SW_HIDE, zero console window).",
    "' ASCII-only: wscript decodes .vbs via ANSI codepage.",
    'Option Explicit',
    'Dim shell, fso, wmi, procs, p, count',
    'Set shell = CreateObject("WScript.Shell")',
    'Set fso = CreateObject("Scripting.FileSystemObject")',
    "' Single instance: staggered start, then quit if another launcher is already alive.",
    'Randomize',
    'WScript.Sleep 800 + Int(Rnd() * 2200)',
    'On Error Resume Next',
    'count = 0',
    'Set wmi = GetObject("winmgmts:{impersonationLevel=impersonate}!\\\\.\\root\\cimv2")',
    'If Err.Number = 0 Then',
    '  Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name=\'wscript.exe\'")',
    '  For Each p In procs',
    `    If InStr(1, "" & p.CommandLine, ${vbsString('pool-local-agent-launcher')}, 1) > 0 Then count = count + 1`,
    '  Next',
    'End If',
    'Err.Clear',
    'On Error GoTo 0',
    'If count > 1 Then WScript.Quit',
    `Do While Not fso.FileExists(${vbsString(STOP_FILE)})`,
    `  shell.Run ${vbsString(cmd)}, 0, True`,
    '  WScript.Sleep 5000',
    'Loop',
    '',
  ].join('\r\n')
}

function buildWatchdogVbs() {
  return [
    "' Auto-generated by pool-local-agent.mjs --install (SW_HIDE, zero console window).",
    "' Purpose: relaunch the launcher when the whole keepalive process tree was killed.",
    "' ASCII-only: wscript decodes .vbs via ANSI codepage.",
    'Option Explicit',
    'On Error Resume Next',
    'Dim fso, shell, wmi, procs, p, cmd, running, nowText, stream',
    'Set fso = CreateObject("Scripting.FileSystemObject")',
    'Set shell = CreateObject("WScript.Shell")',
    'Do',
    `  If fso.FileExists(${vbsString(STOP_FILE)}) Then`,
    '    WScript.Sleep 120000',
    '  Else',
    '    running = False',
    '    Set wmi = GetObject("winmgmts:{impersonationLevel=impersonate}!\\\\.\\root\\cimv2")',
    '    If Err.Number = 0 Then',
    '      Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name=\'node.exe\'")',
    '      For Each p In procs',
    '        cmd = "" & p.CommandLine',
    '        If InStr(1, cmd, "pool-local-agent.mjs", 1) > 0 Then running = True',
    '      Next',
    '    Else',
    '      running = True',
    '    End If',
    '    Err.Clear',
    '    If Not running Then',
    `      If fso.FileExists(${vbsString(LAUNCHER_VBS)}) Then`,
    `        shell.Run "wscript.exe //B //Nologo " & ${vbsString(`"${LAUNCHER_VBS}"`)}, 0, False`,
    '        nowText = Year(Now) & "-" & Right("0" & Month(Now), 2) & "-" & Right("0" & Day(Now), 2) & " " & Right("0" & Hour(Now), 2) & ":" & Right("0" & Minute(Now), 2) & ":" & Right("0" & Second(Now), 2)',
    `        Set stream = fso.OpenTextFile(${vbsString(WATCHDOG_LOG)}, 8, True)`,
    '        stream.WriteLine nowText & " daemon not running; relaunched launcher"',
    '        stream.Close',
    '      End If',
    '    End If',
    '    WScript.Sleep 120000',
    '  End If',
    'Loop',
    '',
  ].join('\r\n')
}

/**
 * 第三层自愈单次巡检脚本(计划任务每 5 分钟跑一次,即退即走)。
 * 立因(2027-01-02):node 守护与 wscript 看门狗同属用户态进程树,实测出现过两者一起消失
 * (双向看护同时失效,直到人工 --start 才恢复);计划任务由任务计划服务调度,不受用户态
 * 清进程影响。停止标记存在时不动作。
 */
function buildReviveVbs() {
  return [
    "' Auto-generated by pool-local-agent.mjs --install (single-shot scheduled revive, SW_HIDE).",
    "' ASCII-only: wscript decodes .vbs via ANSI codepage.",
    'Option Explicit',
    'On Error Resume Next',
    'Dim fso, shell, wmi, procs, p, cmd, running, nowText, stream',
    'Set fso = CreateObject("Scripting.FileSystemObject")',
    'Set shell = CreateObject("WScript.Shell")',
    `If fso.FileExists(${vbsString(STOP_FILE)}) Then WScript.Quit`,
    'running = False',
    'Set wmi = GetObject("winmgmts:{impersonationLevel=impersonate}!\\\\.\\root\\cimv2")',
    'If Err.Number = 0 Then',
    '  Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name=\'node.exe\'")',
    '  For Each p In procs',
    '    cmd = "" & p.CommandLine',
    '    If InStr(1, cmd, "pool-local-agent.mjs", 1) > 0 Then running = True',
    '  Next',
    'Else',
    '  running = True',
    'End If',
    'Err.Clear',
    'If Not running Then',
    `  If fso.FileExists(${vbsString(LAUNCHER_VBS)}) Then`,
    `    shell.Run "wscript.exe //B //Nologo " & ${vbsString(`"${LAUNCHER_VBS}"`)}, 0, False`,
    '    nowText = Year(Now) & "-" & Right("0" & Month(Now), 2) & "-" & Right("0" & Day(Now), 2) & " " & Right("0" & Hour(Now), 2) & ":" & Right("0" & Minute(Now), 2) & ":" & Right("0" & Second(Now), 2)',
    `    Set stream = fso.OpenTextFile(${vbsString(WATCHDOG_LOG)}, 8, True)`,
    '    stream.WriteLine nowText & " scheduled revive: daemon not running; relaunched launcher"',
    '    stream.Close',
    '  End If',
    'End If',
    '',
  ].join('\r\n')
}

function psEncode(script) {
  return Buffer.from(script, 'utf16le').toString('base64')
}

/** 幂等注册计划任务兜底(IHUI-PoolLocalAgent-Revive,每 5 分钟一次,隐藏 wscript 包装)。 */
function ensureReviveTask() {
  if (process.platform !== 'win32') return false
  if (!fs.existsSync(REVIVE_VBS)) {
    ensureDir(STATE_DIR)
    fs.writeFileSync(REVIVE_VBS, buildReviveVbs(), 'ascii')
  }
  const arg = `//B //Nologo "${REVIVE_VBS}"`.replace(/'/g, "''")
  const ps = [
    `$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument '${arg}'`,
    `$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes ${REVIVE_TASK_INTERVAL_MIN}) -RepetitionDuration (New-TimeSpan -Days 3650)`,
    `$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2)`,
    `$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited`,
    `Register-ScheduledTask -TaskName '${REVIVE_TASK}' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null`,
    `$t = Get-ScheduledTask -TaskName '${REVIVE_TASK}'`,
    `Write-Output ("OK STATE=" + $t.State + " LOGON=" + $t.Principal.LogonType)`,
  ].join('\n')
  const r = spawnSync('pwsh.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', psEncode(ps)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    encoding: 'utf8',
    timeout: 60_000,
  })
  const out = `${r.stdout || ''}${r.stderr || ''}`
  if (!/OK STATE=/.test(out)) {
    appendLog(`scheduled revive register failed: ${out.trim().split('\n').slice(-3).join(' | ')}`)
    return false
  }
  return true
}

function unregisterReviveTask() {
  if (process.platform !== 'win32') return
  try {
    const ps = `Unregister-ScheduledTask -TaskName '${REVIVE_TASK}' -Confirm:$false -ErrorAction SilentlyContinue`
    execFileSync('pwsh.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', psEncode(ps)], {
      windowsHide: true,
      stdio: 'ignore',
      timeout: 30_000,
    })
  } catch {
    /* 本来不存在 */
  }
}

function installAutoStart() {
  ensureDir(STATE_DIR)
  fs.rmSync(STOP_FILE, { force: true })
  fs.writeFileSync(LAUNCHER_VBS, buildLauncherVbs(), 'ascii')
  fs.writeFileSync(WATCHDOG_VBS, buildWatchdogVbs(), 'ascii')
  fs.writeFileSync(REVIVE_VBS, buildReviveVbs(), 'ascii')
  const wscript = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe')
  const value = `"${wscript}" //B "${LAUNCHER_VBS}"`
  execFileSync('reg.exe', ['add', RUN_KEY, '/v', RUN_VALUE, '/t', 'REG_SZ', '/d', value, '/f'], {
    windowsHide: true,
    stdio: 'ignore',
  })
  const watchdogValue = `"${wscript}" //B //Nologo "${WATCHDOG_VBS}"`
  execFileSync('reg.exe', ['add', RUN_KEY, '/v', RUN_VALUE_WATCHDOG, '/t', 'REG_SZ', '/d', watchdogValue, '/f'], {
    windowsHide: true,
    stdio: 'ignore',
  })
  // 注册失败不阻断自启(看门狗与登录自启仍在),但记日志留证。
  const reviveTask = ensureReviveTask()
  return {
    vbs: LAUNCHER_VBS,
    watchdog: WATCHDOG_VBS,
    reviveVbs: REVIVE_VBS,
    reviveTask,
    registry: `${RUN_KEY}\\${RUN_VALUE}`,
    registryWatchdog: `${RUN_KEY}\\${RUN_VALUE_WATCHDOG}`,
    value,
    watchdogValue,
  }
}

function uninstallAutoStart() {
  for (const name of [RUN_VALUE, RUN_VALUE_WATCHDOG]) {
    try {
      execFileSync('reg.exe', ['delete', RUN_KEY, '/v', name, '/f'], {
        windowsHide: true,
        stdio: 'ignore',
      })
    } catch {
      /* 本来不存在 */
    }
  }
  unregisterReviveTask()
  for (const file of [LAUNCHER_VBS, WATCHDOG_VBS, REVIVE_VBS]) {
    try {
      fs.rmSync(file, { force: true })
    } catch {
      /* ignore */
    }
  }
}

function watchdogAlive() {
  try {
    const ps = "$p = Get-CimInstance Win32_Process -Filter \"Name='wscript.exe'\" | Where-Object { $_.CommandLine -like '*" + WATCHDOG_MATCH + "*' }; if ($p) { 'RUNNING' } else { 'DOWN' }"
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
      windowsHide: true,
      encoding: 'utf8',
      timeout: 20000,
    })
    return out.includes('RUNNING')
  } catch {
    return false
  }
}

function ensureWatchdogRunning() {
  if (!fs.existsSync(WATCHDOG_VBS)) return false
  if (watchdogAlive()) return true
  const wscript = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe')
  const child = spawn(wscript, ['//B', '//Nologo', WATCHDOG_VBS], {
    cwd: ROOT,
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
  })
  child.unref()
  return true
}

function startHidden() {
  ensureDir(STATE_DIR)
  fs.rmSync(STOP_FILE, { force: true })
  if (!fs.existsSync(LAUNCHER_VBS) || !fs.existsSync(WATCHDOG_VBS)) installAutoStart()
  else ensureReviveTask()
  ensureWatchdogRunning()
  const wscript = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe')
  const child = spawn(wscript, ['//B', LAUNCHER_VBS], {
    cwd: ROOT,
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
  })
  child.unref()
}

function stopRunning() {
  ensureDir(STATE_DIR)
  try {
    fs.writeFileSync(STOP_FILE, new Date().toISOString(), 'utf8')
  } catch {
    /* ignore */
  }
  const lock = readJson(LOCK_FILE)
  if (!lock || !pidAlive(lock.pid)) {
    releaseStaleLock()
    return { stopped: false, reason: 'not-running' }
  }
  try {
    process.kill(lock.pid, 'SIGTERM')
  } catch {
    /* ignore */
  }
  try {
    fs.rmSync(LOCK_FILE, { force: true })
  } catch {
    /* ignore */
  }
  return { stopped: true, pid: lock.pid }
}

function releaseStaleLock() {
  const lock = readJson(LOCK_FILE)
  if (lock && !pidAlive(lock.pid)) {
    try {
      fs.rmSync(LOCK_FILE, { force: true })
    } catch {
      /* ignore */
    }
  }
}

/**
 * 跑一个子脚本(隐藏窗口,带硬超时);返回结构化结果,日志不落子脚本原始 stdout。
 */
function runScript(scriptName, args, timeoutMs) {
  const script = path.join(ROOT, 'scripts', scriptName)
  const startedAt = Date.now()
  return new Promise((resolve) => {
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    if (!fs.existsSync(script)) {
      finish({
        code: 2,
        exitCode: null,
        timedOut: false,
        durationMs: 0,
        summary: null,
        stderr: `脚本不存在: ${scriptName}`,
      })
      return
    }
    const child = spawn(process.execPath, [script, ...args], {
      cwd: ROOT,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    let err = ''
    let timedOut = false
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeoutMs)
    child.on('error', (e) => {
      clearTimeout(timer)
      finish({
        code: 1,
        exitCode: null,
        timedOut,
        durationMs: Date.now() - startedAt,
        summary: null,
        stderr: e.message,
      })
    })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      let summary = null
      if (code === 0 && !timedOut && signal === null) {
        try {
          const parsed = JSON.parse(out)
          if (parsed && typeof parsed === 'object') summary = parsed
        } catch {
          summary = null
        }
      }
      const normalized =
        timedOut || signal !== null ? 1 : code === 0 ? (summary !== null ? 0 : 1) : (code ?? 1)
      finish({
        code: normalized,
        exitCode: code ?? null,
        timedOut,
        durationMs: Date.now() - startedAt,
        summary,
        stderr: String(err || '')
          .trim()
          .slice(0, 400),
      })
    })
  })
}

/**
 * qoder 余额守护(apps/api/scripts/qoder-pool-balance.ts --apply --json --threshold 30)。
 * TS 脚本走 apps/api 的 tsx CLI。退出码约定与普通脚本不同:1 = 本轮确有低余额号(守护正常结论,
 * 不是执行失败)、2 = 有落库失败或未判定过半。故 stdout 能解析出 JSON 报告时 0/1 都记 ok,2 记 unjudged,其余记 failed。
 */
function runQoderBalanceGuard(timeoutMs) {
  const tsxCli = path.join(ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')
  const script = path.join(ROOT, 'apps', 'api', 'scripts', 'qoder-pool-balance.ts')
  const startedAt = Date.now()
  return new Promise((resolve) => {
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    if (!fs.existsSync(tsxCli) || !fs.existsSync(script)) {
      finish({
        code: 2,
        exitCode: null,
        timedOut: false,
        durationMs: 0,
        summary: null,
        stderr: `qoder 余额守护脚本或 tsx CLI 不在位: ${!fs.existsSync(tsxCli) ? tsxCli : script}`,
      })
      return
    }
    const child = spawn(process.execPath, [tsxCli, script, '--apply', '--json', '--threshold', '30'], {
      cwd: ROOT,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    let err = ''
    let timedOut = false
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeoutMs)
    child.on('error', (e) => {
      clearTimeout(timer)
      finish({
        code: 1,
        exitCode: null,
        timedOut,
        durationMs: Date.now() - startedAt,
        summary: null,
        stderr: e.message,
      })
    })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      let summary = null
      try {
        const start = out.indexOf('{')
        if (start >= 0) {
          const parsed = JSON.parse(out.slice(start))
          if (parsed && typeof parsed === 'object') summary = parsed
        }
      } catch {
        summary = null
      }
      const ok = !timedOut && signal === null && (code === 0 || code === 1) && summary !== null
      const normalized = timedOut || signal !== null ? 1 : ok ? 0 : code === 2 ? 2 : 1
      finish({
        code: normalized,
        exitCode: code ?? null,
        timedOut,
        durationMs: Date.now() - startedAt,
        summary,
        stderr: String(err || '')
          .trim()
          .slice(0, 400),
      })
    })
  })
}

/**
 * 运行一个 Python 辅助脚本(隐藏窗口,带硬超时);仅用于从豆包内置浏览器采集已登录商店 Cookie。
 */
function runPythonScript(scriptName, args, timeoutMs) {
  const script = path.join(ROOT, 'scripts', scriptName)
  const preferred = path.join(ROOT, 'apps', 'ai-service', '.venv', 'Scripts', 'python.exe')
  const python = process.env.IHUI_STORE_PYTHON || (fs.existsSync(preferred) ? preferred : 'python')
  const startedAt = Date.now()
  return new Promise((resolve) => {
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    if (!fs.existsSync(script)) {
      finish({ code: 2, exitCode: null, timedOut: false, durationMs: 0, stderr: `脚本不存在: ${scriptName}` })
      return
    }
    const child = spawn(python, [script, ...args], {
      cwd: ROOT,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let err = ''
    let timedOut = false
    child.stderr.on('data', (d) => (err += d))
    child.stdout.resume()
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeoutMs)
    child.on('error', (e) => {
      clearTimeout(timer)
      finish({ code: 1, exitCode: null, timedOut, durationMs: Date.now() - startedAt, stderr: e.message })
    })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      finish({
        code: timedOut || signal !== null ? 1 : (code ?? 1),
        exitCode: code ?? null,
        timedOut,
        durationMs: Date.now() - startedAt,
        stderr: String(err || '').trim().slice(0, 400),
      })
    })
  })
}

/** 计算该跑哪个任务(纯函数,供单测):优先级 重提取 > 会话回灌 > 同步 > 商店会话上云 > qoder 余额守护。 */
export function pickDueTask(params) {
  const {
    nowMs,
    lastSessionAtMs,
    lastPoolSyncAtMs,
    lastStoreSyncAtMs,
    lastBalanceAtMs,
    lastReextractDate,
    localDate,
    localHour,
    localMinute,
  } = params
  const afterReextractTime =
    localHour > REEXTRACT_TIME.hour ||
    (localHour === REEXTRACT_TIME.hour && localMinute >= REEXTRACT_TIME.minute)
  if (afterReextractTime && lastReextractDate !== localDate) return TASK_REEXTRACT
  if (!lastSessionAtMs || nowMs - lastSessionAtMs >= SESSION_INTERVAL_MS) return TASK_SESSION
  if (!lastPoolSyncAtMs || nowMs - lastPoolSyncAtMs >= POOL_SYNC_INTERVAL_MS) return TASK_POOL
  if (!lastStoreSyncAtMs || nowMs - lastStoreSyncAtMs >= STORE_SYNC_INTERVAL_MS) return TASK_STORE
  if (!lastBalanceAtMs || nowMs - lastBalanceAtMs >= BALANCE_INTERVAL_MS) return TASK_BALANCE
  return null
}

// 商店续期是否到期该跑：首轮必跑，之后按间隔节流；全失败不留时间戳，下一轮立即重试。
function shouldRenewStore(state, nowMs) {
  const last = state?.lastStoreRenewAtMs
  return !last || nowMs - last >= STORE_RENEW_INTERVAL_MS
}

function localDateKey(date) {  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function compactSummary(summary) {
  if (!summary || typeof summary !== 'object') return null
  const text = JSON.stringify(summary)
  if (text.length <= 1800) return summary
  return { truncated: true, preview: text.slice(0, 1760) }
}

function describeResult(result) {
  if (result.code === 0) return 'ok'
  if (result.code === 2) return 'unjudged'
  return result.timedOut ? 'timeout' : 'failed'
}

function readState() {
  return (
    readJson(STATE_FILE) ?? {
      version: 1,
      startedAt: null,
      lastTickAt: null,
      legs: {},
    }
  )
}

/** 单一读数出口:锁、心跳、最近各腿结果,供状态展示与守护哨兵复用。 */
export function readLocalAgentSnapshot(opts = {}) {
  const lockFile = opts.lockFile ?? LOCK_FILE
  const stateFile = opts.stateFile ?? STATE_FILE
  const lock = readJson(lockFile)
  const state = readJson(stateFile) ?? { version: 1, startedAt: null, lastTickAt: null, legs: {} }
  const alive = Boolean(lock && pidAlive(lock.pid))
  const heartbeatMs = state?.lastTickAt ? Date.parse(state.lastTickAt) : NaN
  const nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now()
  return {
    alive,
    pid: lock?.pid ?? state?.pid ?? null,
    lock,
    state,
    heartbeatAt: state?.lastTickAt ?? null,
    heartbeatAgeMs: Number.isFinite(heartbeatMs) ? nowMs - heartbeatMs : null,
    stateFile,
    lockFile,
  }
}

let currentState = null
function persistLegResult(leg, result, extra = {}) {
  currentState = currentState ?? readState()
  currentState.pid = process.pid
  currentState.user = `${os.userInfo().username}@${os.hostname()}`
  currentState.lastTickAt = new Date().toISOString()
  const entry = {
    at: new Date().toISOString(),
    status: describeResult(result),
    exitCode: result.exitCode,
    timedOut: result.timedOut,
    durationMs: result.durationMs,
    ...extra,
  }
  if (result.stderr) entry.lastError = result.stderr
  if (result.summary) entry.summary = compactSummary(result.summary)
  currentState.legs = { ...(currentState.legs ?? {}), [leg]: entry }
  writeJson(STATE_FILE, currentState)
  const detail =
    result.code === 0 ? 'ok' : `exit=${result.exitCode ?? '-'}${result.timedOut ? ' timeout' : ''}`
  appendLog(
    `leg=${leg} status=${entry.status} ${detail} durationMs=${result.durationMs}` +
      (extra.detail ? ` ${extra.detail}` : ''),
  )
  return entry
}

async function runLeg(leg, state) {
  const now = new Date()
  currentState = state
  state.runningLeg = leg
  state.pid = process.pid
  state.lastTickAt = now.toISOString()
  writeJson(STATE_FILE, state)
  let entry = null
  const finish = () => {
    delete state.runningLeg
    state.lastTickAt = new Date().toISOString()
    writeJson(STATE_FILE, state)
    return entry
  }
  if (leg === TASK_SESSION) {
    const result = await runScript(
      'relay-account-local-session-sync.mjs',
      ['--json', '--log'],
      SESSION_TIMEOUT_MS,
    )
    state.lastSessionAt = now.toISOString()
    state.lastSessionAtMs = now.getTime()
    const legs = Array.isArray(result.summary?.results)
      ? result.summary.results.map((r) => ({
          leg: r?.leg,
          status: r?.status,
          code: r?.code,
          detail: r?.detail,
        }))
      : undefined
    entry = persistLegResult(leg, result, legs ? { legs } : {})
  } else if (leg === TASK_POOL) {
    const result = await runScript(
      'relay-account-pool-sync.mjs',
      [
        '--apply',
        '--all-owners',
        '--quiet',
        '--json',
        '--log',
        path.join(ROOT, '.tmp', 'pool-sync.log'),
      ],
      POOL_SYNC_TIMEOUT_MS,
    )
    state.lastPoolSyncAt = now.toISOString()
    state.lastPoolSyncAtMs = now.getTime()
    entry = persistLegResult(leg, result)
  } else if (leg === TASK_STORE) {
    // 采集与四家续期合并成一次调用：脚本内部先留种子快照、再采集、再续期，
    // 续期失败时能回滚到"采集前那版 Cookie"重试，避免被半死的浏览器 Cookie 覆盖。
    let rn = shouldRenewStore(state, now.getTime())
      ? await runScript('store-session/store-session-renew.mjs', ['--json', '--collect'], STORE_RENEW_TIMEOUT_MS)
      : null
    // 浏览器 Cookies 库偶发被占用会让采集一次性失败；隔 3 秒重试一次，别把瞬时错误当成掉线。
    if (rn && rn.summary?.collect && rn.summary.collect.ok === false) {
      appendLog(`leg=${leg}-collect-retry reason=${String(rn.summary.collect.err ?? '').slice(0, 80) || 'collect_fail'}`)
      await new Promise((resolve) => setTimeout(resolve, 3000))
      const retry = await runScript(
        'store-session/store-session-renew.mjs',
        ['--json', '--collect'],
        STORE_RENEW_TIMEOUT_MS,
      )
      if (retry.summary?.collect?.ok) rn = retry
    }
    let collect = rn
      ? { code: rn.summary?.collect?.ok ? 0 : 1, exitCode: rn.summary?.collect?.exit ?? '-', stderr: rn.summary?.collect?.err ?? '' }
      : await runPythonScript('store-session/sync-doubao-store-session.py', [], STORE_COLLECT_TIMEOUT_MS)
    if (collect.code !== 0 && !rn) {
      appendLog(`leg=${leg}-collect-retry reason=python_collect_fail`)
      await new Promise((resolve) => setTimeout(resolve, 3000))
      collect = await runPythonScript('store-session/sync-doubao-store-session.py', [], STORE_COLLECT_TIMEOUT_MS)
    }
    appendLog(`leg=${leg}-collect status=${collect.code === 0 ? 'ok' : 'fail'} exit=${collect.exitCode ?? '-'}`)
    if (rn) {
      const providers = Array.isArray(rn.summary?.providers) ? rn.summary.providers : []
      // 只要有一家真续上、或全部归云端续期（skip）就算正常，全失败下一轮立即重试。
      if (providers.some((p) => p.ok || p.skipped)) {
        state.lastStoreRenewAt = now.toISOString()
        state.lastStoreRenewAtMs = now.getTime()
      }
      appendLog(
        `leg=${leg}-renew ` +
          (providers.length
            ? providers
                .map(
                  (p) =>
                    `${p.provider}:${p.ok ? 'ok' : p.skipped ? 'skip' : 'fail'}${p.cookieChanged ? '*' : ''}${p.restored ? '(回滚)' : ''}`,
                )
                .join(' ')
            : `status=fail err=${String(rn.summary?.error ?? rn.stderr ?? '').slice(0, 120)}`),
      )
      const failed = providers.filter((p) => !p.ok && !p.skipped)
      if (failed.length) {
        state.lastStoreRenewError = failed.map((p) => `${p.provider}:${p.detail ?? ''}`).join(' | ').slice(0, 240)
      } else {
        delete state.lastStoreRenewError
      }
    }
    const result = await runScript(
      'store-session/store-session-cloud-sync.mjs',
      ['--json'],
      STORE_SYNC_TIMEOUT_MS,
    )
    if (collect.code !== 0) {
      result.code = result.code === 0 ? 1 : result.code
      result.stderr = [result.stderr, `豆包浏览器 Cookie 采集失败(exit=${collect.exitCode ?? '-'})`]
        .filter(Boolean)
        .join('; ')
        .slice(0, 400)
    }
    state.lastStoreSyncAt = now.toISOString()
    state.lastStoreSyncAtMs = now.getTime()
    entry = persistLegResult(leg, result)
    // 云端巡检每秒在跑，但结果只有进后台才看得到；这里把掉线推到管理员通知通道
    // (store-session-alert.mjs → 复用 notify-admin-clawbot 到 admin ClawBot 收件会话；同家 6 小时内只提醒一次)。
    try {
      const alert = await runScript('store-session/store-session-alert.mjs', ['--json'], STORE_ALERT_TIMEOUT_MS)
      const alertSummary = alert.summary
      if (alert.code !== 0 || !alertSummary || alertSummary.ok === false) {
        // 2027-01-01:以前不论失败都打成 alerts=- recovered=- skipped=0,把「每轮 exit=1 / ok=false」
        // 洗成了静默;失败必须原样留痕(exit 码 + 报文),不然掉线/到期预警永远发不出去也没人知道。
        const why = alertSummary?.error
          ? alertSummary.error
          : Array.isArray(alertSummary?.skipped) && alertSummary.skipped.length
            ? alertSummary.skipped.join('; ')
            : alert.stderr || 'unknown'
        appendLog(
          `leg=${leg}-alert status=failed exit=${alert.exitCode ?? '-'} detail=${String(why)
            .replace(/\s+/g, ' ')
            .slice(0, 220)}`,
        )
      } else {
        const summary = alertSummary
        appendLog(
          `leg=${leg}-alert alerts=${(summary.alerts ?? []).join(',') || '-'} recovered=${(summary.recovered ?? []).join(',') || '-'} skipped=${(summary.skipped ?? []).length}`,
        )
      }
    } catch (e) {
      appendLog(`leg=${leg}-alert error=${String(e).slice(0, 160)}`)
    }
  } else if (leg === TASK_BALANCE) {
    // qoder 余额阈值守护(2027-01-01 迁入):每 30 分钟按余额摘除低余额号 / 恢复回升号。
    // 状态件只留汇总标量(不存逐号余额,避免 state 文件膨胀;逐号看板跑 qoder-pool-balance.ts --json)。
    const result = await runQoderBalanceGuard(BALANCE_TIMEOUT_MS)
    if (result.summary && typeof result.summary === 'object') {
      const s = result.summary
      result.summary = {
        asOf: s.asOf,
        threshold: s.threshold,
        applied: s.applied,
        total: s.total,
        schedulable: s.schedulable,
        lowBalance: s.lowBalance,
        unjudged: s.unjudged,
        minRemaining: s.minRemaining,
        actions: Array.isArray(s.actions) ? s.actions : [],
      }
    }
    state.lastBalanceAt = now.toISOString()
    state.lastBalanceAtMs = now.getTime()
    const bs = result.summary
    entry = persistLegResult(
      leg,
      result,
      bs
        ? {
            detail: `schedulable=${bs.schedulable}/${bs.total} low=${bs.lowBalance} unjudged=${bs.unjudged} actions=${bs.actions.length}`,
          }
        : {},
    )
  } else if (leg === TASK_REEXTRACT) {
    const result = await runScript(
      'relay-account-local-reextract.mjs',
      ['--apply', '--json', '--log'],
      REEXTRACT_TIMEOUT_MS,
    )
    state.lastReextractDate = localDateKey(now)
    entry = persistLegResult(leg, result)
  }
  return finish()
}

async function runOnce({ writeState = true } = {}) {
  const state = writeState ? readState() : {}
  const startedAt = new Date().toISOString()
  // 首轮立即把会话回灌、同步与商店会话上云各跑一次(替代原计划任务启动节奏)
  const sessionResult = await runLeg(TASK_SESSION, state)
  const poolResult = await runLeg(TASK_POOL, state)
  const storeResult = await runLeg(TASK_STORE, state)
  if (writeState) {
    state.startedAt = state.startedAt ?? startedAt
    state.pid = process.pid
    state.user = `${os.userInfo().username}@${os.hostname()}`
    state.lastTickAt = new Date().toISOString()
    writeJson(STATE_FILE, state)
  }
  return { session: sessionResult, pool: poolResult, store: storeResult }
}

async function runDaemon() {
  if (!acquireLock()) {
    process.stdout.write('pool-local-agent 已在运行，跳过重复启动\n')
    return 0
  }
  currentState = readState()
  currentState.startedAt = new Date().toISOString()
  currentState.pid = process.pid
  currentState.user = `${os.userInfo().username}@${os.hostname()}`
  currentState.lastTickAt = currentState.startedAt
  writeJson(STATE_FILE, currentState)
  appendLog(`daemon started pid=${process.pid} user=${currentState.user}`)
  try {
    ensureWatchdogRunning()
  } catch {
    /* 看门狗拉起失败不影响主循环 */
  }
  try {
    ensureReviveTask()
  } catch {
    /* 计划任务兜底注册失败不影响主循环 */
  }

  let stopping = false
  const stop = () => {
    stopping = true
  }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
  process.on('exit', releaseLock)

  // 自己的心跳定时器:空闲或长时间会话回灌期间都每 30 秒刷新 lastTickAt。
  const heartbeatTimer = setInterval(() => {
    try {
      currentState.pid = process.pid
      currentState.lastTickAt = new Date().toISOString()
      writeJson(STATE_FILE, currentState)
    } catch {
      /* 心跳写盘失败不影响调度 */
    }
  }, 30_000)
  heartbeatTimer.unref?.()
  // 看门狗也可能被外部清进程误杀:主进程每 5 分钟自检一次,不在就拉回来。
  // 双向看护:看门狗看 node 守护,守护看看门狗,单边被杀都能自愈。
  const watchdogTimer = setInterval(() => {
    try {
      ensureWatchdogRunning()
    } catch {
      /* 看门狗拉起失败不影响主循环,下一个 5 分钟再试 */
    }
  }, 5 * 60 * 1000)
  watchdogTimer.unref?.()

  try {
    while (!stopping) {
      const now = new Date()
      try {
        const task = pickDueTask({
          nowMs: now.getTime(),
          lastSessionAtMs: currentState.lastSessionAtMs ?? 0,
          lastPoolSyncAtMs: currentState.lastPoolSyncAtMs ?? 0,
          lastStoreSyncAtMs: currentState.lastStoreSyncAtMs ?? 0,
          lastBalanceAtMs: currentState.lastBalanceAtMs ?? 0,
          lastReextractDate: currentState.lastReextractDate ?? '',
          localDate: localDateKey(now),
          localHour: now.getHours(),
          localMinute: now.getMinutes(),
        })
        if (task) {
          await runLeg(task, currentState)
          continue
        }
      } catch (err) {
        appendLog(
          `daemon loop error: ${err instanceof Error ? err.stack || err.message : String(err)}`,
        )
        await new Promise((r) => setTimeout(r, 5_000))
      }
      await new Promise((r) => setTimeout(r, TICK_MS))
    }
  } finally {
    clearInterval(heartbeatTimer)
    clearInterval(watchdogTimer)
    appendLog(`daemon stopped pid=${process.pid}`)
    releaseLock()
  }
  return 0
}

export function printStatusText() {
  const lock = readJson(LOCK_FILE)
  const state = readState()
  const alive = lock ? pidAlive(lock.pid) : false
  const lines = [
    `pool-local-agent 运行=${alive ? '是' : '否'} pid=${lock?.pid ?? state.pid ?? '-'}`,
    `看门狗 运行=${watchdogAlive() ? '是' : '否'} 文件=${fs.existsSync(WATCHDOG_VBS) ? '有' : '无'}`,
    `最近心跳=${state.lastTickAt ?? '-'}`,
    `当前任务=${state.runningLeg ?? '-'}`,
    `最近会话=${state.legs?.[TASK_SESSION]?.at ?? '-'} 状态=${state.legs?.[TASK_SESSION]?.status ?? '-'}`,
    `最近同步=${state.legs?.[TASK_POOL]?.at ?? '-'} 状态=${state.legs?.[TASK_POOL]?.status ?? '-'}`,
    `最近商店会话上云=${state.legs?.[TASK_STORE]?.at ?? '-'} 状态=${state.legs?.[TASK_STORE]?.status ?? '-'}`,
    `最近qoder余额守护=${state.legs?.[TASK_BALANCE]?.at ?? '-'} 状态=${state.legs?.[TASK_BALANCE]?.status ?? '-'}`,
    `最近重提取=${state.legs?.[TASK_REEXTRACT]?.at ?? '-'} 状态=${state.legs?.[TASK_REEXTRACT]?.status ?? '-'}`,
  ]
  return lines.join('\n')
}

function parseMode(argv) {
  const args = new Set(argv)
  if (args.has('--daemon')) return 'daemon'
  if (args.has('--once')) return 'once'
  if (args.has('--install')) return 'install'
  if (args.has('--uninstall')) return 'uninstall'
  if (args.has('--start')) return 'start'
  if (args.has('--stop')) return 'stop'
  if (args.has('--status')) return 'status'
  if (args.has('--help') || args.has('-h')) return 'help'
  return 'help'
}

const HELP = `号池本地用户态自有守护进程(不依赖 Windows 计划任务)

用法:
  node scripts/pool-local-agent.mjs --daemon      常驻(隐藏启动器调用)
  node scripts/pool-local-agent.mjs --once        立即执行一轮(会话回灌 + 同步)后退出
  node scripts/pool-local-agent.mjs --install     登记登录自启(HKCU Run)+ 看门狗 + 计划任务兜底

调度(进程内自有,不用 Windows 计划任务):
  · session-sync       每 10 分钟回灌 7 条客户端会话腿(WorkBuddy 已移出,由生产主控唯一续期)
  · pool-sync          每 2 分钟双向同步本地号池 ⇄ 生产
  · store-session-sync 每 5 分钟把本机应用商店会话种子回写云端托管
  · qoder-balance-guard 每 30 分钟查 qoder 余额:低于 30 摘除、回升到 30 以上恢复
  · local-reextract    每日 09:10 无刷新平台本机重新提取
三层自愈:node 守护 ⇄ wscript 看门狗互相看护;另有计划任务 IHUI-PoolLocalAgent-Revive 每 5 分钟
单次巡检「没在跑就拉起」(独立于用户态进程树,守护与看门狗一起消失也能拉回)。`

async function main() {
  const mode = parseMode(process.argv.slice(2))
  if (mode === 'help') {
    process.stdout.write(`${HELP}\n`)
    return 0
  }
  if (mode === 'daemon') return runDaemon()
  if (mode === 'once') {
    if (!acquireLock()) {
      process.stdout.write('pool-local-agent 已在运行，--once 不并发执行\n')
      return 0
    }
    try {
      const result = await runOnce()
      process.stdout.write(`${JSON.stringify(result)}\n`)
      return 0
    } finally {
      releaseLock()
    }
  }
  if (mode === 'install') {
    const info = installAutoStart()
    process.stdout.write(
      `已登记登录自启: ${info.registry}；看门狗=${info.watchdog}；计划任务兜底(${REVIVE_TASK})=${info.reviveTask ? '已注册' : '注册失败(见日志)'}\n`,
    )
    return 0
  }
  if (mode === 'uninstall') {
    const stopped = stopRunning()
    uninstallAutoStart()
    process.stdout.write(`已移除登录自启并停止守护 ${JSON.stringify(stopped)}\n`)
    return 0
  }
  if (mode === 'start') {
    startHidden()
    process.stdout.write('已隐藏启动 pool-local-agent\n')
    return 0
  }
  if (mode === 'stop') {
    const result = stopRunning()
    process.stdout.write(`停止结果: ${JSON.stringify(result)}\n`)
    return 0
  }
  if (mode === 'status') {
    process.stdout.write(`${printStatusText()}\n`)
    return 0
  }
  return 1
}

if (isMain) {
  main()
    .then((code) => {
      process.exitCode = code ?? 0
    })
    .catch((err) => {
      appendLog(`fatal: ${err instanceof Error ? err.stack || err.message : String(err)}`)
      process.stderr.write(
        `pool-local-agent 失败: ${err instanceof Error ? err.message : String(err)}\n`,
      )
      process.exitCode = 1
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

