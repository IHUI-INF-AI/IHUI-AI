#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-visual-signoff.mjs — 跨端视觉签收台账校验门
 *
 * 立因(2026-11-30):`visual-signoff.mjs` 会写台账,但"写了 signed"和"真的看过"之间没有任何约束——
 * 典型的盲绿形态是:条目写着 signed,截图文件被挪走/删掉/还是登录门页,门却不问。本门只做三件事:
 *
 *   1. **假签收**:声明 signed 的四要素(file / commit / at / bytes)必须齐,文件必须真实存在、非空,
 *      且字节数与台账记的一致(容忍 0 偏差——截图是字节级产物,不一致说明文件被换过)。
 *   2. **空欠账**:pending 必须写 why 且 ≥10 字,不许用空字符串或"待定"糊过去。
 *   3. **棘轮**:已签收数量只增不减(基线 scripts/data/visual-signoff-baseline.json),
 *      防止用"删条目"的方式把欠账清零。
 *
 * 用法:
 *   node scripts/check-visual-signoff.mjs                 # 判红(退出码 0/1)
 *   node scripts/check-visual-signoff.mjs --write-baseline # 按现读重锚棘轮基线
 *   node scripts/check-visual-signoff.mjs --self-test     # 断言自检(不读仓内台账)
 */
import { makeStrictTupleCasePusher } from './lib/selftest-registrant.mjs'
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { existsSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LEDGER_REL = 'docs/engineering/visual-signoff/signoff.json'
const SHOT_ROOT = join(ROOT, 'docs/engineering/visual-signoff')
const BASELINE_REL = 'scripts/data/visual-signoff-baseline.json'
const BASELINE = join(ROOT, BASELINE_REL)
const ENDS = ['web', 'rn', 'miniapp']
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/
const SHA_RE = /^[0-9a-f]{7,40}$/

/**
 * 纯函数:给台账与"文件探针"出读数 + 红点。**不碰磁盘**,便于自检注入。
 * @param {object} ledger
 * @param {{ exists: (abs: string) => boolean, size: (abs: string) => number }} probe
 */
export function validate(ledger, probe) {
  const reds = []
  const readings = { screens: 0, signed: { web: 0, rn: 0, miniapp: 0 }, pending: 0, endMissing: 0 }
  const screens = ledger?.screens ?? []
  readings.screens = screens.length
  for (const s of screens) {
    if (!s?.key) {
      reds.push({ kind: 'bad-row', key: '(无 key)', detail: '台账行缺 key' })
      continue
    }
    for (const end of ENDS) {
      const cell = s.shots?.[end]
      if (!cell) {
        readings.endMissing += 1
        continue
      }
      if (cell.status === 'signed') {
        readings.signed[end] += 1
        for (const f of ['file', 'commit', 'at', 'bytes']) {
          if (cell[f] === undefined || cell[f] === null || cell[f] === '') {
            reds.push({ kind: 'fake-signoff', key: s.key, end, detail: `signed 缺 ${f}` })
          }
        }
        if (!SHA_RE.test(String(cell.commit ?? ''))) {
          reds.push({
            kind: 'fake-signoff',
            key: s.key,
            end,
            detail: `commit 不是 sha:${cell.commit}`,
          })
        }
        if (!ISO_RE.test(String(cell.at ?? ''))) {
          reds.push({
            kind: 'fake-signoff',
            key: s.key,
            end,
            detail: `at 不是 ISO 时间:${cell.at}`,
          })
        }
        const abs = join(SHOT_ROOT, String(cell.file ?? ''))
        if (!probe.exists(abs)) {
          reds.push({
            kind: 'fake-signoff',
            key: s.key,
            end,
            detail: `证据文件不存在:${cell.file}`,
          })
        } else {
          const actual = probe.size(abs)
          if (actual < 4096)
            reds.push({
              kind: 'fake-signoff',
              key: s.key,
              end,
              detail: `证据文件仅 ${actual} 字节,疑似空白`,
            })
          else if (Number(cell.bytes) !== actual) {
            reds.push({
              kind: 'fake-signoff',
              key: s.key,
              end,
              detail: `台账记 ${cell.bytes} 字节,实际 ${actual}(文件被换过或台账过期)`,
            })
          }
        }
      } else if (cell.status === 'pending') {
        readings.pending += 1
        const why = String(cell.why ?? '').trim()
        if (why.length < 10)
          reds.push({
            kind: 'empty-debt',
            key: s.key,
            end,
            detail: `pending 的 why 过短/为空:${JSON.stringify(why)}`,
          })
      } else {
        reds.push({
          kind: 'bad-status',
          key: s.key,
          end,
          detail: `status 只能是 signed|pending,收到 ${JSON.stringify(cell.status)}`,
        })
      }
    }
  }
  return { reds, readings }
}

export function checkRatchet(readings, baseline) {
  const reds = []
  for (const end of ENDS) {
    const prev = baseline?.signed?.[end]
    if (typeof prev !== 'number') continue
    const cur = readings.signed[end]
    if (cur < prev)
      reds.push({
        kind: 'ratchet',
        key: end,
        end,
        detail: `已签收 ${end} 从 ${prev} 掉到 ${cur}(只增不减;删条目不算解决办法)`,
      })
  }
  return reds
}

/**
 * 证据文件探针:存在性与字节数一律按**被判面**取,不落磁盘。
 * head/staged 用 `git cat-file -e/-s`(blob 就在那一面里),worktree 才允许 statSync ——
 * 后者只取元数据不读正文,不构成"按磁盘判内容"。取不到 ⇒ 该条目判假签收,不冒充通过。
 */
function faceProbe(face) {
  const rev = face === 'staged' ? ':' : face === 'head' ? 'HEAD:' : null
  const relOf = (abs) => abs.replace(/\\/g, '/').replace(ROOT.replace(/\\/g, '/') + '/', '')
  return {
    exists(abs) {
      if (!rev) return existsSync(abs)
      try {
        gitRaw(['cat-file', '-e', `${rev}${relOf(abs)}`], ROOT, { retryMax: 1 })
        return true
      } catch {
        return false
      }
    },
    size(abs) {
      if (!rev) {
        try {
          return statSync(abs).size
        } catch {
          return -1
        }
      }
      try {
        return Number(
          gitRaw(['cat-file', '-s', `${rev}${relOf(abs)}`], ROOT, { retryMax: 1 }).trim(),
        )
      } catch {
        return -1
      }
    },
  }
}

/** 面规格统一在此生成:门里不得用条件表达式拼 rev 前缀。 */
const FACE_REV = { staged: ':', head: 'HEAD:' }
function specOnFace(face, rel) {
  const rev = FACE_REV[face]
  if (!rev) throw new Error(`未知判定面:${face}`)
  return `${rev}${rel}`
}

/** 台账正文按面取:head/staged 走 catBatch,worktree 走层的 readWorktreeFile。取不到 ⇒ null(调用方 exit 2)。 */
function readLedgerOnFace(face) {
  try {
    if (face === 'worktree') return readWorktreeFile(ROOT, LEDGER_REL)
    const spec = specOnFace(face, LEDGER_REL)
    const map = catBatch(ROOT, [spec])
    const text = map.get(spec)
    return typeof text === 'string' ? text : null
  } catch {
    return null
  }
}

function selfTest() {
  const out = []
  const t = makeStrictTupleCasePusher(out)
  const mk = (cell) => ({ screens: [{ key: 'k', web: '/x', title: 'x', shots: { web: cell } }] })
  const probe = {
    exists: (p) => !String(p).includes('missing'),
    size: (p) => (String(p).includes('small') ? 100 : 90000),
  }

  const okCell = {
    status: 'signed',
    file: 'shots/web/a.png',
    commit: '30be97a88',
    at: '2026-11-30T11:00:00+08:00',
    bytes: 90000,
  }
  t('S1 四要素齐且文件存在 ⇒ 无红', validate(mk(okCell), probe).reds.length === 0)
  t(
    'S2 缺 commit ⇒ 假签收',
    validate(mk({ ...okCell, commit: '' }), probe).reds.some((r) => r.kind === 'fake-signoff'),
  )
  t(
    'S3 文件不存在 ⇒ 假签收',
    validate(mk({ ...okCell, file: 'shots/missing.png' }), probe).reds[0]?.kind === 'fake-signoff',
  )
  t(
    'S4 字节数对不上 ⇒ 假签收',
    validate(mk({ ...okCell, bytes: 1234 }), probe).reds.some((r) => /文件被换过/.test(r.detail)),
  )
  t(
    'S5 文件过小 ⇒ 疑似空白',
    validate(mk({ ...okCell, file: 'shots/small.png' }), probe).reds.some((r) =>
      /空白/.test(r.detail),
    ),
  )
  t(
    'S6 at 非 ISO ⇒ 假签收',
    validate(mk({ ...okCell, at: '2026-11-30' }), probe).reds.some((r) => /ISO/.test(r.detail)),
  )
  t(
    'S7 pending 无 why ⇒ 空欠账',
    validate(mk({ status: 'pending' }), probe).reds.some((r) => r.kind === 'empty-debt'),
  )
  t(
    'S8 pending why 够长 ⇒ 无红',
    validate(mk({ status: 'pending', why: '本机无 Android 模拟器,需真机截图' }), probe).reds
      .length === 0,
  )
  t(
    'S9 未知 status ⇒ 红',
    validate(mk({ status: 'done' }), probe).reds.some((r) => r.kind === 'bad-status'),
  )
  t(
    'S10 棘轮:签收数下降 ⇒ 红',
    checkRatchet({ signed: { web: 5, rn: 0, miniapp: 0 } }, { signed: { web: 8 } }).length === 1,
  )
  t(
    'S11 棘轮:签收数持平/上升 ⇒ 不红',
    checkRatchet({ signed: { web: 9, rn: 0, miniapp: 0 } }, { signed: { web: 8 } }).length === 0,
  )
  t(
    'S12 读数:三端分别计数',
    (() => {
      const r = validate(
        {
          screens: [
            {
              key: 'k',
              shots: {
                web: { status: 'signed', ...okCell },
                rn: { status: 'pending', why: '需要真机环境截图,无模拟器' },
              },
            },
          ],
        },
        probe,
      )
      return r.readings.signed.web === 1 && r.readings.pending === 1 && r.readings.endMissing === 1
    })(),
  )

  const pass = out.filter(([, v]) => v).length
  for (const [n, v] of out) console.log(`${v ? '✅' : '❌'} ${n}`)
  console.log(`自检:${pass}/${out.length} 通过`)
  return pass === out.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)

  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error || !face) {
    console.error(`❌ ${error ?? '判定面未定'}`)
    process.exit(2)
  }

  const text = readLedgerOnFace(face)
  if (!text) {
    console.error(
      `❌ 未判定:在 ${face} 面取不到台账 ${LEDGER_REL}(不得回落别的面,也不得读成"没有台账")`,
    )
    process.exit(2)
  }
  let ledger
  try {
    ledger = JSON.parse(text)
  } catch (e) {
    console.error(`❌ 台账不是合法 JSON(${face} 面):${e.message}`)
    process.exit(1)
  }
  const { reds, readings } = validate(ledger, faceProbe(face))
  const baseline = (() => {
    try {
      const bSpec = specOnFace(face, BASELINE_REL)
      const b = catBatch(ROOT, [bSpec]).get(bSpec)
      return b ? JSON.parse(b) : null
    } catch {
      return null
    }
  })()
  const ratchetReds = checkRatchet(readings, baseline)

  console.log(
    `视觉签收(判面 ${face}):屏 ${readings.screens} 条 / web signed ${readings.signed.web} / rn signed ${readings.signed.rn} / miniapp signed ${readings.signed.miniapp} / pending ${readings.pending} / 未登记端 ${readings.endMissing}`,
  )
  for (const r of [...reds, ...ratchetReds])
    console.log(`❌ [${r.kind}] ${r.key} ${r.end ? '· ' + r.end : ''} —— ${r.detail}`)

  if (argv.includes('--write-baseline')) {
    writeFileSync(
      BASELINE,
      JSON.stringify({ signed: readings.signed, at: new Date().toISOString() }, null, 2) + '\n',
      'utf8',
    )
    console.log(`棘轮基线已重锚:${BASELINE_REL}`)
  }

  const total = reds.length + ratchetReds.length
  if (total) {
    console.log(`\n❌ 结论:视觉签收台账判红 ${total} 处`)
    process.exit(1)
  }
  console.log('\n✅ 结论:全部 signed 有真实证据,欠账均写明原因,签收数未倒退')
  process.exit(0)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
