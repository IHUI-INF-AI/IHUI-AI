// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器端唯一 ID 生成出口。
 *
 * 现代环境优先 Web Crypto 的 randomUUID；不可用时退到 getRandomValues；
 * 两者都没有时，普通客户端 ID 回退时间戳+随机串，安全敏感调用用 createSecureClientId 直接抛错。
 */

function getWebCrypto(): Crypto | undefined {
  return typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : undefined
}

function randomHex(bytes: number): string | null {
  const cryptoApi = getWebCrypto()
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') return null
  const buf = new Uint8Array(bytes)
  cryptoApi.getRandomValues(buf)
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** 生成密码学安全 ID；Web Crypto 不可用时抛错（安全审计要求，严禁退到 Math.random）。 */
export function createSecureClientId(): string {
  const cryptoApi = getWebCrypto()
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  const hex = randomHex(16)
  if (hex) return `${Date.now().toString(36)}-${hex}`
  throw new Error('Web Crypto API 不可用,无法生成密码学安全 ID')
}

/**
 * 生成普通客户端 ID：优先安全随机；受限环境回退时间戳+随机串。
 * fallbackPrefix 只在需要时间戳兜底时拼到前面，randomUUID 可用时仍返回原生 UUID。
 */
export function createClientId(fallbackPrefix?: string): string {
  const cryptoApi = getWebCrypto()
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  const hex = randomHex(16)
  const base = hex
    ? `${Date.now().toString(36)}-${hex}`
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return fallbackPrefix ? `${fallbackPrefix}-${base}` : base
}

/** 生成固定前缀的客户端 ID（如 web-、hook-、pane-）。 */
export function createPrefixedClientId(prefix: string): string {
  return `${prefix}-${createClientId()}`
}

/**
 * 生成严格符合 RFC 4122 v4 形态的 UUID（后端 uuid 列/ zod `.uuid()` 可直接接收）。
 *
 * 与 createClientId 的区别：退化分支也保持 8-4-4-4-12 的 UUID 结构，不拼时间戳前缀。
 * 用于消息 ID 等要落 Postgres `uuid` 列、且客户端与库行需逐字对上的标识。
 */
export function createUuidV4(): string {
  const cryptoApi = getWebCrypto()
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  const bytes = new Uint8Array(16)
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
