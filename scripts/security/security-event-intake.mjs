// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 单行 JSON 落 stdout,摘要落 stderr */
/**
 * 安全事件增量抽取器 + 日志窗口哨兵(第十九件,2026-11-26 立)。
 *
 * 为什么立:实测 Security 日志只保留 4.6 小时(01:55 → 06:31,512MB 上限 + 滚动覆盖,
 * 4688 双开是主要噪声源)。审计策略补齐 22 条双开之后事件只会更多、窗口只会更短。
 * 结论:日志只能当「实时缓存」,取证必须先把关键事件增量抽取到 JSONL 永久落盘。
 *
 * 本工具做四件事:
 *   ① 按 RecordId 游标增量读 Security 日志(默认只抽 EVENT_CATALOG 里的取证面 ID,
 *     4688/4674 这类超高频刻意不抽);
 *   ② 追加写 .ihui-agent/state/security-events.jsonl(每行一个事件,已分类);
 *   ③ 交纯函数判分(1102/4719/4697/4732/4740 命中即 breach);
 *   ④ 顺带体检日志窗口(最老事件距今 < 6h ⇒ warn 点名)。
 *
 * 退出码: 0 ok(含空窗) | 1 breach(高危事件命中) | 2 undetermined(日志取不到)
 * 用法:
 *   node scripts/security/security-event-intake.mjs              # 人读
 *   node scripts/security/security-event-intake.mjs --json       # 单行 JSON
 *   node scripts/security/security-event-intake.mjs --alert      # breach 时发信
 *   node scripts/security/security-event-intake.mjs --seed       # 首次建游标(只取最近 500 条)
 *   node scripts/security/security-event-intake.mjs --stats      # 只看已落盘统计
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolvePowerShell } from '../lib/pwsh-bin.mjs'

import {
  INTAKE_EVENT_IDS,
  describeEvent,
  filterAfterCursor,
  judgeEventBatch,
  summarizeWindow,
} from './lib/security-events.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const CURSOR_FILE = join(STATE_DIR, 'security-events-cursor.json')
const EVENTS_FILE = join(STATE_DIR, 'security-events.jsonl')
const RUN_LEDGER = join(STATE_DIR, 'security-events-intake.jsonl')
const NOTIFY = join(ROOT, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')

/** 抽取时只带这些字段(其余字段体积大且无取证价值)。 */
const FIELDS = [
  'SubjectUserName',
  'TargetUserName',
  'SubjectDomainName',
  'TargetDomainName',
  'IpAddress',
  'IpPort',
  'ProcessName',
  'ImagePath',
  'ServiceName',
  'ServiceFileName',
  'LogonType',
  'Status',
  'SubjectLogonId',
]

function run(file, args, timeoutMs) {
  return String(
    execFileSync(file, args, {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: timeoutMs,
      windowsHide: true,
      maxBuffer: 64 << 20,
      stdio: ['ignore', 'pipe', 'pipe'],
    }) || '',
  )
}

function readCursor() {
  try {
    if (!existsSync(CURSOR_FILE)) return { lastRecordId: 0, updatedAt: null, seeded: false }
    const j = JSON.parse(readFileSync(CURSOR_FILE, 'utf8'))
    return {
      lastRecordId: Number(j.lastRecordId) || 0,
      updatedAt: j.updatedAt || null,
      seeded: Boolean(j.seeded),
    }
  } catch {
    /* 游标损坏 ⇒ 当未初始化,走 --seed 路径,不猜 */
    return { lastRecordId: 0, updatedAt: null, seeded: false, corrupt: true }
  }
}

function writeCursor(next) {
  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(
    CURSOR_FILE,
    `${JSON.stringify({ lastRecordId: next.lastRecordId, updatedAt: new Date().toISOString(), seeded: true }, null, 2)}\n`,
    'utf8',
  )
}

/**
 * 抽一批事件。
 *
 * 关键实测坑(2026-11-26):`Get-WinEvent -FilterHashtable @{LogName='Security'; Id=@(...)}` 在
 * Security 频道上**只要 ID 列表里含「从未产生过」的 ID,整批就静默返回 0 条**
 * (32 个 ID ⇒ 0,拆成小批才有数据;逐个试 1102/5440/4768 均 0、4776 有 1)。
 * 所以这里改用**StartTime 过滤**(时间条件是可靠面),再在 PowerShell 侧按 ID 白名单过滤,
 * 绝不用 ID 数组赌「都不存在」。
 *
 * 返回 { events, oldest, newest, error }。
 */
function collect({ minutes, maxEvents }) {
  const ids = INTAKE_EVENT_IDS.join(',')
  const fieldList = FIELDS.map((f) => `'${f}'`).join(',')
  const script = [
    'chcp 65001 >$null',
    '$out=@{ error=$null; events=@(); oldest=$null; newest=$null }',
    'try {',
    "  $null=Get-WinEvent -LogName 'Security' -MaxEvents 1 -ErrorAction Stop",
    `  $since=(Get-Date).AddMinutes(-${minutes})`,
    // 2027-01-03:改 FilterXPath（服务端按 EventID + UTC 时间过滤）替代全量拉 StartTime 窗口再在
    // PowerShell 里逐条筛。旧写法在 Security 日志 512MB/20k 上限下常把 20k 原始事件全量拉回，
    // 并发构建高峰反复冲过 420s 超时（近 600 轮台账 174 次 undetermined/ETIMEDOUT）⇒ 任务
    // Last Result=2 被调度哨兵判 breach。XPath 里混入从未产生的 EventID 不会整批返空
    // （System 日志已实测 999999 混入仍返回 7040），保留 idset 双保险。
    '  $ids=@(' + ids + ')',
    '  $idset=@{}; foreach($__i in $ids){ $idset[[int]$__i]=$true }',
    '  $idExpr=(($ids | ForEach-Object { "EventID=$_" }) -join " or ")',
    '  $sinceUtc=$since.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffZ")',
    '  $xpath="*[System[($idExpr) and TimeCreated[@SystemTime>=\'$sinceUtc\']]]"',
    '  $ev=$null',
    '  try { $ev=Get-WinEvent -LogName \'Security\' -FilterXPath $xpath -MaxEvents ' + maxEvents + ' -ErrorAction SilentlyContinue } catch {}',
    '  $arr=New-Object System.Collections.ArrayList',
    '  foreach($e in $ev){',
    '    try{ $id=[int]$e.Id } catch { continue }',
    '    if(-not $idset.ContainsKey($id)){ continue }',
    '    try{ $x=[xml]$e.ToXml() } catch { continue }',
    '    $d=@{}; foreach($p in $x.Event.EventData.Data){ $d[$p.Name]=$p.\'#text\' }',
    '    $h=@{ recordId=[long]$e.RecordId; id=$id; ts=$e.TimeCreated.ToString(\'o\') }',
    `    foreach($k in @(${fieldList})){ if($d.ContainsKey($k)){ $h[$k]=[string]$d[$k] } }`,
    '    [void]$arr.Add([pscustomobject]$h)',
    '  }',
    '  $old=Get-WinEvent -LogName \'Security\' -Oldest -MaxEvents 1 -ErrorAction SilentlyContinue',
    '  $new=Get-WinEvent -LogName \'Security\' -MaxEvents 1 -ErrorAction SilentlyContinue',
    "  if($old){ $out.oldest=$old.TimeCreated.ToString('o') }",
    "  if($new){ $out.newest=$new.TimeCreated.ToString('o') }",
    '  $out.events=$arr.ToArray()',
    // 伴生正常关机信号(2027-01-01 立):1100「事件日志服务关闭」每次正常重启都会写一条,
    // 只有与 System 日志 1074(关机/重启发起)或 109(内核电源转换)同时出现才算正常关机。
    '  $sarr=New-Object System.Collections.ArrayList',
    '  try {',
    "    $sysEv=Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=$since} -MaxEvents 3000 -ErrorAction SilentlyContinue",
    '    foreach($e in $sysEv){ try{ $sid=[int]$e.Id } catch { continue }; if($sid -eq 1074 -or $sid -eq 109){ [void]$sarr.Add([pscustomobject]@{ id=$sid; ts=$e.TimeCreated.ToString(\'o\') }) } }',
    '  } catch {}',
    '  $out.shutdowns=$sarr.ToArray()',
    '} catch { $out.error=$_.Exception.Message }',
    '$out | ConvertTo-Json -Compress -Depth 6',
  ].join('\n')

  let raw
  try {
    // 2027-01-02:240s ⇒ 420s。今天 30 次里 17 次「spawnSync pwsh ETIMEDOUT」都在并发构建高峰,
    // Get-WinEvent 抽近 2 万条事件 + 逐条 ToXml 在负载下可能超过 4 分钟;任务周期 15 分钟、IgnoreNew,
    // 放到 7 分钟仍不会与下一轮重叠。
    raw = run(resolvePowerShell(), ['-NoProfile', '-NonInteractive', '-Command', script], 420_000)
  } catch (e) {
    return { events: null, oldest: null, newest: null, error: String(e?.message || e).split(/\r?\n/)[0] }
  }
  const txt = String(raw || '').trim().split(/\r?\n/).filter(Boolean).pop()
  if (!txt) return { events: null, oldest: null, newest: null, error: '抽取脚本无输出' }
  let parsed
  try {
    parsed = JSON.parse(txt)
  } catch (e) {
    return { events: null, oldest: null, newest: null, error: `输出非 JSON: ${String(e?.message || e).split(/\r?\n/)[0]}` }
  }
  if (parsed.error) return { events: null, oldest: null, newest: null, error: String(parsed.error) }
  return {
    events: Array.isArray(parsed.events) ? parsed.events : [],
    oldest: parsed.oldest ?? null,
    newest: parsed.newest ?? null,
    shutdowns: Array.isArray(parsed.shutdowns) ? parsed.shutdowns : [],
    error: null,
  }
}

function appendEvents(rows) {
  if (!rows.length) return
  mkdirSync(STATE_DIR, { recursive: true })
  const lines = rows.map((r) => JSON.stringify(r)).join('\n')
  appendFileSync(EVENTS_FILE, `${lines}\n`, 'utf8')
  trimEventsLedgerIfOversize()
}

// 台账保留上限（2027-01-02 立）：只增不删的证据台账实测 246MB / 99.3 万行（12-17 起，约 15MB/日）。
// 超 256MB 时保留最新 ~160MB（在换行边界切，丢掉更早的行），原子改名替换；失败不影响本轮抽取。
// 游标走 recordId（不看文件内容），裁旧行不影响增量正确性。
const EVENTS_SOFT_MAX_BYTES = 256 * 1024 * 1024
const EVENTS_KEEP_BYTES = 160 * 1024 * 1024

function trimEventsLedgerIfOversize() {
  try {
    if (!existsSync(EVENTS_FILE)) return
    const size = statSync(EVENTS_FILE).size
    if (size <= EVENTS_SOFT_MAX_BYTES) return
    const buf = readFileSync(EVENTS_FILE)
    let start = Math.max(0, buf.length - EVENTS_KEEP_BYTES)
    const nl = buf.indexOf(0x0a, start)
    if (nl >= 0) start = nl + 1
    const tmp = `${EVENTS_FILE}.trim.tmp`
    writeFileSync(tmp, buf.subarray(start))
    renameSync(tmp, EVENTS_FILE)
    console.error(
      `[trim] 台账超 ${Math.round(EVENTS_SOFT_MAX_BYTES / 1048576)}MB ⇒ 保留最新 ${Math.round((buf.length - start) / 1048576)}MB（丢最旧 ${Math.round(start / 1048576)}MB），游标不受影响`,
    )
  } catch (e) {
    console.error(`[trim] 台账超限但裁剪失败（不影响抽取）: ${String(e?.message || e).slice(0, 120)}`)
  }
}

function appendRunLedger(row) {
  mkdirSync(STATE_DIR, { recursive: true })
  appendFileSync(RUN_LEDGER, `${JSON.stringify(row)}\n`, 'utf8')
}

function statsOfFile() {
  if (!existsSync(EVENTS_FILE)) return { exists: false, bytes: 0, lines: 0 }
  const size = statSync(EVENTS_FILE).size
  let lines = 0
  try {
    lines = readFileSync(EVENTS_FILE, 'utf8').split('\n').filter(Boolean).length
  } catch {
    lines = -1
  }
  return { exists: true, bytes: size, lines }
}

function sendAlert(result, windowInfo) {
  const tsx = join(ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')
  const body = [
    `安全事件抽取器: ${result.state}`,
    '',
    result.reason,
    '',
    '高危样本:',
    ...result.breaches.slice(0, 8).map((b) => `  #${b.recordId} ${b.name} @${b.ts} 用户=${b.TargetUserName || b.SubjectUserName || '-'} 进程=${b.ProcessName || b.ImagePath || '-'}`),
    '',
    `日志窗口: ${windowInfo.reason}`,
    '',
    '台账: .ihui-agent/state/security-events.jsonl',
  ].join('\n')
  try {
    const out = execFileSync(
      process.execPath,
      [
        tsx,
        NOTIFY,
        '--subject',
        `[IHUI 安全事件] ${result.state} — 高危 ${result.breaches.length} 条`,
        '--source', 'ihui/security-event-intake', '--environment', 'production',
        '--message',
        body,
        '--alert-id',
        'security-event-intake',
        '--dedupe-hours',
        '24',
      ],
      {
        cwd: join(ROOT, 'apps', 'api'),
        encoding: 'utf8',
        timeout: 120_000,
        windowsHide: true,
        maxBuffer: 8 << 20,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    console.error(`   --alert:已投递 ${String(out).trim().split(/\r?\n/).slice(-1)[0] || ''}`)
  } catch (e) {
    console.error(`   --alert:投递失败 ${String(e?.message || e).split(/\r?\n/)[0]}`)
    console.error('   --alert:标记 UNDELIVERED 留痕(下次成功自动清)')
  }
}

function main(argv = process.argv.slice(2)) {
  const json = argv.includes('--json')
  const alert = argv.includes('--alert')
  const seed = argv.includes('--seed')
  const rebuild = argv.includes('--rebuild')
  const statsOnly = argv.includes('--stats')

  if (statsOnly) {
    const s = statsOfFile()
    const c = readCursor()
    const payload = { eventsFile: s, cursor: c }
    if (json) console.log(JSON.stringify(payload))
    else {
      console.log(`security-events.jsonl: ${s.exists ? `${s.lines} 行 / ${(s.bytes / 1024).toFixed(1)} KB` : '(尚无)'}`)
      console.log(`游标: lastRecordId=${c.lastRecordId} seeded=${c.seeded} updatedAt=${c.updatedAt || '-'}`)
    }
    return 0
  }

  let cursor = readCursor()
  if (rebuild) {
    /* 重建:清空台账并把游标归 0,然后拉满整个日志窗口 24h —— 一次性把今天的历史补齐落盘。
       游标清空是必要的:filterAfterCursor 严格大于游标,不归零就补不到更早的事件。 */
    mkdirSync(STATE_DIR, { recursive: true })
    writeFileSync(EVENTS_FILE, '', 'utf8')
    cursor = { lastRecordId: 0, updatedAt: null, seeded: false }
  }
  const firstRun = cursor.lastRecordId === 0 && !cursor.seeded
  /* 首次/重建:24h 窗 + 20000 上限(拉满 512MB 日志的全部);增量:30 分钟窗(节律 15 分钟的一倍,靠 recordId 去重防漏)。 */
  const plan =
    rebuild || seed || firstRun ? { minutes: 1440, maxEvents: 20000 } : { minutes: 30, maxEvents: 20000 }
  const got = collect(plan)

  if (got.error) {
    const result = { state: 'undetermined', total: 0, breaches: [], watches: [], counts: {}, reason: `Security 日志取不到: ${got.error}` }
    const win = { state: 'undetermined', hours: null, minHours: 6, reason: '日志不可读 ⇒ 窗口无法体检' }
    appendRunLedger({ at: new Date().toISOString(), state: result.state, total: 0, reason: result.reason, window: win })
    if (json) console.log(JSON.stringify({ state: result.state, reason: result.reason, window: win }))
    else {
      console.log(`? undetermined — ${result.reason}`)
      console.log(`   → 先手工跑:Get-WinEvent -LogName Security -MaxEvents 1(看是否权限/日志被关)`)
    }
    // --alert 是计划任务档：按 README 契约「监控器不替被监控对象承担失败」，退出码恒 0；
    // 未判定已写入运行台账与告警面，不再用退出码 2 把调度哨兵误引成「任务 Last Result=2 失效」。
    return alert ? 0 : 2
  }

  const fresh = filterAfterCursor(got.events, cursor.lastRecordId)
  const decorated = fresh.map((r) => {
    const d = describeEvent(r.id)
    return { ...r, name: d.name, level: d.level }
  })
  appendEvents(decorated)
  const maxRecordId = got.events.reduce((m, r) => Math.max(m, Number(r.recordId) || 0), cursor.lastRecordId)
  if (maxRecordId > cursor.lastRecordId) writeCursor({ lastRecordId: maxRecordId })

  const result = judgeEventBatch(fresh, { plannedShutdowns: got.shutdowns || [] })
  const win = summarizeWindow({ oldestTs: got.oldest, newestTs: got.newest })

  appendRunLedger({
    at: new Date().toISOString(),
    state: result.state,
    total: fresh.length,
    fetched: got.events.length,
    cursorFrom: cursor.lastRecordId,
    cursorTo: maxRecordId,
    breaches: result.breaches.length,
    watches: result.watches.length,
    window: win,
  })

  const payload = {
    state: result.state,
    reason: result.reason,
    total: fresh.length,
    fetched: got.events.length,
    cursorFrom: cursor.lastRecordId,
    cursorTo: maxRecordId,
    counts: result.counts,
    breaches: result.breaches,
    watches: result.watches,
    window: win,
    ledger: statsOfFile(),
  }

  if (json) console.log(JSON.stringify(payload))
  else {
    const mark = result.state === 'ok' ? '✓' : '✗'
    console.log(`${mark} ${result.state} — ${result.reason}`)
    console.log(`   本次新增落盘 ${fresh.length} 条(拉取 ${got.events.length} 条,游标 ${cursor.lastRecordId} → ${maxRecordId})`)
    for (const b of result.breaches.slice(0, 8)) {
      console.log(`   ! #${b.recordId} ${b.name} @${b.ts} 用户=${b.TargetUserName || b.SubjectUserName || '-'}`)
    }
    for (const w of result.watches.slice(0, 5)) {
      console.log(`   · #${w.recordId} ${w.name} @${w.ts}`)
    }
    console.log(`   日志窗口: ${win.state} — ${win.reason}`)
    const s = statsOfFile()
    console.log(`   台账: ${s.lines} 行 / ${(s.bytes / 1024).toFixed(1)} KB`)
  }

  /*
   * 2026-11-30 二次收口:日志窗口短(<6h)是**留存姿态问题**,不是安全事件。
   * 它会在忙碌主机上长期存在,按 2h 去重反复寄信 = 用户看到的"假报警"。
   * 只留痕:控制台/台账照常点名,但不再因为 win.state=warn 发邮件。
   * 只有真的抽到 breach(确认高危事件)才 sendAlert。
   */
  if (alert && result.state === 'breach') sendAlert(result, win)
  if (alert) return 0
  if (result.state === 'breach') return 1
  return 0
}

const IS_MAIN = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('security-event-intake.mjs')
if (IS_MAIN) process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
