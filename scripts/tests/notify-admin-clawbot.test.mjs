#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// admin ClawBot 告警出口的纯函数回归锁（2026-12-21）。
// 不连生产数据库、不发真实消息：只验内部票签名/票面、目标行解析、投递响应判定与标题闸。
import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import test from 'node:test'
import {
  buildInternalServiceTicket,
  judgeSendResponse,
  main,
  parseTargetRow,
} from '../notify-admin-clawbot.mjs'

const UID = '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35'
const ACCOUNT = '2e63a70a-e466-4e14-88f3-31a566ead44a'

test('内部票:HS256 签名可复算,aud/type/scope/sub/TTL 全对', () => {
  const secret = 'unit-test-secret-not-real'
  const jti = randomUUID()
  const { token, payload } = buildInternalServiceTicket({
    userId: UID,
    secret,
    nowSeconds: 1700000000,
    ttlSeconds: 60,
    jti,
  })
  const [h, p, s] = token.split('.')
  const expected = createHmac('sha256', secret).update(`${h}.${p}`, 'utf8').digest('base64url')
  assert.equal(s, expected)
  assert.equal(payload.sub, UID)
  assert.equal(payload.aud, 'ihui-internal-service')
  assert.equal(payload.type, 'internal-service-ticket')
  assert.equal(payload.scope, 'master-notify')
  assert.equal(payload.jti, jti)
  assert.equal(payload.exp - payload.iat, 60)
})

test('内部票:缺密钥或非法 TTL 一律拒绝签发', () => {
  assert.throws(() => buildInternalServiceTicket({ userId: UID, secret: '' }))
  assert.throws(() => buildInternalServiceTicket({ userId: UID, secret: 's', ttlSeconds: 301 }))
  assert.throws(() => buildInternalServiceTicket({ userId: 'not-uuid', secret: 's' }))
})

test('目标行解析:跳过噪声行并拼出 accountId:chatId', () => {
  const row = parseTargetRow(`NOTICE: x\n${UID}|${ACCOUNT}|online|openid@im.wechat\n`)
  assert.equal(row.userId, UID)
  assert.equal(row.accountId, ACCOUNT)
  assert.equal(row.status, 'online')
  assert.equal(row.chatId, `${ACCOUNT}:openid@im.wechat`)
  assert.equal(parseTargetRow('\n'), null)
})

test('投递判定:HTTP 200 但 sent=false 不得算成功', () => {
  assert.equal(
    judgeSendResponse(200, { success: true, data: { sent: true, status: 'delivered' } }).ok,
    true,
  )
  assert.equal(
    judgeSendResponse(200, { success: true, data: { sent: false, error: 'iLink ret=-2' } }).ok,
    false,
  )
  assert.equal(
    judgeSendResponse(200, { data: { sent: true, status: 'business-rejected' } }).ok,
    false,
  )
  assert.equal(judgeSendResponse(200, { data: {} }).ok, false)
  assert.equal(judgeSendResponse(401, { success: false }).ok, false)
})

test('标题闸:非故障类标题只记账不发送;缺标题退 2', async () => {
  assert.equal(await main(['--title', '通道自测', '--message', 'x'], {}), 0)
  assert.equal(await main([], {}), 2)
  assert.equal(await main(['--title', '数据库备份失败', '--unknown-flag'], {}), 2)
})
