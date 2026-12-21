// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

/**
 * 与 apps/api/src/utils/crypto.ts 兼容的 AES-256-GCM 凭据信封。
 * 落库形态：JSON.stringify({ iv, ciphertext, tag })，三段均为 base64。
 */
export const CREDENTIAL_ENCRYPTION_ALGORITHM = 'aes-256-gcm'
export const CREDENTIAL_ENCRYPTION_KEY_LENGTH = 32

/** 把配置中的密钥规范化为 AES-256 需要的 32 字节；超长时沿用历史截断口径。 */
export function credentialEncryptionKey(secret, label = 'CREDENTIALS_ENCRYPTION_KEY') {
  if (typeof secret !== 'string' || secret.length === 0) {
    throw new Error(`${label} 未提供或为空`)
  }
  if (secret.length < CREDENTIAL_ENCRYPTION_KEY_LENGTH) {
    throw new Error(
      `${label} 必须至少 ${CREDENTIAL_ENCRYPTION_KEY_LENGTH} 字符(实际 ${secret.length})`,
    )
  }
  return Buffer.from(secret.slice(0, CREDENTIAL_ENCRYPTION_KEY_LENGTH), 'utf8')
}

/** 加密可 JSON 序列化的值，返回 base64 信封字段。 */
export function encryptJsonPayload(data, key) {
  const iv = randomBytes(12)
  const cipher = createCipheriv(CREDENTIAL_ENCRYPTION_ALGORITHM, key, iv)
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8')
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  return {
    iv: iv.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  }
}

/** 加密并直接序列化为数据库使用的 JSON 字符串。 */
export function encryptJsonEnvelope(data, key) {
  return JSON.stringify(encryptJsonPayload(data, key))
}

/** 解密信封并返回 UTF-8 明文；认证标签错误或密文损坏时由 Node crypto 抛错。 */
export function decryptUtf8Payload(payload, key) {
  const iv = Buffer.from(payload.iv, 'base64')
  const ciphertext = Buffer.from(payload.ciphertext, 'base64')
  const tag = Buffer.from(payload.tag, 'base64')
  const decipher = createDecipheriv(CREDENTIAL_ENCRYPTION_ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}

/**
 * 解密后按 JSON 解析；历史重加密脚本也需要兼容未加 JSON 引号的裸文本，
 * 因此 JSON 解析失败时返回原始字符串，而不是把旧明文误判成密文损坏。
 */
export function decryptJsonLikePayload(payload, key) {
  const text = decryptUtf8Payload(payload, key)
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 基于凭据密钥构造 seed 脚本使用的加密三件套。 */
export function makeCredentialCrypto(credentialsKey) {
  const getEncKey = () => credentialEncryptionKey(credentialsKey)
  return {
    getEncKey,
    encryptJSON: (data) => encryptJsonPayload(data, getEncKey()),
    encryptApiKey: (plainKey) => encryptJsonEnvelope(plainKey, getEncKey()),
  }
}
