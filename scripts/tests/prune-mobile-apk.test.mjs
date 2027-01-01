// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像测试:判据一律 import 源脚本(§22c),本文件不复制任何实现
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { LATEST_KEY } from '../lib/mobile-download-leg.mjs'
import {
  planPrune,
  planDropCandidates,
  readPointerUrl,
  pruneMobileDownloads,
} from '../prune-mobile-apk.mjs'

const P = (name) => ({ names: name, keep: 3 })

test('P1 保留最近 keep 个版本副本:按 buildNumber 倒序,不是按文件名', () => {
  const plan = planPrune({
    names: [
      'ihui-ai-1.9.0-9.apk',
      'ihui-ai-1.10.0-10.apk',
      'ihui-ai-1.99.0-99.apk', // 字典序最大,但 buildNumber 不是最新
      'ihui-ai-1.11.0-11.apk',
      'ihui-ai-latest.apk',
    ],
    pointerUrl: '',
    keep: 2,
  })
  // 99 与 11 是 buildNumber 最大的两个
  assert.deepEqual(plan.keep.filter((n) => n.startsWith('ihui-ai-1.')).sort(), [
    'ihui-ai-1.11.0-11.apk',
    'ihui-ai-1.99.0-99.apk',
  ])
  assert.deepEqual(plan.drop.sort(), ['ihui-ai-1.10.0-10.apk', 'ihui-ai-1.9.0-9.apk'])
})

test('P2 线上 302 指向的版本即使落在 keep 之外也必须保住', () => {
  const plan = planPrune({
    names: [
      'ihui-ai-1.1.0-100.apk',
      'ihui-ai-1.2.0-200.apk',
      'ihui-ai-1.3.0-300.apk',
      'ihui-ai-1.4.0-400.apk',
      'ihui-ai-latest.apk',
    ],
    // 指针停在 200 —— 假设 400/300 是后来发布但指针没翻(故障现场)
    pointerUrl: 'https://www.aizhs.top/downloads/mobile/ihui-ai-1.2.0-200.apk',
    keep: 1,
  })
  assert.ok(plan.keep.includes('ihui-ai-1.2.0-200.apk'), '302 目标被删 ⇒ 用户点下载直接 404')
  assert.equal(plan.protectedBy['ihui-ai-1.2.0-200.apk'], '线上 302 当前指向')
  assert.ok(plan.drop.includes('ihui-ai-1.1.0-100.apk'))
})

test('P3 固定地址实物永远保留,且不参与"可删候选"计数', () => {
  const names = ['ihui-ai-latest.apk', 'ihui-ai-1.0.0-1.apk']
  const plan = planPrune({ names, pointerUrl: '', keep: 1 })
  assert.ok(plan.keep.includes(LATEST_KEY))
  assert.equal(plan.protectedBy[LATEST_KEY], '固定下载地址实物')
  assert.deepEqual(planDropCandidates(names), ['ihui-ai-1.0.0-1.apk'])
})

test('P4 只碰严格命名的版本副本:日志/清单/指针/杂项一律不在射程内', () => {
  const names = [
    'update-files.json',
    `${LATEST_KEY}.redirect.json`,
    LATEST_KEY,
    'ihui-ai-1.2.apk', // 缺 buildNumber
    'ihui-ai-abc-1.apk', // 版本段非法
    'other.apk',
    'ihui-ai-1.0.0-1.apk',
  ]
  assert.deepEqual(planDropCandidates(names), ['ihui-ai-1.0.0-1.apk'])
  const plan = planPrune({ names, pointerUrl: '', keep: 1 })
  assert.deepEqual(plan.drop, [])
})

test('P5 指针文件缺失/坏 JSON/缺 url 键 一律读不出(调用方据此走未判定)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'prune-ptr-'))
  try {
    assert.equal(readPointerUrl({ dir }), '', '文件不存在 ⇒ 空串')
    writeFileSync(join(dir, `${LATEST_KEY}.redirect.json`), '{ 坏 json')
    assert.equal(readPointerUrl({ dir }), '', '坏 JSON ⇒ 空串')
    writeFileSync(join(dir, `${LATEST_KEY}.redirect.json`), JSON.stringify({ version: '1.0.0' }))
    assert.equal(readPointerUrl({ dir }), '', '缺 url 键 ⇒ 空串')
    writeFileSync(
      join(dir, `${LATEST_KEY}.redirect.json`),
      JSON.stringify({ url: 'https://www.aizhs.top/downloads/mobile/ihui-ai-1.0.0-1.apk' }),
    )
    assert.equal(
      readPointerUrl({ dir }),
      'https://www.aizhs.top/downloads/mobile/ihui-ai-1.0.0-1.apk',
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('P6 keep 大于实际数量时不删任何东西(不能凭空造删除)', () => {
  const plan = planPrune({ names: ['ihui-ai-1.0.0-1.apk'], pointerUrl: '', keep: 5 })
  assert.deepEqual(plan.drop, [])
  assert.deepEqual(plan.keep, ['ihui-ai-1.0.0-1.apk'])
})

test('P7 有指针时固定地址实物判冗余(staleAlias):不进 keep、不再被保护、不混进 drop', () => {
  const names = [LATEST_KEY, 'ihui-ai-1.0.0-1.apk', 'ihui-ai-1.1.0-2.apk']
  const plan = planPrune({
    names,
    pointerUrl: 'https://www.aizhs.top/downloads/mobile/ihui-ai-1.1.0-2.apk',
    keep: 1,
  })
  // 302 优先命中指针 ⇒ 实体永远不参与服务,留着只会让清单记着旧包 size/sha(2026-12-15 实证)
  assert.deepEqual(plan.staleAlias, [LATEST_KEY], '有指针 ⇒ 实体属冗余陈货')
  assert.ok(!plan.keep.includes(LATEST_KEY), '冗余实体不得占保留名额')
  assert.equal(plan.protectedBy[LATEST_KEY], undefined, '有指针时不该再按"实物"保护它')
  assert.equal(plan.protectedBy['ihui-ai-1.1.0-2.apk'], '线上 302 当前指向')
  assert.ok(!plan.drop.includes(LATEST_KEY), '冗余实物走 staleAlias 通道,不与版本副本混在一起')
  assert.deepEqual(plan.drop, ['ihui-ai-1.0.0-1.apk'])
})

test('P8 无指针时仍把它当唯一兜底保护(与 P3 同语义,防回归)', () => {
  const plan = planPrune({ names: [LATEST_KEY], pointerUrl: '', keep: 3 })
  assert.deepEqual(plan.staleAlias, [], '没指针 ⇒ 绝不能删这唯一的一份')
  assert.equal(plan.protectedBy[LATEST_KEY], '固定下载地址实物')
  assert.deepEqual(plan.keep, [LATEST_KEY])
})

test('P9 iOS ipa 同规则回收:只留指针指向的当前版,历史 ipa 全删;apk 各自独立不误删', () => {
  const names = [
    'ihui-ai-1.48.0-104800000.apk',
    'ihui-ai-1.49.2-104902000.apk',
    'ihui-ai-1.48.1-104801000.ipa',
    'ihui-ai-1.49.0-104900000.ipa',
    'ihui-ai-1.49.2-104902000.ipa',
  ]
  const plan = planPrune({
    names,
    pointerUrl: 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.49.2-104902000.apk',
    ipaPointerUrl: 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.49.2-104902000.ipa',
  })
  assert.deepEqual(plan.keep.sort(), [
    'ihui-ai-1.49.2-104902000.apk',
    'ihui-ai-1.49.2-104902000.ipa',
  ])
  assert.deepEqual(plan.drop.sort(), [
    'ihui-ai-1.48.0-104800000.apk',
    'ihui-ai-1.48.1-104801000.ipa',
    'ihui-ai-1.49.0-104900000.ipa',
  ])
})

test('P10 默认 keep=1(不传 keep 也只留当前版,不再默认留 3 版)', () => {
  const plan = planPrune({
    names: ['ihui-ai-1.0.0-1.apk', 'ihui-ai-1.1.0-2.apk', 'ihui-ai-1.2.0-3.apk'],
    pointerUrl: 'https://x/downloads/mobile/ihui-ai-1.2.0-3.apk',
  })
  assert.deepEqual(plan.keep, ['ihui-ai-1.2.0-3.apk'])
  assert.deepEqual(plan.drop, ['ihui-ai-1.0.0-1.apk', 'ihui-ai-1.1.0-2.apk'])
})

test('P11 某个平台有版本副本却缺指针 ⇒ pruneMobileDownloads 未判定(code=2),一个文件都不动', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prune-ipa-ptr-'))
  try {
    writeFileSync(join(dir, 'ihui-ai-1.49.2-104902000.apk'), 'a')
    writeFileSync(join(dir, 'ihui-ai-1.48.1-104801000.ipa'), 'b')
    writeFileSync(
      join(dir, `${LATEST_KEY}.redirect.json`),
      JSON.stringify({
        url: 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.49.2-104902000.apk',
      }),
    )
    const res = await pruneMobileDownloads({ dir })
    assert.equal(res.ok, false)
    assert.equal(res.code, 2)
    assert.match(res.undetermined, /ihui-ai-latest\.ipa\.redirect\.json/)
    assert.ok(existsSync(join(dir, 'ihui-ai-1.48.1-104801000.ipa')), '未判定时绝不删文件')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('P12 指针齐全时 pruneMobileDownloads 真删历史 ipa 并重写 update-files.json', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prune-ipa-run-'))
  try {
    writeFileSync(join(dir, 'ihui-ai-1.49.2-104902000.ipa'), 'new-ipa')
    writeFileSync(join(dir, 'ihui-ai-1.48.1-104801000.ipa'), 'old-ipa')
    writeFileSync(
      join(dir, 'ihui-ai-latest.ipa.redirect.json'),
      JSON.stringify({
        url: 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.49.2-104902000.ipa',
      }),
    )
    const res = await pruneMobileDownloads({ dir })
    assert.equal(res.ok, true)
    assert.deepEqual(
      res.removed.map((r) => r.name),
      ['ihui-ai-1.48.1-104801000.ipa'],
    )
    assert.ok(existsSync(join(dir, 'ihui-ai-1.49.2-104902000.ipa')))
    assert.ok(!existsSync(join(dir, 'ihui-ai-1.48.1-104801000.ipa')))
    const manifest = JSON.parse(readFileSync(join(dir, 'update-files.json'), 'utf8'))
    const listed = manifest.files.map((f) => f.path)
    assert.ok(!listed.includes('ihui-ai-1.48.1-104801000.ipa'), '清单里不许再列已删掉的历史包')
    assert.ok(listed.includes('ihui-ai-1.49.2-104902000.ipa'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
