// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * scripts/ensure-ai-service-residency.mjs — 签到常驻腿的幂等执行体(2026-11-16 机主裁决配套)
 *
 * 语义(每 ~30 分钟由计划任务「IHUI AI Service Signin Residency」经隐藏 vbs 调起一次):
 *   1. GET http://127.0.0.1:8803/health ⇒ 在位 ⇒ 零动作退出(不重复拉、不打第二条链);
 *   2. 不在位 ∧ pid 账本进程仍在 ⇒ 判「加载中/无应答但进程活着」⇒ 本轮让位(防把未就绪
 *      的服务顶成双实例撞端口,§12i 并发让位同型失效方向);
 *   3. 不在位 ∧ 无活进程 ⇒ spawn detached uvicorn(venv python -m uvicorn 优先,回落 uv run;
 *      单 worker 硬守卫见 runtime lib)⇒ 写 pid 账本 + 日志一行;
 *   4. 任何取不到输入的情形(运行时选不出来/spawn 失败)⇒ exit 2 显式「未判定」点名原因,
 *      绝不记绿也绝不冒红(§0.3)。
 * env 装配 = 根 .env 打底 ∪ apps/api/.env 覆盖 + 「CHECKIN_CRON_ENABLED 未设置则 true」
 * (run-ai.ps1:59 同一注入语义)。
 *
 * 用法:
 *   node scripts/ensure-ai-service-residency.mjs            # = --ensure
 *   node scripts/ensure-ai-service-residency.mjs --ensure    --quiet
 *   node scripts/ensure-ai-service-residency.mjs --status    # 人读全量读数(含实际实例数/监听者)
 *   node scripts/ensure-ai-service-residency.mjs --stop      # 收自己拉起的那枚(账本+创建时刻双匹配)
 *   node scripts/ensure-ai-service-residency.mjs --prune-strays [--apply]
 *        # 清反复手工重启留下的多余实例(默认预演;判据见 lib.planStrayPrune)
 */
// CLI 输出出口(与 check-*/pool 系列同形态:stdout 走 write,告警走 console.error)
import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  parseEnvFileText,
  mergeEnvLayers,
  withResidencyDefaults,
  selectRuntimeEntry,
  guardSingleWorker,
  healthProbeUrl,
  serializePidRecord,
  parsePidRecord,
  shouldRotateLog,
  planStrayPrune,
  summarizeInstanceFleet,
  UVICORN_CMD_PATTERN,
  PID_FILE_NAME,
  LOG_FILE_NAME,
} from './lib/ai-service-residency-runtime.mjs'
import { resolvePowerShell } from './lib/pwsh-bin.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** stdout 单出口:仓库惯例不用 console.log(lint no-console 只放行 warn/error/info) */
function out(text) {
  process.stdout.write(String(text) + '\n')
}
const AI_DIR = path.join(ROOT, 'apps', 'ai-service')
const STATE_DIR = path.join(ROOT, '.ihui-agent', 'state')
const PID_FILE = path.join(STATE_DIR, PID_FILE_NAME)
const LOG_FILE = path.join(STATE_DIR, LOG_FILE_NAME)

function logLine(text) {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true })
    if (shouldRotateLog({ sizeBytes: fs.statSync(LOG_FILE).size })) {
      const tail = fs.readFileSync(LOG_FILE, 'utf8').slice(-512 * 1024)
      fs.writeFileSync(LOG_FILE, `[rotated ${new Date().toISOString()}]\n${tail}`, 'utf8')
    }
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${text}\n`, 'utf8')
  } catch {
    /* 日志写不进不影响主判据(账本与端口才是真相) */
  }
}

async function probeHealth(timeoutMs = 3000) {
  const url = healthProbeUrl()
  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    return resp.ok
  } catch {
    return false
  }
}

/** CIM 取指定 pid 的创建时刻(毫秒);§12 deploy-lock 教训:判活的 pidStart 必须量自被问的那个 pid。 */
function procStartMsOf(pid) {
  const r = spawnSync(
    resolvePowerShell(),
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      `$p=Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}'; if ($p) { $p.CreationDate.ToUniversalTime().ToString('o') } else { 'GONE' }`,
    ],
    { windowsHide: true, timeout: 12_000, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' },
  )
  // spawnSync 没有 .ok 属性(那是自包装 helper 的字段)——判活只看退出码。
  // 教训(2026-11-16 本机实测):r.ok 恒 undefined ⇒ alive 恒 false ⇒ 冷启动窗口会误拉第二实例。
  // culture 坑同批修:CreationDate 直接 ToUniversalTime().ToString('o'),不经 [DateTime]::Parse 的区域格式。
  const text = String(r.stdout ?? '').trim()
  if (r.status !== 0 || !text || text === 'GONE') return null
  const ms = Date.parse(text)
  return Number.isFinite(ms) ? ms : null
}

function readPidRecord() {
  try {
    return parsePidRecord(fs.readFileSync(PID_FILE, 'utf8'))
  } catch {
    return null
  }
}

function pidAlive(rec) {
  if (!rec) return false
  return procStartMsOf(rec.pid) !== null
}

/**
 * 实际在跑的 uvicorn 实例清单 + 8803 监听者(2026-12-11 立)。
 * 立因:12 对实例堆在一起的那次,--status 只读账本那一枚 pid,一路显示「一切正常」,
 * 正是这个盲区让堆积无人发现。取不到 ⇒ error 字段点名,调用侧按「未判定」处理(不猜)。
 */
function readFleet() {
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    // epoch 必须用 DateTimeOffset 直取毫秒：`[datetime]'1970-01-01T00:00:00Z'` 在 PowerShell
    // 里会落成本地时间的 1970-01-01 00:00，相减平白少 8 小时，把"刚起的进程"算成 8 小时前。
    `$items=@(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine -match '${UVICORN_CMD_PATTERN}' } | ForEach-Object { '{"pid":'+$_.ProcessId+',"parentPid":'+$_.ParentProcessId+',"createdAtMs":'+[int64]([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds()+'}' })`,
    '$listener=Get-NetTCPConnection -LocalPort 8803 -State Listen | Select-Object -First 1 -ExpandProperty OwningProcess',
    "$lp = if ($listener) { [string]$listener } else { 'null' }",
    `'{"instances":['+($items -join ',')+'],"listenerPid":'+$lp+'}'`,
  ].join('; ')
  const r = spawnSync(
    resolvePowerShell(),
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { windowsHide: true, timeout: 20_000, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' },
  )
  if (r.status !== 0) {
    return { instances: [], listenerPid: null, error: `进程/端口查询失败(exit ${r.status})` }
  }
  try {
    const parsed = JSON.parse(String(r.stdout ?? '').trim() || '{}')
    const instances = Array.isArray(parsed.instances)
      ? parsed.instances.filter((i) => Number.isInteger(i?.pid))
      : []
    const listenerPid = Number.isInteger(parsed.listenerPid) ? parsed.listenerPid : null
    return { instances, listenerPid }
  } catch (e) {
    return {
      instances: [],
      listenerPid: null,
      error: `读数解析失败:${e instanceof Error ? e.message : String(e)}`,
    }
  }
}

/** 结束一个进程:先 process.kill,EPERM 再退 taskkill(高完整性进程只有后者可能通)。 */
function killPid(pid) {
  try {
    process.kill(pid)
    return { ok: true, via: 'kill', detail: '' }
  } catch {
    /* 落到 taskkill */
  }
  const r = spawnSync('taskkill', ['/F', '/PID', String(pid)], {
    windowsHide: true,
    timeout: 15_000,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  })
  return {
    ok: r.status === 0,
    via: 'taskkill',
    detail: String(r.stderr ?? r.stdout ?? '').trim(),
  }
}

/**
 * 账本自愈:procStart 缺位(早期判活 bug 期间落盘的 '- ' 形)时回测补写。
 * 依据链:pid 与账本一致 ∧ CIM 查到其在位 ⇒ 当前创建时刻即"那枚进程"的创建时刻,可信。
 * 补不上(读不到)⇒ 不动账,让调用侧维持保守判定(失效方向永不变成"放行杀")。
 */
function healPidLedger(rec) {
  if (!rec || rec.procStartMs !== null) return rec
  const now = procStartMsOf(rec.pid)
  if (now === null) return rec
  const fixed = serializePidRecord({ pid: rec.pid, procStartMs: now })
  if (fixed) fs.writeFileSync(PID_FILE, `${fixed}\n`, 'utf8')
  return { pid: rec.pid, procStartMs: now }
}

async function loadChildEnv() {
  const read = (p) => {
    try {
      return parseEnvFileText(fs.readFileSync(p, 'utf8'))
    } catch {
      return {}
    }
  }
  const merged = mergeEnvLayers(
    read(path.join(ROOT, '.env')),
    read(path.join(ROOT, 'apps', 'api', '.env')),
  )
  return withResidencyDefaults({ ...process.env, ...merged })
}

function pickRuntime() {
  const venvDir = path.join(AI_DIR, '.venv')
  const py = path.join(venvDir, 'Scripts', 'python.exe')
  const venvPython = fs.existsSync(py) ? py : null
  let uvicornImportable = false
  if (venvPython) {
    const check = spawnSync(venvPython, ['-c', 'import uvicorn'], {
      windowsHide: true,
      timeout: 30_000,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
    })
    uvicornImportable = check.status === 0
  }
  const uvCandidates = [
    process.env.IHUI_UV_PATH,
    'C:\\Program Files\\Loomy\\resources\\uv\\win32-x64\\uv.exe',
  ].filter((p) => p && fs.existsSync(p))
  return selectRuntimeEntry({ venvPython, uvExe: uvCandidates[0] ?? null, uvicornImportable })
}

async function doEnsure({ quiet }) {
  if (await probeHealth()) {
    healPidLedger(readPidRecord()) // 常态(在位)也要补账,否则 stop 侧永远缺时刻可证
    if (!quiet) out('RESIDENT ok — ai-service 在位,零动作')
    return 0
  }
  const rec = healPidLedger(readPidRecord())
  if (pidAlive(rec)) {
    if (!quiet) out('AWAIT — pid 账本进程仍在(疑加载中),本轮让位,不拉第二实例')
    logLine(`AWAIT pid=${rec.pid}`)
    return 0
  }
  const runtime = pickRuntime()
  if (!runtime || runtime.error) {
    console.error(
      `❌ 未判定:选不出可用运行时(${runtime ? runtime.error : 'venv python(-m uvicorn) 与 uv 均不可用'})——请人工跑一次 pnpm --filter @ihui/ai-service dev`,
    )
    logLine('UNDETERMINED runtime-unavailable')
    return 2
  }
  const g = guardSingleWorker(runtime.args)
  if (!g.ok) {
    console.error(`❌ 单 worker 契约违规:${g.why}`)
    logLine(`REFUSED single-worker:${g.why}`)
    return 2
  }
  fs.mkdirSync(STATE_DIR, { recursive: true })
  const fd = fs.openSync(LOG_FILE, 'a')
  let child
  try {
    child = spawn(runtime.command, runtime.args, {
      cwd: AI_DIR,
      env: await loadChildEnv(),
      detached: true,
      windowsHide: true,
      stdio: ['ignore', fd, fd],
    })
  } finally {
    fs.closeSync(fd)
  }
  if (!child?.pid) {
    console.error('❌ 未判定:spawn 未交回 pid,不记账、下次自检重试')
    logLine('UNDETERMINED spawn-no-pid')
    return 2
  }
  child.unref()
  await new Promise((r) => setTimeout(r, 1200))
  const startMs = procStartMsOf(child.pid)
  const line = serializePidRecord({ pid: child.pid, procStartMs: startMs })
  if (!line) {
    console.error('❌ 未判定:pid 记录形状坏,不落账(宁缺勿错账)')
    logLine(`UNDETERMINED bad-pid-record pid=${child.pid}`)
    return 2
  }
  fs.writeFileSync(PID_FILE, `${line}\n`, 'utf8')
  logLine(
    `RESUMED pid=${child.pid} procStartMatched=${startMs !== null} cmd=${path.basename(runtime.command)}`,
  )
  const up = await probeHealth(4000)
  out(`SPAWNED pid=${child.pid}${up ? ' health=已在位' : ' health=尚在加载(下轮自检判位)'}`)
  return 0
}

/** 进程启动时刻（毫秒）。Windows 走 PowerShell 查，其它平台返回 null 由调用方跳过。 */
function processStartMs(pid) {
  if (process.platform !== 'win32' || !Number.isInteger(pid)) return null
  const res = spawnSync(
    resolvePowerShell(),
    [
      '-NoProfile',
      '-Command',
      `$p=Get-Process -Id ${pid} -ErrorAction SilentlyContinue; ` +
        // 必须用 DateTimeOffset 直接取 epoch 毫秒：拿 UTC 时间减 [datetime]'1970-01-01'
        // （那是本地时间）会平白少 8 小时，把"刚重启的进程"误判成"代码比进程新"。
        `if($p){([DateTimeOffset]$p.StartTime).ToUnixTimeMilliseconds()}`,
    ],
    { encoding: 'utf8', timeout: 8000, windowsHide: true },
  )
  const value = Number(String(res.stdout || '').trim())
  return Number.isFinite(value) && value > 0 ? value : null
}

/** 递归找 app 目录下最新的 .py/.md，返回 {ms, rel}；取不到返回 null。 */
function newestSourceMtime(dir, limit = 4000) {
  let best = null
  let seen = 0
  const walk = (current) => {
    let entries = []
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (seen >= limit) return
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === '__pycache__') continue
        walk(full)
        continue
      }
      if (!/\.(py|md)$/.test(entry.name)) continue
      seen += 1
      try {
        const stat = fs.statSync(full)
        if (!best || stat.mtimeMs > best.ms) {
          best = { ms: stat.mtimeMs, rel: path.relative(AI_DIR, full) }
        }
      } catch {
        /* 单个文件读不到不影响整体判定 */
      }
    }
  }
  walk(dir)
  return best
}

async function doStatus() {
  const up = await probeHealth(4000)
  const rec = readPidRecord()
  const alive = pidAlive(rec)
  const runtime = pickRuntime()
  const fleet = readFleet()
  let piled = false
  out(`health(${healthProbeUrl()}) = ${up ? 'UP' : 'DOWN'}`)
  out(
    `pid 账本 = ${rec ? `pid=${rec.pid} alive=${alive} procStart记账=${rec.procStartMs !== null}` : '无(从未由本器拉起)'}`,
  )
  if (fleet.error) {
    out(`实例数 = 未判定(${fleet.error})`)
  } else {
    const sum = summarizeInstanceFleet(fleet)
    out(`实例数 = ${sum.text} · 8803 监听者=${fleet.listenerPid ?? '无'}`)
    if (sum.verdict === 'piled') {
      piled = true
      const plan = planStrayPrune({
        instances: fleet.instances,
        listenerPid: fleet.listenerPid,
        healthUp: up,
      })
      out(`  堆积处置 = ${plan.mode}: ${plan.why}`)
      if (plan.mode === 'prune') {
        out(`  预演(不落地):保留 ${plan.keep.join('/')} · 清 ${plan.kill.join('/')}`)
        out('  真清 = node scripts/ensure-ai-service-residency.mjs --prune-strays --apply')
      }
    }
  }
  out(
    `运行时选择 = ${runtime ? `${runtime.command} [${runtime.args.join(' ')}]` : '无可用运行时 ⇒ 未判定'}`,
  )
  // 代码比进程新（2026-12-15 立）：ai-service 是常驻进程，改完 .py 不重启就还是旧行为。
  // 实证：总管白名单补了 master_schedule，磁盘代码全对、单测全绿，但模型在对话里说
  // 「我没有 master_schedule 工具，任务 ID 是我编的」—— 用户只看到"AI 撒谎"。
  // 这里把口径直接打出来，免得每次改完都靠人回忆"到底重启没重启"。
  if (up && Number.isFinite(fleet.listenerPid)) {
    const startedMs = processStartMs(fleet.listenerPid)
    const newest = newestSourceMtime(path.join(AI_DIR, 'app'))
    if (Number.isFinite(startedMs) && newest && newest.ms > startedMs + 3_000) {
      out(
        `⚠ 代码比进程新：${newest.rel} 改于 ${new Date(newest.ms).toLocaleString('zh-CN')}，` +
          `监听进程(${fleet.listenerPid})起于 ${new Date(startedMs).toLocaleString('zh-CN')} ` +
          '—— 这批改动要重启 ai-service 才生效（健康检查 UP 不代表跑的是新代码）',
      )
    }
  }
  out(
    `log = ${LOG_FILE}${fs.existsSync(LOG_FILE) ? ` (${fs.statSync(LOG_FILE).size}B)` : ' 尚未生成'}`,
  )
  // 退出码:0 在位 / 1 不在位但运行时可用 / 2 未判定 / 3 在位但实例堆积(2026-12-11 起)
  if (piled) return 3
  return up || alive ? 0 : runtime ? 1 : 2
}

/**
 * 清堆积(2026-12-11 立):12 对实例互抢资源是「静默退出」的真因,但清理必须可证明谁在干活。
 * 判据全在 lib 的 planStrayPrune:health UP + 查得到 8803 监听者 + 监听者在实例清单里,
 * 三条缺一即 refuse;只保留监听者及其父进程(shim),其余按需清。默认预演,--apply 才真清。
 */
async function doPrune({ apply }) {
  const up = await probeHealth(4000)
  const fleet = readFleet()
  if (fleet.error) {
    console.error(`❌ 未判定:${fleet.error}`)
    return 2
  }
  const plan = planStrayPrune({
    instances: fleet.instances,
    listenerPid: fleet.listenerPid,
    healthUp: up,
  })
  out(`PRUNE ${plan.mode} — ${plan.why}`)
  if (plan.mode === 'refuse') return 2
  if (plan.mode === 'clean') return 0
  out(`  保留 ${plan.keep.join('/')}`)
  out(`  待清 ${plan.kill.join('/')}`)
  if (!apply) {
    out('  (预演;加 --apply 才真清)')
    return 0
  }
  let ok = 0
  let fail = 0
  for (const pid of plan.kill) {
    const r = killPid(pid)
    if (r.ok) ok += 1
    else fail += 1
    logLine(`PRUNE-KILL pid=${pid} ok=${r.ok} via=${r.via}${r.detail ? ` ${r.detail}` : ''}`)
  }
  await new Promise((r) => setTimeout(r, 1500))
  const after = readFleet()
  out(`  结果 清掉 ${ok} · 失败 ${fail} · 剩 ${summarizeInstanceFleet(after).text}`)
  logLine(
    `PRUNE kept=${plan.keep.join(',')} killed=${ok} failed=${fail} left=${after.instances?.length ?? '?'}`,
  )
  return fail === 0 ? 0 : 2
}

async function doStop() {
  // 入口先自愈补账(缺 procStart 的旧账在这里补,补不上才回退到拒杀保守档)
  const rec = healPidLedger(readPidRecord())
  if (!rec) {
    out('STOP noop — 无 pid 账本(本器从未拉起,不猜杀)')
    return 0
  }
  const curStart = procStartMsOf(rec.pid)
  if (curStart === null) {
    fs.rmSync(PID_FILE, { force: true })
    out('STOP done — 账本进程已不在')
    return 0
  }
  if (rec.procStartMs === null) {
    console.error(
      `❌ 停止未判定:账本无创建时刻,无法证明 pid ${rec.pid} 还是当年那一枚(§12 pidStart 教训)——请人工核对后处理`,
    )
    return 2
  }
  if (curStart !== rec.procStartMs) {
    console.error(
      `❌ 未判定:pid ${rec.pid} 的创建时刻(${curStart})≠账本(${rec.procStartMs})⇒ pid 已复用,绝不代杀陌生进程`,
    )
    return 2
  }
  try {
    process.kill(rec.pid)
  } catch (e) {
    console.error(`❌ kill 失败:${e instanceof Error ? e.message : String(e)}`)
    return 2
  }
  await new Promise((r) => setTimeout(r, 1500))
  const still = procStartMsOf(rec.pid)
  if (still !== null) {
    console.error(`❌ 未完成:kill 已发且进程仍活(可能 uv 包装层挡住)——账本保留,人工复核`)
    return 2
  }
  fs.rmSync(PID_FILE, { force: true })
  logLine(`STOPPED pid=${rec.pid}`)
  out('STOP done')
  return 0
}

async function main() {
  const argv = process.argv.slice(2)
  const quiet = argv.includes('--quiet')
  if (argv.includes('--status')) return doStatus()
  if (argv.includes('--stop')) return doStop()
  if (argv.includes('--prune-strays')) return doPrune({ apply: argv.includes('--apply') })
  return doEnsure({ quiet })
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isDirectRun) {
  main().then(
    (code) => process.exit(code),
    (e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
