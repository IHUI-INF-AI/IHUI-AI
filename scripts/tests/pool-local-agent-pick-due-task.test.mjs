// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pool-local-agent.pickDueTask 的 qoder 余额守护腿回归(2027-01-01 迁入时立)。
 * 只看纯函数调度:30 分钟到期返回 qoder-balance-guard;未到期不返回;优先级仍在
 * 重提取 > 会话回灌 > 同步 > 商店会话上云 之后。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { pickDueTask } from '../pool-local-agent.mjs'

const NOW = 1_800_000_000_000

function base(over = {}) {
  return {
    nowMs: NOW,
    lastSessionAtMs: NOW - 1,
    lastPoolSyncAtMs: NOW - 1,
    lastStoreSyncAtMs: NOW - 1,
    lastBalanceAtMs: NOW - 1,
    lastReextractDate: 'd',
    localDate: 'd',
    localHour: 8,
    localMinute: 0,
    ...over,
  }
}

test('其余腿都新鲜且余额守护未满 30 分钟 ⇒ 无任务', () => {
  assert.equal(pickDueTask(base()), null)
})

test('余额守护首轮(无时间戳)或满 30 分钟 ⇒ qoder-balance-guard', () => {
  assert.equal(pickDueTask(base({ lastBalanceAtMs: 0 })), 'qoder-balance-guard')
  assert.equal(pickDueTask(base({ lastBalanceAtMs: NOW - 30 * 60 * 1000 })), 'qoder-balance-guard')
  assert.equal(pickDueTask(base({ lastBalanceAtMs: NOW - 29 * 60 * 1000 })), null)
})

test('优先级仍在最后:会话/同步/商店到期时先跑它们', () => {
  assert.equal(
    pickDueTask(base({ lastSessionAtMs: 0, lastBalanceAtMs: 0 })),
    'session-sync',
  )
  assert.equal(pickDueTask(base({ lastSessionAtMs: 0, lastPoolSyncAtMs: 0, lastBalanceAtMs: 0 })), 'session-sync')
  assert.equal(pickDueTask(base({ lastSessionAtMs: NOW, lastPoolSyncAtMs: 0, lastBalanceAtMs: 0 })), 'pool-sync')
  assert.equal(pickDueTask(base({ lastPoolSyncAtMs: NOW, lastStoreSyncAtMs: 0, lastBalanceAtMs: 0 })), 'store-session-sync')
  assert.equal(pickDueTask(base({ lastStoreSyncAtMs: NOW, lastBalanceAtMs: 0 })), 'qoder-balance-guard')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
