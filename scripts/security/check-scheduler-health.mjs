#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 单行 JSON 与清单要落 stdout,告警落 stderr */
/**
 * 调度健康哨兵(2026-11-25 立)。
 *
 * 判据全在 lib/scheduler-health.mjs(纯函数),本层只做三件事:
 *   ① 枚举本机 \IHUI* 计划任务(走 schtasks.exe —— 本机没有 Get-ScheduledTask)
 *   ② 取 Last Result / Last Run / Status / Schedule Type;周期型再取 Interval 与注册时间
 *   ③ 判、记账、必要时告警
 *
 * 为什么双挂而不是只挂一处:
 *   autoban 派发链(10 分钟)与 security-repair(6 小时)各挂一次。
 *   只挂 autoban ⇒ autoban 自己挂了就一起盲,而那正是最需要被看见的场景。
 *
 * 刻意不写成阻断门(与 check-prod-parity / check-self-integrity 同一理由):
 *   调度状态是本机运行时事实,不属于提交内容;把它设成提交链阻断门只会逼人 --no-verify。
 *
 * 退出码: 0 全健康 | 1 有失效 | 2 未判定(取不到或全盲)
 * 用法:
 *   node scripts/security/check-scheduler-health.mjs            # 人读
 *   node scripts/security/check-scheduler-health.mjs --json     # 单行 JSON
 *   node scripts/security/check-scheduler-health.mjs --alert    # 失效时发信(stderr 出投递回执)
 *   node scripts/security/check-scheduler-health.mjs --paths    # 列受管任务
 */
import { sleepSync, makeLedgerAppender } from '../lib/script-utils.mjs'
import { makeRootCapturedRunner } from '../lib/exec-utils.mjs'
import { REPO_ROOT } from '../lib/legacy-paths.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  judgeSchedulerHealth,
  mergeTaskRows,
  remediationForScheduler,
  repetitionIntervalMin,
  SCHEDULER_STATE,
} from './lib/scheduler-health.mjs'
import { resolvePowerShell } from '../lib/pwsh-bin.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = REPO_ROOT
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const LEDGER = join(STATE_DIR, 'scheduler-health.jsonl')
const ROSTER = join(ROOT, 'scripts', 'data', 'scheduler-roster.json')
const NOTIFY = join(ROOT, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
const CONFIRM = join(STATE_DIR, 'scheduler-health-confirm.json')
const TASK_PREFIX = 'IHUI'

/** 显式 stdio:门 193 要求派生进程写清三根管道,不靠继承。 */
const run = makeRootCapturedRunner(ROOT)

/** 取本机上次开机时刻。取不到返回 null,由判据落 undetermined 而不是瞎猜。 */
function readBootAt() {
  try {
    const out = run(
      resolvePowerShell(),
      ['-NoProfile', '-NonInteractive', '-Command',
        "(Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToString('o')"],
      60_000,
    )
    const t = Date.parse(out.trim())
    return Number.isFinite(t) ? t : null
  } catch {
    return null
  }
}

/**
 * 解析一行 CSV(处理双引号与 "" 转义;Task To Run 里同时含逗号和引号)。
 */
function parseCsvLine(line) {
  const out = []
  let cur = ''
  let inQuote = false
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i]
    if (inQuote) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"'
        i += 1
      } else if (c === '"') {
        inQuote = false
      } else {
        cur += c
      }
    } else if (c === '"') {
      inQuote = true
    } else if (c === ',') {
      out.push(cur)
      cur = ''
    } else {
      cur += c
    }
  }
  out.push(cur)
  return out
}

/**
 * 枚举 \IHUI* 任务。
 *
 * 为什么走 PowerShell 包一层:schtasks.exe 在 GBK 码页下输出中文表头
 * (「任务名:」「上次结果:」),Node 按 utf8 解码直接对不上 —— 实测 TaskName 命中数为 0。
 * chcp 65001 之后 /fo CSV /v 输出 29 列全英文,字段顺序固定:
 *   0 HostName | 1 TaskName | 2 Next Run Time | 3 Status | 5 Last Run Time
 *   6 Last Result | 8 Task To Run
 */
function enumerateTasks() {
  // 2027-01-01:机器重载时这条 pwsh→schtasks 查询偶发超过 180s → 本任务 Last Result=2 ⇒
  // 调度体检把「哨兵自己」判成失效并走进确认/告警链(实测 11:30 撞上一次)。超时提到 300s
  // 且失败重试一次:重载是瞬态的;重试仍失败就照旧抛(不吞未判定)。
  let text = null
  let lastErr = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      text = run(
        resolvePowerShell(),
        ['-NoProfile', '-NonInteractive', '-Command',
          'chcp 65001 >$null; schtasks /query /fo CSV /v /NH'],
        300_000,
      )
      lastErr = null
      break
    } catch (err) {
      lastErr = err
    }
  }
  if (lastErr) throw lastErr
  const out = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\uFEFF/, '').trim()
    if (!line.startsWith('"')) continue
    const f = parseCsvLine(line)
    const taskName = (f[1] || '').replace(/^\\/, '')
    if (!taskName || !taskName.startsWith(TASK_PREFIX)) continue
    out.push({
      name: taskName,
      lastResult: Number(String(f[6] || '').trim()),
      lastRun: String(f[5] || '').trim(),
      status: String(f[3] || '').trim(),
      scheduleType: '',
      taskToRun: String(f[8] || '').trim(),
      /* 重复窗口三列(2026-11-25 补,第二十二件)。此前都没读 —— 于是「任务已死但所有
         仪表全绿」这一型在采集面就是盲的:Repeat: Every 有值、Next Run Time 没人看、
         Repeat: Until: Duration 更是从没被取过。列序按 `schtasks /fo CSV /v` 表头实测:
         2 Next Run Time / 24 Repeat: Every / 26 Repeat: Until: Duration。 */
      nextRun: String(f[2] || '').trim(),
      repeatEvery: String(f[24] || '').trim(),
      repeatDuration: String(f[26] || '').trim(),
    })
  }
  /* 多触发器任务在 CSV 里按触发器各出一行(同名多行)—— 先合并成一条再进判据,
     否则 total 虚增、breaches 里任务名重复;合并口径见 mergeTaskRows。 */
  return mergeTaskRows(out)
}

/** 带真实重复间隔的才算重复型任务(其余 Next Run Time 是「一次性」,不归本维判)。 */
function isRepeating(task) {
  const every = String(task?.repeatEvery || '').trim()
  return Boolean(every) && !/^(n\/a|none|disabled)$/i.test(every)
}

/** Task Scheduler 的全部触发器元素名(判据面只认「定时型」TimeTrigger / CalendarTrigger)。 */
const TRIGGER_KINDS = Object.freeze([
  'BootTrigger',
  'LogonTrigger',
  'TimeTrigger',
  'CalendarTrigger',
  'EventTrigger',
  'SessionStateChangeTrigger',
  'IdleTrigger',
  'RegistrationTrigger',
])

function triggerKindsOf(xml) {
  const out = []
  for (const k of TRIGGER_KINDS) {
    /* 精确匹配元素(带尖括号),避免把 <Description> 里提到的 "LogonTrigger 而不是…" 也算成触发器。 */
    if (new RegExp(`<${k}>`).test(xml)) out.push(k)
  }
  return out
}

/**
 * 对重复型任务补 `<LogonType>` / 触发器种类 / `<Interval>`(2026-11-25 补;2026-11-26 扩)。
 *
 * 为什么单独取而不是塞进 enrich():enrich 对「2 小时内跑过且结果为 0」直接返回,
 * 而静默死亡的任务恰好**永远是新鲜的** —— 塞进去等于把判据放在它永远走不到的分支里。
 * 2026-11-26 起条件从「是重复型」扩到「是重复型 ∨ 在 roster 的 expectedCadence 在册」:
 * 后者正是为了抓住「被改成 LogonTrigger 且丢了 Repetition」——那种任务 CSV 的
 * `Repeat: Every` 显示 Disabled,`isRepeating()` 会跳过它,整道哨兵看不见。
 *
 * CSV 的 `Logon Mode` 列不可用于判 InteractiveToken:实测 S4U 与 S-1-5-18 都显示
 * `Interactive/Background`,两种完全不同的令牌模型在这一列上同名。
 */
function enrichRepetition(task, declared) {
  if (!isRepeating(task) && !declared) return task
  try {
    const xml = run('schtasks.exe', ['/query', '/tn', `\\${task.name}`, '/xml'], 60_000)
    const ltM = xml.match(/<LogonType>(.+?)<\/LogonType>/)
    return {
      ...task,
      logonType: ltM ? ltM[1].trim() : '',
      triggerKinds: triggerKindsOf(xml),
      intervalMin: task.intervalMin ?? repetitionIntervalMin(xml),
    }
  } catch {
    /* 取不到不瞎猜:留空 ⇒ 这一维落 undetermined / 不判(其余维照判) */
    return { ...task, logonType: '', triggerKinds: [] }
  }
}

/** 2 小时内跑过且结果为 0 ⇒ 视为新鲜,不必再取 XML(把 25 次 XML 压到 2~3 次)。 */
const FRESH_MS = 2 * 3600 * 1000

/**
 * 「启动失败」窗口(分钟)。2026-11-26 立。
 *
 * 为什么要单独取事件而不是看 CSV:`LogonUserS4U` 失败的任务**压根没起来**,
 * 于是 `Last Result` 保留上一次的 0、`Status` 还是 `Ready` —— 光看 CSV 完全正常。
 * 实测本机 02:29 Administrator 被锁,三个 S4U 任务每 2 分钟失败一次,
 * 而 `Last Result` 恒 0;靠「距上次运行过期」(2.5×间隔)要 5 分钟后才咬住,
 * 6 小时节律的任务要等 15 小时 —— 那段时间里整条安全链是瞎的。
 */
const START_FAILURE_WINDOW_MIN = 30

/**
 * 读 Task Scheduler 操作日志的 id=104(「无法登录」)/ id=101(「无法启动」),
 * 按任务名聚合次数。返回 Map<taskName, count>;取不到返回 null(不记绿)。
 */
function readStartFailures(windowMin = START_FAILURE_WINDOW_MIN) {
  const script = [
    'chcp 65001 >$null',
    `$since=(Get-Date).AddMinutes(-${windowMin})`,
    '$out=@{}',
    "$ids=@(104,101)",
    "foreach($id in $ids){",
    "  $ev=Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-TaskScheduler/Operational'; Id=$id; StartTime=$since} -ErrorAction SilentlyContinue",
    '  foreach($e in $ev){',
    '    try{ $x=[xml]$e.ToXml() } catch { continue }',
    "    $n=($x.Event.EventData.Data|Where-Object{$_.Name -eq 'UserName'}).'#text'",
    "    if(-not $n){ $n=($x.Event.EventData.Data|Where-Object{$_.Name -eq 'TaskName'}).'#text' }",
    '    if(-not $n){ continue }',
    '    $n=$n.TrimStart([char]0x5C)',
    '    if($out.ContainsKey($n)){ $out[$n]=$out[$n]+1 } else { $out[$n]=1 }',
    '  }',
    '}',
    'if($out.Count -gt 0){ $out | ConvertTo-Json -Compress }',
  ].join('\n')
  try {
    const raw = run(resolvePowerShell(), ['-NoProfile', '-NonInteractive', '-Command', script], 120_000)
    const txt = String(raw || '').trim()
    if (!txt) return new Map()
    const j = JSON.parse(txt.split(/\r?\n/).slice(-1)[0])
    const m = new Map()
    for (const [k, v] of Object.entries(j || {})) {
      const n = Number(v)
      if (Number.isFinite(n) && n > 0) m.set(k, n)
    }
    return m
  } catch {
    /* 取不到不瞎猜:null ⇒ 这一维不判(其余维照判) */
    return null
  }
}

/**
 * 对一条任务补触发类型 / Interval / 注册时间。
 * 只有「不新鲜」的才取 XML:结果非 0、或上次运行已超 2 小时 —— 这些才有判过期与判从未运行的需要。
 * 取 XML 失败不瞎猜:留 trigger 空 ⇒ 判据走 undetermined 分支。
 */
function enrich(task, now) {
  const lastRunMs = Date.parse(task.lastRun)
  const fresh = task.lastResult === 0 && Number.isFinite(lastRunMs) && now - lastRunMs < FRESH_MS
  if (fresh) return task

  try {
    const xml = run('schtasks.exe', ['/query', '/tn', `\\${task.name}`, '/xml'], 60_000)
    const dtM = xml.match(/<Date>(.+?)<\/Date>/)
    const trM = xml.match(/<(BootTrigger|CalendarTrigger|TimeTrigger|LogonTrigger|EventTrigger)/)
    const trigger = trM ? trM[1] : ''
    /*
     * 2026-11-30 二次收口:区分「一次性任务」与「周期任务」。
     * 一次性任务(TimeTrigger 且无 <Repetition>/<ScheduleBy*>)没有 Next Run,
     * 它的 Last Result 是**历史手工动作**的结果,不是周期哨兵的失效面。
     * 本机残留 IHUI-BUILD-WEB-TEMP / Build16 / FINAL-DEPLOY2 等一次性构建任务,
     * 失败时曾把 scheduler-health 判成 breach 并触发告警 —— 纯假报警。
     * 一次性任务失败由它自己的构建/部署日志承担,这里只跳过,不静默周期故障。
     */
    const oneTime = trigger === 'TimeTrigger' && !/<Repetition>/.test(xml) && !/<ScheduleBy/.test(xml)
    return {
      ...task,
      intervalMin: repetitionIntervalMin(xml),
      registeredAt: dtM ? dtM[1] : null,
      trigger,
      scheduleType: trigger,
      oneTime,
    }
  } catch {
    return { ...task, trigger: '', scheduleType: '' }
  }
}

/** 配置里的两类事实:「有意停用」的任务,以及「必须无人值守按点跑」的声明节律。 */
function loadRoster() {
  const empty = { tasks: {}, expectedCadence: {} }
  if (!existsSync(ROSTER)) return empty
  try {
    const j = JSON.parse(readFileSync(ROSTER, 'utf8'))
    return {
      tasks: j && typeof j.tasks === 'object' && j.tasks ? j.tasks : {},
      expectedCadence:
        j && typeof j.expectedCadence === 'object' && j.expectedCadence ? j.expectedCadence : {},
    }
  } catch {
    return empty
  }
}

const appendLedger = makeLedgerAppender(STATE_DIR, LEDGER)

/**
 * 两轮确认闸(2026-11-30 立)。
 * 计划任务的 Last Result 是一次性的历史结果:一次崩溃/一次被资源挤掉就会留下非零值,
 * 下一轮往往已自愈。哨兵若见一次非零就寄「严重」邮件,等于把瞬时抖动当持续故障。
 * 只有同一组失效任务连续两轮命中才投递;中途恢复即清零。
 * --json 仍如实报 breach(监控面不撒谎),只有邮件被这一层拦住。
 */
function readConfirm() {
  try {
    if (!existsSync(CONFIRM)) return null
    return JSON.parse(readFileSync(CONFIRM, 'utf8'))
  } catch {
    return null
  }
}

function writeConfirm(row) {
  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(CONFIRM, `${JSON.stringify(row)}\n`, 'utf8')
}

/** 失效任务的「运行指纹」:`任务名@lastRun`。同一枚 Last Result 被短周期轮询反复看到时指纹不变 ⇒ 不算第二次确认。 */
function failureRunStamp(result, tasks = []) {
  const names = new Set(result?.breaches || [])
  return (tasks || [])
    .filter((b) => names.has(b.name))
    .map((b) => `${b.name}@${String(b.lastRun || '')}`)
    .sort()
    .join('|')
}

function confirmSchedulerBreach(result, tasks = []) {
  const sig = [...result.breaches].sort().join('|')
  const stamp = failureRunStamp(result, tasks)
  const prev = readConfirm()
  let count = 1
  if (prev && prev.sig === sig) {
    // 2027-01-02:同一枚 Last Result 被短周期体检反复轮询到不算「第二次确认」。
    // 低频任务(如半小时/一小时一跑)单次失败后 Last Result 会一直停在 1，
    // 旧口径按轮询次数累加会在任务还没重试前就 confirmed 发信(实测 MobileSub 单次刷新失败被放大成误报)。
    // 新口径:只有任务真的又跑了一次(lastRun 前进)且仍失败才累加;同一次失败保持 count 不增。
    const sameRun = typeof prev.stamp === 'string' && prev.stamp === stamp
    count = sameRun ? Number(prev.count || 1) : Number(prev.count || 0) + 1
  }
  writeConfirm({ sig, count, at: new Date().toISOString(), names: [...result.breaches].sort(), stamp })
  return { sig, count, confirmed: count >= 2 }
}

function resetSchedulerConfirm() {
  writeConfirm({ sig: '', count: 0, at: new Date().toISOString(), names: [], stamp: '' })
}

/**
 * 复用单一发信出口(与 check-self-integrity 同一条腿:
 * apps/api 本地 tsx 直接跑通知脚本,不走 npx —— npx 在离线环境下会先尝试拉包)。
 * 告警走 stderr,stdout 只留一行 JSON 供派发器解析。
 */
function sendAlert(result, remediation) {
  const tsx = join(ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')
  if (!existsSync(tsx) || !existsSync(NOTIFY)) {
    console.error('   --alert:tsx 或通知脚本不在位(未判定)')
    return
  }
  const lines = [
    `调度健康哨兵: ${result.state}`,
    '',
    result.reason,
    '',
    '逐条:',
    ...result.rows
      .filter((r) => r.verdict !== 'ok')
      .map((r) => `  [${r.verdict}] ${r.name} — ${r.reason}`),
    '',
    '下一步:',
    ...remediation.map((s) => `  ${s}`),
  ]
  const body = lines.join('\n')
  try {
    const out = execFileSync(
      process.execPath,
      [tsx, NOTIFY, '--title', `[IHUI 调度] ${result.state} — ${result.breaches.length} 条失效`,
        '--message', body,
        '--alert-id', `scheduler-health-${result.state}`,
        '--source', 'ihui/scheduler-health',
        '--environment', 'production',
        '--dedupe-hours', '24'],
      { cwd: join(ROOT, 'apps', 'api'), encoding: 'utf8', timeout: 120_000,
        windowsHide: true, maxBuffer: 8 << 20, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    console.error(`   --alert:已投递 ${String(out).trim().split(/\r?\n/).slice(-1)[0] || ''}`)
  } catch (e) {
    console.error(`   --alert:投递失败 ${String(e?.message || e).split(/\r?\n/)[0]}`)
  }
}

/**
 * 2027-01-02 立:在册任务在批量清单里枚举不到时,定向探一次判断是「真没有」还是「没权限看」。
 * 非 SYSTEM/非提权手工运行(如会话里 `--json` 查一眼)看不到受保护任务(schtasks 报 Access is denied),
 * 旧实现把它们全判成「被删除」breach,还会写确认计数;同一次运行每 20 秒重跑两轮就凑成 confirmed
 * 误发「调度 breach」告警。这里只把「拒绝访问」识别为 accessDenied(undetermined),其他情况维持原判。
 */
function taskQueryAccessDenied(name) {
  try {
    // 取原始字节:本机 schtasks 报错是 GBK(中文「错误: 拒绝访问。」),按 utf8 读会乱码匹配不到
    const r = spawnSync('schtasks', ['/query', '/tn', `\\${name}`], {
      windowsHide: true,
      timeout: 15000,
      encoding: 'buffer',
    })
    if (r.status === 0) return false
    const dec = (buf) => {
      try {
        return new TextDecoder('gbk').decode(buf || new Uint8Array())
      } catch {
        return String(buf || '')
      }
    }
    const out = `${dec(r.stderr)}\n${dec(r.stdout)}`
    return /access is denied|拒绝访问/i.test(out)
  } catch {
    return false
  }
}

/**
 * 把枚举结果 + 台账 + 启动失败事件合成判据条目。抽成函数是为了让「先治后报」那一段
 * 在补跑之后能用同一把尺子重新量一次 —— 两处各写一份拼装逻辑,迟早会漂。
 */
function buildEntries(base, roster, bootAt, now) {
  const entries = base.map((t) => {
    const cfg = roster.tasks[t.name] || {}
    const cad = roster.expectedCadence[t.name] || null
    const e = enrichRepetition(enrich(t, now), Boolean(cad))
    return {
      name: e.name,
      lastResult: e.lastResult,
      lastRun: e.lastRun,
      status: e.status,
      trigger: e.trigger || '',
      intervalMin: e.intervalMin ?? null,
      registeredAt: e.registeredAt ?? null,
      bootAt,
      disabledIntent: cfg.disabledIntent === true,
      resident: cfg.resident === true,
      benignResults: Array.isArray(cfg.benignResults) ? cfg.benignResults : null,
      /* 重复窗口维(第二十二件) */
      repeatEvery: e.repeatEvery ?? '',
      repeatDuration: e.repeatDuration ?? '',
      nextRun: e.nextRun ?? '',
      logonType: e.logonType ?? '',
      /* 触发锚点/声明节律维(第二十三件) */
      triggerKinds: e.triggerKinds ?? null,
      expectedEveryMin: cad?.everyMinutes ?? null,
      expectedDailyAt: cad?.dailyAt ?? '',
      expectedWeeklyAt: cad?.weeklyAt ?? '',
      oneTime: e.oneTime === true,
      ignoreFailure: cfg.ignoreFailure === true,
      ignoreFailureUntil: typeof cfg.ignoreFailureUntil === 'string' ? cfg.ignoreFailureUntil : '',
      interactiveByDesign: cfg.interactiveByDesign === true,
    }
  })

  /* 声明在册但本机没有这条任务 ⇒ 补一条「缺失」条目。
     否则「删掉一个哨兵」是最安静的动作:它消失之后,报告里连一行都不会留。
     2027-01-02 补:枚举不到 ≠ 被删除 —— 受保护任务(如安全哨兵)对非 SYSTEM/非提权账户返回
     Access is denied,schtasks 批量清单里根本不出现。定向探一次:拒绝访问 ⇒ accessDenied
     (classifyTask 判 undetermined,不报 breach、不写确认计数、不触发发信);其他失败仍按缺失。 */
  for (const n of Object.keys(roster.expectedCadence)) {
    if (!base.some((t) => t.name === n)) {
      entries.push(taskQueryAccessDenied(n) ? { name: n, accessDenied: true } : { name: n, declaredButMissing: true })
    }
  }

  /* 启动失败维(第二十五件,2026-11-26):把 id=104/101 的次数挂到条目上。
     取不到 ⇒ 不挂(这一维不判,其余维照判)。 */
  const startFails = readStartFailures(START_FAILURE_WINDOW_MIN)
  if (startFails) {
    for (const e of entries) {
      const n = startFails.get(e.name)
      if (n) e.startFailures = n
    }
  }
  return entries
}

/** 同步等待:告警腿串行跑,不跟并发腿抢 CPU。 */


/**
 * 先治后报(2026-12-13 立):breach 里有一型是「该跑没跑/已过点」—— 这型补跑一次就能好,
 * 没有理由让一封"任务失效"的信先飞到人面前。做法与 check-self-integrity 同构:
 *   ① 只对可补跑型动手(枚举不到/登录失败/触发定义坏/Repetition 缺失 补跑无用,原样上报);
 *   ② schtasks /run 后等一轮,用同一把尺子复判;
 *   ③ 治好了就不寄信,只在台账记 cure;治不好原样寄。
 * 判定"治好"的标准不是器物 exit 0,而是复判结果里这条名字不再 breach。
 */
const REPAIRABLE_REASON = /(已过期|仍未运行|过期未跑|尚未运行|已过点|未运行)/

function tryRepairBreaches(result, roster, bootAt) {
  const rows = (result?.rows || []).filter((r) => r.verdict === 'breach')
  const targets = rows
    .filter((r) => REPAIRABLE_REASON.test(String(r.reason || '')))
    .filter((r) => !/枚举不到|启动失败|Repetition|触发锚点|触发器/.test(String(r.reason || '')))
  if (targets.length === 0) return { attempted: [], cured: [], result }

  const attempted = []
  for (const r of targets) {
    const name = r.name
    try {
      execFileSync('schtasks', ['/run', '/tn', '\\' + name], {
        encoding: 'utf8', timeout: 30_000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      })
      attempted.push({ name, run: 'ok' })
    } catch (e) {
      attempted.push({ name, run: 'fail', error: String(e?.message || e).split(/\r?\n/)[0].slice(0, 160) })
    }
  }
  const ran = attempted.filter((a) => a.run === 'ok').map((a) => a.name)
  if (ran.length === 0) return { attempted, cured: [], result }

  /* 给补跑留出落账时间:多数 IHUI 任务几秒内出结果;20 秒覆盖实测最慢的一档。 */
  sleepSync(20_000)

  let result2
  try {
    const base2 = enumerateTasks()
    result2 = judgeSchedulerHealth(buildEntries(base2, roster, bootAt, Date.now()), {
      now: Date.now(),
      startFailureWindowMin: START_FAILURE_WINDOW_MIN,
    })
  } catch {
    return { attempted, cured: [], result }
  }
  const cured = ran.filter((n) => !result2.breaches.includes(n))
  return { attempted, cured, result: result2 }
}

function main() {
  const argv = process.argv.slice(2)
  const json = argv.includes('--json')
  const alert = argv.includes('--alert')
  const pathsOnly = argv.includes('--paths')

  const roster = loadRoster()
  const bootAt = readBootAt()
  const now = Date.now()

  let base
  try {
    base = enumerateTasks()
  } catch (e) {
    const out = {
      state: SCHEDULER_STATE.UNDETERMINED,
      reason: `枚举失败: ${String(e?.message || e).split(/\r?\n/)[0]}`,
      total: 0,
      rows: [],
    }
    if (json) console.log(JSON.stringify(out))
    else console.log(`? 未判定 — ${out.reason}`)
    return 2
  }

  /* 枚举到 0 个候选判「未判定」,不记绿(§0.3)。 */
  if (base.length === 0) {
    const out = { state: SCHEDULER_STATE.UNDETERMINED, reason: '枚举到 0 个 \\IHUI* 任务', total: 0, rows: [] }
    if (json) console.log(JSON.stringify(out))
    else console.log('? 未判定 — 枚举到 0 个任务')
    return 2
  }

  if (pathsOnly) {
    for (const t of base) console.log(`  ${t.name}  result=${t.lastResult}  status=${t.status}  last=${t.lastRun}`)
    return 0
  }

  const entries = buildEntries(base, roster, bootAt, now)

  let result = judgeSchedulerHealth(entries, { now, startFailureWindowMin: START_FAILURE_WINDOW_MIN })
  let remediation = remediationForScheduler(result)

  /* 先治后报(2026-12-13):可补跑型的 breach 先动一次手、再复判;治好了不该有一封信飞出去。 */
  let repair = null
  if (alert && result.state === SCHEDULER_STATE.BREACH) {
    repair = tryRepairBreaches(result, roster, bootAt)
    if (repair.cured.length > 0) {
      result = repair.result
      remediation = remediationForScheduler(result)
      console.error('   先治后报:补跑后已恢复 ' + repair.cured.length + ' 条(' + repair.cured.join('、') + '),按复判结果继续')
    } else if (repair.attempted.length > 0) {
      console.error('   先治后报:已尝试补跑 ' + repair.attempted.length + ' 条,复判仍未恢复,按原结论上报')
    }
  }

  const confirm = result.state === SCHEDULER_STATE.BREACH ? confirmSchedulerBreach(result, base) : null
  if (result.state === SCHEDULER_STATE.OK) resetSchedulerConfirm()

  appendLedger({
    at: new Date().toISOString(),
    state: result.state,
    total: result.total,
    breaches: result.breaches,
    warns: result.warns,
    undetermined: result.undetermined,
    reason: result.reason,
    confirmation: confirm ? { count: confirm.count, confirmed: confirm.confirmed } : null,
    cure: repair ? { attempted: repair.attempted, cured: repair.cured } : null,
    // 失效原因留痕(2026-12-26):此前台账只存任务名,非提权会话读不到受保护任务定义时
    // 无法定位剩余慢性失效到底卡在哪一维;补上原因供后续逐项修复(只追加字段,不改判据)。
    breachReasons: result.rows
      .filter((r) => r.verdict === 'breach')
      .map((r) => ({
        name: r.name,
        reason: r.reason,
        taskToRun: String((base.find((b) => b.name === r.name) || {}).taskToRun || '').slice(0, 300),
      })),
  })

  if (json) {
    console.log(JSON.stringify({
      state: result.state,
      reason: result.reason,
      total: result.total,
      breaches: result.breaches,
      warns: result.warns,
      undetermined: result.undetermined,
      rows: result.rows,
      remediation,
    }))
  } else {
    console.log(`${result.state === 'ok' ? '✓' : result.state === 'breach' ? '✗' : '?'} ${result.state} — ${result.reason}`)
    for (const r of result.rows.filter((x) => x.verdict !== 'ok')) {
      console.log(`   [${r.verdict}] ${r.name} — ${r.reason}`)
    }
    for (const s of remediation) console.log(`   → ${s}`)
  }

  if (alert && result.state === SCHEDULER_STATE.BREACH) {
    if (!confirm || !confirm.confirmed) {
      console.error(
        `   --alert:同一组失效任务第 ${confirm ? confirm.count : 1}/2 轮命中,本轮不投递,待下一轮复核`,
      )
    } else {
      sendAlert(result, remediation)
    }
  } else if (alert && result.state === SCHEDULER_STATE.UNDETERMINED) {
    // 2026-11-30 二次收口:undetermined(枚举失败/0 任务/读不出)只留痕,不寄信。
    // 过去这一支会立即发信 —— 采集面抖一下就是一封假报警。
    console.error('   --alert:本轮未判定(采集面不完整),只留痕,不寄信')
  } else if (alert) {
    // 2026-12-03:ok 但带 warn(如开机审计快照失败/界面上已登记的非关键腿)不是"未判定",
    // 以前这一支会打"未判定",日志读起来像采集坏了。如实说"无失效、不寄信"。
    console.error('   --alert:本轮无失效(仅健康/警告),不寄信')
  }

  /*
   * --alert 档的退出码恒 0。
   *
   * 理由:这一档的产物是那封告警信,不是退出码。若让退出码表达「被监控对象的健康」,
   * 计划任务自身的 Last Result 就会跟着变成 1,下一轮它判自己失败 ⇒ 报警自己、噪声循环。
   * 监控器不该替被监控者承担失败。而「哨兵自己坏了」由两处看得见:
   *   ① autoban 每 10 分钟派发它一次,结论记 downstream-dispatch.jsonl 的 state 与 code;
   *   ② 它每轮都往 scheduler-health.jsonl 追一行,停更即说明它没在跑。
   */
  if (alert) return 0

  if (result.state === SCHEDULER_STATE.OK) return 0
  if (result.state === SCHEDULER_STATE.BREACH) return 1
  return 2
}

const IS_MAIN = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('check-scheduler-health.mjs')
if (IS_MAIN) process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
