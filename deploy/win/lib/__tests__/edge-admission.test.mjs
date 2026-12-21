// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 边缘准入判定的行为锁(2026-10-29)。
 *
 * 这一族的错法全都是「安静」的 —— 代码在、构建过、单测绿,而防护实际不存在:
 *   · upgrade 分支忘了接闸 ⇒ 攻击者改一个请求行就绕开全部边缘防护(本次立因);
 *   · 回源鉴权写成「只要配了密钥就放行」⇒ 等于没装;
 *   · observe 档写成放行且不记 ⇒ 直连攻击者在统计里彻底隐身,永远等不到归零;
 *   · 回环豁免漏掉 ⇒ 部署环与内部调用先被自己限死(加固把自己打瘫);
 *   · 拒绝时只 destroy ⇒ 客户端分不清「等一会儿再来」和「根本不该来」。
 *
 * 故每条正例都配一条反向对照:删掉对应那一行,必须有用例翻红。
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  bgStatusVisibleTo,
  buildForwardHeaders,
  buildRejectionFrame,
  createRemoteWsPin,
  decideUpgradeAdmission,
  isRemotePath,
  normalizeIpLiteral,
  resolveEdgeClientIp,
  resolveRouterMaxConnections,
  resolveUpgradeTarget,
} from '../edge-admission.mjs'

const SECRET = 'unit-test-secret'
const PUBLIC_IP = '203.0.113.9'

/** 建一个永远放行/永远拒绝的限流器,并记录被问过几次。 */
function fakeLimiter(verdict) {
  const calls = []
  return {
    calls,
    check: (ip) => {
      calls.push(ip)
      return verdict
    },
  }
}

// ── 回源鉴权:enforce 档 ────────────────────────────────────────────────

test('enforce 档:公网无密钥 ⇒ 403,且不消耗限流令牌', () => {
  const limiter = fakeLimiter({ allowed: true, retryAfterSec: 0 })
  const r = decideUpgradeAdmission({
    edgeMode: 'enforce',
    edgeSecret: SECRET,
    remoteAddress: PUBLIC_IP,
    headers: {},
    checkRate: limiter.check,
  })
  assert.equal(r.allow, false)
  assert.equal(r.status, 403)
  assert.equal(r.reason, 'edge-guard')
  assert.equal(r.edgeReason, 'missing')
  // 便宜的先做:直连攻击者不该走到令牌桶那一步。
  assert.deepEqual(limiter.calls, [], '被回源鉴权拒绝的握手不该再查限流')
})

test('enforce 档:公网密钥错误 ⇒ 403(对照:正确密钥放行)', () => {
  const wrong = decideUpgradeAdmission({
    edgeMode: 'enforce',
    edgeSecret: SECRET,
    remoteAddress: PUBLIC_IP,
    headers: { 'x-ihui-edge-secret': 'not-the-secret' },
  })
  assert.equal(wrong.allow, false)
  assert.equal(wrong.status, 403)
  assert.equal(wrong.edgeReason, 'mismatch')

  const right = decideUpgradeAdmission({
    edgeMode: 'enforce',
    edgeSecret: SECRET,
    remoteAddress: PUBLIC_IP,
    headers: { 'x-ihui-edge-secret': SECRET },
  })
  assert.equal(right.allow, true)
  assert.equal(right.edgeReason, 'match')
})

test('enforce 档:回环来源免密钥放行(部署脚本/内部服务不被自己拦死)', () => {
  const r = decideUpgradeAdmission({
    edgeMode: 'enforce',
    edgeSecret: SECRET,
    remoteAddress: '::ffff:127.0.0.1',
    headers: {},
  })
  assert.equal(r.allow, true)
  assert.equal(r.edgeReason, 'loopback')
})

test('配了 enforce 却没给密钥 ⇒ 放行(手滑漏填 env 不该让全站 403)', () => {
  const r = decideUpgradeAdmission({
    edgeMode: 'enforce',
    edgeSecret: '',
    remoteAddress: PUBLIC_IP,
    headers: {},
  })
  assert.equal(r.allow, true)
  assert.equal(r.edgeReason, 'no-secret-configured')
})

// ── 回源鉴权:off / observe 档 ─────────────────────────────────────────

test('off 档:完全不校验(默认档必须是「什么都不做」)', () => {
  const r = decideUpgradeAdmission({
    edgeMode: 'off',
    edgeSecret: SECRET,
    remoteAddress: PUBLIC_IP,
    headers: {},
  })
  assert.equal(r.allow, true)
  assert.equal(r.edgeReason, 'off')
})

test('observe 档:放行但把 missing 记进 edgeReason(否则直连 WS 在统计里隐身)', () => {
  const r = decideUpgradeAdmission({
    edgeMode: 'observe',
    edgeSecret: SECRET,
    remoteAddress: PUBLIC_IP,
    headers: {},
  })
  assert.equal(r.allow, true, 'observe 不拦')
  assert.equal(r.edgeReason, 'missing', '但必须留下「这条是直连来的」证据')
})

// ── 限流 ───────────────────────────────────────────────────────────────

test('限流超限 ⇒ 429 + Retry-After,且 edgeReason 一并带出', () => {
  const limiter = fakeLimiter({ allowed: false, retryAfterSec: 7 })
  const r = decideUpgradeAdmission({
    edgeMode: 'off',
    edgeSecret: '',
    remoteAddress: PUBLIC_IP,
    headers: {},
    checkRate: limiter.check,
  })
  assert.equal(r.allow, false)
  assert.equal(r.status, 429)
  assert.equal(r.reason, 'rate-limit')
  assert.equal(r.retryAfterSec, 7)
  assert.deepEqual(limiter.calls, [PUBLIC_IP], '限流 key 必须是 TCP 对端')
})

test('回环豁免:内部服务的握手不进令牌桶', () => {
  const limiter = fakeLimiter({ allowed: false, retryAfterSec: 9 })
  const r = decideUpgradeAdmission({
    edgeMode: 'off',
    edgeSecret: '',
    remoteAddress: '127.0.0.1',
    headers: {},
    checkRate: limiter.check,
  })
  assert.equal(r.allow, true, '回环不能被自己的限流挡住')
  assert.deepEqual(limiter.calls, [])
})

test('限流层未启用(checkRate=null)⇒ 不因缺省而拒绝', () => {
  const r = decideUpgradeAdmission({
    edgeMode: 'off',
    edgeSecret: '',
    remoteAddress: PUBLIC_IP,
    headers: {},
    checkRate: null,
  })
  assert.equal(r.allow, true)
})

test('限流器放行 ⇒ allow,且 reason=ok', () => {
  const limiter = fakeLimiter({ allowed: true, retryAfterSec: 0 })
  const r = decideUpgradeAdmission({
    edgeMode: 'off',
    edgeSecret: '',
    remoteAddress: PUBLIC_IP,
    headers: {},
    checkRate: limiter.check,
  })
  assert.equal(r.allow, true)
  assert.equal(r.reason, 'ok')
  assert.equal(r.status, 0)
})

// ── 拒绝帧 ─────────────────────────────────────────────────────────────

test('拒绝帧是合法 HTTP 响应,且 content-length 按字节数(非字符数)', () => {
  const frame = buildRejectionFrame(403, 'edge-guard')
  const [head, body] = frame.split('\r\n\r\n')
  assert.match(head, /^HTTP\/1\.1 403 Forbidden/)
  assert.match(head, /connection: close/)
  const declared = Number(/content-length: (\d+)/.exec(head)?.[1])
  assert.equal(declared, Buffer.byteLength(body), 'content-length 必须等于 body 字节数')
  // 2026-11-24 改判:body 不再回内部 reason —— `edge-guard:secret-mismatch` 这类原文
  // 等于告诉对手「你撞的是哪一道、差在哪」,是绕过说明书。送话走第 4 参 opts.text。
  assert.deepEqual(JSON.parse(body), { code: 403, message: 'forbidden' })
  assert.equal(body.includes('edge-guard'), false, '内部原因不得外泄到响应体')
})

test('拒绝帧可承载告知话术:content-length 按 UTF-8 字节,头值非 ASCII 一律被丢弃', () => {
  const text = '别妄想攻击。\nAbandon the attempt.'
  const frame = buildRejectionFrame(403, 'waf', 0, {
    text,
    headers: {
      'x-ihui-evidence': 'EV-CE7CA26D33',
      'x-bad': '中文头会炸',
      'content-type': 'text/plain; charset=utf-8',
    },
  })
  const [head, body] = frame.split('\r\n\r\n')
  assert.equal(
    Number(/content-length: (\d+)/.exec(head)?.[1]),
    Buffer.byteLength(body),
    '中文正文必须按字节数,不是字符数',
  )
  assert.equal(body, text)
  assert.match(head, /x-ihui-evidence: EV-CE7CA26D33/)
  assert.doesNotMatch(head, /x-bad/, '非 ASCII 头值必须在源头挡掉,不能带出去')
  assert.equal(frame.includes('waf'), false, '话术帧同样不得泄露内部原因')
})

test('429 帧带 Retry-After;403 帧不带(带 0 等于教客户端立刻重试)', () => {
  assert.match(buildRejectionFrame(429, 'rate-limit', 12), /retry-after: 12/)
  assert.doesNotMatch(buildRejectionFrame(403, 'edge-guard', 0), /retry-after/)
})

// ── 运维探针可见性 ─────────────────────────────────────────────────────

test('/__bg/status 只对回环可见:公网来源一律不可见(实测 8801 曾公网可读)', () => {
  assert.equal(bgStatusVisibleTo('127.0.0.1'), true)
  assert.equal(bgStatusVisibleTo('::1'), true)
  assert.equal(bgStatusVisibleTo('::ffff:127.0.0.1'), true)
  // 反向对照:公网地址必须判不可见,否则等于把活跃色与内部端口贴到公网。
  assert.equal(bgStatusVisibleTo('203.0.113.9'), false)
  assert.equal(bgStatusVisibleTo('10.0.0.5'), false, '私网也非回环:内网横向探测同样不该读到')
  assert.equal(bgStatusVisibleTo(''), false)
  assert.equal(bgStatusVisibleTo(undefined), false)
})

// ── 连接数硬顶 ─────────────────────────────────────────────────────────

test('连接数硬顶:非法值一律回落默认上限,绝不变成无上限', () => {
  assert.equal(resolveRouterMaxConnections(5000), 5000)
  assert.equal(resolveRouterMaxConnections('2048'), 2048)
  assert.equal(resolveRouterMaxConnections(1000.9), 1000, '取整,不产生小数上限')
  // 反向对照:这几种输入若透传成 Infinity/NaN,等于把硬顶变回「没有硬顶」。
  assert.equal(resolveRouterMaxConnections(0), 10_000)
  assert.equal(resolveRouterMaxConnections(-1), 10_000)
  assert.equal(resolveRouterMaxConnections('abc'), 10_000)
  assert.equal(resolveRouterMaxConnections(undefined), 10_000)
  assert.equal(resolveRouterMaxConnections(Infinity), 10_000)
})

// ── 客户端 IP 归一(2026-10-29 第四层)────────────────────────────────────
//
// 这一族的错法同样是「安静」的:归一写反了(取最左而不是最右、或 match 时仍用 socket),
// 站点照常 200,只是所有按 IP 的限流/风控/审计同时退化成"客户端自己说了算"。

test('normalizeIpLiteral:带端口的 IPv4 / 带方括号的 IPv6 都要认', () => {
  assert.equal(normalizeIpLiteral('1.2.3.4'), '1.2.3.4')
  assert.equal(normalizeIpLiteral('1.2.3.4:8080'), '1.2.3.4')
  assert.equal(normalizeIpLiteral('[::1]:443'), '::1')
  assert.equal(normalizeIpLiteral('::1'), '::1')
  assert.equal(normalizeIpLiteral('  1.2.3.4  '), '1.2.3.4')
  // 反向对照:认不出的必须给空串,绝不能让非法字面量混进限流键。
  assert.equal(normalizeIpLiteral('not-an-ip'), '')
  assert.equal(normalizeIpLiteral('999.1.1.1'), '')
  assert.equal(normalizeIpLiteral(''), '')
  assert.equal(normalizeIpLiteral(undefined), '')
})

test('resolveEdgeClientIp 取 XFF 最右(最近一跳),不是最左(客户端整写)', () => {
  // 最左 1.1.1.1 是攻击者伪造的;最右 2.2.2.2 才是 EdgeOne 追加的真实 IP。
  assert.equal(resolveEdgeClientIp({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }), '2.2.2.2')
  assert.equal(resolveEdgeClientIp({ 'x-forwarded-for': '9.9.9.9' }), '9.9.9.9')
  // 数组形态(Node 会把重复头收成数组)
  assert.equal(resolveEdgeClientIp({ 'x-forwarded-for': ['1.1.1.1', '3.3.3.3'] }), '3.3.3.3')
  // 尾部是垃圾 ⇒ 往前找合法段
  assert.equal(resolveEdgeClientIp({ 'x-forwarded-for': '4.4.4.4, garbage' }), '4.4.4.4')
  assert.equal(resolveEdgeClientIp({ 'x-forwarded-for': '' }), '')
  assert.equal(resolveEdgeClientIp({}), '')
  assert.equal(resolveEdgeClientIp(null), '')
})

test('off 档:仍做 IP 归一(客户端自带的 XFF 不被透传),但不做回源验证', () => {
  // 2026-10-29 改判:原断言"一个头都不许动"让 off 档把客户端自带的 X-Forwarded-For
  // 原样交给上游 —— 限流键与内网判据因此由攻击者指定,比"没装闸"更糟。IP 归一是身份
  // 语义修正,不是闸门行为;off 档仍不做回源验证(不注入 verified)。
  const headers = {
    'x-forwarded-for': '1.1.1.1, 2.2.2.2',
    'cf-connecting-ip': '9.9.9.9',
    'x-real-ip': '8.8.8.8',
  }
  const out = buildForwardHeaders({
    headers,
    remoteAddress: '203.0.113.9',
    edgeMode: 'off',
    edgeReason: 'off',
  })
  assert.equal(out['x-forwarded-for'], '203.0.113.9', 'off 档也只认 TCP 对端')
  assert.equal(out['x-ihui-client-ip'], '203.0.113.9')
  assert.ok(!('x-ihui-edge-verified' in out), 'off 档不做回源验证')
  assert.ok(!('x-real-ip' in out), 'x-real-ip 不透传')
  assert.ok(!('cf-connecting-ip' in out), '非回环对端不采信 cf-connecting-ip')
})

test('回环对端(cloudflared 隧道):采信 CF-Connecting-IP,否则上游只看到 127.0.0.1', () => {
  // api.aizhs.top 走本机 cloudflared,对端恒为回环;真实客户端 IP 只在 CF-Connecting-IP。
  // 不采信它 ⇒ request.ip 恒 127.0.0.1 ⇒ isPrivateIp 失效(实测公网 /metrics 返回 200)、
  // 全局限流退化为单桶。
  const out = buildForwardHeaders({
    headers: { 'cf-connecting-ip': '198.51.100.23', 'x-forwarded-for': '127.0.0.1' },
    remoteAddress: '127.0.0.1',
    edgeMode: 'observe',
    edgeReason: 'no-secret',
  })
  assert.equal(out['x-forwarded-for'], '198.51.100.23')
  assert.equal(out['x-ihui-client-ip'], '198.51.100.23')
  assert.ok(!('x-ihui-edge-verified' in out), '隧道来源不等于回源鉴权匹配')
})

test('公网对端直连源站:同一个 CF 头不可采信(那是客户端自己写的)', () => {
  const out = buildForwardHeaders({
    headers: { 'cf-connecting-ip': '198.51.100.23' },
    remoteAddress: '203.0.113.7',
    edgeMode: 'observe',
    edgeReason: 'no-secret',
  })
  assert.equal(out['x-forwarded-for'], '203.0.113.7')
  assert.equal(out['x-ihui-client-ip'], '203.0.113.7')
})

test('match 档:采信 XFF 最右,注入 verified,并删掉其余伪造 IP 头', () => {
  const out = buildForwardHeaders({
    headers: {
      'x-forwarded-for': '1.1.1.1, 203.0.113.7',
      'cf-connecting-ip': '9.9.9.9',
      'x-real-ip': '8.8.8.8',
      'true-client-ip': '7.7.7.7',
      forwarded: 'for=6.6.6.6',
    },
    remoteAddress: '10.0.0.1',
    edgeMode: 'enforce',
    edgeReason: 'match',
  })
  assert.equal(out['x-forwarded-for'], '203.0.113.7', '取最右 = EdgeOne 写的真实 IP')
  assert.equal(out['x-ihui-client-ip'], '203.0.113.7')
  assert.equal(out['x-ihui-edge-verified'], '1')
  // 反向对照:伪造头必须全部消失,否则上游换一个头读就又回到"客户端说了算"。
  assert.equal(out['cf-connecting-ip'], undefined)
  assert.equal(out['x-real-ip'], undefined)
  assert.equal(out['true-client-ip'], undefined)
  assert.equal(out.forwarded, undefined)
})

test('match 但 XFF 缺失/全非法 ⇒ 回落 TCP 对端,绝不用伪造的 cf-connecting-ip', () => {
  const out = buildForwardHeaders({
    headers: { 'cf-connecting-ip': '9.9.9.9', 'x-forwarded-for': 'garbage' },
    remoteAddress: '203.0.113.9',
    edgeMode: 'enforce',
    edgeReason: 'match',
  })
  assert.equal(out['x-ihui-client-ip'], '203.0.113.9')
  assert.equal(out['x-forwarded-for'], '203.0.113.9')
  assert.equal(out['cf-connecting-ip'], undefined)
})

test('未匹配(直连):只认 TCP 对端,且不注入 verified', () => {
  const out = buildForwardHeaders({
    headers: { 'x-forwarded-for': '1.2.3.4', 'cf-connecting-ip': '5.6.7.8' },
    remoteAddress: '198.51.100.5',
    edgeMode: 'observe',
    edgeReason: 'missing',
  })
  assert.equal(out['x-ihui-client-ip'], '198.51.100.5', '直连伪造什么都不算数')
  assert.equal(out['x-forwarded-for'], '198.51.100.5')
  assert.equal(out['x-ihui-edge-verified'], undefined, '没验证就绝不发"已验证"标记')
})

test('buildForwardHeaders 不修改入参(纯函数,重试/多分支共用同一份 headers)', () => {
  const headers = { 'x-forwarded-for': '1.1.1.1', 'cf-connecting-ip': '9.9.9.9' }
  const snapshot = { ...headers }
  buildForwardHeaders({
    headers,
    remoteAddress: '203.0.113.9',
    edgeMode: 'enforce',
    edgeReason: 'match',
  })
  assert.deepEqual(headers, snapshot, '入参被就地改掉会让重试拿到已被删过的头')
})

// ── 内部路由透传 verified(2026-10-29 闭环变更 B)──────────────────────────────
//
// 链路:cloudflared → 8801(公网路由,验 secret 后置 verified)→ 8802(API 路由,只监听回环)
// → API 应用 → ai-service-fetch.ts → ai-service。8802 的对端是回环,decideEdgeGuard 给它
// 的 reason 是 'loopback' 而非 'match' —— 若 buildForwardHeaders 只认 'match',会在这一跳把
// verified 抹掉,ai-service 的 conn_guard 永远回落 TCP 对端(=127.0.0.1),per-user 限流退化成
// 全站共享一个桶(DoS 缺口未真正闭合)。故内部路由(trustInboundVerified=true)必须透传入站 verified。

test('内部路由(只监听回环):透传上游 verified,per-user 限流能拿到真实 IP', () => {
  const out = buildForwardHeaders({
    headers: {
      'x-forwarded-for': '203.0.113.99', // 8801 已归一为真实客户端 IP
      'x-ihui-client-ip': '203.0.113.99',
      'x-ihui-edge-verified': '1',
    },
    remoteAddress: '127.0.0.1', // 8802 的对端是 8801,回环
    edgeMode: 'enforce',
    edgeReason: 'loopback', // 8802 自己比对的是回环连接,结论是 loopback 而非 match
    trustInboundVerified: true,
  })
  assert.equal(out['x-ihui-edge-verified'], '1', '内部路由必须把 8801 的验证结论透传下去')
  assert.equal(out['x-ihui-client-ip'], '203.0.113.99', '真实客户端 IP 一路带到 ai-service')
  assert.equal(out['x-forwarded-for'], '203.0.113.99')
})

test('公网路由(监听 0.0.0.0):绝不信任客户端自带的 verified,只认自己比对的 secret', () => {
  const out = buildForwardHeaders({
    headers: {
      'x-forwarded-for': '1.1.1.1',
      'x-ihui-client-ip': '1.1.1.1',
      'x-ihui-edge-verified': '1', // 攻击者在公网请求里自带,企图骗过
    },
    remoteAddress: '203.0.113.7', // cloudflared 以公网 IP 连入 8801(实际本机但连接对端非回环语义)
    edgeMode: 'enforce',
    edgeReason: 'missing', // 没有合法 secret
    trustInboundVerified: false, // 公网路由不信任入站该头
  })
  assert.equal(out['x-ihui-edge-verified'], undefined, '伪造的 verified 必须被抹掉')
  assert.equal(out['x-ihui-client-ip'], '203.0.113.7', '只认 TCP 对端,不信伪造 IP')
  assert.equal(out['x-forwarded-for'], '203.0.113.7')
})

test('反向对照:内部路由若也置 trustInboundVerified=false,会复现 8802 抹掉 verified 的断链', () => {
  // 删掉透传能力 ⇒ 真实客户端 IP 退化成 127.0.0.1,正是变更 B 要修的 DoS 缺口。
  const out = buildForwardHeaders({
    headers: {
      'x-forwarded-for': '203.0.113.99',
      'x-ihui-client-ip': '203.0.113.99',
      'x-ihui-edge-verified': '1',
    },
    remoteAddress: '127.0.0.1',
    edgeMode: 'enforce',
    edgeReason: 'loopback',
    trustInboundVerified: false,
  })
  assert.equal(
    out['x-ihui-edge-verified'],
    undefined,
    '断链复现:verified 被抹 => conn_guard 回落 127.0.0.1',
  )
  assert.equal(out['x-ihui-client-ip'], '127.0.0.1', '断链复现:IP 退化成回环 => 全站共享一个限流桶')
})

// ── 本机直连内部跳不制造代理头(2026-11-04,O64 号池凭证回写 403 根因)───────────
//
// ai-service → 127.0.0.1:8802 是机机直连:入站一个代理头都没有。此前本函数照样为它
// 硬造 `X-Forwarded-For: 127.0.0.1`,而 apps/api 的 denyProxied 只判"有没有代理头"
// ⇒ 自家入口把自家内部回写打成 403(线上 2026-11-01 起实测)。
//
// 反向对照必须同时钉住:入站一旦出现**任何**代理足迹(哪怕只有本 router 自己的
// x-ihui-client-ip),就不许豁免 —— 否则公网请求只要上游抹掉 XFF 就能骗过 denyProxied。

test('本机直连内部跳(回环对端 + 零代理足迹):不制造 x-forwarded-for / x-ihui-client-ip', () => {
  const out = buildForwardHeaders({
    headers: { 'content-type': 'application/json', 'x-internal-secret': 'unit-test' },
    remoteAddress: '127.0.0.1',
    edgeMode: 'observe',
    edgeReason: 'loopback',
    trustInboundVerified: true,
  })
  assert.equal(out['x-forwarded-for'], undefined, '机机直连不该被伪装成"经代理转发"')
  assert.equal(out['x-ihui-client-ip'], undefined, '没有客户端身份可归一 ⇒ 不注入')
  assert.equal(out['content-type'], 'application/json', '业务头必须原样透传')
})

test('反向对照:回环对端但入站已带 x-ihui-client-ip ⇒ 仍归一出站 XFF(豁免口不得扩大)', () => {
  const out = buildForwardHeaders({
    // 模拟最坏情形:Next rewrite 把 XFF 抹掉、只透传本 router 自己的头
    headers: { 'x-ihui-client-ip': '203.0.113.50' },
    remoteAddress: '127.0.0.1',
    edgeMode: 'observe',
    edgeReason: 'loopback',
    trustInboundVerified: true,
  })
  assert.equal(out['x-forwarded-for'], '127.0.0.1', '有足迹 ⇒ 照旧归一,denyProxied 照旧能拒')
  assert.equal(out['x-ihui-client-ip'], '127.0.0.1')
})

test('反向对照:回环对端 + CF-Connecting-IP(cloudflared 隧道)⇒ 仍采信隧道真源', () => {
  const out = buildForwardHeaders({
    headers: { 'cf-connecting-ip': PUBLIC_IP },
    remoteAddress: '127.0.0.1',
    edgeMode: 'observe',
    edgeReason: 'loopback',
  })
  assert.equal(out['x-forwarded-for'], PUBLIC_IP, '隧道形态照旧采信 CF 头')
  assert.equal(out['cf-connecting-ip'], undefined, '可伪造头仍要删掉')
})

// ── WS 上游选择:浏览器画中画必须走 ai-service(2026-11-26)──────────────────
// 线上实测:两个蓝绿 router 都把 /api/browser/ws 当普通 upgrade 转给当前配色,
// 被 Next.js / Node API 回 404,画中画永远"画面已断开"。下面三条用例把接线钉住。

test('browser-ws 路径 ⇒ 固定转 ai-service 的 8803,不跟蓝绿配色走', () => {
  const hit = resolveUpgradeTarget({
    url: '/api/browser/ws/f86d96c4-e8c0-4038-b8e2-fb0c2f293fbc?token=secret',
    activePort: 8852,
    browserWsPort: 8803,
  })
  assert.deepEqual(hit, { port: 8803, host: '127.0.0.1', target: 'browser-ws' })
})

test('反向对照:其他 upgrade 路径照旧走当前配色(不能被 browser-ws 分支扩大)', () => {
  for (const url of ['/api/agent/stream', '/browser-ish/ws/abc', '/api/browser/sessions']) {
    const hit = resolveUpgradeTarget({ url, activePort: 8852, browserWsPort: 8803 })
    assert.equal(hit.port, 8852, `${url} 必须留在蓝绿入口`)
    assert.equal(hit.target, 'active-color')
  }
})

test('缺省/关闭 browser-ws 端口 ⇒ 缺省仍 8803;显式非法值退回旧路径', () => {
  const fallback = resolveUpgradeTarget({
    url: '/api/browser/ws/abc',
    activePort: 8851,
  })
  assert.equal(fallback.port, 8803, '缺省就是本机 ai-service 端口')
  assert.equal(fallback.target, 'browser-ws')

  for (const browserWsPort of [0, -1, 3.5]) {
    const hit = resolveUpgradeTarget({
      url: '/api/browser/ws/abc',
      activePort: 8851,
      browserWsPort,
    })
    assert.equal(hit.port, 8851)
    assert.equal(hit.target, 'active-color')
  }
})

// ── 远控单实例钉住（2026-12-22 连接总出问题根因）────────────────────────

test('isRemotePath：只认 /ws/remote 与 /api/remote/*，不扩大其他路径', () => {
  for (const url of [
    '/ws/remote',
    '/ws/remote?role=viewer&token=x',
    '/api/remote/devices',
    '/api/remote/wake?x=1',
    '/api/remote/host-ticket',
  ]) {
    assert.equal(isRemotePath(url), true, url)
  }
  for (const url of [
    '/ws/remote-ish',
    '/api/remoteish',
    '/ws/ticket',
    '/api/browser/ws/abc',
    '/api/remote',
    '',
  ]) {
    assert.equal(isRemotePath(url), false, url)
  }
})

test('createRemoteWsPin：新连接全钉同一端口，不因每来一条连接重新挑', () => {
  const pin = createRemoteWsPin()
  assert.equal(pin.ensure(8842), 8842)
  assert.equal(pin.ensure(8842), 8842)
  assert.equal(pin.ensure(8843), 8843, '端口真的切换时才换')
})

test('createRemoteWsPin：切端口成组踢掉旧连接并清空账本', () => {
  const events = []
  const pin = createRemoteWsPin({
    onSwitch: (from, to, kicked) => events.push({ from, to, kicked }),
  })
  const mk = () => {
    const listeners = []
    return {
      destroyed: 0,
      once(ev, fn) {
        if (ev === 'close') listeners.push(fn)
      },
      destroy() {
        this.destroyed += 1
        for (const fn of listeners) fn()
      },
    }
  }
  const a = mk()
  const b = mk()
  pin.ensure(8842)
  pin.track(a)
  pin.track(b)
  assert.equal(pin.size, 2)

  // 同端口重复 ensure 不能误踢正在跑的视频连接
  pin.ensure(8842)
  assert.equal(a.destroyed, 0)
  assert.equal(b.destroyed, 0)

  assert.equal(pin.ensure(8843), 8843)
  assert.equal(a.destroyed, 1)
  assert.equal(b.destroyed, 1)
  assert.equal(pin.size, 0)
  assert.deepEqual(events, [{ from: 8842, to: 8843, kicked: 2 }])
})

test('createRemoteWsPin：非法端口不破坏当前钉子', () => {
  const pin = createRemoteWsPin()
  pin.ensure(8842)
  assert.equal(pin.ensure(0), 8842)
  assert.equal(pin.ensure(-1), 8842)
  assert.equal(pin.ensure(8842.5), 8842)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
