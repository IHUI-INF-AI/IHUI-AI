#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ticket-classes — 票类机读台账的唯一写侧(2026-12-04 立)。
 *
 * 背景:白名单匹配器只读标题第一个加粗段或行首前 60 字;`（认领已释放@…）`
 * 这类登记前缀会把窗口吃满,真实类词落在窗外(B67/B70/B71 实测)。本器把
 * 「这张票属于哪一类」从散文标题里摘出来,写成一行结构化记录:
 *
 *   {"key":"<ticketKeyOf(题面)>","id":"O41","classes":["文档"],"note":"…","updatedAt":"…","by":"…"}
 *
 * 判据纪律:
 *  - key 必须由 `lib/ticket-key.mjs` 从**票面原文**算出,不手填;
 *  - classes 必须逐项等于 `auto-evolve-gates.json` 的 `ticketWhitelist` 档位词,
 *    不在档位里的词一律拒绝(否则台账会变成第二份白名单);
 *  - 追加写,不改旧行;同 key 后写覆盖前写(读侧按行序 last-wins)。
 *
 * 用法:
 *   node scripts/ticket-classes.mjs --list
 *   node scripts/ticket-classes.mjs --set O41 --classes 文档 --note "验收口径模板"
 *   node scripts/ticket-classes.mjs --set 61789875cdb0f92e --classes 文档,测试
 *   node scripts/ticket-classes.mjs --check          # 校验台账:键在册、类在档
 *   node scripts/ticket-classes.mjs --prune [--apply] # 死链退场(票已结清删除)
 *   node scripts/ticket-classes.mjs --self-test      # 离线自检(临时目录,不碰真台账)
 */
import {
  readFileSync,
  appendFileSync,
  existsSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
  copyFileSync,
  mkdirSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ticketKeyOf } from './lib/ticket-key.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PLAN = join(ROOT, 'PROJECT_PLAN.md')
const GATES = join(ROOT, 'scripts', 'data', 'auto-evolve-gates.json')
const LEDGER = join(ROOT, 'scripts', 'data', 'ticket-classes.jsonl')

// file 参数只为自检注入临时台账;生产调用一律走默认值。
function readLedger(file = LEDGER) {
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l, i) => {
      try {
        return { ...JSON.parse(l), _line: i + 1 }
      } catch {
        throw new Error(`台账第 ${i + 1} 行不是合法 JSON`)
      }
    })
}

function allowedClasses(gatesFile = GATES) {
  const g = JSON.parse(readFileSync(gatesFile, 'utf8'))
  const list = Array.isArray(g.ticketWhitelist) ? g.ticketWhitelist : []
  if (!list.length) throw new Error('gates.ticketWhitelist 为空,拒绝写台账')
  return list.map(String)
}

function planRowOf(id, plan = PLAN) {
  const text = readFileSync(plan, 'utf8')
  // 与 auto-evolve 的 parseTicketRows 同口径:`- [ ] ` 之后**整段**是题面(含票号),
  // 票键由这整段算出;把票号剥掉会得到另一个键,台账就永远对不上派单面。
  for (const m of text.matchAll(/^\s*- \[ \] (.*)$/gm)) {
    const row = m[1].trim()
    if (row.startsWith(`${id} `) || row === id) return row
  }
  return null
}

function resolveKey(arg) {
  if (/^[0-9a-f]{16}$/.test(arg)) return { key: arg, id: null, text: null }
  const row = planRowOf(arg)
  if (!row) throw new Error(`PROJECT_PLAN 里找不到未完成票 ${arg}`)
  return { key: ticketKeyOf(row), id: arg, text: row }
}

function cmdList() {
  const rows = readLedger()
  if (!rows.length) {
    console.log('（台账为空）')
    return 0
  }
  for (const r of rows) {
    console.log(`${r.id ?? '-'}\t${r.key}\t${(r.classes || []).join(',')}\t${r.note ?? ''}`)
  }
  return 0
}

/** 逗号分隔类词 → 去空白数组(不判合法性,交 assertClassesAllowed)。 */
function parseClasses(arg) {
  return String(arg ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 类词必须落在 gates.ticketWhitelist 档位内,且不得为空;不合格即抛错。 */
function assertClassesAllowed(classes, allowed) {
  if (!classes.length) throw new Error('classes 为空')
  const bad = classes.filter((c) => !allowed.includes(c))
  if (bad.length)
    throw new Error(`不在 gates.ticketWhitelist 档位:${bad.join(', ')};可用:${allowed.join(', ')}`)
  return classes
}

/** 读侧口径:同 key 后写覆盖前写(last-wins)。 */
function lastWins(rows) {
  return new Map(rows.map((r) => [r.key, r]))
}

/** 追加一行记录,不改旧行。 */
function appendRecord(file, rec) {
  appendFileSync(file, JSON.stringify(rec) + '\n', 'utf8')
  return rec
}

function cmdSet(argv) {
  const idArg = argv[0]
  if (!idArg) throw new Error('--set 需要票号或票键')
  const classesEq = argv.find((a) => a.startsWith('--classes='))
  const classesNext = argv.indexOf('--classes')
  const classesArg = classesEq
    ? classesEq.slice('--classes='.length)
    : classesNext >= 0
      ? argv[classesNext + 1] || ''
      : ''
  const noteEq = argv.find((a) => a.startsWith('--note='))
  const noteNext = argv.indexOf('--note')
  const noteArg = noteEq
    ? noteEq.slice('--note='.length)
    : noteNext >= 0
      ? argv[noteNext + 1] || ''
      : ''
  if (!classesArg) throw new Error('--set 需要 --classes=文档,测试')
  const classes = assertClassesAllowed(parseClasses(classesArg), allowedClasses())

  const { key, id, text } = resolveKey(idArg)
  const rec = {
    key,
    id: id ?? idArg,
    classes,
    note: noteArg || (text ? text.slice(0, 80) : ''),
    updatedAt: new Date().toISOString(),
    by: process.env.USERNAME || 'main-agent',
  }
  appendFileSync(LEDGER, JSON.stringify(rec) + '\n', 'utf8')
  console.log(`✅ ${rec.id} ${key} ⇒ ${classes.join(',')}`)
  return 0
}

function cmdCheck() {
  const allowed = allowedClasses()
  const rows = readLedger()
  const latest = new Map(rows.map((r) => [r.key, r]))
  let bad = 0
  for (const r of latest.values()) {
    const notAllowed = (r.classes || []).filter((c) => !allowed.includes(c))
    if (notAllowed.length) {
      console.log(`✗ ${r.id ?? '-'} ${r.key}: 档位外类词 ${notAllowed.join(',')}`)
      bad++
    }
    if (r.id && !planRowOf(r.id)) {
      console.log(`✗ ${r.id} ${r.key}: PROJECT_PLAN 里没有这张未完成票`)
      bad++
    }
  }
  console.log(`台账 ${latest.size} 张票 / ${bad} 条不合格`)
  return bad ? 2 : 0
}

/** 离线自检断言:条件不成立即抛错(由外层 catch 统一转成非零退出码)。 */
function assertSelf(cond, msg) {
  if (!cond) throw new Error(`self-test 断言失败:${msg}`)
}

/**
 * --self-test:纯离线,临时目录内造台账,不碰真台账、不联网。
 * 覆盖:正常通过 / 非法拒绝 / 幂等(last-wins 折叠稳定)。任一断言失败 ⇒ 非零退出码。
 */
function cmdSelfTest() {
  const dir = mkdtempSync(join(tmpdir(), 'ticket-classes-selftest-'))
  let passed = 0
  try {
    const allowed = ['文档', '测试', '修复']

    // 用例1(正常):档位内类词原样返回、parseClasses 去空白丢弃空项
    assertSelf(
      JSON.stringify(assertClassesAllowed(['文档', '测试'], allowed)) ===
        JSON.stringify(['文档', '测试']),
      '正常档位类词应原样返回',
    )
    const parsed = parseClasses(' 文档 , 测试 ,')
    assertSelf(
      parsed.length === 2 && parsed[0] === '文档' && parsed[1] === '测试',
      'parseClasses 应去空白且丢弃空项',
    )
    passed++

    // 用例2(拒绝):档位外类词抛错、空 classes 抛错
    let rejected = false
    try {
      assertClassesAllowed(['文档', '乱写'], allowed)
    } catch {
      rejected = true
    }
    assertSelf(rejected, '档位外类词应抛错')
    let emptyRejected = false
    try {
      assertClassesAllowed([], allowed)
    } catch {
      emptyRejected = true
    }
    assertSelf(emptyRejected, '空 classes 应抛错')
    passed++

    // 用例3(幂等/last-wins):同 key 后写覆盖前写,重复折叠结果稳定
    const ledger = join(dir, 'ledger.jsonl')
    appendRecord(ledger, { key: 'k000000000000001', id: 'O1', classes: ['文档'] })
    appendRecord(ledger, { key: 'k000000000000001', id: 'O1', classes: ['测试'] })
    appendRecord(ledger, { key: 'k000000000000002', id: 'O2', classes: ['修复'] })
    const rows = readLedger(ledger)
    const latest = lastWins(rows)
    assertSelf(rows.length === 3, 'readLedger 应读到全部三行')
    assertSelf(latest.size === 2, 'lastWins 应按 key 折叠为 2 张')
    assertSelf(latest.get('k000000000000001').classes[0] === '测试', '同 key 应后写覆盖前写')
    const latest2 = lastWins(rows)
    assertSelf(latest2.size === latest.size, 'lastWins 幂等:重复折叠结果稳定')
    // 逐字节重复追加同一条记录,折叠结果仍稳定为同 2 张(幂等,不因重复追加膨胀)
    appendRecord(ledger, { key: 'k000000000000002', id: 'O2', classes: ['修复'] })
    assertSelf(lastWins(readLedger(ledger)).size === 2, '重复追加同 key 记录后折叠结果应仍为 2 张')
    passed++

    // 用例4(拒绝):非法 JSON 行应抛错
    const badLedger = join(dir, 'bad.jsonl')
    writeFileSync(badLedger, '{"key":"ok"}\nnot-json\n', 'utf8')
    let jsonRejected = false
    try {
      readLedger(badLedger)
    } catch {
      jsonRejected = true
    }
    assertSelf(jsonRejected, '非法 JSON 行应抛错')
    passed++

    // 用例5(拒绝):ticketWhitelist 为空时 allowedClasses 应抛错
    const emptyGates = join(dir, 'gates-empty.json')
    writeFileSync(emptyGates, JSON.stringify({ ticketWhitelist: [] }), 'utf8')
    let gatesRejected = false
    try {
      allowedClasses(emptyGates)
    } catch {
      gatesRejected = true
    }
    assertSelf(gatesRejected, 'ticketWhitelist 为空应抛错')
    passed++

    // 用例6(失败退出码非0):未知子命令 ⇒ 走用法分支,退出码必须非 0,且不碰真台账
    const selfPath = fileURLToPath(import.meta.url)
    const badCmd = spawnSync(process.execPath, [selfPath, '--no-such-flag'], {
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      windowsHide: true,
    })
    assertSelf(badCmd.status !== 0, `未知子命令退出码应非 0,实际 ${badCmd.status}`)
    passed++

    // 用例7(失败退出码非0):--set 缺 --classes ⇒ 抛错,退出码非 0 且不写台账
    const noClasses = spawnSync(process.execPath, [selfPath, '--set', 'O9999'], {
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      windowsHide: true,
    })
    assertSelf(noClasses.status !== 0, `--set 缺 --classes 退出码应非 0,实际 ${noClasses.status}`)
    passed++

    // 用例8(正常/幂等):16 位票键短路 resolveKey、不读 PROJECT_PLAN;空台账折叠为零张
    const hex = resolveKey('61789875cdb0f92e')
    assertSelf(
      hex.key === '61789875cdb0f92e' && hex.id === null,
      '16 位票键应原样返回且 id 为 null',
    )
    assertSelf(lastWins(readLedger(join(dir, 'nope.jsonl'))).size === 0, '不存在的台账应折叠为空')
    passed++

    // 用例11(拒绝/失败退出码):档位外类词必须被 gates.ticketWhitelist 拦下,退出码非 0。
    // 用 16 位票键(而不是 O9999):resolveKey 对 16 位键短路、不读 PROJECT_PLAN,
    // 这样测的就是 assertClassesAllowed 这条路径本身,不会撞成「找不到未完成票」而假绿。
    // 实测校验顺序为 classes 先于 resolveKey、更先于 appendFileSync ⇒ 真台账零污染。
    const badClass = spawnSync(
      process.execPath,
      [selfPath, '--set', '61789875cdb0f92e', '--classes=__NOT_A_CLASS__'],
      { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' }, windowsHide: true },
    )
    assertSelf(badClass.status !== 0, `--set 档位外类词退出码应非 0,实际 ${badClass.status}`)
    assertSelf(
      /ticketWhitelist|档位/.test(String(badClass.stdout || '') + String(badClass.stderr || '')),
      '档位外类词的报错应点名 ticketWhitelist/档位,而不是折成其它错误',
    )
    passed++

    // 用例12(边界):readLedger 跳过注释行(#)与空行,只解析有效记录
    const mixedLedger = join(dir, 'mixed.jsonl')
    writeFileSync(
      mixedLedger,
      '# 注释行应被跳过\n\n{"key":"k00000000000000a","id":"O9","classes":["文档"]}\n',
      'utf8',
    )
    const mixedRows = readLedger(mixedLedger)
    assertSelf(mixedRows.length === 1, 'readLedger 应跳过注释行与空行,只读到 1 条')
    assertSelf(mixedRows[0].key === 'k00000000000000a', '注释行/空行后首条记录应被正确解析')
    passed++

    // 用例13(正常):allowedClasses 读临时 gates 文件,原样返回 ticketWhitelist 档位词
    const okGates = join(dir, 'gates-ok.json')
    writeFileSync(okGates, JSON.stringify({ ticketWhitelist: ['文档', '测试', '修复'] }), 'utf8')
    assertSelf(
      JSON.stringify(allowedClasses(okGates)) === JSON.stringify(['文档', '测试', '修复']),
      'allowedClasses 应原样返回 ticketWhitelist 档位词',
    )
    passed++

    // 用例14(拒绝):parseClasses 空串/纯空白项得到空数组,assertClassesAllowed 应拒绝
    assertSelf(parseClasses('').length === 0, 'parseClasses 空串应返回空数组')
    let blankParsedRejected = false
    try {
      assertClassesAllowed(parseClasses('  ,  , '), allowed)
    } catch {
      blankParsedRejected = true
    }
    assertSelf(blankParsedRejected, 'parseClasses 全空白项应被 assertClassesAllowed 拒绝')
    passed++

    // 用例15(幂等):lastWins 保留不同 key 各自最新值,重复折叠同一输入结果稳定
    const stable = lastWins(rows)
    assertSelf(stable.get('k000000000000002').classes[0] === '修复', 'lastWins 应保留不同 key 各自最新值')
    assertSelf(stable.size === lastWins(rows).size, 'lastWins 对同一输入重复折叠结果稳定(幂等)')
    passed++

    console.log(`✅ self-test 通过:${passed} 组断言(正常/拒绝/幂等/边界/票键/失败退出码)`)
    return 0
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * --prune:把指向「PROJECT_PLAN 里已不存在」的记录从台账里摘掉(2026-12-06 补)。
 *
 * 立因:台账沿用「追加写、不改旧行」,但票按「结清即删」从 PROJECT_PLAN 摘除后,
 * 旧记录永远停在 --check 的「没有这张未完成票」上(实测 5 条,票 12-03/12-04
 * 早已完成)。本档是死链退场的唯一出口:干跑只报数,`--apply` 才重写台账,
 * 写前整份备份到 .ihui-agent/backups/ticket-classes/,回读断言「被摘的键全部
 * 消失 ∧ 保留条数一致」,任一不成立 exit 2 并点名备份路径。
 */
function cmdPrune(argv) {
  const apply = argv.includes('--apply')
  const rows = readLedger()
  const latest = lastWins(rows)
  const dead = []
  for (const r of latest.values()) {
    if (r.id && !planRowOf(r.id)) dead.push(r)
  }
  if (!dead.length) {
    console.log('台账无死链,无需清理')
    return 0
  }
  for (const r of dead) {
    console.log(
      `${apply ? '✂' : '·'} ${r.id} ${r.key}: ${(r.classes || []).join(',')} — ${r.note ?? ''}`,
    )
  }
  console.log(`死链 ${dead.length} 条${apply ? '' : '(干跑,加 --apply 才落盘)'}`)
  if (!apply) return 0

  const deadKeys = new Set(dead.map((r) => r.key))
  const keep = [...latest.values()].filter((r) => !deadKeys.has(r.key))

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupDir = join(ROOT, '.ihui-agent', 'backups', 'ticket-classes')
  mkdirSync(backupDir, { recursive: true })
  const backupFile = join(backupDir, `ticket-classes-${stamp}.jsonl`)
  copyFileSync(LEDGER, backupFile)

  writeFileSync(
    LEDGER,
    keep.map((r) => JSON.stringify(r)).join('\n') + (keep.length ? '\n' : ''),
    'utf8',
  )

  const reread = readLedger()
  const stillDead = reread.filter((r) => deadKeys.has(r.key))
  if (stillDead.length) {
    console.error(`✗ 回读断言失败:死链仍有 ${stillDead.length} 条;写前备份 ${backupFile}`)
    return 2
  }
  if (reread.length !== keep.length) {
    console.error(
      `✗ 回读断言失败:保留 ${keep.length} 条、回读 ${reread.length} 条;写前备份 ${backupFile}`,
    )
    return 2
  }
  console.log(`✅ 已摘 ${dead.length} 条死链,保留 ${keep.length} 张票;写前备份 ${backupFile}`)
  return 0
}

function main() {
  const argv = process.argv.slice(2)
  if (argv[0] === '--list') return cmdList()
  if (argv[0] === '--check') return cmdCheck()
  if (argv[0] === '--set') return cmdSet(argv.slice(1))
  if (argv[0] === '--prune') return cmdPrune(argv.slice(1))
  if (argv[0] === '--self-test') return cmdSelfTest()
  console.log(
    '用法: --list | --set <票号|票键> --classes=a,b [--note=…] | --check | --prune [--apply] | --self-test',
  )
  return 2
}

try {
  process.exitCode = main()
} catch (e) {
  console.error(`✗ ${e.message}`)
  process.exitCode = 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
