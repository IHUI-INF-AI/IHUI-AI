import { decryptJSON, type EncryptedPayload } from './crypto.js'

/** 解密中继渠道的加密 API Key，统一返回字符串。 */
export function decryptApiKey(apiKeyEnc: string): string {
  const payload = JSON.parse(apiKeyEnc) as EncryptedPayload
  const plain = decryptJSON(payload)
  return typeof plain === 'string' ? plain : String(plain)
}
