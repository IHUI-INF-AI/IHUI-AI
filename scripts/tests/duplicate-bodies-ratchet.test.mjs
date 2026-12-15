// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 重复函数体扫描器的差值棘轮(2026-12-15):钉住「组数只减不增」。
//
// 为什么要测:棘轮本身是"防回潮"的器物,它一旦判错方向(把减少判成增加、或基线缺失
// 时静默放行),比没有它更糟 —— 所有人都会以为有东西在看。这里测三件事:
//  T1 指纹稳定:同一组内命中顺序变了,指纹不变(否则基线天天"过期")。
//  T2 四种裁决:基线缺失 = 未判定(不记绿);与基线一致 = clean;新增 = grew 且点名;
//     减少 = shrank(只报数不判红)。
//  T3 真仓端到端:--ratchet 跑得动、退出码 ∈ {0,1,2},且基线文件可 parse。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { groupFingerprint, judgeRatchet, RATCHET_BASELINE_REL } from '../scan-duplicate-bodies.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')

const g = (pairs) => ({ hits: pairs.map(([file, name]) => ({ file, name })) })

test('T1 指纹稳定:命中顺序不影响指纹', () => {
  const a = g([
    ['scripts/a.mjs', 'callSpan'],
    ['scripts/b.mjs', 'callSpan'],
  ])
  const b = g([
    ['scripts/b.mjs', 'callSpan'],
    ['scripts/a.mjs', 'callSpan'],
  ])
  assert.equal(groupFingerprint(a), groupFingerprint(b), '同一组换顺序必须同指纹')
  assert.equal(
    groupFingerprint(a),
    'scripts/a.mjs::callSpan | scripts/b.mjs::callSpan',
    '指纹形态必须可读(文件::函数名,排序后拼接)',
  )
})

test('T2 四种裁决:缺失 = 未判定、一致 = clean、新增 = grew、减少 = shrank', () => {
  const one = g([['scripts/a.mjs', 'f'], ['scripts/b.mjs', 'f']])
  const two = g([['scripts/c.mjs', 'h'], ['scripts/d.mjs', 'h']])

  assert.equal(judgeRatchet(null, [one]).state, 'baseline-missing', '没有基线 ⇒ 未判定,不得记绿')
  assert.equal(judgeRatchet({}, [one]).state, 'baseline-missing', '基线不可解析 ⇒ 未判定')

  const base = { keys: [groupFingerprint(one)] }
  assert.equal(judgeRatchet(base, [one]).state, 'clean')

  const grew = judgeRatchet(base, [one, two])
  assert.equal(grew.state, 'grew')
  assert.deepEqual(grew.added, [groupFingerprint(two)], '新增组必须被点名')
  assert.equal(grew.count, 2)
  assert.equal(grew.baselineCount, 1)

  const shrank = judgeRatchet(base, [])
  assert.equal(shrank.state, 'shrank', '组数减少是好事,只报数不判红')
  assert.equal(shrank.count, 0)
})

test('T3 真仓端到端:--ratchet 退出码 ∈ {0,1,2},基线可 parse 且组数自洽', () => {
  const r = spawnSync(process.execPath, [resolve(ROOT, 'scripts', 'scan-duplicate-bodies.mjs'), '--ratchet'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    windowsHide: true,
  })
  assert.ok([0, 1, 2].includes(r.status), `退出码必须落在 {0,1,2},实得 ${r.status}`)
  const abs = resolve(ROOT, RATCHET_BASELINE_REL)
  assert.ok(existsSync(abs), `基线文件必须已入库:${RATCHET_BASELINE_REL}`)
  const base = JSON.parse(readFileSync(abs, 'utf8'))
  assert.ok(Array.isArray(base.keys), '基线必须有 keys 数组')
  assert.equal(base.groups, base.keys.length, '基线里的组数与 keys 长度必须相等(自洽)')
  assert.ok(base.minChars >= 40, '基线必须记下扫描档位')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
