// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 加密 ZIP 的纯前端读取/解密（2026-12-28）。
 *
 * 为什么不直接交给 JSZip：JSZip 不支持传统 ZipCrypto 与 WinZip AES 解密。
 * 这里只解析 ZIP 中央目录（支持 ZIP64 头尺寸/偏移）并按需解密单个条目，
 * 把结果交给 ArchivePreview 的统一预览/解压链路；密码只在本次会话内存中使用，
 * 不写 localStorage、不发网络请求、不进日志。
 */

export type ZipEncryptionKind = 'none' | 'zipcrypto' | 'aes' | 'unsupported'

export interface ZipDirectoryEntry {
  /** 中央目录记录的文件名（未归一化） */
  readonly name: string
  readonly flags: number
  readonly method: number
  /** 实际压缩方法（WinZip AES 的 method 字段为 99，真实方法在 0x9901 额外字段） */
  readonly actualMethod: number
  readonly crc32: number
  readonly compressedSize: number
  readonly uncompressedSize: number
  readonly localHeaderOffset: number
  readonly dataOffset: number
  readonly modTime: number
  readonly externalAttributes: number
  readonly dir: boolean
  readonly encrypted: boolean
  readonly encryption: ZipEncryptionKind
  readonly aesVersion?: number
  readonly aesStrength?: number
}

/** 密码缺失或错误时抛出的专用错误，UI 可据此给出明确提示。 */
export class ZipPasswordError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ZipPasswordError'
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

function crc32Update(crc: number, byte: number): number {
  return ((crc >>> 8) ^ (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0)) >>> 0
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) crc = crc32Update(crc, bytes[i] ?? 0)
  return (crc ^ 0xffffffff) >>> 0
}

function u16le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  )
}

function u64le(bytes: Uint8Array, offset: number): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8)
  const value = view.getBigUint64(0, true)
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('ZIP 偏移超出安全范围')
  return Number(value)
}

const utf8Fatal = new TextDecoder('utf-8', { fatal: true })
const latin1Decoder = new TextDecoder('latin1')

function decodeName(bytes: Uint8Array, utf8Flag: boolean): string {
  if (utf8Flag) {
    try {
      return utf8Fatal.decode(bytes)
    } catch {
      // 标记了 UTF-8 但内容不合法，继续回落，避免整个压缩包打不开
    }
  }
  try {
    return utf8Fatal.decode(bytes)
  } catch {
    return latin1Decoder.decode(bytes)
  }
}

function findEocd(bytes: Uint8Array): number {
  const min = Math.max(0, bytes.length - 65557)
  for (let i = bytes.length - 22; i >= min; i -= 1) {
    if (u32le(bytes, i) === 0x06054b50 && i + 22 + u16le(bytes, i + 20) <= bytes.length) {
      return i
    }
  }
  throw new Error('不是有效的 ZIP 归档（缺少中央目录结束记录）')
}

interface ZipExtraInfo {
  zip64Uncompressed?: number
  zip64Compressed?: number
  zip64LocalOffset?: number
  aesVersion?: number
  aesStrength?: number
  aesActualMethod?: number
}

function parseExtra(extra: Uint8Array, needZip64: readonly boolean[]): ZipExtraInfo {
  const info: ZipExtraInfo = {}
  let pos = 0
  let zip64Values: number[] = []
  while (pos + 4 <= extra.length) {
    const id = u16le(extra, pos)
    const size = u16le(extra, pos + 2)
    const start = pos + 4
    const end = start + size
    if (end > extra.length) break
    if (id === 0x0001) {
      const values: number[] = []
      let p = start
      while (p + 8 <= end) {
        values.push(u64le(extra, p))
        p += 8
      }
      zip64Values = values
    } else if (id === 0x9901 && size >= 7) {
      const vendor = String.fromCharCode(
        extra[start + 2] ?? 0,
        extra[start + 3] ?? 0,
        extra[start + 4] ?? 0,
        extra[start + 5] ?? 0,
      )
      // 0x9901 布局：版本(2) + 厂商 ID(2 "AE") + 强度(1) + 实际压缩方法(2)
      const vendorVersion = u16le(extra, start)
      const vendorId = vendor.slice(0, 2)
      const strength = extra[start + 4] ?? 0
      const actualMethod = u16le(extra, start + 5)
      if (vendorId === 'AE' && (vendorVersion === 1 || vendorVersion === 2)) {
        info.aesVersion = vendorVersion
        info.aesStrength = strength
        info.aesActualMethod = actualMethod
      }
    }
    pos = end
  }
  if (zip64Values.length > 0) {
    let cursor = 0
    if (needZip64[0]) info.zip64Uncompressed = zip64Values[cursor++]
    if (needZip64[1]) info.zip64Compressed = zip64Values[cursor++]
    if (needZip64[2]) info.zip64LocalOffset = zip64Values[cursor++]
  }
  return info
}

/**
 * 解析 ZIP 中央目录并定位每个条目的本地数据起点。
 * 不触碰条目内容，加密条目也能安全列出目录。
 */
export function parseZipDirectory(bytes: Uint8Array): ZipDirectoryEntry[] {
  if (bytes.length < 22) throw new Error('不是有效的 ZIP 归档（文件过短）')
  const eocd = findEocd(bytes)
  let totalEntries = u16le(bytes, eocd + 10)
  let cdSize = u32le(bytes, eocd + 12)
  let cdOffset = u32le(bytes, eocd + 16)
  const needsZip64 = totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff
  if (needsZip64 && eocd >= 20 && u32le(bytes, eocd - 20) === 0x07064b50) {
    const z64Offset = u64le(bytes, eocd - 12)
    if (z64Offset + 56 <= bytes.length && u32le(bytes, z64Offset) === 0x06064b50) {
      totalEntries = u64le(bytes, z64Offset + 32)
      cdSize = u64le(bytes, z64Offset + 40)
      cdOffset = u64le(bytes, z64Offset + 48)
    }
  }
  if (cdOffset + cdSize > bytes.length) throw new Error('ZIP 中央目录位置越界')
  const entries: ZipDirectoryEntry[] = []
  let pos = cdOffset
  const cdEnd = cdOffset + cdSize
  for (let index = 0; index < totalEntries && pos + 46 <= cdEnd; index += 1) {
    if (u32le(bytes, pos) !== 0x02014b50) throw new Error('ZIP 中央目录记录损坏')
    const flags = u16le(bytes, pos + 8)
    const method = u16le(bytes, pos + 10)
    const modTime = u16le(bytes, pos + 12)
    const rawCrc = u32le(bytes, pos + 16)
    const rawCompressed = u32le(bytes, pos + 20)
    const rawUncompressed = u32le(bytes, pos + 24)
    const nameLen = u16le(bytes, pos + 28)
    const extraLen = u16le(bytes, pos + 30)
    const commentLen = u16le(bytes, pos + 32)
    const externalAttributes = u32le(bytes, pos + 38)
    const rawLocalOffset = u32le(bytes, pos + 42)
    const next = pos + 46 + nameLen + extraLen + commentLen
    if (next > bytes.length) throw new Error('ZIP 中央目录条目被截断')
    const nameBytes = bytes.subarray(pos + 46, pos + 46 + nameLen)
    const extraBytes = bytes.subarray(pos + 46 + nameLen, pos + 46 + nameLen + extraLen)
    const name = decodeName(nameBytes, (flags & 0x0800) !== 0)
    const needZip64 = [
      rawUncompressed === 0xffffffff,
      rawCompressed === 0xffffffff,
      rawLocalOffset === 0xffffffff,
    ] as const
    const extra = parseExtra(extraBytes, needZip64)
    const compressedSize = extra.zip64Compressed ?? rawCompressed
    const uncompressedSize = extra.zip64Uncompressed ?? rawUncompressed
    const localHeaderOffset = extra.zip64LocalOffset ?? rawLocalOffset
    const aes = method === 99 && extra.aesVersion !== undefined
    const encrypted = (flags & 0x0001) !== 0
    let encryption: ZipEncryptionKind = 'none'
    if (encrypted) {
      if (aes) encryption = 'aes'
      else if ((flags & 0x0040) !== 0) encryption = 'unsupported'
      else encryption = 'zipcrypto'
    }
    let dataOffset = -1
    if (localHeaderOffset + 30 <= bytes.length && u32le(bytes, localHeaderOffset) === 0x04034b50) {
      const localNameLen = u16le(bytes, localHeaderOffset + 26)
      const localExtraLen = u16le(bytes, localHeaderOffset + 28)
      dataOffset = localHeaderOffset + 30 + localNameLen + localExtraLen
    }
    const dir =
      name.endsWith('/') ||
      name.endsWith('\\') ||
      (uncompressedSize === 0 && (externalAttributes & 0x10) !== 0)
    const actualMethod = aes ? (extra.aesActualMethod ?? method) : method
    entries.push({
      name,
      flags,
      method,
      actualMethod,
      crc32: rawCrc,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      dataOffset,
      modTime,
      externalAttributes,
      dir,
      encrypted,
      encryption,
      aesVersion: extra.aesVersion,
      aesStrength: extra.aesStrength,
    })
    pos = next
  }
  return entries
}

/** 判断 ZIP 中是否存在加密条目；解析失败返回 false，让原解析器继续报更准确的错误。 */
export function hasEncryptedZipEntries(bytes: Uint8Array): boolean {
  try {
    return parseZipDirectory(bytes).some((entry) => entry.encrypted)
  } catch {
    return false
  }
}

/* ------------------------------------------------------------------ */
/* ZipCrypto（PKWARE 传统加密，APPNOTE 6.0）                            */
/* ------------------------------------------------------------------ */

class ZipCryptoState {
  private k0 = 0x12345678
  private k1 = 0x23456789
  private k2 = 0x34567890

  constructor(password: Uint8Array) {
    for (const b of password) this.update(b)
  }

  private update(byte: number): void {
    this.k0 = crc32Update(this.k0, byte)
    this.k1 = (Math.imul((this.k1 + (this.k0 & 0xff)) >>> 0, 134775813) + 1) >>> 0
    this.k2 = crc32Update(this.k2, (this.k1 >>> 24) & 0xff)
  }

  private keyByte(): number {
    const t = (this.k2 | 2) & 0xffff
    return (Math.imul(t, t ^ 1) >>> 8) & 0xff
  }

  decrypt(data: Uint8Array): Uint8Array {
    const out = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i += 1) {
      const plain = (data[i] ?? 0) ^ this.keyByte()
      this.update(plain)
      out[i] = plain
    }
    return out
  }
}

/* ------------------------------------------------------------------ */
/* 纯 JS AES 单块加密（WinZip AES 用 128 位小端计数器 CTR）              */
/* ------------------------------------------------------------------ */

const SBOX = new Uint8Array([
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
  0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
  0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
  0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
  0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
  0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
  0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
  0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
  0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
  0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
  0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
  0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
  0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
  0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
])

const RCON = [0x00, 0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36]

interface AesSchedule {
  readonly roundKeys: Uint8Array
  readonly rounds: number
}

function expandAesKey(key: Uint8Array): AesSchedule {
  const nk = key.length / 4
  const rounds = nk + 6
  const roundKeys = new Uint8Array(16 * (rounds + 1))
  roundKeys.set(key)
  let generated = key.length
  let rconIndex = 1
  const temp = new Uint8Array(4)
  while (generated < roundKeys.length) {
    temp[0] = roundKeys[generated - 4] ?? 0
    temp[1] = roundKeys[generated - 3] ?? 0
    temp[2] = roundKeys[generated - 2] ?? 0
    temp[3] = roundKeys[generated - 1] ?? 0
    if (generated % key.length === 0) {
      const first = temp[0] ?? 0
      temp[0] = (SBOX[temp[1] ?? 0] ?? 0) ^ (RCON[rconIndex++] ?? 0)
      temp[1] = SBOX[temp[2] ?? 0] ?? 0
      temp[2] = SBOX[temp[3] ?? 0] ?? 0
      temp[3] = SBOX[first] ?? 0
    } else if (nk > 6 && generated % key.length === 16) {
      for (let i = 0; i < 4; i += 1) temp[i] = SBOX[temp[i] ?? 0] ?? 0
    }
    for (let i = 0; i < 4; i += 1) {
      roundKeys[generated + i] = (roundKeys[generated - key.length + i] ?? 0) ^ (temp[i] ?? 0)
    }
    generated += 4
  }
  return { roundKeys, rounds }
}

function xtime(value: number): number {
  return ((value << 1) ^ (value & 0x80 ? 0x1b : 0)) & 0xff
}

function aesEncryptBlock(block: Uint8Array, schedule: AesSchedule): Uint8Array {
  const state = new Uint8Array(16)
  state.set(block.subarray(0, 16))
  const rk = schedule.roundKeys
  for (let i = 0; i < 16; i += 1) state[i] = (state[i] ?? 0) ^ (rk[i] ?? 0)
  for (let round = 1; round <= schedule.rounds; round += 1) {
    for (let i = 0; i < 16; i += 1) state[i] = SBOX[state[i] ?? 0] ?? 0
    // ShiftRows（列主序）
    const t1 = state[1] ?? 0
    state[1] = state[5] ?? 0
    state[5] = state[9] ?? 0
    state[9] = state[13] ?? 0
    state[13] = t1
    const t2 = state[2] ?? 0
    const t6 = state[6] ?? 0
    state[2] = state[10] ?? 0
    state[6] = state[14] ?? 0
    state[10] = t2
    state[14] = t6
    const t15 = state[15] ?? 0
    state[15] = state[11] ?? 0
    state[11] = state[7] ?? 0
    state[7] = state[3] ?? 0
    state[3] = t15
    if (round !== schedule.rounds) {
      for (let c = 0; c < 4; c += 1) {
        const base = c * 4
        const a0 = state[base] ?? 0
        const a1 = state[base + 1] ?? 0
        const a2 = state[base + 2] ?? 0
        const a3 = state[base + 3] ?? 0
        state[base] = xtime(a0) ^ xtime(a1) ^ a1 ^ a2 ^ a3
        state[base + 1] = a0 ^ xtime(a1) ^ xtime(a2) ^ a2 ^ a3
        state[base + 2] = a0 ^ a1 ^ xtime(a2) ^ xtime(a3) ^ a3
        state[base + 3] = xtime(a0) ^ a0 ^ a1 ^ a2 ^ xtime(a3)
      }
    }
    const offset = round * 16
    for (let i = 0; i < 16; i += 1) {
      state[i] = (state[i] ?? 0) ^ (rk[offset + i] ?? 0)
    }
  }
  return state
}

function aesCtrLittleEndianDecrypt(cipher: Uint8Array, key: Uint8Array): Uint8Array {
  const schedule = expandAesKey(key)
  // WinZip AES 的 CTR 计数器从 1 开始（PyCryptodome Counter.new 默认 initial_value=1），
  // 128 位小端递增：每块只递增最低字节并向前进位。
  const counter = new Uint8Array(16)
  counter[0] = 1
  const out = new Uint8Array(cipher.length)
  for (let offset = 0; offset < cipher.length; offset += 16) {
    const stream = aesEncryptBlock(counter, schedule)
    const chunk = Math.min(16, cipher.length - offset)
    for (let i = 0; i < chunk; i += 1) {
      out[offset + i] = (cipher[offset + i] ?? 0) ^ (stream[i] ?? 0)
    }
    for (let i = 0; i < 16; i += 1) {
      counter[i] = ((counter[i] ?? 0) + 1) & 0xff
      if (counter[i] !== 0) break
    }
  }
  return out
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const copy = data.slice()
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function passwordBytes(password: string): Uint8Array {
  return new TextEncoder().encode(password)
}

async function decryptZipCryptoEntry(
  bytes: Uint8Array,
  entry: ZipDirectoryEntry,
  password: Uint8Array,
): Promise<Uint8Array> {
  const payload = bytes.subarray(entry.dataOffset, entry.dataOffset + entry.compressedSize)
  if (entry.dataOffset < 0 || payload.length < 12) throw new Error('加密条目数据损坏')
  const state = new ZipCryptoState(password)
  const header = state.decrypt(payload.subarray(0, 12))
  const checkByte = (entry.flags & 0x0008) !== 0 ? (entry.modTime >>> 8) & 0xff : entry.crc32 >>> 24
  if ((header[11] ?? 0) !== checkByte) throw new ZipPasswordError('压缩包密码错误，请重新输入')
  const compressed = state.decrypt(payload.subarray(12))
  let content: Uint8Array
  if (entry.actualMethod === 0) content = compressed
  else if (entry.actualMethod === 8) content = await inflateRaw(compressed)
  else throw new Error(`不支持的 ZipCrypto 压缩算法 #${entry.actualMethod}`)
  if (entry.crc32 !== 0 && crc32(content) !== entry.crc32) {
    throw new ZipPasswordError('压缩包密码错误或条目数据已损坏')
  }
  return content
}

async function decryptAesEntry(
  entry: ZipDirectoryEntry,
  bytes: Uint8Array,
  password: string,
): Promise<Uint8Array> {
  const strength = entry.aesStrength ?? 0
  const keyLength = strength === 1 ? 16 : strength === 2 ? 24 : strength === 3 ? 32 : 0
  const saltLength = strength === 1 ? 8 : strength === 2 ? 12 : strength === 3 ? 16 : 0
  if (keyLength === 0 || saltLength === 0) throw new Error('不支持的 WinZip AES 密钥强度')
  const payload = bytes.subarray(entry.dataOffset, entry.dataOffset + entry.compressedSize)
  if (entry.dataOffset < 0 || payload.length < saltLength + 12)
    throw new Error('AES 条目数据被截断')
  const salt = payload.subarray(0, saltLength)
  const verifier = payload.subarray(saltLength, saltLength + 2)
  const encrypted = payload.subarray(saltLength + 2, payload.length - 10)
  const authCode = payload.subarray(payload.length - 10)
  const baseKey = await crypto.subtle.importKey(
    'raw',
    passwordBytes(password).slice().buffer as ArrayBuffer,
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const material = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.slice(), iterations: 1000, hash: 'SHA-1' },
      baseKey,
      (keyLength * 2 + 2) * 8,
    ),
  )
  const encKey = material.subarray(0, keyLength)
  const authKey = material.subarray(keyLength, keyLength * 2)
  const derivedVerifier = material.subarray(keyLength * 2, keyLength * 2 + 2)
  if (
    (derivedVerifier[0] ?? 0) !== (verifier[0] ?? 0) ||
    (derivedVerifier[1] ?? 0) !== (verifier[1] ?? 0)
  ) {
    throw new ZipPasswordError('压缩包密码错误，请重新输入')
  }
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    authKey.slice(),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, encrypted.slice()))
  let authOk = true
  for (let i = 0; i < 10; i += 1) {
    if ((mac[i] ?? 0) !== (authCode[i] ?? 0)) authOk = false
  }
  if (!authOk) throw new ZipPasswordError('压缩包密码错误或条目已损坏')
  const compressed = aesCtrLittleEndianDecrypt(encrypted, encKey.slice())
  let content: Uint8Array
  if (entry.actualMethod === 0) content = compressed
  else if (entry.actualMethod === 8) content = await inflateRaw(compressed)
  else throw new Error(`不支持的 AES 压缩算法 #${entry.actualMethod}`)
  if (entry.aesVersion === 1 && entry.crc32 !== 0 && crc32(content) !== entry.crc32) {
    throw new ZipPasswordError('压缩包密码错误或条目数据已损坏')
  }
  return content
}

/**
 * 读取单个 ZIP 条目内容。未加密条目直接返回原始数据；加密条目要求提供密码，
 * 密码缺失/错误抛 ZipPasswordError，其它结构错误抛普通 Error。
 */
export async function readZipDirectoryEntry(
  bytes: Uint8Array,
  entry: ZipDirectoryEntry,
  password?: string,
): Promise<Uint8Array> {
  if (entry.dir) return new Uint8Array(0)
  if (entry.encryption === 'unsupported') {
    throw new Error('该 ZIP 使用了不支持的强加密方式（如 PKWARE 证书加密），无法在线解密')
  }
  if (entry.encryption === 'none') {
    if (entry.dataOffset < 0) throw new Error('ZIP 条目本地头损坏')
    const compressed = bytes.subarray(entry.dataOffset, entry.dataOffset + entry.compressedSize)
    if (entry.actualMethod === 0) return compressed.slice()
    if (entry.actualMethod === 8) return inflateRaw(compressed)
    throw new Error(`不支持的 ZIP 压缩算法 #${entry.actualMethod}`)
  }
  if (!password) throw new ZipPasswordError('该条目已加密，请输入密码')
  if (entry.encryption === 'zipcrypto') {
    return decryptZipCryptoEntry(bytes, entry, passwordBytes(password))
  }
  return decryptAesEntry(entry, bytes, password)
}
