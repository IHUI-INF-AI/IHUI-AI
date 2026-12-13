#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * autonomy-supply — 自治派单的供给器(2026-12-04 立,全链路自动化的第一段)。
 *
 * 立因:auto-evolve 只消费 `PROJECT_PLAN` 里已登记的票;可派面空窗时整环空转
 * (2026-12-04 01:00 实测 `no-whitelist-hit`,2 行全是结构票)。环要自己转,
 * 就必须能从**可观测缺口**造出低风险票,而不是等人往台账里写。
 *
 * 只认两类缺口,不编语义:
 *  1) `docs/engineering/autonomy/<today>.md` 不在 HEAD ⇒ 当天的自治环读数日报(文档票)。
 *     这是全链路的"黑匣子":把四步现读、未通过项、下一步写进仓,次日可回查。
 *  2) HEAD 里 `scripts/*.mjs` 缺 `--self-test` 且没有同题未完成票 ⇒ 补自测断言(测试票)。
 *     只对**已在 HEAD**的脚本造票;未入仓的新脚本不造(否则票面点名的文件在基线里不存在)。
 *
 * 纪律:
 *  - 一次只造一张票;同题已有 `- [ ]` ⇒ 跳过,不重复登记。
 *  - 插入点固定为任务区末(锚点 = `## 号段租约登记区` 前一行),不碰租约区。
 *  - 取号走 `live-doc-edit` 的 `{{NEXT_ID:O}}`(唯一取号出口),本器不自己数号。
 *  - 票类写 `scripts/data/ticket-classes.jsonl`,让白名单读机读类词而不是标题窗。
 *  - `live-doc-edit` 的 post-commit 台账自愈可能 rc=2(内容已进 HEAD、旁路门未判绿);
 *    只要输出含"回读:本块每一条非空行都在 HEAD"就认落地,但仍原样打印它的告警。
 *
 * 用法:
 *   node scripts/autonomy-supply.mjs            # 预览:只打印下一条票,不落盘
 *   node scripts/autonomy-supply.mjs --apply    # 造一条(经 live-doc-edit 入库)
 *   node scripts/autonomy-supply.mjs --json     # 机器可读
 *   node scripts/autonomy-supply.mjs --self-test
 */
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { maskComments } from './lib/code-mask.mjs'
import { ticketKeyOf } from './lib/ticket-key.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PLAN = 'PROJECT_PLAN.md'
const CLASS_LEDGER = join(ROOT, 'scripts', 'data', 'ticket-classes.jsonl')
const LIVE_DOC_EDIT = join(ROOT, 'scripts', 'live-doc-edit.mjs')
const BACKLOG = join(ROOT, '.ihui-agent', 'state', 'work-backlog.json')
/**
 * 供给器取号族(2026-12-13 起 = P)。
 * 为什么不是 O:O 族池内虽仍有 64 个空闲号,但已被打散到没有任何"连续 10 个号"的租约窗
 * (`NO_CONTIGUOUS_LEASE_WINDOW`),按发号规则该型出路是开新字母族,不是降段长。P 族首行 P1
 * 由机主侧手写开族;此后供给票在 P 段内连号。P 满再开下一族(同样先手写首行)。
 */
const ID_FAMILY = 'Q'
const SUPPLY_SCRIPTS = ['mainline-sync.mjs', 'guardian-pacemaker.mjs', 'ticket-classes.mjs']
const SECTION_ANCHOR = '## 号段租约登记区(取号器专用,千段租约制)'
// 最小 PATH(计划任务/服务身份)下裸 `git` 会 ENOENT,导致 headText 判成“没有票/没有日报”,
// 供给器会反复造重复票。Windows 上固定走 Git for Windows 的绝对路径(2026-12-13 实测)。
const GIT_BIN =
  process.platform === 'win32' && existsSync('C:\\Program Files\\Git\\cmd\\git.exe')
    ? 'C:\\Program Files\\Git\\cmd\\git.exe'
    : 'git'

function todayLocal() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function git(args) {
  const r = spawnSync(GIT_BIN, ['-C', ROOT, ...args], {
    encoding: 'utf8',
    timeout: 60_000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() }
}

function headText(path) {
  const r = git(['show', `HEAD:${path}`])
  return r.ok ? r.out : null
}

function openRows() {
  const text = headText(PLAN) ?? ''
  return text
    .split(/\r?\n/)
    .map((l) => /^-\s*\[ \]\s*(.*)$/.exec(l)?.[1]?.trim())
    .filter(Boolean)
}

function hasOpen(marker) {
  return openRows().some((t) => t.includes(marker))
}

/**
 * 已结案判重(2026-12-13 立,Q88→Q89/Q38 实证)。
 * 只判 open 不够:同一条待办结案后,挖掘器仍会看到原缺口(例如契约串 TODO),
 * 下一轮会把同一件事重新发一张新号。
 *
 * 这里**不能只读 HEAD 的 `[x]` 行**:本仓政策是「完成即删,不留档」
 * (`check-plan-closed-stock.mjs` 会主动摘掉已完成行),Q88 的结案行在 10:30 被
 * 清扫轮删掉后,HEAD 面再也看不到它,判重就失效。真正的完成账本在 **git 历史**:
 * 近期提交里新增过的 `- [x]` 行就是结案证据。用 `git log -p` 一次取 14 天,
 * 行没了也仍能判重,且不另建归档文件。
 */
let _closedHistory = null
function closedFromHistory(days = 14) {
  if (_closedHistory && _closedHistory.days === days) return _closedHistory.rows
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
  const r = git([
    '-c',
    'core.pager=cat',
    'log',
    `--since=${since}`,
    '--format=__IHUI_DATE__%cs',
    '--unified=0',
    '-p',
    '--',
    PLAN,
  ])
  const rows = []
  if (r.ok) {
    let date = ''
    for (const line of r.out.split(/\r?\n/)) {
      if (line.startsWith('__IHUI_DATE__')) {
        date = line.slice('__IHUI_DATE__'.length).trim()
        continue
      }
      if (line.startsWith('+') && /^-\s*\[x\]/.test(line.slice(1))) {
        rows.push({ date, text: line.slice(1) })
      }
    }
  }
  _closedHistory = { days, rows }
  return rows
}

function hasClosedSince(marker, days = 14) {
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
  const fromHistory = closedFromHistory(days).some(
    (r) => r.date >= cutoff && r.text.includes(marker),
  )
  if (fromHistory) return true
  // 兜底:工作树里刚翻勾、还没进历史的行(同轮预览场景)
  const text = headText(PLAN) ?? ''
  return text
    .split(/\r?\n/)
    .some((l) => /^-\s*\[x\]/.test(l) && l.includes(marker))
}

function auditTicketText(date) {
  const outPath = `docs/engineering/autonomy/${date}.md`
  return (
    `- [ ] {{NEXT_ID:${ID_FAMILY}}} 文档: 生成 ${date} 自治环全链路读数日报 ${outPath}:` +
    `**直接 write_file 新建**(目录不存在会自动创建,禁止先 list_dir docs 或 state);` +
    '只读三处:`guardian-pacemaker.heartbeat.json`、`mainline-sync.heartbeat.json`、' +
    '`auto-evolve-ledger.jsonl` 末 5 条;最多 3 次读工具,随后必须动笔;' +
    '报告写四节:守护者/主线/派发/未通过项,每节带读到的 ts 或 mtime;' +
    '验收:文件存在、读数可回查、不碰业务代码。'
  )
}

function auditCandidate(date = todayLocal()) {
  const outPath = `docs/engineering/autonomy/${date}.md`
  if (headText(outPath) !== null) return null
  if (hasOpen('自治环全链路读数日报')) return null
  return {
    kind: 'audit-doc',
    classes: ['文档'],
    marker: '自治环全链路读数日报',
    text: auditTicketText(date),
  }
}

function selfTestTicketText(name) {
  return (
    `- [ ] {{NEXT_ID:${ID_FAMILY}}} 测试: 为 scripts/${name} 补 --self-test 断言` +
    `(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收:node scripts/${name}.mjs --self-test 全绿且不联网。`
  )
}

function selfTestCandidate() {
  for (const name of SUPPLY_SCRIPTS) {
    const src = headText(`scripts/${name}`)
    if (src === null || src.includes('--self-test')) continue
    const marker = `为 scripts/${name} 补 --self-test`
    if (hasOpen(marker)) continue
    return {
      kind: 'self-test',
      classes: ['测试'],
      marker,
      text: selfTestTicketText(name),
    }
  }
  return null
}

function nextCandidate() {
  return auditCandidate() ?? systemBinCandidate() ?? backlogCandidate() ?? selfTestCandidate()
}

/**
 * 系统工具裸名扫描(2026-12-13 立):最小 PATH 下 `spawnSync('cmd.exe')` /
 * `execFileSync('curl.exe')` 会 ENOENT,把“发起腿”误判成 provider-error。
 * 这是可静态取证、可零风险替换的真实缺口;扫到就造一张质量票,避免供给器无票可造时空转。
 */
const SYSTEM_BIN_MARKER = '统一 scripts 内裸 cmd.exe/curl.exe 为绝对路径'
function scriptFiles(dir, out = []) {
  let entries = []
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    if (process.env.IHUI_DEBUG_SUPPLY) console.error(`[system-bin] readdir fail ${dir}: ${e?.message ?? e}`)
    return out
  }
  for (const ent of entries) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) {
      if (['node_modules', '.next', 'dist', 'coverage', '.git', '.ihui-agent'].includes(ent.name)) continue
      scriptFiles(p, out)
    } else if (/\.(mjs|cjs|js|ts)$/.test(ent.name)) {
      out.push(p)
    }
  }
  return out
}
export function systemBinCandidate() {
  // 已有同类在飞票时不再造第二张(一张票一个文件,串行推进)
  if (hasOpen('裸 cmd.exe')) return null
  const found = []
  for (const file of scriptFiles(join(ROOT, 'scripts'))) {
    let text = ''
    try {
      text = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    const masked = maskComments(text)
    const hits = (masked.match(/(?:spawnSync|execFileSync|execSync|spawn)\(\s*['"](?:cmd\.exe|curl\.exe)['"]/g) ?? []).length
    if (hits > 0) found.push({ file: relative(ROOT, file), hits })
  }
  if (process.env.IHUI_DEBUG_SUPPLY) console.error(`[system-bin] files=${found.length} total=${found.reduce((n, f) => n + f.hits, 0)}`)
  if (found.length === 0) return null
  // 一张票只做一个文件:26 处/16 文件的宽票在 30 轮会话里会拖成“读一堆、一笔没落”。
  // 按命中数降序选第一份,后续轮次自然推进下一份,每张票都可独立验收。
  found.sort((a, b) => b.hits - a.hits || a.file.localeCompare(b.file))
  const target = found[0]
  const marker = `统一 ${target.file} 内裸 cmd.exe/curl.exe 为绝对路径`
  if (hasOpen(marker) || hasClosedSince(marker)) return null
  return {
    kind: 'system-bin',
    classes: ['质量'],
    marker,
    text:
      `- [ ] {{NEXT_ID:${ID_FAMILY}}} 质量: 把 ${target.file} 的裸 cmd.exe/curl.exe 调用改为绝对路径` +
      `(证据:该文件 ${target.hits} 处,全仓共 ${found.length} 个文件仍有同类调用;最小 PATH 下会 ENOENT;` +
      '验收:只改这一个文件,相关自测全绿,不改业务行为)',
  }
}

/**
 * 票面点名的相对路径必须真实存在,否则“清理某临时文件”会在文件早已删除后
 * 造出一张永远做不掉的空票(2026-12-13 实测 Q40 清理 mine-work.fix.tmp.mjs)。
 * 只拦“明确带项目相对路径”的条目;没有路径的条目仍按原逻辑交给下游预检。
 */
function backlogTargetsGone(item) {
  const text = `${item?.title ?? ''}\n${item?.evidence ?? ''}`
  const paths = [
    ...new Set(
      [...text.matchAll(/(?:^|[\s(（'"`])((?:scripts|apps|packages|docs|src|tests|tools)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+)/g)].map(
        (m) => m[1],
      ),
    ),
  ]
  if (paths.length === 0) return false
  return paths.some((p) => !existsSync(join(ROOT, p)))
}

/**
 * 第三类缺口(2026-12-13 立):需求挖掘器写下的 `work-backlog.json`。
 * 挖掘器只找缺口、不写计划;造票仍由本器统一走 live-doc-edit 取号/去重/落地。
 * 只取第一条尚未在册的候选,一次一张,避免一轮灌爆派单面。
 */
function backlogCandidate() {
  if (!existsSync(BACKLOG)) return null
  let data
  try {
    data = JSON.parse(readFileSync(BACKLOG, 'utf8'))
  } catch {
    return null
  }
  for (const item of data.items ?? []) {
    if (!item?.title || !item?.marker) continue
    if (!Array.isArray(item.classes) || item.classes.length === 0) continue
    if (backlogTargetsGone(item)) continue
    if (hasOpen(item.marker) || hasClosedSince(item.marker)) continue
    return {
      kind: 'backlog',
      classes: item.classes,
      marker: item.marker,
      text:
        `- [ ] {{NEXT_ID:${ID_FAMILY}}} ${item.classes[0]}: ${item.title}` +
        `(证据:${String(item.evidence ?? '').slice(0, 120)};验收:${String(item.acceptance ?? '').slice(0, 180)})`,
    }
  }
  return null
}

function anchorLine() {
  const text = headText(PLAN) ?? ''
  const lines = text.split(/\r?\n/)
  const idx = lines.findIndex((l) => l === SECTION_ANCHOR)
  if (idx <= 0) return null
  let i = idx - 1
  while (i >= 0 && lines[i].trim() === '') i--
  return i >= 0 ? lines[i] : null
}

function appendClassRecord(id, text, classes) {
  const rowText = text.replace(/^- \[ \] /, '').replace('{{NEXT_ID:' + ID_FAMILY + '}}', `${ID_FAMILY}${id}`)
  const rec = {
    key: ticketKeyOf(rowText),
    id: `${ID_FAMILY}${id}`,
    classes,
    note: rowText.slice(0, 100),
    updatedAt: new Date().toISOString(),
    by: 'autonomy-supply',
  }
  appendFileSync(CLASS_LEDGER, JSON.stringify(rec) + '\n', 'utf8')
  return rec
}

function apply(candidate) {
  if (!existsSync(LIVE_DOC_EDIT)) return { ok: false, why: 'live-doc-edit.mjs missing' }
  const anchor = anchorLine()
  if (!anchor) return { ok: false, why: 'anchor not found (任务区与租约区之间没有可锚定行)' }
  const dir = mkdtempSync(join(tmpdir(), 'ihui-supply-'))
  const blockFile = join(dir, 'block.md')
  const anchorFile = join(dir, 'anchor.md')
  writeFileSync(blockFile, candidate.text + '\n', 'utf8')
  writeFileSync(anchorFile, anchor + '\n', 'utf8')
  const r = spawnSync(process.execPath, [LIVE_DOC_EDIT], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 300_000,
    maxBuffer: 20 * 1024 * 1024,
    windowsHide: true,
    env: {
      ...process.env,
      LIVE_ROOT: ROOT,
      LIVE_DOC: PLAN,
      LIVE_BLOCK_FILE: blockFile,
      LIVE_ANCHOR_FILE: anchorFile,
      LIVE_MSG: `docs(autonomy): 供给 — ${candidate.kind} ${todayLocal()}`,
    },
  })
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`
  const landed = /回读:本块每一条非空行都在 HEAD/.test(out)
  const idMatch =
    new RegExp(`令牌取号[^=]*=${ID_FAMILY}(\\d+)`).exec(out) ??
    new RegExp(`HEAD=[0-9a-f]{40}[^\\n]*\\n?[^\\n]*=${ID_FAMILY}(\\d+)`).exec(out)
  if (!landed || !idMatch) {
    return {
      ok: false,
      why: 'live-doc-edit did not prove landing',
      rc: r.status,
      tail: out.slice(-1200),
    }
  }
  const id = idMatch[1]
  const cls = appendClassRecord(id, candidate.text, candidate.classes)
  return {
    ok: true,
    id: `${ID_FAMILY}${id}`,
    key: cls.key,
    classes: candidate.classes,
    rc: r.status,
    tail: out.slice(-600),
  }
}

function selfTest() {
  let ok = true
  const assert = (name, cond) => {
    if (!cond) ok = false
    console.log(`${cond ? 'ok' : 'FAIL'} ${name}`)
  }
  const a = auditTicketText('2026-12-04')
  assert('日报票题面含文档类词', a.includes('文档:'))
  assert('取号令牌是唯一出口', a.includes(`{{NEXT_ID:${ID_FAMILY}}}`))
  assert('日报票不写绝对路径', !/[A-Za-z]:\\/.test(a))
  assert('自测票题面含测试类词', selfTestTicketText('mainline-sync.mjs').includes('测试:'))
  assert(
    '票面目标已删除的 backlog 不造空票',
    backlogTargetsGone({ title: '清理 scripts/ops/mine-work.fix.tmp.mjs 的 18 处 TODO/FIXME' }) === true,
  )
  assert(
    '票面目标仍在的 backlog 放行',
    backlogTargetsGone({ title: '清理 scripts/ops/mine-work.mjs 的 1 处 TODO/FIXME' }) === false,
  )
  const cand = nextCandidate()
  assert(
    '候选要么为空要么类词合法',
    cand === null || (Array.isArray(cand.classes) && cand.classes.length > 0),
  )
  process.exit(ok ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const c = nextCandidate()
  if (!c) {
    const payload = { ok: true, action: 'no-supply-needed', reason: '两类缺口都已有票或在位' }
    console.log(
      argv.includes('--json')
        ? JSON.stringify(payload)
        : '✅ 无需供给:当天日报已在位/在册,且 HEAD 内脚本自测已齐',
    )
    return 0
  }
  if (!argv.includes('--apply')) {
    const payload = { ok: true, action: 'preview', kind: c.kind, classes: c.classes, text: c.text }
    console.log(
      argv.includes('--json')
        ? JSON.stringify(payload)
        : `🔎 下一条票(${c.kind}/${c.classes.join(',')}):\n${c.text}`,
    )
    return 0
  }
  const r = apply(c)
  console.log(JSON.stringify({ action: 'apply', kind: c.kind, ...r }, null, 2))
  return r.ok ? 0 : 2
}

try {
  process.exitCode = main()
} catch (e) {
  console.error(`❌ autonomy-supply: ${e?.message ?? e}`)
  process.exitCode = 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
