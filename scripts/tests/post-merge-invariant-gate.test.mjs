// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 合并后强制校验(post-merge-invariant-gate)的回归(2026-12-17 立)。
 * 钉四件事:
 *   ① 裁决纯函数:ok 才放行;missing/undetermined 一律拦(未判定不折绿);裸跳门不放行,带理由才记 skipUsed;
 *   ② 真仓合并提交面(HEAD)上关键修复锚点全在位,且读数不是 0(不是"静默通过=没跑");
 *   ③ 缺锚点 ⇒ missing 并点名;sha 不合法 / 取不到提交 ⇒ undetermined;
 *   ④ 装车锁:git-sync-converge 必须在 update-ref 之前调用本闸(顺序颠倒 = 闸门形同虚设)。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  verifyMergeInvariants,
  invariantGateVerdict,
  SKIP_ENV,
  SKIP_REASON_ENV,
} from '../security/lib/post-merge-invariant-gate.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const HEAD_SHA = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: ROOT,
  encoding: 'utf8',
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
}).trim()

test('裁决:ok 放行,不记跳门', () => {
  assert.deepEqual(invariantGateVerdict({ status: 'ok' }), {
    block: false,
    skipUsed: false,
    bareSkip: false,
    kind: 'ok',
  })
})

test('裁决:missing / undetermined 一律拦,未判定不折绿', () => {
  for (const status of ['missing', 'undetermined', undefined, 'whatever']) {
    const v = invariantGateVerdict({ status })
    assert.equal(v.block, true, `status=${status} 必须拦`)
    assert.equal(v.skipUsed, false)
    assert.equal(v.bareSkip, false)
    assert.equal(v.kind, status === 'missing' ? 'missing' : 'undetermined')
  }
})

test('裁决:裸跳门不放行;带理由才放行并标 skipUsed', () => {
  const bare = invariantGateVerdict({ status: 'missing', skip: '1', reason: '  ' })
  assert.equal(bare.block, true, '裸跳门必须不放行')
  assert.equal(bare.bareSkip, true)
  const shortReason = invariantGateVerdict({ status: 'missing', skip: true, reason: '短' })
  assert.equal(shortReason.block, true, '理由去空白不足 8 字符按裸跳门')
  assert.equal(shortReason.bareSkip, true)
  const okSkip = invariantGateVerdict({
    status: 'missing',
    skip: '1',
    reason: '清单滞后已核对删除依据',
  })
  assert.equal(okSkip.block, false, '带理由的应急出口放行')
  assert.equal(okSkip.skipUsed, true)
})

test('真仓:合并提交面(HEAD)关键修复锚点全在位', () => {
  const v = verifyMergeInvariants({ mergeSha: HEAD_SHA, root: ROOT })
  assert.equal(v.status, 'ok', `${v.status} ${v.why ?? ''} ${JSON.stringify(v.missing ?? [])}`)
  assert.ok(v.files >= 5, `受保护文件应≥5,实得 ${v.files}`)
  assert.ok(v.anchors >= 8, `锚点应≥8,实得 ${v.anchors}`)
})

test('合并提交面缺锚点:missing 并点名', () => {
  const dir = join(
    ROOT,
    '.ihui-agent',
    'tmp',
    `post-merge-invariant-test-${Date.now()}-${process.pid}`,
  )
  mkdirSync(dir, { recursive: true })
  try {
    const registry = join(dir, 'registry.json')
    writeFileSync(
      registry,
      JSON.stringify({
        version: 1,
        entries: [
          {
            path: 'scripts/git-sync-converge.mjs',
            mustContain: ['postMergeLedgerSync', '合并树里不存在的锚点-abc'],
            why: '测试夹具',
          },
        ],
      }),
      'utf8',
    )
    const v = verifyMergeInvariants({
      mergeSha: HEAD_SHA,
      root: ROOT,
      env: { ...process.env, IHUI_CRITICAL_INVARIANTS: registry },
    })
    assert.equal(v.status, 'missing')
    assert.equal(v.missing.length, 1)
    assert.equal(v.missing[0].anchor, '合并树里不存在的锚点-abc')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('取不到合并提交:undetermined,不折绿', () => {
  const bad = verifyMergeInvariants({ mergeSha: 'not-a-sha', root: ROOT })
  assert.equal(bad.status, 'undetermined')
  const missing = verifyMergeInvariants({
    mergeSha: '0000000000000000000000000000000000000000',
    root: ROOT,
  })
  assert.equal(missing.status, 'undetermined')
})

test('装车锁:git-sync-converge 必须先过本闸再 update-ref(顺序颠倒=闸门形同虚设)', () => {
  const src = readFileSync(join(ROOT, 'scripts', 'git-sync-converge.mjs'), 'utf8')
  const iGate = src.indexOf('verifyMergeInvariants({ mergeSha')
  const iUpdate = src.indexOf("'update-ref', `refs/heads/${branch}`, mergeSha", iGate)
  assert.ok(iGate > 0, 'git-sync-converge 必须调用 verifyMergeInvariants({ mergeSha')
  assert.ok(iUpdate > iGate, 'update-ref 必须排在合并后强制校验之后')
  assert.ok(
    src.includes('post-merge-invariant'),
    '缺锚点拒绝推进时必须走 backupOrphanMerge 备份孤儿提交',
  )
  assert.ok(
    src.includes('POST_MERGE_INVARIANT_SKIP_ENV') &&
      src.includes('POST_MERGE_INVARIANT_SKIP_REASON_ENV'),
    '应急出口环境变量必须接在收敛器上',
  )
  assert.ok(
    SKIP_ENV === 'IHUI_SKIP_CONVERGE_INVARIANT_VERIFY' && SKIP_REASON_ENV.endsWith('_REASON'),
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
