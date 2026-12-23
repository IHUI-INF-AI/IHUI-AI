// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​​‌‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​‌​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍‌‌‌‌​​​‍‍‌​‌‌​‌​​‍‍‌​‌‌​‌‌‌‍‍​‌‌‌​​‌​‍‍​‌​​​​‌​‍‍​‌​‌​​‌​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​‌‌‍​​‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import crypto from 'node:crypto'
import type { OfficialSessionPayload } from './official-session-vault.js'

/**
 * 吉林省人社公共服务平台服务端直连。
 * 官方前端请求体用 SM4-CBC 对每个字段加密、用 SM2 加密会话随机密钥并附带 MD5 签名；
 * 服务端按同一协议封装后，不依赖内置浏览器页面也能直接探活和滚动续期。
 */

export const HRSS_ORIGIN = 'https://ggfw.jlsi.jl.gov.cn'
export const HRSS_HOME_URL = 'https://ggfw.jlsi.jl.gov.cn/'
export const HRSS_PROBE_PATH = '/api/page/getH5Url.do'
export const HRSS_KEEPALIVE_SUCCESS_MESSAGE = '人社官方认证通过，已由服务端直连保活'

const HRSS_CONFIG_TTL_MS = 10 * 60 * 1000
const HRSS_REQUEST_TIMEOUT_MS = 20_000
const HRSS_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

// 官方 chunk-faceConfig 里的当前加密配置；运行时每次优先从官网现拉，失败才回落到这里。
const DEFAULT_HRSS_PUBLIC_KEY =
  'MIIBMzCB7AYHKoZIzj0CATCB4AIBATAsBgcqhkjOPQEBAiEA/////v////////////////////8AAAAA//////////8wRAQg/////v////////////////////8AAAAA//////////wEICjp+p6dn140TVqeS89lCafzl4n1FauPkt28vUFNlA6TBEEEMsSuLB8ZgRlfmQRGajnJlI/jC7/yZgvhcVpFiTNMdMe8Nzai9PZ3nFm9zuNraSFT0KmHfMYqR0AC3zLlITnwoAIhAP////7///////////////9yA99rIcYFK1O79Ak51UEjAgEBA0IABOx/pCFDzouv2nadJnRygHXrgeuRDfgIWNCWpq0mCTugUKSouvEyjs6Kjo3+Odm2Bo4FenRKgEOsFOb/X3YPY4k='
const DEFAULT_CHANNEL_CODE = 'jlrswt'
const DEFAULT_CHANNEL_TYPE = '1'
export const HRSS_FALLBACK_PUBLIC_KEY = DEFAULT_HRSS_PUBLIC_KEY

const SM2_P = 0xfffffffeffffffffffffffffffffffffffffffff00000000ffffffffffffffffn
const SM2_A = 0xfffffffeffffffffffffffffffffffffffffffff00000000fffffffffffffffcn
const SM2_B = 0x28e9fa9e9d9f5e344d5a9e4bcf6509a7f39789f515ab8f92ddbcbd414d940e93n
const SM2_N = 0xfffffffeffffffffffffffffffffffff7203df6b21c6052b53bbf40939d54123n
const SM2_GX = 0x32c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7n
const SM2_GY = 0xbc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0n

interface Sm2Point {
  x: bigint
  y: bigint
}

interface HrssCryptoConfig {
  publicKey: string
  channelCode: string
  channelType: string
}

export interface HrssServerProbeResult {
  ok: boolean
  status: 'ok' | 'expired' | 'error'
  code: string
  message: string
  setCookies: string[]
}

let configCache: { loadedAt: number; value: HrssCryptoConfig } | null = null

function mod(value: bigint): bigint {
  const result = value % SM2_P
  return result >= 0n ? result : result + SM2_P
}

function modInverse(value: bigint): bigint {
  let t = 0n
  let nextT = 1n
  let r = SM2_P
  let nextR = mod(value)
  while (nextR !== 0n) {
    const quotient = r / nextR
    ;[t, nextT] = [nextT, t - quotient * nextT]
    ;[r, nextR] = [nextR, r - quotient * nextR]
  }
  return t < 0n ? t + SM2_P : t
}

function pointAdd(left: Sm2Point | null, right: Sm2Point | null): Sm2Point | null {
  if (!left) return right
  if (!right) return left
  if (left.x === right.x && mod(left.y + right.y) === 0n) return null
  const lambda =
    left.x === right.x && left.y === right.y
      ? mod((3n * left.x * left.x + SM2_A) * modInverse(2n * left.y))
      : mod((right.y - left.y) * modInverse(right.x - left.x))
  const x = mod(lambda * lambda - left.x - right.x)
  return { x, y: mod(lambda * (left.x - x) - left.y) }
}

function scalarMultiply(scalar: bigint, point: Sm2Point): Sm2Point | null {
  let result: Sm2Point | null = null
  let current: Sm2Point | null = point
  let remaining = scalar
  while (remaining > 0n) {
    if (remaining & 1n) result = pointAdd(result, current)
    current = pointAdd(current, current)
    remaining >>= 1n
  }
  return result
}

function bigintToHex32(value: bigint): string {
  return value.toString(16).padStart(64, '0')
}

function sm3Digest(...parts: readonly Buffer[]): Buffer {
  const hash = crypto.createHash('sm3')
  for (const part of parts) hash.update(part)
  return hash.digest()
}

function sm2Kdf(sharedPoint: Buffer, length: number): Buffer {
  const blocks: Buffer[] = []
  let counter = 1
  while (Buffer.concat(blocks).length < length) {
    const counterBuffer = Buffer.alloc(4)
    counterBuffer.writeUInt32BE(counter++)
    blocks.push(sm3Digest(sharedPoint, counterBuffer))
  }
  return Buffer.concat(blocks).subarray(0, length)
}

/** 提取官方配置里的原始公钥点：DER 末 64 字节即 X||Y，并校验收在 SM2 曲线上 */
function publicPointFromDerBase64(publicKeyBase64: string): Sm2Point {
  const der = Buffer.from(publicKeyBase64, 'base64')
  if (der.length < 64) throw new Error('人社官方加密公钥长度不合法')
  const raw = der.subarray(der.length - 64)
  const point: Sm2Point = {
    x: BigInt(`0x${raw.subarray(0, 32).toString('hex')}`),
    y: BigInt(`0x${raw.subarray(32).toString('hex')}`),
  }
  if (mod(point.y * point.y - (point.x * point.x * point.x + SM2_A * point.x + SM2_B)) !== 0n) {
    throw new Error('人社官方加密公钥不在 SM2 曲线上')
  }
  return point
}

/**
 * 官方前端 sm2Encrypt 走 C1C2C3（04||X1||Y1||C2||C3），摘要顺序为 SM3(X2||明文||Y2)。
 * 与常见 C1C3C2 不同，这里必须保持官方顺序，否则服务端会返回“数据解密失败”。
 */
export function encryptHrssSm2(plaintext: string, publicKeyBase64: string): Buffer {
  const point = publicPointFromDerBase64(publicKeyBase64)
  const message = Buffer.from(plaintext, 'utf8')
  let ephemeralPoint: Sm2Point | null = null
  let sharedPoint: Sm2Point | null = null
  while (!ephemeralPoint || !sharedPoint || (sharedPoint.x === 0n && sharedPoint.y === 0n)) {
    const scalar = (BigInt(`0x${crypto.randomBytes(32).toString('hex')}`) % (SM2_N - 1n)) + 1n
    ephemeralPoint = scalarMultiply(scalar, { x: SM2_GX, y: SM2_GY })
    sharedPoint = scalarMultiply(scalar, point)
  }
  const x2 = Buffer.from(bigintToHex32(sharedPoint.x), 'hex')
  const y2 = Buffer.from(bigintToHex32(sharedPoint.y), 'hex')
  const mask = sm2Kdf(Buffer.concat([x2, y2]), message.length)
  const cipherText = Buffer.alloc(message.length)
  for (let index = 0; index < message.length; index++) {
    cipherText[index] = message.readUInt8(index) ^ mask.readUInt8(index)
  }
  const digest = sm3Digest(x2, message, y2)
  return Buffer.concat([
    Buffer.from([4]),
    Buffer.from(bigintToHex32(ephemeralPoint.x), 'hex'),
    Buffer.from(bigintToHex32(ephemeralPoint.y), 'hex'),
    cipherText,
    digest,
  ])
}

function randomKey(): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
  let key = ''
  for (let index = 0; index < 16; index++) key += chars[crypto.randomInt(chars.length)]
  return key
}

/** 与官方前端一致的 SM4-CBC/PKCS7：密钥与 IV 都是随机密钥前 16 位的 UTF-8 字节 */
function encryptHrssSm4(value: string, key: string): string {
  const keyBytes = Buffer.from(encodeURIComponent(key.substring(0, 16)), 'utf8')
  const cipher = crypto.createCipheriv('sm4-cbc', keyBytes, keyBytes)
  return Buffer.concat([cipher.update(Buffer.from(value, 'utf8')), cipher.final()]).toString(
    'base64',
  )
}

/** 复刻官方前端 mixParam：先签名，再逐字段 SM4 加密，附加密时间戳与 SM2 加密的随机密钥 */
export function buildHrssEncryptedBody(
  input: Record<string, unknown>,
  config: Pick<HrssCryptoConfig, 'publicKey' | 'channelCode'>,
): Record<string, string> {
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (value !== null && value !== undefined) clean[key] = value
  }
  const canonical = JSON.stringify(clean)
  const timestamp = Date.now()
  const signText = crypto
    .createHash('md5')
    .update(config.channelCode + timestamp + canonical)
    .digest('hex')
  const signed = { ...clean, signText, sign: canonical }
  const key = randomKey()
  const encrypted: Record<string, string> = {}
  for (const [field, value] of Object.entries(signed)) {
    const text = Array.isArray(value) ? (value.length > 0 ? JSON.stringify(value) : '') : String(value)
    encrypted[field] = encryptHrssSm4(text, key)
  }
  encrypted.signTime = encryptHrssSm4(String(timestamp), key)
  encrypted.ivKey = encryptHrssSm2(encodeURIComponent(key), config.publicKey).toString('base64')
  return encrypted
}

export function extractHrssCryptoConfig(
  scriptText: string,
): Pick<HrssCryptoConfig, 'publicKey' | 'channelCode' | 'channelType'> | null {
  const publicKeyMatch = scriptText.match(/cryptedConfig:\{[^}]*publicKey:"([^"]+)"/)
  if (!publicKeyMatch) return null
  const publicKey = (publicKeyMatch[1] ?? '').replace(/\\n|\s+/g, '')
  const terminalMatch = scriptText.match(
    /terminalConfig:\{channelCode:"([^"]+)",channelType:"([^"]+)"/,
  )
  return {
    publicKey,
    channelCode: terminalMatch?.[1] || DEFAULT_CHANNEL_CODE,
    channelType: terminalMatch?.[2] || DEFAULT_CHANNEL_TYPE,
  }
}

/** 运行时从官网现拉前端加密配置，官方换公钥后无需改代码；失败时回落到内置配置 */
export async function loadHrssCryptoConfig(): Promise<HrssCryptoConfig> {
  if (configCache && Date.now() - configCache.loadedAt < HRSS_CONFIG_TTL_MS) {
    return configCache.value
  }
  try {
    const homeResponse = await fetch(HRSS_HOME_URL, {
      headers: { 'User-Agent': HRSS_USER_AGENT },
      signal: AbortSignal.timeout(HRSS_REQUEST_TIMEOUT_MS),
    })
    if (!homeResponse.ok) throw new Error(`人社首页返回 ${homeResponse.status}`)
    const homeHtml = await homeResponse.text()
    const scriptPath =
      homeHtml.match(/\/js\/chunk-faceConfig\.[^"']+\.js/)?.[0] ||
      '/js/chunk-faceConfig.2a0b4918.js'
    const configResponse = await fetch(`${HRSS_ORIGIN}${scriptPath}`, {
      headers: { 'User-Agent': HRSS_USER_AGENT },
      signal: AbortSignal.timeout(HRSS_REQUEST_TIMEOUT_MS),
    })
    if (!configResponse.ok) throw new Error(`人社配置文件返回 ${configResponse.status}`)
    const parsed = extractHrssCryptoConfig(await configResponse.text())
    if (!parsed) throw new Error('人社配置文件缺少加密公钥')
    publicPointFromDerBase64(parsed.publicKey)
    configCache = { loadedAt: Date.now(), value: parsed }
    return parsed
  } catch {
    return configCache?.value ?? {
      publicKey: DEFAULT_HRSS_PUBLIC_KEY,
      channelCode: DEFAULT_CHANNEL_CODE,
      channelType: DEFAULT_CHANNEL_TYPE,
    }
  }
}

/** 判断人社探活响应是否成功(getH5Url.do 认证通过时 resultData.code=1,过期时为 0) */
export function isHrssProbeSuccess(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  const record = body as Record<string, unknown>
  if (String(record.serviceSuccess).toLowerCase() === 'false') return false
  const result = record.resultData
  if (result && typeof result === 'object') {
    const inner = String((result as Record<string, unknown>).code ?? '').trim()
    if (inner) return inner === '1'
  }
  if (record.success === true) return true
  const code = String(record.code ?? '').trim()
  return code === '1' || code === '100000'
}

function safeDecodeCookieValue(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function cookieHeaderOf(payload: Pick<OfficialSessionPayload, 'cookies'>): string {
  return payload.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join('; ')
}

function tokenCookieOf(payload: Pick<OfficialSessionPayload, 'cookies'>): string {
  const cookie = payload.cookies.find((item) => item.name.startsWith('TERMINAL-JTOKEN-'))
  return cookie ? safeDecodeCookieValue(cookie.value) : ''
}

/** 服务端直连探活：使用号池 Cookie 直接向官方 getH5Url.do 发加密认证请求 */
export async function probeHrssServerSession(
  payload: Pick<OfficialSessionPayload, 'cookies'>,
): Promise<HrssServerProbeResult> {
  if (!payload.cookies.length) {
    return { ok: false, status: 'error', code: 'no-cookies', message: '人社号池没有可用会话票据', setCookies: [] }
  }
  try {
    const config = await loadHrssCryptoConfig()
    const body = buildHrssEncryptedBody(
      {
        handleItemCode: '',
        handleItemName: '',
        channelId: '',
        contentId: '',
        path: 'personalServices',
        modelid: '',
        preAaz002: '',
      },
      config,
    )
    const response = await fetch(`${HRSS_ORIGIN}${HRSS_PROBE_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=UTF-8',
        channelCode: config.channelCode,
        channelType: config.channelType,
        'TERMINAL-JTOKEN': tokenCookieOf(payload),
        Cookie: cookieHeaderOf(payload),
        'User-Agent': HRSS_USER_AGENT,
        Origin: HRSS_ORIGIN,
        Referer: `${HRSS_ORIGIN}/`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(HRSS_REQUEST_TIMEOUT_MS),
    })
    const text = await response.text()
    let parsed: Record<string, unknown> | null = null
    try {
      parsed = JSON.parse(text) as Record<string, unknown>
    } catch {
      parsed = null
    }
    const setCookies = response.headers.getSetCookie?.() ?? []
    if (!parsed) {
      return {
        ok: false,
        status: 'error',
        code: `http-${response.status}`,
        message: `人社官方返回非 JSON 响应(${response.status})`,
        setCookies,
      }
    }
    const resultData = (parsed.resultData ?? {}) as Record<string, unknown>
    const code = String(resultData.code ?? parsed.code ?? '').trim()
    const message = String(resultData.message ?? parsed.msg ?? parsed.message ?? '').trim()
    if (isHrssProbeSuccess(parsed)) {
      return { ok: true, status: 'ok', code: code || '1', message: message || '认证通过', setCookies }
    }
    const decryptFailed = text.includes('数据解密失败')
    return {
      ok: false,
      status: decryptFailed ? 'error' : 'expired',
      code: code || `http-${response.status}`,
      message: message || (decryptFailed ? '人社官方未能解密密文请求' : '人社会话已失效'),
      setCookies,
    }
  } catch (error) {
    return {
      ok: false,
      status: 'error',
      code: 'network-error',
      message: (error as Error).message.slice(0, 200),
      setCookies: [],
    }
  }
}

/** 把官方响应里的 Set-Cookie 写回号池快照，保留 JSESSIONID 等滚动票据 */
export function applyHrssSetCookies(
  payload: OfficialSessionPayload,
  setCookies: readonly string[],
): OfficialSessionPayload {
  const cookies = payload.cookies.map((cookie) => ({ ...cookie }))
  for (const header of setCookies) {
    const parts = header.split(';').map((part) => part.trim())
    const pair = parts[0] || ''
    const eq = pair.indexOf('=')
    if (eq <= 0) continue
    const name = pair.slice(0, eq).trim()
    const value = pair.slice(eq + 1).trim()
    if (!name) continue
    const attributes = new Map<string, string>()
    for (const part of parts.slice(1)) {
      const attrEq = part.indexOf('=')
      attributes.set(
        (attrEq >= 0 ? part.slice(0, attrEq) : part).trim().toLowerCase(),
        attrEq >= 0 ? part.slice(attrEq + 1).trim() : '',
      )
    }
    const host = HRSS_ORIGIN.replace(/^https?:\/\//, '')
    let target = cookies.find((cookie) => cookie.name === name && cookie.domain.includes('ggfw.jlsi.jl.gov.cn'))
    if (!target) {
      target = cookies.find((cookie) => cookie.name === name)
    }
    const maxAge = attributes.get('max-age')
    const expiresRaw = attributes.get('expires')
    const expires = maxAge
      ? Date.now() + Number(maxAge) * 1000
      : expiresRaw
        ? Date.parse(expiresRaw)
        : target?.expires
    if (!target) {
      cookies.push({
        name,
        value,
        domain: 'ggfw.jlsi.jl.gov.cn',
        path: attributes.get('path') || '/',
        secure: true,
        httpOnly: true,
        sameSite: attributes.get('samesite') || 'Lax',
        expires: Number.isFinite(expires) ? expires : undefined,
        session: !maxAge && !expiresRaw,
      })
      continue
    }
    target.value = value
    if (attributes.has('path')) target.path = attributes.get('path') || target.path
    if (Number.isFinite(expires)) target.expires = expires
    if (maxAge || expiresRaw) target.session = false
    if (!target.domain) target.domain = host
  }
  return { ...payload, cookies, lastRefreshedAt: new Date().toISOString() }
}