// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import assert from 'node:assert/strict'
import test from 'node:test'
import { __test__, loginWorkbuddyPlugin } from '../lib/workbuddy-plugin-login.mjs'

const jwt = [
  'hdr',
  Buffer.from(JSON.stringify({ sub: 'uid-1', preferred_username: '18643389808' })).toString(
    'base64url',
  ),
  'sig',
].join('.')

test('buildPluginAuthUrl adds official version and loginSessionId params', () => {
  const url = __test__.buildPluginAuthUrl(
    'https://www.workbuddy.cn/login?platform=workbuddy&state=abc',
    'sess-1',
  )
  const u = new URL(url)
  assert.equal(u.searchParams.get('version'), '5.9.3')
  assert.equal(u.searchParams.get('loginSessionId'), 'sess-1')
  assert.equal(u.searchParams.get('state'), 'abc')
})

test('buildPluginAccountPayload rejects missing refreshToken (cannot auto-renew)', () => {
  assert.throws(
    () => __test__.buildPluginAccountPayload({ accessToken: jwt, refreshToken: '' }, {}),
    /缺 refreshToken/,
  )
})

test('buildPluginAccountPayload carries refreshTokenExpiresAt from refreshExpiresIn', () => {
  const now = Date.parse('2026-12-30T14:18:16.000Z')
  const out = __test__.buildPluginAccountPayload(
    { accessToken: jwt, refreshToken: 'refresh-1', refreshExpiresIn: 2591999 },
    { uid: 'uid-1' },
    now,
  )
  assert.equal(out.accounts[0].refreshTokenExpiresAt, '2027-01-29T14:18:15.000Z')
})

test('buildPluginAccountPayload persists session domain (tokenData.domain > iss host)', () => {
  const issJwt = [
    'hdr',
    Buffer.from(
      JSON.stringify({ sub: 'uid-2', iss: 'https://www.workbuddy.cn/auth/realms/copilot' }),
    ).toString('base64url'),
    'sig',
  ].join('.')
  const fromToken = __test__.buildPluginAccountPayload(
    { accessToken: jwt, refreshToken: 'r', domain: 'www.workbuddy.cn' },
    { uid: 'uid-1' },
  )
  assert.equal(fromToken.accounts[0].domain, 'www.workbuddy.cn')
  const fromIss = __test__.buildPluginAccountPayload(
    { accessToken: issJwt, refreshToken: 'r' },
    { uid: 'uid-2' },
  )
  assert.equal(fromIss.accounts[0].domain, 'www.workbuddy.cn')
})

test('loginWorkbuddyPlugin polls pending code, returns one account, verifies models', async () => {
  const responses = [
    {
      status: 200,
      body: {
        data: {
          state: 'st-1',
          authUrl: 'https://www.workbuddy.cn/login?platform=workbuddy&state=st-1',
        },
      },
    },
    { status: 200, body: { code: 11217, data: null } },
    {
      status: 200,
      body: {
        data: {
          accessToken: jwt,
          refreshToken: 'refresh-1',
          expiresIn: 2419200,
          refreshExpiresIn: 2591999,
          domain: 'www.workbuddy.cn',
        },
      },
    },
    { status: 200, body: { data: { uid: 'uid-1', nickname: 'AI智汇教育｜创始人丨李总' } } },
    { status: 200, body: { data: { models: [] } } },
  ]
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), init })
    const next = responses.shift()
    assert.ok(next, `unexpected extra request: ${url}`)
    return {
      status: next.status,
      ok: next.status >= 200 && next.status < 300,
      text: async () => JSON.stringify(next.body),
    }
  }
  let authUrl = ''
  const out = await loginWorkbuddyPlugin({
    fetchImpl,
    getDeviceToken: async () => 'v3:test-device-token',
    pollIntervalMs: 0,
    timeoutMs: 1000,
    sleep: async () => {},
    onAuthUrl: (url) => {
      authUrl = url
    },
  })
  assert.ok(authUrl.includes('version=5.9.3'))
  assert.equal(calls.length, 5)
  assert.ok(calls[0].url.includes('/v2/plugin/auth/state?platform=workbuddy'))
  assert.ok(calls[1].url.includes('/v2/plugin/auth/token?state=st-1'))
  assert.ok(calls[4].url.includes('/console/enterprises/personal/models'))
  assert.equal(calls[4].init.headers['X-Device-Token'], 'v3:test-device-token')
  assert.equal(calls[4].init.headers['User-Agent'], 'WorkBuddy/5.14.2 WorkBuddy/5.14.2 CLI/2.137.1')
  assert.equal(out.providerCode, 'workbuddy')
  assert.equal(out.accounts.length, 1)
  assert.equal(out.accounts[0].uid, 'uid-1')
  assert.equal(out.accounts[0].name, '18643389808')
  assert.equal(out.accounts[0].token, jwt)
  assert.equal(out.accounts[0].refreshToken, 'refresh-1')
  assert.equal(out.accounts[0].domain, 'www.workbuddy.cn')
  // 插件 state/轮询/账号信息请求与官方 5.14.2 同指纹:带设备令牌 + 官方 UA
  for (const idx of [0, 1, 3]) {
    assert.equal(calls[idx].init.headers['X-Device-Token'], 'v3:test-device-token', `call ${idx} device token`)
    assert.equal(calls[idx].init.headers['User-Agent'], 'WorkBuddy/5.14.2 WorkBuddy/5.14.2 CLI/2.137.1')
  }
  assert.ok(
    out.accounts[0].refreshTokenExpiresAt,
    'refreshTokenExpiresAt must be written for keepalive',
  )
  assert.ok(
    Date.parse(out.accounts[0].refreshTokenExpiresAt) > Date.now(),
    'refresh expiry must be in the future',
  )
  assert.equal(out.meta.provider, 'workbuddy-plugin-oauth')
  assert.ok(!JSON.stringify(out.meta).includes('refresh-1'), 'meta must never leak token')
})
