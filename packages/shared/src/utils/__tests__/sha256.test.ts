import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createSha256, sha256Hex } from '../sha256'

describe('增量 SHA-256', () => {
  it('标准测试向量正确', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
    expect(sha256Hex('The quick brown fox jumps over the lazy dog')).toBe(
      'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
    )
  })

  it('任意切片方式与整块计算结果一致，支持跨 64 字节边界', () => {
    const data = new Uint8Array(300_000)
    for (let i = 0; i < data.length; i += 1) data[i] = (i * 31 + 7) % 256
    const expected = createHash('sha256').update(data).digest('hex')
    for (const step of [1, 3, 63, 64, 65, 1000, 65536]) {
      const hasher = createSha256()
      for (let off = 0; off < data.length; off += step)
        hasher.update(data.subarray(off, off + step))
      expect(hasher.digestHex()).toBe(expected)
    }
  })
})
