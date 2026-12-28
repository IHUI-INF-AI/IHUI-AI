// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import crypto from 'node:crypto'
import {
  loadLatestOfficialSessionPayload,
  saveOfficialSessionFromTarget,
  saveOfficialSessionPayload,
  type OfficialSessionPayload,
} from './official-session-vault.js'
import type { CdpSession } from './cdp-client.js'

/**
 * 吉林省人社公共服务平台服务端直连。
 * 官方前端请求体用 SM4-CBC 对每个字段加密、用 SM2 加密会话随机密钥并附带 MD5 签名；
 * 服务端按同一协议封装后，不依赖内置浏览器页面也能直接探活和滚动续期。
 */

export const HRSS_ORIGIN = 'https://ggfw.jlsi.jl.gov.cn'
export const HRSS_HOME_URL = 'https://ggfw.jlsi.jl.gov.cn/'
export const HRSS_PROBE_PATH = '/api/page/getH5Url.do'
export const HRSS_USER_INFO_PATH = '/api/user/getUserInfo.do'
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
    if (inner) return inner === '1' || inner === '200'
  }
  if (record.success === true) return true
  const code = String(record.code ?? '').trim()
  return code === '1' || code === '100000' || code === '200'
}

/**
 * 判断人社用户信息响应是否真的处于登录态。
 * getH5Url.do 只校验请求体和渠道票据,登录过期时仍可能返回“认证通过”,
 * 不能单独作为保活成功判据;必须同时确认用户信息接口返回了有效数据。
 */
export function isHrssUserInfoSuccess(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  const record = body as Record<string, unknown>
  if (String(record.serviceSuccess).toLowerCase() === 'false') return false
  const code = String(record.code ?? '').trim()
  if (code !== '1' && code !== '100000') return false
  const result = record.resultData
  if (!result || typeof result !== 'object') return false
  const data = (result as Record<string, unknown>).data
  return data !== null && data !== undefined && data !== ''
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

interface HrssEncryptedReply {
  response: Response
  text: string
  parsed: Record<string, unknown> | null
  setCookies: string[]
}

async function postHrssEncrypted(
  path: string,
  input: Record<string, unknown>,
  payload: Pick<OfficialSessionPayload, 'cookies'>,
  config: HrssCryptoConfig,
): Promise<HrssEncryptedReply> {
  const body = buildHrssEncryptedBody(input, config)
  const response = await fetch(`${HRSS_ORIGIN}${path}`, {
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
  return {
    response,
    text,
    parsed,
    setCookies: response.headers.getSetCookie?.() ?? [],
  }
}

/** 服务端直连探活：使用号池 Cookie 直接向官方发加密认证请求，并核对真实登录态 */
export async function probeHrssServerSession(
  payload: Pick<OfficialSessionPayload, 'cookies'>,
): Promise<HrssServerProbeResult> {
  if (!payload.cookies.length) {
    return { ok: false, status: 'error', code: 'no-cookies', message: '人社号池没有可用会话票据', setCookies: [] }
  }
  try {
    const config = await loadHrssCryptoConfig()
    const authReply = await postHrssEncrypted(
      HRSS_PROBE_PATH,
      {
        handleItemCode: '',
        handleItemName: '',
        channelId: '',
        contentId: '',
        path: 'personalServices',
        modelid: '',
        preAaz002: '',
      },
      payload,
      config,
    )
    const setCookies = [...authReply.setCookies]
    if (!authReply.parsed) {
      return {
        ok: false,
        status: 'error',
        code: `http-${authReply.response.status}`,
        message: `人社官方返回非 JSON 响应(${authReply.response.status})`,
        setCookies,
      }
    }
    const authResultData = (authReply.parsed.resultData ?? {}) as Record<string, unknown>
    const authCode = String(authResultData.code ?? authReply.parsed.code ?? '').trim()
    const authMessage = String(authResultData.message ?? authReply.parsed.msg ?? authReply.parsed.message ?? '').trim()
    if (!isHrssProbeSuccess(authReply.parsed)) {
      const decryptFailed = authReply.text.includes('数据解密失败')
      return {
        ok: false,
        status: decryptFailed ? 'error' : 'expired',
        code: authCode || `http-${authReply.response.status}`,
        message: authMessage || (decryptFailed ? '人社官方未能解密密文请求' : '人社会话已失效'),
        setCookies,
      }
    }

    // getH5Url.do 通过并不代表登录态有效：再调用一次需要登录态的用户信息接口确认。
    const userReply = await postHrssEncrypted(HRSS_USER_INFO_PATH, {}, payload, config)
    setCookies.push(...userReply.setCookies)
    if (!userReply.parsed) {
      return {
        ok: false,
        status: 'error',
        code: `http-${userReply.response.status}`,
        message: `人社用户信息接口返回非 JSON 响应(${userReply.response.status})`,
        setCookies,
      }
    }
    if (!isHrssUserInfoSuccess(userReply.parsed)) {
      const userCode = String(userReply.parsed.code ?? '').trim()
      const decryptFailed = userReply.text.includes('数据解密失败')
      return {
        ok: false,
        status: decryptFailed ? 'error' : 'expired',
        code: userCode || 'not-logged-in',
        message: decryptFailed ? '人社官方未能解密用户信息请求' : '人社登录态已失效，需要重新登录一次后才能恢复自动保活',
        setCookies,
      }
    }
    return {
      ok: true,
      status: 'ok',
      code: authCode || '1',
      message: authMessage || '认证通过',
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
  requestHost: string = HRSS_ORIGIN.replace(/^https?:\/\//, ''),
): OfficialSessionPayload {
  const cookies = payload.cookies.map((cookie) => ({ ...cookie }))
  const host = requestHost.replace(/^https?:\/\//, '').split('/')[0] || requestHost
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
    const domainAttr = (attributes.get('domain') || '').replace(/^\./, '').toLowerCase()
    const targetDomain = domainAttr || host.toLowerCase()
    let target = cookies.find(
      (cookie) =>
        cookie.name === name &&
        (cookie.domain || '').replace(/^\./, '').toLowerCase() === targetDomain,
    )
    if (!target && host.toLowerCase().includes('ggfw.jlsi.jl.gov.cn')) {
      target = cookies.find((cookie) => cookie.name === name && cookie.domain.includes('ggfw.jlsi.jl.gov.cn'))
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
        domain: targetDomain,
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
    if (!target.domain) target.domain = targetDomain
  }
  return { ...payload, cookies, lastRefreshedAt: new Date().toISOString() }
}

export interface HrssSsoRenewResult {
  renewed: boolean
  payload: OfficialSessionPayload
  detail: string
  setCookies: string[]
}

function hrssDomainAllows(host: string, cookieDomain: string): boolean {
  const domain = cookieDomain.replace(/^\./, '').toLowerCase()
  const target = host.toLowerCase()
  return target === domain || target.endsWith(`.${domain}`)
}

/**
 * 统一个人身份认证静默续签：持号池里的吉林省统一认证 Cookie 走官方
 * loginByJsb.do 跳转链，若统一认证仍有效会回调并换发新的业务票，自动写回号池；
 * 统一认证本身过期时官方会跳登录页，此时明确返回未续签，不伪装成功。
 */
export async function renewHrssSessionViaSso(
  payload: OfficialSessionPayload,
): Promise<HrssSsoRenewResult> {
  if (!payload.cookies.length) {
    return { renewed: false, payload, detail: '号池没有可用 Cookie', setCookies: [] }
  }
  const beforeToken = tokenCookieOf(payload)
  let current = payload
  const collected: string[] = []
  let url = `${HRSS_ORIGIN}/api/login/loginByJsb.do`
  let detail = '统一认证未返回业务票据'
  let renewedAtHop = 0
  try {
    for (let hop = 0; hop < 8; hop += 1) {
      const u = new URL(url)
      if (!/^(?:[a-z0-9-]+\.)*jl\.gov\.cn$/i.test(u.hostname)) {
        detail = '统一认证跳转到非官方域名，已中止'
        break
      }
      const cookieHeader = current.cookies
        .filter((cookie) => hrssDomainAllows(u.hostname, cookie.domain || ''))
        .map((cookie) => `${cookie.name}=${cookie.value}`)
        .join('; ')
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Cookie: cookieHeader,
          'User-Agent': HRSS_USER_AGENT,
          Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
          Referer: `${HRSS_ORIGIN}/`,
        },
        signal: AbortSignal.timeout(HRSS_REQUEST_TIMEOUT_MS),
      })
      const setCookies = response.headers.getSetCookie?.() ?? []
      if (setCookies.length) {
        collected.push(...setCookies)
        current = applyHrssSetCookies(current, setCookies, u.hostname)
      }
      const nowToken = tokenCookieOf(current)
      if (nowToken && nowToken !== beforeToken && !renewedAtHop) renewedAtHop = hop + 1
      const location = response.headers.get('location')
      if (location && response.status >= 300 && response.status < 400) {
        url = new URL(location, url).toString()
        continue
      }
      if (renewedAtHop) {
        return {
          renewed: true,
          payload: { ...current, lastSsoRenewAt: new Date().toISOString() },
          detail: `统一认证已静默换发新业务票（${renewedAtHop} 跳）`,
          setCookies: collected,
        }
      }
      if (response.status >= 200 && response.status < 300) {
        const body = await response.text().catch(() => '')
        detail = /登录|login|认证/i.test(body) && !nowToken ? '统一认证已过期，需要重新登录一次' : '统一认证未换发新业务票据'
      } else {
        detail = `统一认证返回 HTTP ${response.status}`
      }
      break
    }
    if (renewedAtHop) {
      return {
        renewed: true,
        payload: { ...current, lastSsoRenewAt: new Date().toISOString() },
        detail: `统一认证已静默换发新业务票（${renewedAtHop} 跳）`,
        setCookies: collected,
      }
    }
    return { renewed: false, payload: current, detail, setCookies: collected }
  } catch (error) {
    return {
      renewed: false,
      payload: current,
      detail: `静默续签网络异常：${(error as Error).message}`.slice(0, 180),
      setCookies: collected,
    }
  }
}

export interface HrssServerApiResult {
  ok: boolean
  status?: number
  code?: string
  message?: string
  body?: unknown
  setCookies: string[]
}

function decryptHrssSm4(cipherText: string, rvKey: string): unknown {
  try {
    const keyBytes = Buffer.from(rvKey.substring(0, 16), 'utf8')
    const decipher = crypto.createDecipheriv('sm4-cbc', keyBytes, keyBytes)
    const plain = Buffer.concat([
      decipher.update(Buffer.from(cipherText, 'base64')),
      decipher.final(),
    ]).toString('utf8')
    return JSON.parse(plain)
  } catch {
    return null
  }
}

/** 按官方 decryptOutputData 解密响应里加密的 data 字段；未加密或解密失败时保持原样 */
export function decryptHrssResponse(parsed: Record<string, unknown>): Record<string, unknown> {
  const resultData = parsed.resultData
  if (!resultData || typeof resultData !== 'object' || Array.isArray(resultData)) return parsed
  const record = resultData as Record<string, unknown>
  if (String(record.isEncrypt ?? '') !== '1') return parsed
  const rvKey = typeof record.rvKey === 'string' ? record.rvKey : ''
  if (!rvKey || typeof record.data !== 'string') return parsed
  const decoded = decryptHrssSm4(record.data, rvKey)
  if (decoded === null) return parsed
  return { ...parsed, resultData: { ...record, data: decoded } }
}

/** 服务端按官方国密协议调用任一人社站内接口，不依赖桌面端打开页面 */
export async function invokeHrssServerApi(
  payload: Pick<OfficialSessionPayload, 'cookies'>,
  path: string,
  input: Record<string, unknown>,
): Promise<HrssServerApiResult> {
  if (!/^\/(?:api|ggfwInterface)\/[A-Za-z0-9_./-]+$/.test(path)) {
    return { ok: false, code: 'invalid-path', message: '人社接口路径不合法', setCookies: [] }
  }
  try {
    const config = await loadHrssCryptoConfig()
    const reply = await postHrssEncrypted(path, input, payload, config)
    if (!reply.parsed) {
      return {
        ok: false,
        status: reply.response.status,
        code: `http-${reply.response.status}`,
        message: `人社官方返回非 JSON 响应(${reply.response.status})`,
        setCookies: reply.setCookies,
      }
    }
    const parsed = decryptHrssResponse(reply.parsed)
    const code = String(parsed.code ?? '').trim()
    const message = String(parsed.message ?? parsed.msg ?? '').trim() || undefined
    const success = (code === '1' || code === '100000') && String(parsed.serviceSuccess ?? '').toLowerCase() !== 'false'
    if (success && path === HRSS_USER_INFO_PATH && !isHrssUserInfoSuccess(parsed)) {
      return {
        ok: false,
        status: reply.response.status,
        code: code || 'not-logged-in',
        message: '人社登录态已失效，需要重新登录一次后才能恢复自动保活',
        body: parsed,
        setCookies: reply.setCookies,
      }
    }
    return {
      ok: success,
      status: reply.response.status,
      code: code || undefined,
      message: success ? message : message || '人社官方接口调用失败',
      body: parsed,
      setCookies: reply.setCookies,
    }
  } catch (error) {
    return {
      ok: false,
      code: 'network-error',
      message: (error as Error).message.slice(0, 200),
      setCookies: [],
    }
  }
}

function parseHrssUserInfoBody(res: HrssServerApiResult): any {
  const rd: any = (res.body as any)?.resultData
  let data = rd?.data
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {}
  }
  return data?.currentUser ?? data
}

/**
 * 用一组人社 Cookie 真实调用官方用户信息接口，解析出区分“个人 / 单位”的账号标签。
 * 吉林人社个人页和单位页顶部都可能写“经办人：李春川”，仅靠页面文字会把两个账号混入同一个号池文件，
 * 必须按官方 userType（UT01 个人 / UT02 等单位法人）写不同标签，保证个人与单位会话互不覆盖。
 */
export async function resolveHrssAccountLabelFromCookies(
  payload: Pick<OfficialSessionPayload, 'cookies'>,
): Promise<string | null> {
  try {
    const res = await invokeHrssServerApi(payload, '/api/user/getUserInfo.do', {})
    if (!res.ok) return null
    const currentUser = parseHrssUserInfoBody(res)
    if (!currentUser || typeof currentUser !== 'object') return null
    const userType = String((currentUser as any).userType ?? '').trim()
    const naturalName = String(
      (currentUser as any).naturalBo?.name ?? (currentUser as any).naturalBo?.aac003 ?? '',
    ).trim()
    const legalCompanyName = String((currentUser as any).legalBo?.legalName ?? '').trim()
    const legalRepresentativeName = String(
      (currentUser as any).legalBo?.legalRepresentativeName ??
        (currentUser as any).legalBo?.legalName ??
        '',
    ).trim()
    const unitName = String((currentUser as any).insureUnitBo?.aab004 ?? '').trim()
    const unitCode = String(
      (currentUser as any).insureUnitBo?.aab001 ??
        (currentUser as any).legalBo?.legalCode ??
        '',
    ).trim()
    if (userType === 'UT01' && naturalName) return `${naturalName}（个人）`
    // 企业法人账号必须优先用“企业名称”而不是法定代表人姓名做标签：
    // 同一法人名下多家公司都显示“李春川”，只用姓名会把多家公司写进同一号池文件互相覆盖。
    if (unitName || legalCompanyName) return `${unitName || legalCompanyName}（单位）`
    if (legalRepresentativeName || naturalName) {
      const fallback = legalRepresentativeName || naturalName
      return `${fallback}${unitCode ? `（单位-${unitCode}）` : '（单位）'}`
    }
    if (unitCode) return `${unitCode}（单位）`
    return null
  } catch {
    return null
  }
}

/**
 * 所有官方页面保存入口的唯一包装：人社先按当前浏览器真实账号解析个人/单位标签，
 * 再交给号池保存，避免自动入池、操作回读、任务执行等不同入口各自靠页面文字把
 * 个人和单位/法人写进同一个号池文件。
 */
export async function saveOfficialSessionFromTargetSmart(
  channel: Parameters<typeof saveOfficialSessionFromTarget>[0],
  session: CdpSession,
  info: { url?: string; title?: string; text?: string; accountLabel?: string } = {},
): Promise<Awaited<ReturnType<typeof saveOfficialSessionFromTarget>>> {
  let accountLabel = info.accountLabel
  if (!accountLabel && channel === 'hrss') {
    const cookies = await session.getAllCookies().catch(() => [])
    if (cookies.length > 0) {
      const resolved = await resolveHrssAccountLabelFromCookies({
        cookies: cookies as never,
      }).catch(() => null)
      if (resolved) accountLabel = resolved
    }
  }
  return saveOfficialSessionFromTarget(channel, session, { ...info, accountLabel })
}

function isHrssPoolCookieDomain(domain: string): boolean {
  const host = String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^\./, '')
  return (
    host === 'jlsi.jl.gov.cn' ||
    host.endsWith('.jlsi.jl.gov.cn') ||
    host === 'user.jl.gov.cn' ||
    host.endsWith('.user.jl.gov.cn')
  )
}

/** 号池快照里是否还带着可用的人社业务域/统一认证域票据 */
export function hasHrssSessionCookie(payload: OfficialSessionPayload | null | undefined): boolean {
  if (!payload || payload.channel !== 'hrss') return false
  return payload.cookies.some(
    (cookie) =>
      typeof cookie.name === 'string' &&
      cookie.name.trim().length > 0 &&
      isHrssPoolCookieDomain(cookie.domain),
  )
}

/** 人社号池是否有可接管登录态的会话（接口实时探测结果由保活轮次刷新） */
export async function hasHrssServerSession(): Promise<boolean> {
  const payload = await loadLatestOfficialSessionPayload('hrss').catch(() => null)
  return hasHrssSessionCookie(payload)
}

/** 读取号池最新人社会话调用接口，过期时先自动静默续签再重试，并把官方滚动票据写回号池 */
export async function invokeHrssServerApiFromVault(
  path: string,
  input: Record<string, unknown>,
): Promise<HrssServerApiResult | null> {
  const payload = await loadLatestOfficialSessionPayload('hrss').catch(() => null)
  if (!payload) return null
  let active = payload
  let result = await invokeHrssServerApi(active, path, input)
  const looksExpired =
    !result.ok &&
    (result.code === '508' || /未获取到用户信息|重新登录|登录态已失效/.test(result.message || ''))
  if (looksExpired) {
    const renewed = await renewHrssSessionViaSso(active)
    if (renewed.renewed) {
      active = renewed.payload
      result = await invokeHrssServerApi(active, path, input)
    }
  }
  if (result.setCookies.length > 0 || active !== payload) {
    const merged = applyHrssSetCookies(active, result.setCookies)
    merged.lastRefreshedAt = new Date().toISOString()
    await saveOfficialSessionPayload(merged).catch(() => null)
  }
  return result
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
