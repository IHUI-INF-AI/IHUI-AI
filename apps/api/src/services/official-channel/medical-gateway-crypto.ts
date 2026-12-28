// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 吉林省医保公共服务网厅请求加密/签名工具。
 *
 * 官方前端不是明文 JSON 调刷新接口：请求体要用 SM4 加密并加 SM2 签名，
 * 响应也可能是 SM4 加密信封。这里按官方前端的同一套算法实现，只负责
 * 构造/解开医保刷新报文，不涉及任何用户密码或第三方凭据。
 */
import crypto from 'node:crypto'

const APP_ID = 'c2bc4c0e9c0b4a08836600c862fa2103'
const APP_SECRET = '3e95330948b143c2873eab6cd0d28584'
const CLIENT_SIGN_KEY_B64 = 'Rv0G4P8ouw4T9M3NKAjzwJSoxPQXkOd4aaaJZS6+vKM='
const VERSION = '1.0.0'

const P = BigInt('0xFFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF00000000FFFFFFFFFFFFFFFF')
const A = BigInt('0xFFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF00000000FFFFFFFFFFFFFFFC')
const B = BigInt('0x28E9FA9E9D9F5E344D5A9E4BCF6509A7F39789F515AB8F92DDBCBD414D940E93')
const N = BigInt('0xFFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFF7203DF6B21C6052B53BBF40939D54123')
const GX = BigInt('0x32C4AE2C1F1981195F9904466A39C9948FE30BBFF2660BE1715A4589334C74C7')
const GY = BigInt('0xBC3736A2F4F6779C59BDCEE36B692153D0A9877CC62A474002DF32E52139F0A0')
const SM2_USER_ID = Buffer.from('1234567812345678', 'utf8')

interface Point {
  x: bigint
  y: bigint
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function mod(value: bigint, modulus = P): bigint {
  const remainder = value % modulus
  return remainder >= 0n ? remainder : remainder + modulus
}

function modInv(value: bigint, modulus = P): bigint {
  let a = mod(value, modulus)
  let b = modulus
  let u = 1n
  let x = 0n
  while (a !== 0n) {
    const q = b / a
    const t = b - q * a
    b = a
    a = t
    const y = x - q * u
    x = u
    u = y
  }
  if (b !== 1n) throw new Error('SM2 模逆不存在')
  return mod(x, modulus)
}

function pointAdd(left: Point | null, right: Point | null): Point | null {
  if (!left) return right
  if (!right) return left
  if (left.x === right.x) {
    if (mod(left.y + right.y) === 0n) return null
    const lambda = mod((3n * left.x * left.x + A) * modInv(2n * left.y))
    const x3 = mod(lambda * lambda - 2n * left.x)
    const y3 = mod(lambda * (left.x - x3) - left.y)
    return { x: x3, y: y3 }
  }
  const lambda = mod((right.y - left.y) * modInv(right.x - left.x))
  const x3 = mod(lambda * lambda - left.x - right.x)
  const y3 = mod(lambda * (left.x - x3) - left.y)
  return { x: x3, y: y3 }
}

function scalarMul(scalar: bigint, point: Point): Point | null {
  let result: Point | null = null
  let addend: Point | null = point
  let k = scalar
  while (k > 0n) {
    if (k & 1n) result = pointAdd(result, addend)
    addend = pointAdd(addend, addend)
    k >>= 1n
  }
  return result
}

function hex32(value: bigint): string {
  return value.toString(16).padStart(64, '0')
}

function sm3(parts: readonly Buffer[]): Buffer {
  const hash = crypto.createHash('sm3')
  for (const part of parts) hash.update(part)
  return hash.digest()
}

function privateScalar(): bigint {
  const keyHex = Buffer.from(CLIENT_SIGN_KEY_B64, 'base64').toString('hex')
  const d = BigInt('0x' + keyHex)
  if (d <= 0n || d >= N) throw new Error('医保客户端签名密钥不合法')
  return d
}

function publicPointOf(d: bigint): Point {
  const point = scalarMul(d, { x: GX, y: GY })
  if (!point) throw new Error('医保客户端公钥推导失败')
  return point
}

function sm2MessageDigest(message: Buffer, publicPoint: Point): Buffer {
  const entl = Buffer.from([0x00, (SM2_USER_ID.length * 8) & 0xff])
  const za = sm3([
    entl,
    SM2_USER_ID,
    Buffer.from(hex32(A), 'hex'),
    Buffer.from(hex32(B), 'hex'),
    Buffer.from(hex32(GX), 'hex'),
    Buffer.from(hex32(GY), 'hex'),
    Buffer.from(hex32(publicPoint.x), 'hex'),
    Buffer.from(hex32(publicPoint.y), 'hex'),
  ])
  return sm3([za, message])
}

function sm2SignBase64(message: string): string {
  const d = privateScalar()
  const publicPoint = publicPointOf(d)
  const e = BigInt(
    '0x' + sm2MessageDigest(Buffer.from(message, 'utf8'), publicPoint).toString('hex'),
  )
  const inverse = modInv(1n + d, N)
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const randomHex = crypto.randomBytes(32).toString('hex')
    const k = (mod(BigInt('0x' + randomHex), N - 1n) + 1n) % N
    if (k === 0n) continue
    const point = scalarMul(k, { x: GX, y: GY })
    if (!point) continue
    const r = mod(e + point.x, N)
    if (r === 0n || r + k === N) continue
    const s = mod(inverse * mod(k - r * d, N), N)
    if (s === 0n) continue
    return Buffer.from(hex32(r) + hex32(s), 'hex').toString('base64')
  }
  throw new Error('SM2 签名失败')
}

/** 校验签名是否为官方前端同款 SM2 报文签名（单元测试锁兼容性用） */
export function verifyMedicalSm2SignatureBase64(message: string, signatureBase64: string): boolean {
  try {
    const raw = Buffer.from(signatureBase64, 'base64')
    if (raw.length !== 64) return false
    const r = BigInt('0x' + raw.subarray(0, 32).toString('hex'))
    const s = BigInt('0x' + raw.subarray(32, 64).toString('hex'))
    if (r <= 0n || r >= N || s <= 0n || s >= N) return false
    const publicPoint = publicPointOf(privateScalar())
    const e = BigInt(
      '0x' + sm2MessageDigest(Buffer.from(message, 'utf8'), publicPoint).toString('hex'),
    )
    const t = mod(r + s, N)
    if (t === 0n) return false
    const point = pointAdd(scalarMul(s, { x: GX, y: GY }), scalarMul(t, publicPoint))
    if (!point) return false
    return mod(e + point.x, N) === r
  } catch {
    return false
  }
}

function sm4EncryptNoPadding(data: Buffer, key: Buffer): Buffer {
  const cipher = crypto.createCipheriv('sm4-ecb', key, null)
  cipher.setAutoPadding(false)
  return Buffer.concat([cipher.update(data), cipher.final()])
}

function sm4DecryptNoPadding(data: Buffer, key: Buffer): Buffer {
  const decipher = crypto.createDecipheriv('sm4-ecb', key, null)
  decipher.setAutoPadding(false)
  return Buffer.concat([decipher.update(data), decipher.final()])
}

function encryptPadded(data: Buffer, key: Buffer): string {
  const padding = 16 - (data.length % 16)
  const padded = Buffer.concat([data, Buffer.alloc(padding, padding)])
  return sm4EncryptNoPadding(padded, key).toString('hex').toUpperCase()
}

function decryptPadded(cipherHex: string, key: Buffer): string {
  const decrypted = sm4DecryptNoPadding(Buffer.from(cipherHex, 'hex'), key)
  const padding = decrypted[decrypted.length - 1]
  if (!padding || padding > 16 || padding > decrypted.length) throw new Error('SM4 填充不合法')
  return decrypted.subarray(0, decrypted.length - padding).toString('utf8')
}

let cachedGatewayKey: Buffer | null = null

function medicalGatewayKey(): Buffer {
  if (cachedGatewayKey) return cachedGatewayKey
  const appIdKey = Buffer.from(APP_ID.slice(0, 16), 'utf8')
  const encryptedSecretHex = encryptPadded(Buffer.from(APP_SECRET, 'utf8'), appIdKey)
  cachedGatewayKey = Buffer.from(encryptedSecretHex.slice(0, 16).toUpperCase(), 'utf8')
  return cachedGatewayKey
}

function sortedSignObject(value: Record<string, unknown>): Record<string, unknown> {
  const sortedKeys = Object.keys(value).sort()
  const out: Record<string, unknown> = {}
  for (const key of sortedKeys) {
    const raw = value[key]
    const normalized = typeof raw === 'number' || typeof raw === 'boolean' ? String(raw) : raw
    if (normalized) out[key] = normalized
  }
  return out
}

function buildMedicalSignString(data: Record<string, unknown>, timestamp: number): string {
  const sortedData = sortedSignObject(data)
  return [
    `appCode=${APP_ID}`,
    `data=${JSON.stringify(sortedData)}`,
    'encType=SM4',
    'signType=SM2',
    `timestamp=${timestamp}`,
    `version=${VERSION}`,
    `key=${APP_SECRET}`,
  ].join('&')
}

/** 加密医保请求明文（返回官方信封要求的 SM4 大写十六进制串） */
export function encryptMedicalPayload(payload: Record<string, unknown>): string {
  return encryptPadded(Buffer.from(JSON.stringify(payload), 'utf8'), medicalGatewayKey())
}

/** 解密医保官方响应里的 SM4 密文（返回解析后的 JSON） */
export function decryptMedicalEncryptedPayload(cipherHex: string): unknown {
  return JSON.parse(decryptPadded(cipherHex, medicalGatewayKey()))
}

/** 构造医保官方网关加密信封；wrapInData 对应官方前端 post(url,{data}) 与直接 post(url,body) 两种形态 */
export function buildMedicalGatewayBody(
  payload: Record<string, unknown>,
  nowMs = Date.now(),
  options: { wrapInData?: boolean } = {},
): { body: string; timestamp: number; signString: string } {
  const timestamp = Math.ceil(nowMs / 1000)
  const encData = encryptMedicalPayload(payload)
  const signString = buildMedicalSignString(payload, timestamp)
  const signData = sm2SignBase64(signString)
  const envelope = {
    appCode: APP_ID,
    version: VERSION,
    timestamp,
    encType: 'SM4',
    signType: 'SM2',
    signData,
    encData,
  }
  return {
    body: JSON.stringify(options.wrapInData === false ? envelope : { data: envelope }),
    timestamp,
    signString,
  }
}

/**
 * 构造医保刷新请求体：官方刷新网关只接受裸 SM4+SM2 信封，不能再包一层 { data: ... }。
 * 实测(2026-12-23)：包外层 data 官方返回 code=-1「调用目标服务异常」，裸信封返回 code=0 并换发新票据。
 */
export function buildMedicalRefreshBody(
  refreshToken: string,
  nowMs = Date.now(),
  options: { wrapInData?: boolean } = {},
): { body: string; timestamp: number; signString: string } {
  return buildMedicalGatewayBody({ refreshToken }, nowMs, {
    wrapInData: options.wrapInData === true,
  })
}

/** 官方响应若为 SM4 信封，把 data 解出来后替换回原响应供统一提取票据（支持多层嵌套信封） */
export function unwrapMedicalRefreshResponse(body: unknown): unknown {
  let current = body
  for (let depth = 0; depth < 4; depth += 1) {
    const record = asRecord(current)
    if (!record) return current
    const nested = asRecord(record.data)
    const encrypted =
      nested && typeof nested.encData === 'string' && nested.encData
        ? nested
        : typeof record.encData === 'string' && record.encData
          ? record
          : null
    if (!encrypted) return current
    const decrypted = decryptMedicalEncryptedPayload(encrypted.encData as string)
    const decryptedRecord = asRecord(decrypted)
    current = decryptedRecord
      ? { ...record, ...decryptedRecord, data: decryptedRecord }
      : { ...record, data: decrypted }
  }
  return current
}
