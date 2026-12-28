// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import {
  decodeDoubaoSafeStorageValue,
  deriveAccountUid,
  repairLegacyDoubaoMsToken,
  stripDoubaoAppPrefix,
  wrapDoubaoAppPrefix,
} from '../lib/doubao-auth-extract.mjs'

/**
 * 票 Y-25 钉:同账号换会话票(sessionid 族轮换)后,派生的稳定 uid 不变、仍命中旧行。
 * uid_tt / uid_tt_ss 是字节账号 UID,登录期内不变;sessionid / sid_tt 是会话票,换票即变。
 */

const HOST = '.doubao.com'

function entries({ sessionid, uid = '7350000000000000000', uidttss = 'stable-ss' }) {
  return [
    { source: 'cookies', key: 'sessionid', host: HOST, name: 'sessionid', value: sessionid },
    { source: 'cookies', key: 'sessionid_ss', host: HOST, name: 'sessionid_ss', value: `ss_${sessionid}` },
    { source: 'cookies', key: 'sid_tt', host: HOST, name: 'sid_tt', value: `sidtt_${sessionid}` },
    { source: 'cookies', key: 'uid_tt', host: HOST, name: 'uid_tt', value: uid },
    { source: 'cookies', key: 'uid_tt_ss', host: HOST, name: 'uid_tt_ss', value: uidttss },
  ]
}

test('同账号换 sessionid,派生 uid 不变且走 stable-uid 档', () => {
  const a = deriveAccountUid(entries({ sessionid: 'aaa' }))
  const b = deriveAccountUid(entries({ sessionid: 'bbb' }))
  assert.equal(a.mode, 'stable-uid')
  assert.equal(b.mode, 'stable-uid')
  assert.equal(a.uid, b.uid, '换会话票后稳定 uid 必须相同 ⇒ 覆盖能命中旧行')
  assert.notEqual(a.uid, '')
})

test('uid_tt 本身变了才换 uid(账号真换了)', () => {
  const a = deriveAccountUid(entries({ sessionid: 'aaa', uid: '111' }))
  const b = deriveAccountUid(entries({ sessionid: 'aaa', uid: '222' }))
  assert.notEqual(a.uid, b.uid)
})

test('无 uid_tt 族 ⇒ 退回 bundle 档,不冒充稳定(绝不返回空 uid)', () => {
  const noStable = [
    { source: 'cookies', key: 'sessionid', host: HOST, name: 'sessionid', value: 'abc' },
  ]
  const r = deriveAccountUid(noStable)
  assert.equal(r.mode, 'bundle')
  assert.match(r.uid, /^auto:[0-9a-f]{32}$/)
})

test('空输入不炸,退回 bundle 档', () => {
  const r = deriveAccountUid([])
  assert.equal(r.mode, 'bundle')
  assert.match(r.uid, /^auto:/)
})

test('uid_tt 值不含 cookie 明文(uid 是哈希,零凭据回显)', () => {
  const { uid } = deriveAccountUid(entries({ sessionid: 'x', uid: 'SECRET-UID-VALUE' }))
  assert.ok(!uid.includes('SECRET-UID-VALUE'), 'uid 是 sha256 摘要,不得含原值明文')
})

test('msToken 按 host_key 的 SHA-256 剥 32 字节头:得到 176 位可打印票面,不再携带二进制前缀', () => {
  const host = '.bytedance.com'
  const token = 'A'.repeat(176)
  const raw = Buffer.concat([
    crypto.createHash('sha256').update(host).digest(),
    Buffer.from(token, 'utf8'),
  ])
  const text = decodeDoubaoSafeStorageValue(raw, 'msToken', host)
  assert.equal(text, token, '应剥掉 32 字节 host 摘要,只留可打印 msToken')
  assert.equal(text.length, 176)
  assert.equal(/[\u0000-\u0020\u007f-\uffff]/.test(text), false, '不得残留控制字符或替换字符')
  assert.equal(Buffer.from(text, 'utf8').toString('latin1'), token, '可打印 ASCII 的 UTF-8 与 latin1 一致')
})

test('普通会话票按所属 host 剥头;不传 host 时仍兼容旧 .doubao.com 固定头', () => {
  assert.equal(stripDoubaoAppPrefix(wrapDoubaoAppPrefix('abc', '.doubao.com'), '.doubao.com'), 'abc')
  assert.equal(decodeDoubaoSafeStorageValue(wrapDoubaoAppPrefix('abc'), 'sessionid'), 'abc')
  assert.equal(decodeDoubaoSafeStorageValue(Buffer.from('abc', 'utf8'), 'sessionid'), 'abc')
})

test('repairLegacyDoubaoMsToken 剥掉旧落库值的坏前缀,正常票原样不动', () => {
  const token = 'B'.repeat(176)
  const latin1Legacy = Buffer.concat([
    crypto.createHash('sha256').update('.bytedance.com').digest(),
    Buffer.from(token, 'utf8'),
  ]).toString('latin1')
  assert.equal(repairLegacyDoubaoMsToken(latin1Legacy), token)
  const utf8Legacy = '\uFFFD'.repeat(27) + token
  assert.equal(repairLegacyDoubaoMsToken(utf8Legacy), token)
  assert.equal(repairLegacyDoubaoMsToken(token), token)
  assert.equal(repairLegacyDoubaoMsToken('short'), 'short')
  assert.equal(repairLegacyDoubaoMsToken(''), '')
})

test('wrapDoubaoAppPrefix 与 stripDoubaoAppPrefix 跨 host 互逆', () => {
  for (const host of ['.doubao.com', '.bytedance.com', '.cici.com']) {
    const value = `token-${host}`
    const wrapped = wrapDoubaoAppPrefix(value, host)
    assert.equal(wrapped.length, 32 + Buffer.byteLength(value))
    assert.equal(stripDoubaoAppPrefix(wrapped, host), value)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
