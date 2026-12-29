// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { decodeHeicRgba, heicFailureOf, HeicPreviewError, isHeicExt } from '@/lib/heic-preview'

const REAL_HEIC_PATH = join(__dirname, 'fixtures', 'example.heic')

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

async function expectHeicFailure(run: () => Promise<unknown>, failure: string): Promise<void> {
  await expect(run()).rejects.toThrow(expect.objectContaining({ failure }))
  try {
    await run()
  } catch (error) {
    expect(error).toBeInstanceOf(HeicPreviewError)
    expect(heicFailureOf(error)).toBe(failure)
  }
}

describe('heic-preview', () => {
  it('识别 .heic/.heif 且大小写与前导点无关', () => {
    expect(isHeicExt('heic')).toBe(true)
    expect(isHeicExt('.HEIF')).toBe(true)
    expect(isHeicExt('heics')).toBe(false)
    expect(isHeicExt('png')).toBe(false)
    expect(isHeicExt('')).toBe(false)
  })

  it('非 ISO BMFF 文件头直接判损坏，不加载解码器', async () => {
    await expectHeicFailure(async () => decodeHeicRgba(new TextEncoder().encode('not a heic').buffer), 'corrupt')
  })

  it('只有 ftyp 壳没有图像数据的 HEIC 判损坏', async () => {
    const shell = new Uint8Array(24)
    shell.set([0x66, 0x74, 0x79, 0x70], 4)
    await expectHeicFailure(async () => decodeHeicRgba(shell.buffer), 'corrupt')
  })

  it('真实 HEIC 样例解出主图 RGBA 像素', async () => {
    const bytes = new Uint8Array(readFileSync(REAL_HEIC_PATH))
    const decoded = await decodeHeicRgba(toArrayBuffer(bytes))
    expect(decoded.width).toBe(1280)
    expect(decoded.height).toBe(854)
    expect(decoded.rgba.length).toBe(decoded.width * decoded.height * 4)
    expect(Array.from(decoded.rgba.slice(0, 4))).toEqual([168, 177, 208, 255])
  })
})