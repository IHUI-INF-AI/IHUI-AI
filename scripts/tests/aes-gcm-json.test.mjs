// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import test from 'node:test'
import assert from 'node:assert/strict'
import { createCipheriv, randomBytes } from 'node:crypto'

import {
  CREDENTIAL_ENCRYPTION_ALGORITHM,
  credentialEncryptionKey,
  decryptJsonLikePayload,
  decryptUtf8Payload,
  encryptJsonEnvelope,
  encryptJsonPayload,
} from '../lib/aes-gcm-json.mjs'

const key = credentialEncryptionKey('test-credential-key-0123456789abcdef')

test('加密信封可解密对象和 JSON 字符串', () => {
  const payload = encryptJsonPayload({ provider: 'zhipu', enabled: true }, key)
  assert.deepEqual(Object.keys(payload).sort(), ['ciphertext', 'iv', 'tag'])
  assert.match(payload.iv, /^[A-Za-z0-9+/]+={0,2}$/)

  const text = decryptUtf8Payload(payload, key)
  assert.deepEqual(JSON.parse(text), { provider: 'zhipu', enabled: true })

  const apiKeyPayload = JSON.parse(encryptJsonEnvelope('sk-test', key))
  assert.equal(decryptJsonLikePayload(apiKeyPayload, key), 'sk-test')
})

test('每次加密使用不同 IV，且密文不泄露明文', () => {
  const a = encryptJsonPayload('same-secret', key)
  const b = encryptJsonPayload('same-secret', key)
  assert.notEqual(a.iv, b.iv)
  assert.notEqual(a.ciphertext, b.ciphertext)
  assert.doesNotMatch(a.ciphertext, /same-secret/)
})

test('密钥长度和篡改认证标签按安全边界报错', () => {
  assert.throws(() => credentialEncryptionKey('short'), /必须至少 32 字符/)
  assert.throws(() => credentialEncryptionKey(null), /未提供或为空/)

  const payload = encryptJsonPayload('tamper-me', key)
  payload.tag = Buffer.from('bad-tag').toString('base64')
  assert.throws(() => decryptUtf8Payload(payload, key))
})

test('非 JSON 裸文本解密时保留原文', () => {
  const iv = randomBytes(12)
  const cipher = createCipheriv(CREDENTIAL_ENCRYPTION_ALGORITHM, key, iv)
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from('plain-without-json-quotes', 'utf8')),
    cipher.final(),
  ])
  const payload = {
    iv: iv.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  }
  assert.equal(decryptJsonLikePayload(payload, key), 'plain-without-json-quotes')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
