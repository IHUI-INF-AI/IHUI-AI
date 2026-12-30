// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 更新钥匙“真签真验”二道确认的镜像测试：钉住 2026-12-30 实测的官方加密私钥误报形态——
// 旧判据把加密私钥的密文段当明文公钥读→误报 orphan；真签探针再用 conf 信任公钥验签才是充分证据。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign as cryptoSign } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { proveUpdaterKeyPairingBySign } from '../lib/updater-key-sign-proof.mjs'

const SPKI_PREFIX_LEN = 12 // 302a300506032b6570032100
const KEY_ID_HEX = '61799D76DD050EA4'

/** 造一对 Ed25519 钥匙：返回私钥、按 tauri.conf.json 形态(base64 包裹 .pub 文本)的公钥。 */
function makePair() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const pubRaw = publicKey.export({ format: 'der', type: 'spki' }).subarray(SPKI_PREFIX_LEN)
  const pubBlob = Buffer.concat([Buffer.from('ED', 'utf8'), Buffer.from(KEY_ID_HEX, 'hex'), pubRaw])
  const confPubkey = Buffer.from(
    `untrusted comment: minisign public key: A40E05DD769D7961\n${pubBlob.toString('base64')}\n`,
    'utf8',
  ).toString('base64')
  return { privateKey, confPubkey }
}

/** 伪造 tauri signer：把探针按 prehash(ED/Blake2b-512) 签出来，并写 Tauri 双层 base64 形态的 .sig。 */
function fakeSigner(privateKey) {
  return (probePath) => {
    const data = readFileSync(probePath)
    const sig = cryptoSign(null, createHash('blake2b512').update(data).digest(), privateKey)
    const blob = Buffer.concat([Buffer.from('ED', 'utf8'), Buffer.from(KEY_ID_HEX, 'hex'), sig])
    const sigText = `untrusted comment: signature from tauri secret key\n${blob.toString('base64')}\ntrusted comment: timestamp:1\tfile:probe.bin\n${Buffer.alloc(64).toString('base64')}\n`
    writeFileSync(`${probePath}.sig`, Buffer.from(sigText, 'utf8').toString('base64'))
    return { status: 0 }
  }
}

test('正例：私钥真签探针 → conf 信任公钥验签通过 ⇒ ok', () => {
  const { privateKey, confPubkey } = makePair()
  const r = proveUpdaterKeyPairingBySign({
    keyText: 'any-encrypted-key-text',
    password: 'pw',
    confPubkey,
    cwd: process.cwd(),
    runSigner: fakeSigner(privateKey),
  })
  assert.equal(r.ok, true, r.reason)
  assert.match(r.detail, /真签真验通过/)
  assert.match(r.detail, new RegExp(KEY_ID_HEX))
})

test('反例：拿另一把私钥签 → 验签不过 ⇒ ok:false（失败方向不放松）', () => {
  const { confPubkey } = makePair()
  const other = generateKeyPairSync('ed25519')
  const r = proveUpdaterKeyPairingBySign({
    keyText: 'other-key',
    password: 'pw',
    confPubkey,
    cwd: process.cwd(),
    runSigner: fakeSigner(other.privateKey),
  })
  assert.equal(r.ok, false)
  assert.match(r.reason, /真签真验失败/)
})

test('反例：签名器报错(密码不对/钥匙坏) ⇒ ok:false 且带 status', () => {
  const { confPubkey } = makePair()
  const r = proveUpdaterKeyPairingBySign({
    keyText: 'k',
    password: 'bad',
    confPubkey,
    cwd: process.cwd(),
    runSigner: () => ({ status: 1, stderr: 'wrong password' }),
  })
  assert.equal(r.ok, false)
  assert.match(r.reason, /status=1/)
  assert.match(r.reason, /wrong password/)
})

test('反例：签名器说成功却没产出 .sig ⇒ ok:false，不把空当绿', () => {
  const { confPubkey } = makePair()
  const r = proveUpdaterKeyPairingBySign({
    keyText: 'k',
    password: 'pw',
    confPubkey,
    cwd: process.cwd(),
    runSigner: () => ({ status: 0 }),
  })
  assert.equal(r.ok, false)
  assert.match(r.reason, /\.sig/)
})

test('未判定：缺私钥或缺配置公钥 ⇒ ok:false，不去拉起签名器', () => {
  let called = 0
  const r1 = proveUpdaterKeyPairingBySign({
    keyText: '',
    password: 'pw',
    confPubkey: 'x',
    cwd: process.cwd(),
    runSigner: () => {
      called += 1
      return { status: 0 }
    },
  })
  const r2 = proveUpdaterKeyPairingBySign({
    keyText: 'k',
    password: 'pw',
    confPubkey: '',
    cwd: process.cwd(),
    runSigner: () => {
      called += 1
      return { status: 0 }
    },
  })
  assert.equal(r1.ok, false)
  assert.equal(r2.ok, false)
  assert.equal(called, 0)
})