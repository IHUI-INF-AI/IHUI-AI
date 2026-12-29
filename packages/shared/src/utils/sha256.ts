// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/** 纯 JS 增量 SHA-256：用于大文件流式分片边读边算，避免整文件读入内存。 */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits))
}

export interface Sha256Hasher {
  update(chunk: Uint8Array): void
  digestHex(): string
}

export function createSha256(): Sha256Hasher {
  const state = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const buffer = new Uint8Array(64)
  const w = new Uint32Array(64)
  let bufferLength = 0
  let bytesHashed = 0
  let finalized = false

  const processBlock = (block: Uint8Array) => {
    for (let i = 0; i < 16; i += 1) {
      const j = i * 4
      w[i] =
        ((block[j] ?? 0) << 24) |
        ((block[j + 1] ?? 0) << 16) |
        ((block[j + 2] ?? 0) << 8) |
        (block[j + 3] ?? 0)
    }
    for (let i = 16; i < 64; i += 1) {
      const x = w[i - 15] ?? 0
      const y = w[i - 2] ?? 0
      const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)
      const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0
    }
    let a = state[0] ?? 0
    let b = state[1] ?? 0
    let c = state[2] ?? 0
    let d = state[3] ?? 0
    let e = state[4] ?? 0
    let f = state[5] ?? 0
    let g = state[6] ?? 0
    let h = state[7] ?? 0
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + s1 + ch + (K[i] ?? 0) + (w[i] ?? 0)) >>> 0
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (s0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    state[0] = ((state[0] ?? 0) + a) >>> 0
    state[1] = ((state[1] ?? 0) + b) >>> 0
    state[2] = ((state[2] ?? 0) + c) >>> 0
    state[3] = ((state[3] ?? 0) + d) >>> 0
    state[4] = ((state[4] ?? 0) + e) >>> 0
    state[5] = ((state[5] ?? 0) + f) >>> 0
    state[6] = ((state[6] ?? 0) + g) >>> 0
    state[7] = ((state[7] ?? 0) + h) >>> 0
  }

  return {
    update(chunk: Uint8Array) {
      if (finalized) throw new Error('sha256 hasher finalized')
      if (chunk.length === 0) return
      bytesHashed += chunk.length
      let offset = 0
      if (bufferLength > 0) {
        const take = Math.min(64 - bufferLength, chunk.length)
        buffer.set(chunk.subarray(0, take), bufferLength)
        bufferLength += take
        offset += take
        if (bufferLength === 64) {
          processBlock(buffer)
          bufferLength = 0
        }
      }
      while (offset + 64 <= chunk.length) {
        processBlock(chunk.subarray(offset, offset + 64))
        offset += 64
      }
      if (offset < chunk.length) {
        buffer.set(chunk.subarray(offset), 0)
        bufferLength = chunk.length - offset
      }
    },
    digestHex() {
      if (!finalized) {
        finalized = true
        const bitLen = BigInt(bytesHashed) * 8n
        buffer[bufferLength] = 0x80
        bufferLength += 1
        if (bufferLength > 56) {
          buffer.fill(0, bufferLength, 64)
          processBlock(buffer)
          bufferLength = 0
        }
        buffer.fill(0, bufferLength, 56)
        const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
        view.setUint32(56, Number((bitLen >> 32n) & 0xffffffffn), false)
        view.setUint32(60, Number(bitLen & 0xffffffffn), false)
        processBlock(buffer)
      }
      return Array.from(state, (word) => (word >>> 0).toString(16).padStart(8, '0')).join('')
    },
  }
}

export function sha256Hex(data: Uint8Array | string): string {
  const hasher = createSha256()
  hasher.update(typeof data === 'string' ? new TextEncoder().encode(data) : data)
  return hasher.digestHex()
}
