// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * check-admin-password-frozen 的判据锁(2026-11-13 立,2026-12-22 改库口径为 verify)。
 *
 * 锁的是"机主明令此后不得再改 admin 密码"这条约束的唯一实现:
 * `scripts/check-admin-password-frozen.mjs` 的 `judge()` / `verifyDbHash()` / `selfTest()`。
 *
 * 2026-12-22 实测教训:旧口径对库内 argon2id 整串散列取 sha256,合法重置换盐后即误报
 * drift,锁一过期就没人再信它,本地 dev 也没有 --dev 档可查。现口径:明文两处比 sha12,
 * 库散列用权威明文 verify;并锁"换盐但同口令仍 ok"与"口令被改则 drift"。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

const SRC = new URL('../check-admin-password-frozen.mjs', import.meta.url).href
const { judge, verifyDbHash, selfTest } = await import(SRC)
const apiRequire = createRequire(new URL('../../apps/api/package.json', import.meta.url))
const { hash: argon2Hash, Algorithm } = apiRequire('@node-rs/argon2')

const sha12 = (s) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)

test('明文指纹一致 + 库散列 verify 通过 ⇒ ok', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({ lock, pwdFileValue: plain, serviceEnvValue: plain, dbHashVerified: true })
  assert.equal(r.state, 'ok')
  assert.deepEqual(r.drifted, [])
})

test('库散列 verify 失败 ⇒ 精确点名 db-hash(有人改了密码)', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({ lock, pwdFileValue: plain, serviceEnvValue: plain, dbHashVerified: false })
  assert.equal(r.state, 'drift')
  assert.deepEqual(r.drifted, ['db-hash'])
})

test('只有 env 陈旧 ⇒ 精确点名 service-env(2026-10 那次静默事故的形态)', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({ lock, pwdFileValue: plain, serviceEnvValue: 'stale-value', dbHashVerified: true })
  assert.equal(r.state, 'drift')
  assert.deepEqual(r.drifted, ['service-env'])
})

test('取不到输入 ⇒ unjudged,不记绿也不冒红', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({ lock, pwdFileValue: null, serviceEnvValue: plain, dbHashVerified: true })
  assert.equal(r.state, 'unjudged')
  assert.deepEqual(r.unjudged, ['file'])
  assert.deepEqual(r.drifted, [])
})

test('库散列验证结果取不到 ⇒ unjudged,不把"查不到"判成绿', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({ lock, pwdFileValue: plain, serviceEnvValue: plain, dbHashVerified: null })
  assert.equal(r.state, 'unjudged')
  assert.deepEqual(r.unjudged, ['db-hash'])
})

test('服务 env 取不到(null) ⇒ unjudged,不把"没有锁"误报成"锁被撬"', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({ lock, pwdFileValue: plain, serviceEnvValue: null, dbHashVerified: true })
  assert.equal(r.state, 'unjudged')
  assert.deepEqual(r.unjudged, ['service-env'])
  assert.deepEqual(r.drifted, [])
})

test('--dev 档跳过生产服务环境维度 ⇒ 本机没有生产服务也不拖成 unjudged', () => {
  const plain = 'test-only-fixture'
  const lock = { passwordSha256_12: sha12(plain) }
  const r = judge({
    lock,
    pwdFileValue: plain,
    serviceEnvValue: null,
    dbHashVerified: true,
    skipServiceEnv: true,
  })
  assert.equal(r.state, 'ok')
  assert.deepEqual(r.checks.map((c) => c.name), ['file', 'db-hash'])
})

test('argon2id 同一明文重新哈希(换盐)后 verify 仍通过;错误口令/篡改散列不通过', async () => {
  const plain = 'test-only-fixture-password'
  const opts = { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }
  const h1 = await argon2Hash(plain, opts)
  const h2 = await argon2Hash(plain, opts)
  assert.notEqual(h1, h2)
  assert.equal(await verifyDbHash(plain, h1), true)
  assert.equal(await verifyDbHash(plain, h2), true)
  assert.equal(await verifyDbHash('wrong-password', h1), false)
})

test('内置自检 6 场景全过', () => {
  assert.equal(selfTest(), true)
})