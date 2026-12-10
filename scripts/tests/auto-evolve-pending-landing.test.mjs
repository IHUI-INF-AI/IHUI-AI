// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-10 回归:自带账"下一轮重试"必须真有这一支。
//   · pendingLandingTickets:落账失败/顺延的票且清单在位 ⇒ 待补;已被 committed 顶掉 ⇒ 不再补
//   · shouldRetryAfterWatermarkSelfHeal:门 47 只写工作区(私有索引下 add 拿不到锁)⇒ 必须重试
// 纯函数级用例,不联网、不跑真 git、不读真账。
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { acceptanceCommandsOf, pendingLandingTickets, shouldRetryAfterWatermarkSelfHeal } from '../auto-evolve.mjs'

const MANIFEST = (k) => k === 'k-failed' || k === 'k-deferred'

test('遗留失败票:清单在位 ⇒ 进待补名单,并带上原票行与来源动作', () => {
  const out = pendingLandingTickets({
    ledger: [
      { mode: 'dispatch', action: 'dispatched', ticketKey: 'k-failed' },
      {
        mode: 'dispatch',
        action: 'artifact-commit-failed',
        ticketKey: 'k-failed',
        ticketLine: '- [ ] 某票',
      },
    ],
    manifestExists: MANIFEST,
  })
  assert.equal(out.length, 1)
  assert.equal(out[0].ticketKey, 'k-failed')
  assert.equal(out[0].action, 'artifact-commit-failed')
  assert.equal(out[0].ticketLine, '- [ ] 某票')
})

test('已被 artifact-committed 顶掉的票不再补:同一份产物不落第二次', () => {
  const out = pendingLandingTickets({
    ledger: [
      { mode: 'dispatch', action: 'artifact-commit-failed', ticketKey: 'k-failed' },
      { mode: 'dispatch', action: 'artifact-committed', ticketKey: 'k-failed' },
    ],
    manifestExists: MANIFEST,
  })
  assert.deepEqual(out, [])
})

test('清单不在位 ⇒ 不算待补(无从重试,不许拿空清单再撞一次门)', () => {
  const out = pendingLandingTickets({
    ledger: [{ mode: 'dispatch', action: 'artifact-commit-failed', ticketKey: 'k-gone' }],
    manifestExists: MANIFEST,
  })
  assert.deepEqual(out, [])
})

test('非派单档(结算/dryrun)不参与判据', () => {
  const out = pendingLandingTickets({
    ledger: [
      { mode: 'dispatch', action: 'artifact-commit-failed', ticketKey: 'k-failed' },
      { mode: 'dispatch', action: 'dispatch-settled', ticketKey: 'k-failed' },
    ],
    manifestExists: MANIFEST,
  })
  // 结算行是 mode=dispatch 但动作不属落账档 ⇒ 仍认最近一条 dispatch 是那条结算;
  // 判据只认"最近一条",所以这里必须为空(结算不改落账状态,但也不该让它冒充落账失败)。
  assert.deepEqual(out, [])
})

test('顺延(deferred)同样进待补:顺延不是结清', () => {
  const out = pendingLandingTickets({
    ledger: [
      { mode: 'dispatch', action: 'dispatched', ticketKey: 'k-deferred' },
      { mode: 'dispatch', action: 'artifact-commit-deferred', ticketKey: 'k-deferred' },
    ],
    manifestExists: MANIFEST,
  })
  assert.equal(out.length, 1)
  assert.equal(out[0].ticketKey, 'k-deferred')
})

test('水印门只写工作区 ⇒ 判重试;别的门的失败不在此列', () => {
  assert.equal(
    shouldRetryAfterWatermarkSelfHeal('❌ 门 47 溯源水印覆盖:注入已写入工作区,请手动 `git add` 后重试提交'),
    true,
  )
  assert.equal(shouldRetryAfterWatermarkSelfHeal('❌ 门 12 编码:文件非 UTF-8'), false)
  assert.equal(shouldRetryAfterWatermarkSelfHeal(''), false)
})

test('票面验收只认本票清单里的 node --test,不替别票跑命令', () => {
  const text = 'O100 测试: 新建 scripts/tests/a.test.mjs;验收:node --test scripts/tests/a.test.mjs 全绿。'
  assert.deepEqual(acceptanceCommandsOf(text, ['scripts/tests/a.test.mjs']), ['scripts/tests/a.test.mjs'])
  // 清单里没有它 ⇒ 不跑(不替别的票执行命令)
  assert.deepEqual(acceptanceCommandsOf(text, ['scripts/tests/b.test.mjs']), [])
  // 票面没写验收 ⇒ 空集(不假绿,由调用方如实记"无验收可跑")
  assert.deepEqual(acceptanceCommandsOf('O1 随便写点什么', ['scripts/tests/a.test.mjs']), [])
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
