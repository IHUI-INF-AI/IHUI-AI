// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { aiffBlobToWavBlob, aiffBytesToWav, isAiffExt } from '@/lib/aiff-preview'
import { RasterPreviewError } from '@/lib/raster-preview'

function ascii(out: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) out[offset + i] = text.charCodeAt(i)
}

function makeAiff(
  options: {
    form?: 'AIFF' | 'AIFC'
    compression?: string
    samples?: number[]
    little?: boolean
  } = {},
): Uint8Array {
  const form = options.form ?? 'AIFF'
  const compression = options.compression ?? 'NONE'
  const samples = options.samples ?? [1000, -1000, 32767, -32768]
  const little = options.little ?? false
  const commSize = form === 'AIFC' ? 22 : 18
  const ssndSize = 8 + samples.length * 2
  const total = 12 + 8 + commSize + (commSize % 2) + 8 + ssndSize + (ssndSize % 2)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  ascii(out, 0, 'FORM')
  view.setUint32(4, total - 8, false)
  ascii(out, 8, form)
  let pos = 12
  ascii(out, pos, 'COMM')
  view.setUint32(pos + 4, commSize, false)
  pos += 8
  view.setUint16(pos, 1, false)
  view.setUint32(pos + 2, samples.length, false)
  view.setUint16(pos + 6, 16, false)
  // 80-bit extended 44100 Hz
  out.set([0x40, 0x0e, 0xac, 0x44, 0, 0, 0, 0, 0, 0], pos + 8)
  if (form === 'AIFC') ascii(out, pos + 18, compression)
  pos += commSize
  if (commSize % 2) pos += 1
  ascii(out, pos, 'SSND')
  view.setUint32(pos + 4, ssndSize, false)
  pos += 8
  view.setUint32(pos, 0, false)
  view.setUint32(pos + 4, 0, false)
  pos += 8
  for (const sample of samples) {
    view.setInt16(pos, sample, little)
    pos += 2
  }
  return out
}

describe('aiff-preview', () => {
  it('识别 AIFF/AIF/AIFC 扩展名', () => {
    expect(isAiffExt('aiff')).toBe(true)
    expect(isAiffExt('.AIFC')).toBe(true)
    expect(isAiffExt('mp3')).toBe(false)
  })

  it('AIFF 16-bit PCM 转标准 WAV 并保留采样', () => {
    const wav = aiffBytesToWav(makeAiff())
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...wav.subarray(8, 12))).toBe('WAVE')
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(44100)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getUint32(40, true)).toBe(8)
    expect(view.getInt16(44, true)).toBe(1000)
    expect(view.getInt16(46, true)).toBe(-1000)
    expect(view.getInt16(50, true)).toBe(-32768)
  })

  it('AIFC sowt 小端 PCM 正确换序', () => {
    const wav = aiffBytesToWav(
      makeAiff({ form: 'AIFC', compression: 'sowt', little: true, samples: [1234, -2345] }),
    )
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(view.getInt16(44, true)).toBe(1234)
    expect(view.getInt16(46, true)).toBe(-2345)
  })

  it('损坏头与不支持的压缩编码分别给出 corrupt / unsupported', () => {
    expect(() => aiffBytesToWav(new Uint8Array([1, 2, 3]))).toThrow(RasterPreviewError)
    try {
      aiffBytesToWav(new Uint8Array([1, 2, 3]))
    } catch (error) {
      expect((error as RasterPreviewError).failure).toBe('corrupt')
    }
    try {
      aiffBytesToWav(makeAiff({ form: 'AIFC', compression: 'alac' }))
      throw new Error('expected failure')
    } catch (error) {
      expect((error as RasterPreviewError).failure).toBe('unsupported')
    }
  })

  it('Blob 入口返回 audio/wav Blob', async () => {
    const blob = await aiffBlobToWavBlob(new Blob([makeAiff() as unknown as BlobPart]))
    expect(blob.type).toBe('audio/wav')
    expect(blob.size).toBe(52)
  })
})
