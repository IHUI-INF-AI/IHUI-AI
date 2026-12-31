// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池跨环境同步决策核心的回归测试(2026-11-11 立)。
 *
 * 钉死的是「自动同步」最容易悄悄错掉的六条规则:补缺、指纹跳过、时间裁决、
 * 平局保留本地、删除不复活、分组不串归属。这些规则错了不会报错,只会把号池
 * 慢慢同步歪 —— 所以每条都必须有独立用例。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  accountSyncKey,
  credentialCoreFingerprint,
  credentialFingerprint,
  groupForImport,
  normalizeSyncAccount,
  planPoolSync,
  poolTombstoneUidHash,
  upstreamAccountKey,
} from '../lib/pool-sync-plan.mjs'
import { RELAY_PROVIDER_CODES } from '../lib/pool-providers.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DAY = 86_400_000
const NOW = Date.parse('2026-11-11T12:00:00.000Z')

function acc(over = {}) {
  return {
    ownerUserId: 'owner-1',
    providerCode: 'raccoon',
    uid: 'uid-1',
    name: '测试号',
    token: 'tok-A',
    refreshToken: 'ref-A',
    enabled: true,
    tokenExpiresAt: '2026-12-11T00:00:00.000Z',
    updatedAt: new Date(NOW - DAY).toISOString(),
    ...over,
  }
}

test('① 仅本地有 → 推生产(补缺)', () => {
  const plan = planPoolSync({ local: [acc()], prod: [], nowMs: NOW })
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.toPush[0].reason, 'missing-in-prod')
})

test('② 仅生产有且在上游窗口内 → 拉回本地(新号自动互通)', () => {
  const plan = planPoolSync({
    local: [],
    prod: [acc({ updatedAt: new Date(NOW - 2 * DAY).toISOString() })],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'missing-in-local')
  assert.equal(plan.stats.staleMissingLocal, 0)
})

test('③ 两侧指纹相同 → 跳过(绝不空写,避免 credVersion 虚增)', () => {
  const a = acc()
  const b = acc({ name: '两端展示名不同', updatedAt: new Date(NOW).toISOString() })
  const plan = planPoolSync({ local: [a], prod: [b], nowMs: NOW })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.stats.unchanged, 1)
  // 展示名差异不进指纹:不该因为 name 不同就互相同步
  assert.equal(credentialFingerprint(a), credentialFingerprint(b))
})

test('④ 两侧凭证不同 + 本地更新 → 推生产', () => {
  const local = acc({ token: 'tok-NEW', updatedAt: new Date(NOW - DAY).toISOString() })
  const prod = acc({ token: 'tok-OLD', updatedAt: new Date(NOW - 5 * DAY).toISOString() })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.toPush[0].reason, 'newer-local')
  assert.equal(plan.conflicts[0].winner, 'local')
})

test('⑤ 两侧凭证不同 + 生产更新 → 拉回本地(反向互通)', () => {
  const local = acc({ token: 'tok-OLD', updatedAt: new Date(NOW - 5 * DAY).toISOString() })
  const prod = acc({ token: 'tok-NEW', updatedAt: new Date(NOW - DAY).toISOString() })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'newer-prod')
  assert.equal(plan.conflicts[0].winner, 'prod')
})

test('⑥ 时间相同 → 保留本地(不来回翻烧饼)', () => {
  const same = new Date(NOW - DAY).toISOString()
  const plan = planPoolSync({
    local: [acc({ token: 'tok-L', updatedAt: same })],
    prod: [acc({ token: 'tok-P', updatedAt: same })],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.toPush[0].reason, 'tie-keep-local')
})

test('⑥a 同一份凭证只差启停态:停用优先(本地停用→推生产,不受 updatedAt 新旧影响)', () => {
  const local = acc({ enabled: false, updatedAt: new Date(NOW - 5 * DAY).toISOString() })
  const prod = acc({ enabled: true, updatedAt: new Date(NOW - DAY).toISOString() })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.toPush[0].reason, 'disabled-wins-local')
})

test('⑥b 同一份凭证只差启停态:停用优先(生产停用→拉回本地,不受 updatedAt 新旧影响)', () => {
  const local = acc({ enabled: true, updatedAt: new Date(NOW - DAY).toISOString() })
  const prod = acc({ enabled: false, updatedAt: new Date(NOW - 5 * DAY).toISOString() })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'disabled-wins-prod')
})

test('⑥c 凭证本身变了(新票)仍按更新时间竞争,不被旧的停用态压住', () => {
  const local = acc({ token: 'tok-NEW', enabled: true, updatedAt: new Date(NOW - DAY).toISOString() })
  const prod = acc({ token: 'tok-OLD', enabled: false, updatedAt: new Date(NOW - 5 * DAY).toISOString() })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.toPush[0].reason, 'newer-local')
})

test('⑥d 同一枚票只差刷新到期时间:本地缺失、生产有 → 拉回补全,不因本地 updatedAt 更新而丢', () => {
  const base = { token: 'tok-W', refreshToken: 'ref-W', tokenExpiresAt: '2027-01-25T16:13:14.000Z' }
  const local = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW).toISOString(),
    core: { ...base, refreshExpiresAt: '' },
  })
  const prod = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW - 5 * DAY).toISOString(),
    core: { ...base, refreshExpiresAt: '2027-01-27T16:13:13.584Z' },
  })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'refresh-expiry-from-prod')
  assert.equal(plan.stats.toPush, 0)
})

test('⑥e 同一枚票只差刷新到期时间:本地有、生产缺失 → 推本地补全,不因生产 updatedAt 更新而丢', () => {
  const base = { token: 'tok-W', refreshToken: 'ref-W', tokenExpiresAt: '2027-01-25T16:13:14.000Z' }
  const local = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW - 5 * DAY).toISOString(),
    core: { ...base, refreshExpiresAt: '2027-01-27T16:13:13.584Z' },
  })
  const prod = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW).toISOString(),
    core: { ...base, refreshExpiresAt: '' },
  })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.toPush[0].reason, 'refresh-expiry-from-local')
  assert.equal(plan.stats.toPull, 0)
})

test('⑥f 同一枚票、刷新到期两端都有且不同 → 仍按 updatedAt 新者胜', () => {
  const base = { token: 'tok-W', refreshToken: 'ref-W', tokenExpiresAt: '2027-01-25T16:13:14.000Z' }
  const local = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW - 5 * DAY).toISOString(),
    core: { ...base, refreshExpiresAt: '2027-01-26T00:00:00.000Z' },
  })
  const prod = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW).toISOString(),
    core: { ...base, refreshExpiresAt: '2027-01-27T16:13:13.584Z' },
  })
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'newer-prod')
})

test('⑦ 仅生产有但超拉回窗口 → 不复活,记 stale', () => {
  const plan = planPoolSync({
    local: [],
    prod: [acc({ updatedAt: new Date(NOW - 30 * DAY).toISOString() })],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.stats.staleMissingLocal, 1)
  assert.equal(plan.staleMissingLocal[0].uid, 'uid-1')
})

test('⑦a 凭证指纹:同一票到期时间仅差毫秒(数据库截断)不算凭据变更', () => {
  const withMs = exported({
    uid: 'uid-ms',
    core: { token: 'tok-A', refreshToken: 'ref-A', tokenExpiresAt: '2027-01-11T12:34:00.179Z' },
  })
  const truncated = exported({
    uid: 'uid-ms',
    core: { token: 'tok-A', refreshToken: 'ref-A', tokenExpiresAt: '2027-01-11T12:34:00.000Z' },
  })
  assert.equal(credentialFingerprint(withMs), credentialFingerprint(truncated))
})

test('⑧ 归属不参与配对:双端同上游账号归属不同 → 报归属漂移,不互推互拉(防跨池闸门空转)', () => {
  const personal = acc({ ownerUserId: 'owner-1', token: 'tok-personal', updatedAt: new Date(NOW).toISOString() })
  const ops = acc({ ownerUserId: null, token: 'tok-ops', updatedAt: new Date(NOW - DAY).toISOString() })
  // accountSyncKey 保留旧语义(供旧调用/展示),但同步引擎配对按上游账号唯一键
  assert.notEqual(accountSyncKey(personal), accountSyncKey(ops))
  assert.equal(upstreamAccountKey(personal), upstreamAccountKey(ops))
  const plan = planPoolSync({ local: [personal], prod: [ops], nowMs: NOW })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.stats.ownershipDrift, 1)
  assert.equal(plan.ownershipDrift[0].providerCode, 'raccoon')
  assert.equal(plan.ownershipDrift[0].uid, 'uid-1')
  assert.equal(plan.ownershipDrift[0].localOwner, 'owner-1')
  assert.equal(plan.ownershipDrift[0].prodOwner, 'ops')
})

test('⑨ 平台过滤只影响指定平台', () => {
  const a = acc({ providerCode: 'raccoon' })
  const b = acc({ providerCode: 'trae', uid: 'uid-2' })
  const plan = planPoolSync({ local: [a, b], prod: [], providers: ['trae'], nowMs: NOW })
  assert.equal(plan.stats.localTotal, 1)
  assert.equal(plan.toPush[0].account.providerCode, 'trae')
})

test('⑩ 分组:按归属+平台分桶,且剥掉同步元字段', () => {
  const batches = groupForImport([
    { account: acc({ ownerUserId: 'o1', providerCode: 'raccoon' }) },
    { account: acc({ ownerUserId: 'o1', providerCode: 'trae', uid: 'u2' }) },
    { account: acc({ ownerUserId: null, providerCode: 'raccoon', uid: 'u3' }) },
  ])
  assert.equal(batches.length, 3)
  for (const b of batches) {
    assert.equal(b.accounts.length, 1)
    assert.ok(!('updatedAt' in b.accounts[0]), 'updatedAt 必须剥掉,否则进 extraMetadata')
    assert.ok(!('ownerUserId' in b.accounts[0]), 'ownerUserId 由命令行显式传')
  }
})

test('⑩a 分组:把 core.tokenExpiresAt 带入原生载荷,豆包等会话条目型导入不再丢到期时间', () => {
  const exportedRow = {
    value: 'tok-doubao',
    cookies: [{ name: 'sessionid', value: 'sid' }],
    __sync: {
      uid: 'auto:doubao-1',
      providerCode: 'doubao',
      ownerUserId: null,
      enabled: true,
      core: {
        token: 'tok-doubao',
        refreshToken: '',
        tokenExpiresAt: '2026-12-28T12:52:01.228Z',
      },
    },
  }
  const batches = groupForImport([{ account: exportedRow }])
  assert.equal(batches.length, 1)
  assert.equal(batches[0].accounts[0].expiresAt, '2026-12-28T12:52:01.228Z')
  // 原生载荷自带 expiresAt 时不覆盖
  const nativeHas = groupForImport([{ account: { ...exportedRow, expiresAt: '2027-01-01T00:00:00.000Z' } }])
  assert.equal(nativeHas[0].accounts[0].expiresAt, '2027-01-01T00:00:00.000Z')
})

test('⑩b 分组:把 core.refreshExpiresAt 带入原生 refreshTokenExpiresAt,刷新令牌到期时间同步不丢', () => {
  const exportedRow = {
    token: 'tok-workbuddy',
    refreshToken: 'rt-workbuddy',
    __sync: {
      uid: '14f939c3-889b-4ea2-88b7-ca4582f3b435',
      providerCode: 'workbuddy',
      ownerUserId: null,
      enabled: true,
      core: {
        token: 'tok-workbuddy',
        refreshToken: 'rt-workbuddy',
        tokenExpiresAt: '2027-01-25T16:13:14.000Z',
        refreshExpiresAt: '2027-01-27T16:13:13.584Z',
      },
    },
  }
  const batches = groupForImport([{ account: exportedRow }])
  assert.equal(batches[0].accounts[0].refreshTokenExpiresAt, '2027-01-27T16:13:13.584Z')
  const a = exported({ core: exportedRow.__sync.core })
  const b = exported({ core: { ...exportedRow.__sync.core, refreshExpiresAt: '2027-01-28T00:00:00.000Z' } })
  assert.notEqual(credentialFingerprint(a), credentialFingerprint(b), '刷新令牌到期时间变化必须进指纹')
})

test('⑪ 脏行(缺 uid/providerCode)被忽略,不阻断整批', () => {
  const plan = planPoolSync({
    local: [acc(), { uid: '', providerCode: 'raccoon' }, { uid: 'x', providerCode: '' }],
    prod: [],
    nowMs: NOW,
  })
  assert.equal(plan.stats.localTotal, 1)
})

test('⑫ 归一化:缺失字段降级为安全默认,不 throw', () => {
  const n = normalizeSyncAccount({})
  assert.equal(n.ownerUserId, null)
  assert.equal(n.enabled, true)
  assert.equal(n.uid, '')
  assert.equal(n.updatedAt, '')
  assert.deepEqual(n.payload, {})
})

test('⑭ `__sync` 元数据优先于顶层字段,且原生载荷保持纯净', () => {
  const raw = {
    token: 'native-token',
    accessToken: 'native-access',
    __sync: { uid: 'uid-from-sync', providerCode: 'minimax', ownerUserId: 'o9', updatedAt: 'X', enabled: false },
  }
  const n = normalizeSyncAccount(raw)
  assert.equal(n.uid, 'uid-from-sync')
  assert.equal(n.providerCode, 'minimax')
  assert.equal(n.ownerUserId, 'o9')
  assert.equal(n.enabled, false)
  // 原生载荷不该被 __sync 污染
  assert.equal(n.payload.accessToken, 'native-access')
})

test('⑮ 指纹:展示名差异不算变更,启用态差异算变更', () => {
  const base = {
    accessToken: 'at-1',
    __sync: { uid: 'u1', providerCode: 'minimax', enabled: true },
  }
  const renamed = {
    accessToken: 'at-1',
    name: '另一个展示名',
    __sync: { uid: 'u1', providerCode: 'minimax', enabled: true },
  }
  const disabled = {
    accessToken: 'at-1',
    __sync: { uid: 'u1', providerCode: 'minimax', enabled: false },
  }
  assert.equal(credentialFingerprint(base), credentialFingerprint(renamed))
  assert.notEqual(credentialFingerprint(base), credentialFingerprint(disabled))
})

test('⑯ 指纹:core 四元组任一变化都必须被识别', () => {
  const mk = (core, extra = {}) => ({
    ...extra,
    __sync: { uid: 'u1', providerCode: 'minimax', enabled: true, core },
  })
  const base = mk({ token: 'at-1', refreshToken: 'rt-1', tokenExpiresAt: '2026-12-01T00:00:00Z' })
  assert.notEqual(
    credentialFingerprint(base),
    credentialFingerprint(mk({ token: 'at-2', refreshToken: 'rt-1', tokenExpiresAt: '2026-12-01T00:00:00Z' })),
  )
  assert.notEqual(
    credentialFingerprint(base),
    credentialFingerprint(mk({ token: 'at-1', refreshToken: 'rt-2', tokenExpiresAt: '2026-12-01T00:00:00Z' })),
  )
  assert.notEqual(
    credentialFingerprint(base),
    credentialFingerprint(mk({ token: 'at-1', refreshToken: 'rt-1', tokenExpiresAt: '2027-01-01T00:00:00Z' })),
  )
  // 启用态变化同样要识别
  assert.notEqual(
    credentialFingerprint(base),
    credentialFingerprint({
      __sync: { uid: 'u1', providerCode: 'minimax', enabled: false, core: { token: 'at-1', refreshToken: 'rt-1', tokenExpiresAt: '2026-12-01T00:00:00Z' } },
    }),
  )
})

test('⑯b 指纹:会话型平台 cookies 变化必须被识别', () => {
  const mk = (cookiesFingerprint) => ({
    __sync: {
      uid: 'u1',
      providerCode: 'doubao',
      enabled: true,
      core: { token: 'same-token', refreshToken: '', tokenExpiresAt: '', cookiesFingerprint },
    },
  })
  assert.notEqual(credentialFingerprint(mk('cookie-a')), credentialFingerprint(mk('cookie-b')))
  assert.equal(credentialFingerprint(mk('')), credentialFingerprint(mk(undefined)))
})

test('⑱ 指纹:载荷里的本机环境字段(sourcePath/region)不同不算变更', () => {
  const core = { token: 'same-token', refreshToken: '', tokenExpiresAt: '' }
  const a = { value: 'v', sourcePath: 'C:\\Users\\A\\.tool', region: 'cn', __sync: { uid: 'u1', providerCode: 'zcode', enabled: true, core } }
  const b = { value: 'v', sourcePath: 'D:\\prod\\.tool', region: 'us', __sync: { uid: 'u1', providerCode: 'zcode', enabled: true, core } }
  assert.equal(credentialFingerprint(a), credentialFingerprint(b))
})

test('⑲ 分组产出必须是平台原生载荷(凭据不能套在 payload 里)', () => {
  const raw = {
    accessToken: 'at-native',
    recordKey: 'rk',
    __sync: {
      uid: 'u1',
      providerCode: 'minimax',
      ownerUserId: 'o1',
      enabled: true,
      updatedAt: '2026-11-11T00:00:00Z',
      core: { token: 'at-native', refreshToken: '', tokenExpiresAt: '' },
    },
  }
  // ① 直接传原始导出项
  const direct = groupForImport([{ account: raw }])
  assert.equal(direct[0].accounts[0].accessToken, 'at-native')
  assert.ok(!('payload' in direct[0].accounts[0]), '不能把归一化对象当载荷')
  assert.ok(!('__sync' in direct[0].accounts[0]), '__sync 必须剥掉')

  // ② 传 plan 产出的归一化对象(真实调用链形态)也要能取到原生字段
  const normalized = normalizeSyncAccount(raw)
  const viaPlan = groupForImport([{ account: normalized }])
  assert.equal(viaPlan[0].accounts[0].accessToken, 'at-native')
  assert.equal(viaPlan[0].accounts[0].recordKey, 'rk')
})

test('⑳ 分组:原生载荷里的 uid/name 保留(平台自身字段不剥),只剥同步元数据', () => {
  const raw = {
    value: 'session-value',
    uid: 'native-uid',
    name: '原生名',
    __sync: { uid: 'sync-uid', providerCode: 'loomy', enabled: true },
  }
  const batches = groupForImport([{ account: raw }])
  assert.equal(batches[0].accounts[0].value, 'session-value')
  assert.equal(batches[0].accounts[0].uid, 'native-uid')
  assert.equal(batches[0].accounts[0].name, '原生名')
})

test('⑰ 指纹与键序无关(同一内容不同键序必须同哈希)', () => {
  const a = { x: 1, y: { p: 2, q: 3 }, __sync: { uid: 'u1', providerCode: 'trae' } }
  const b = { y: { q: 3, p: 2 }, x: 1, __sync: { uid: 'u1', providerCode: 'trae' } }
  assert.equal(credentialFingerprint(a), credentialFingerprint(b))
})

// ── email 身份键(2026-11-12 修复:两端 users.id 不同、email 相同)──────────────

/** 导出器形状:元数据在 __sync(含 ownerUserId/ownerEmail),原生字段在顶层。 */
function exported(over = {}) {
  return {
    token: 'tok-A',
    __sync: {
      uid: 'uid-1',
      providerCode: 'raccoon',
      ownerUserId: 'lid',
      updatedAt: new Date(NOW - DAY).toISOString(),
      enabled: true,
      core: { token: 'tok-A', refreshToken: '', tokenExpiresAt: '' },
      ...over,
    },
  }
}

test('㉑ ownerEmail 相同 ⇒ 同步键一致:跨 id 同人不互推不判冲突', () => {
  const local = [exported({ ownerUserId: 'd83b566e-local', ownerEmail: 'Admin@QQ.com' })]
  const prod = [exported({ ownerUserId: '30763d9f-prod', ownerEmail: 'admin@qq.com' })]
  const plan = planPoolSync({ local, prod, nowMs: NOW })
  assert.equal(plan.stats.toPush, 0, '同一人(email 同)不得被判"仅一侧有"反复互推')
  assert.equal(plan.stats.toPull, 0)
  assert.equal(plan.stats.unchanged, 1)
  assert.equal(plan.conflicts.length, 0)
})

test('㉒ ownerMaps 翻译:无 ownerEmail 的旧导出也按 email 归键;不传 maps 退化为现行为', () => {
  const local = [exported({ ownerUserId: 'lid' })]
  const prod = [exported({ ownerUserId: 'pid' })]
  const translated = planPoolSync({
    local,
    prod,
    nowMs: NOW,
    ownerMaps: { local: { lid: 'a@b.c' }, prod: { pid: 'A@B.C' } },
  })
  assert.equal(translated.stats.unchanged, 1)
  assert.equal(translated.stats.toPush, 0)
  // 向后兼容:不传 maps 且无 ownerEmail ⇒ 两侧归属身份不同,按归属漂移拦下而不互推互拉
  const legacy = planPoolSync({ local, prod, nowMs: NOW })
  assert.equal(legacy.stats.toPush, 0)
  assert.equal(legacy.stats.toPull, 0)
  assert.equal(legacy.stats.ownershipDrift, 1)
  // 运营池不参与翻译:恒为 'ops'
  assert.equal(accountSyncKey(exported({ ownerUserId: null })), 'ops|raccoon|uid-1')
  assert.equal(accountSyncKey(exported({ ownerUserId: 'lid', ownerEmail: 'a@b.c' })), 'a@b.c|raccoon|uid-1')
})

test('㉓ groupForImport 落库翻译:owner 用目标环境 email→id 反查结果', () => {
  const items = [
    { account: exported({ ownerUserId: 'pid', ownerEmail: 'A@B.C' }) },
    { account: exported({ ownerUserId: null }) }, // 运营池:owner=null,不参与翻译
  ]
  const batches = groupForImport(items, { 'a@b.c': 'lid-9' })
  assert.equal(batches.length, 2)
  const personal = batches.find((b) => b.providerCode === 'raccoon' && b.ownerUserId !== null)
  assert.equal(personal.ownerUserId, 'lid-9', '落库 --owner 必须是目标环境翻译后的 id')
  assert.equal(batches.find((b) => b.ownerUserId === null).ownerUserId, null)
  assert.equal(batches.skipped.length, 0)
  // 不传 targetMaps ⇒ 旧行为:ownerUserId 原样透传
  const legacy = groupForImport([{ account: exported({ ownerUserId: 'pid', ownerEmail: 'a@b.c' }) }])
  assert.equal(legacy[0].ownerUserId, 'pid')
  assert.equal(legacy.skipped.length, 0)
})

test('㉔ groupForImport fail-closed:email 翻译不出 ⇒ 点名跳过,绝不静默落运营池', () => {
  const batches = groupForImport([{ account: exported({ ownerUserId: 'pid', ownerEmail: 'ghost@x.dev' }) }], {
    'a@b.c': 'lid-9',
  })
  assert.equal(batches.length, 0, '翻译不出的行不得进批次')
  assert.equal(batches.skipped.length, 1)
  assert.equal(batches.skipped[0].uid, 'uid-1')
  assert.equal(batches.skipped[0].providerCode, 'raccoon')
  assert.match(batches.skipped[0].reason, /无法在目标环境解析/)
  // 非 uuid 历史 owner(dev-anonymous 类):无 email 信息时 identity=原值,给 maps 也翻译不出 ⇒ 跳过
  const anon = groupForImport([{ account: exported({ ownerUserId: 'dev-anonymous' }) }], { 'a@b.c': 'lid-9' })
  assert.equal(anon.length, 0)
  assert.equal(anon.skipped.length, 1)
})

test('㉕ groupForImport 保留停用态:__sync.enabled=false 必须回填原生 enabled=false', () => {
  const disabled = groupForImport([{ account: exported({ enabled: false }) }])
  assert.equal(disabled[0].accounts[0].enabled, false, '剥掉 __sync 后不得把停用态丢成默认启用')
  const enabled = groupForImport([{ account: normalizeSyncAccount(exported({ enabled: true })) }])
  assert.equal(enabled[0].accounts[0].enabled, true)
})

test('㉖ 生产权威平台:WorkBuddy 本地更新也只拉生产,绝不把本地旧票/坏票推回生产', () => {
  const base = { token: 'tok-W', refreshToken: 'ref-W', tokenExpiresAt: '2027-01-25T16:13:14.000Z' }
  const local = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW + DAY).toISOString(),
    core: { ...base, token: 'tok-LOCAL-BAD', refreshToken: 'ref-LOCAL-BAD' },
  })
  const prod = exported({
    uid: 'uid-wb',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW).toISOString(),
    core: base,
  })
  const plan = planPoolSync({
    local: [local],
    prod: [prod],
    prodAuthoritativeProviders: ['workbuddy'],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'prod-authoritative')
  assert.equal(plan.toPull[0].account.payload.__sync.core.token, 'tok-W')
})

test('㉗ 生产权威平台:本地独有的 WorkBuddy 行不允许推生产,记 blockedPush', () => {
  const localOnly = exported({
    uid: 'uid-local-only',
    providerCode: 'workbuddy',
    updatedAt: new Date(NOW).toISOString(),
  })
  const plan = planPoolSync({
    local: [localOnly],
    prod: [],
    prodAuthoritativeProviders: ['workbuddy'],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.blockedPush.length, 1)
  assert.equal(plan.blockedPush[0].reason, 'prod-authoritative-missing-in-prod')
})

test('㉘ broker 托管 MiniMax 行:本地更新也只拉生产,绝不把旧票推回生产', () => {
  const base = { token: 'tok-prod-new', refreshToken: 'rt-prod-new', tokenExpiresAt: '2026-12-31T06:15:52.000Z' }
  const local = exported({
    uid: 'uid-mmx',
    providerCode: 'minimax',
    updatedAt: new Date(NOW + DAY).toISOString(),
    core: { ...base, token: 'tok-local-old', refreshToken: 'rt-local-old' },
  })
  local.__sync = { ...(local.__sync ?? {}), brokerManaged: true }
  const prod = exported({
    uid: 'uid-mmx',
    providerCode: 'minimax',
    updatedAt: new Date(NOW).toISOString(),
    core: base,
  })
  prod.__sync = { ...(prod.__sync ?? {}), brokerManaged: true }
  const plan = planPoolSync({ local: [local], prod: [prod], nowMs: NOW })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.stats.toPull, 1)
  assert.equal(plan.toPull[0].reason, 'broker-managed-prod-authoritative')
  assert.equal(plan.toPull[0].account.payload.__sync.core.token, 'tok-prod-new')
})

test('㉙ broker 托管 MiniMax 行:本地独有不得推生产', () => {
  const localOnly = exported({ uid: 'uid-mmx-only', providerCode: 'minimax' })
  localOnly.__sync = { ...(localOnly.__sync ?? {}), brokerManaged: true }
  const plan = planPoolSync({ local: [localOnly], prod: [], nowMs: NOW })
  assert.equal(plan.stats.toPush, 0)
  assert.equal(plan.blockedPush[0].reason, 'broker-managed-missing-in-prod')
})

test('㉚ 生产删除墓碑 + 本地旧镜像凭据核心指纹一致 ⇒ 清理本地旧镜像,绝不推回生产', () => {
  const localOnly = exported({
    uid: 'uid-dead-1',
    providerCode: 'trae',
    core: { token: 'tok-dead', refreshToken: 'rt-dead', tokenExpiresAt: '' },
  })
  const tombstone = {
    providerCode: 'trae',
    uidHash: poolTombstoneUidHash('uid-dead-1'),
    credFingerprint: credentialCoreFingerprint(localOnly),
    deletedAt: new Date(NOW).toISOString(),
  }
  const plan = planPoolSync({ local: [localOnly], prod: [], prodTombstones: [tombstone], nowMs: NOW })
  assert.equal(plan.stats.toPush, 0, '有墓碑的同一枚死票不得按 missing-in-prod 推回复活')
  assert.equal(plan.stats.toDeleteLocal, 1)
  assert.equal(plan.stats.blockedPush, 0)
  assert.equal(plan.toDeleteLocal[0].reason, 'prod-tombstone')
  assert.equal(plan.toDeleteLocal[0].account.providerCode, 'trae')
  assert.equal(plan.toDeleteLocal[0].tombstone.credFingerprint, tombstone.credFingerprint)
})

test('㉛ 生产删除墓碑 + 本地已换新票(指纹不同)⇒ 绝不删本地,按补缺/权威规则正常处理', () => {
  const oldDead = exported({
    uid: 'uid-dead-2',
    providerCode: 'trae',
    core: { token: 'tok-dead', refreshToken: 'rt-dead', tokenExpiresAt: '' },
  })
  const localNew = exported({
    uid: 'uid-dead-2',
    providerCode: 'trae',
    core: { token: 'tok-FRESH', refreshToken: 'rt-FRESH', tokenExpiresAt: '' },
  })
  const tombstone = {
    providerCode: 'trae',
    uidHash: poolTombstoneUidHash('uid-dead-2'),
    credFingerprint: credentialCoreFingerprint(oldDead),
    deletedAt: new Date(NOW).toISOString(),
  }
  const plan = planPoolSync({ local: [localNew], prod: [], prodTombstones: [tombstone], nowMs: NOW })
  assert.equal(plan.stats.toDeleteLocal, 0, '本地新票与墓碑指纹不一致,不得删除')
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.toPush[0].reason, 'missing-in-prod')
  // WorkBuddy 生产权威平台同样不删本地新票,仍按 blockedPush 拦推
  const wbNew = exported({
    uid: 'uid-dead-2',
    providerCode: 'workbuddy',
    core: { token: 'tok-FRESH', refreshToken: 'rt-FRESH', tokenExpiresAt: '' },
  })
  const wbTomb = { ...tombstone, providerCode: 'workbuddy' }
  const wbPlan = planPoolSync({
    local: [wbNew],
    prod: [],
    prodTombstones: [wbTomb],
    prodAuthoritativeProviders: ['workbuddy'],
    nowMs: NOW,
  })
  assert.equal(wbPlan.stats.toDeleteLocal, 0)
  assert.equal(wbPlan.stats.toPush, 0)
  assert.equal(wbPlan.stats.blockedPush, 1)
})

test('㉜ 墓碑坏形态/平台不符/uid 摘要不符一律忽略,不产生误删', () => {
  const localOnly = exported({
    uid: 'uid-keep',
    providerCode: 'qoder',
    core: { token: 'tok-keep', refreshToken: 'rt-keep', tokenExpiresAt: '' },
  })
  const good = {
    providerCode: 'qoder',
    uidHash: poolTombstoneUidHash('uid-keep'),
    credFingerprint: credentialCoreFingerprint(localOnly),
    deletedAt: new Date(NOW).toISOString(),
  }
  const bad = [
    { ...good, uidHash: 'not-a-hash' },
    { ...good, credFingerprint: 'bad' },
    { ...good, deletedAt: 'not-a-date' },
    { ...good, providerCode: 'trae' },
    { ...good, uidHash: poolTombstoneUidHash('other-uid') },
    null,
    'garbage',
  ]
  const plan = planPoolSync({ local: [localOnly], prod: [], prodTombstones: bad, nowMs: NOW })
  assert.equal(plan.stats.toDeleteLocal, 0)
  assert.equal(plan.stats.toPush, 1)
  assert.equal(plan.toPush[0].reason, 'missing-in-prod')
})

test('㉝ WorkBuddy 生产权威平台 + 墓碑指纹一致 ⇒ 本地旧镜像清理(不再只是 blockedPush 长期滞留)', () => {
  const localOld = exported({
    uid: 'uid-wb-dead',
    providerCode: 'workbuddy',
    core: { token: 'tok-wb-dead', refreshToken: 'rt-wb-dead', tokenExpiresAt: '' },
  })
  const tombstone = {
    providerCode: 'workbuddy',
    uidHash: poolTombstoneUidHash('uid-wb-dead'),
    credFingerprint: credentialCoreFingerprint(localOld),
    deletedAt: new Date(NOW).toISOString(),
  }
  const plan = planPoolSync({
    local: [localOld],
    prod: [],
    prodTombstones: [tombstone],
    prodAuthoritativeProviders: ['workbuddy'],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toDeleteLocal, 1)
  assert.equal(plan.stats.blockedPush, 0)
  assert.equal(plan.stats.toPush, 0)
})

test('㉞ 本地删除墓碑对称:生产仍有同一枚死票 ⇒ 列入 toDeleteProd;生产已换新票则不删', () => {
  const prodOld = exported({
    uid: 'uid-local-tomb',
    providerCode: 'qoder',
    core: { token: 'tok-old', refreshToken: 'rt-old', tokenExpiresAt: '' },
  })
  const localTomb = {
    providerCode: 'qoder',
    uidHash: poolTombstoneUidHash('uid-local-tomb'),
    credFingerprint: credentialCoreFingerprint(prodOld),
    deletedAt: new Date(NOW).toISOString(),
  }
  const plan = planPoolSync({
    local: [],
    prod: [prodOld],
    localTombstones: [localTomb],
    nowMs: NOW,
  })
  assert.equal(plan.stats.toDeleteProd, 1)
  assert.equal(plan.stats.toPull, 0)
  const prodNew = exported({
    uid: 'uid-local-tomb',
    providerCode: 'qoder',
    core: { token: 'tok-NEW', refreshToken: 'rt-NEW', tokenExpiresAt: '' },
  })
  const planNew = planPoolSync({
    local: [],
    prod: [prodNew],
    localTombstones: [localTomb],
    nowMs: NOW,
  })
  assert.equal(planNew.stats.toDeleteProd, 0)
  assert.equal(planNew.stats.toPull, 1)
})

test('⑬ 防漂移:ESM 镜像的 provider 清单必须与 TS 唯一真相源逐项一致', () => {
  const src = readFileSync(
    path.join(ROOT, 'packages', 'types', 'src', 'relay-providers.ts'),
    'utf8',
  )
  const m = /export const RELAY_PROVIDERS = \[([\s\S]*?)\] as const/.exec(src)
  assert.ok(m, '未在 packages/types/src/relay-providers.ts 找到 RELAY_PROVIDERS 定义')
  const tsList = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
  assert.deepEqual(
    RELAY_PROVIDER_CODES,
    tsList,
    'scripts/lib/pool-providers.mjs 与 TS 源不一致:改平台清单必须两边同步',
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
