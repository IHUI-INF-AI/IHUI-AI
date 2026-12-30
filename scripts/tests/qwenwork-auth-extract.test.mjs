// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import assert from 'node:assert/strict'
import test from 'node:test'
import { __test__ } from '../lib/qwenwork-auth-extract.mjs'

test('qwenwork 提取器：缺 sessions 数组判未判定', () => {
  assert.throws(() => __test__.parseCaptureOutput('{}'), /缺 sessions/)
  assert.throws(() => __test__.parseCaptureOutput('not-json'), /不是合法 JSON/)
})

test('qwenwork 提取器：uid 与 token 双全才可导入', () => {
  const { valid, skipped } = __test__.pickImportableSessions([
    { uid: 'u1', token: 't1' },
    { uid: '', token: 't2' },
    { uid: 'u3', token: '' },
  ])
  assert.equal(valid.length, 1)
  assert.equal(skipped, 2)
})

test('qwenwork 提取器：摘要不泄露 token 与完整账号名', () => {
  const sm = __test__.summarizeSession({
    uid: 'u1',
    name: '502319984@qq.com',
    token: 'secret-token',
    refreshToken: 'secret-rt',
    planName: '个人基础版',
    expiresAt: '2027-01-01T05:36:27Z',
  })
  assert.equal(sm.hasRefresh, true)
  assert.ok(!JSON.stringify(sm).includes('secret-token'))
  assert.ok(!JSON.stringify(sm).includes('502319984'))
  assert.equal(sm.name, '50***@qq.com')
})