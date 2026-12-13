#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// =============================================================================
// 自治底座声明清单 deploy/win/autonomy-manifest.json 的形状判据(2026-12-14 立)。
//
// 为什么要它:这份清单是「换机重建 41 个服务 + 89 个计划任务」的唯一输入,
// 但没有它的时候 bootstrap-autonomy.ps1 照常跑、只是报"清单不存在"——写着判据的
// 器物读不到判据对象,等于没装车(§0.9)。清单落仓后必须有一条尺子钉住它:
// 结构被改坏(缺 start、任务没 xml、服务名重复)当场红,而不是等重建那天才发现。
//
// 判据只判**形状与自洽**,不判"与生产一致"——那是 bootstrap-autonomy.ps1 -Verify
// 的活儿,必须在生产机器上真跑才有意义(本机不是生产,这里比无可比)。
//
// 跑法:node --test deploy/tests/autonomy-manifest.test.mjs
// =============================================================================
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const HERE = dirname(fileURLToPath(import.meta.url))
const MANIFEST = resolve(HERE, '..', 'win', 'autonomy-manifest.json')
const START_MODES = new Set(['SERVICE_AUTO_START', 'SERVICE_DEMAND_START', 'SERVICE_DISABLED'])

function load() {
  return JSON.parse(readFileSync(MANIFEST, 'utf8'))
}

test('清单文件存在且顶层字段齐备', () => {
  const m = load()
  assert.equal(m.version, 1, 'version 必须是 1')
  assert.equal(typeof m.root, 'string')
  assert.ok(m.root.length > 0, 'root 不能为空')
  assert.equal(typeof m.env, 'string')
  assert.ok(m.env.length > 0, 'env 不能为空')
  assert.ok(Array.isArray(m.services), 'services 必须是数组')
  assert.ok(Array.isArray(m.tasks), 'tasks 必须是数组')
  assert.ok(Array.isArray(m.external), 'external 必须是数组')
})

test('每个服务:名字非空、启动型在枚举内、application 为空或绝对路径', () => {
  const m = load()
  assert.ok(m.services.length >= 38, `服务不应少于 38 个(现值 ${m.services.length})`)
  const seen = new Set()
  for (const s of m.services) {
    assert.equal(typeof s.name, 'string')
    assert.ok(s.name.trim().length > 0, '服务名不能为空')
    assert.ok(!seen.has(s.name), `服务名重复: ${s.name}`)
    seen.add(s.name)
    assert.ok(START_MODES.has(s.start), `${s.name} 的 start 不在枚举内: ${s.start}`)
    if (s.application !== null && s.application !== undefined && s.application !== '') {
      assert.ok(
        /^[A-Za-z]:[\\/]/.test(s.application),
        `${s.name} 的 application 必须是绝对路径或 null(现值 ${s.application})`,
      )
    } else {
      // native 服务(PostgreSQL/Cloudflared/Keycloak)没有 NSSM Application,允许为 null
      // 但必须仍有名字与启动型 —— bootstrap 的 Apply 分支靠 application 为空来跳过重建
      assert.ok(s.start, `${s.name} 即使 application 为空也必须登记 start`)
    }
  }
})

test('每个计划任务:名字含 IHUI、xml 是任务定义', () => {
  const m = load()
  assert.ok(m.tasks.length >= 80, `任务不应少于 80 个(现值 ${m.tasks.length})`)
  const seen = new Set()
  for (const t of m.tasks) {
    assert.equal(typeof t.name, 'string')
    assert.ok(t.name.includes('IHUI'), `任务名不含 IHUI: ${t.name}`)
    assert.ok(!seen.has(t.name), `任务名重复: ${t.name}`)
    seen.add(t.name)
    assert.equal(typeof t.xml, 'string')
    assert.ok(t.xml.includes('<Task'), `${t.name} 的 xml 不像任务定义(缺 <Task 根)`)
  }
})

test('每个外置件:路径与用途都写清楚(只登记路径,不登记密钥内容)', () => {
  const m = load()
  assert.ok(m.external.length >= 8, `外置件不应少于 8 条(现值 ${m.external.length})`)
  for (const e of m.external) {
    assert.ok(typeof e.path === 'string' && e.path.length > 0, 'path 不能为空')
    assert.ok(/^[A-Za-z]:[\\/]/.test(e.path), `path 必须是绝对路径: ${e.path}`)
    assert.ok(typeof e.why === 'string' && e.why.trim().length >= 4, `why 太短: ${e.path}`)
    // 密钥内容绝不应出现在清单里:只允许路径登记
    assert.ok(
      !/token\s*[:=]\s*[A-Za-z0-9+/=_-]{20,}/i.test(e.why),
      `why 里疑似带了凭据内容: ${e.path}`,
    )
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
