// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AIFF / AIF / AIFC 音频转 WAV(纯内存):
 * 浏览器 <audio> 原生不解码 AIFF,这里解析 IFF 块与 80 位采样率,把未压缩 PCM(AIFF/AIFC NONE/twos/sowt)
 * 与常见浮点/μ-law/A-law 转成 16-bit PCM WAV Blob,复用现有音频播放器与错误卡。
 */

import { RasterPreviewError } from './raster-preview'

const MAX_AUDIO_BYTES = 120 * 1024 * 1024

export function isAiffExt(ext: string): boolean {
  return ['aif', 'aiff', 'aifc'].includes(ext.replace(/^\./, '').toLowerCase())
}

function ascii(bytes: Uint8Array, start: number): string {
  return String.fromCharCode(
    bytes[start] ?? 0,
    bytes[start + 1] ?? 0,
    bytes[start + 2] ?? 0,
    bytes[start + 3] ?? 0,
  )
}

function u16be(view: DataView, offset: number): number {
  return view.getUint16(offset, false)
}

function u32be(view: DataView, offset: number): number {
  return view.getUint32(offset, false)
}

/** AIFF 80-bit IEEE 754 扩展精度采样率。 */
function readExtendedRate(view: DataView, offset: number): number {
  const exp = ((view.getUint8(offset) & 0x7f) << 8) | view.getUint8(offset + 1)
  const high = view.getUint32(offset + 2, false)
  const low = view.getUint32(offset + 6, false)
  if (exp === 0 && high === 0 && low === 0) return 0
  const mantissa = high * 2 ** 32 + low
  return (mantissa / 2 ** 63) * 2 ** (exp - 16383)
}

function ulawToPcm16(byte: number): number {
  const u = ~byte & 0xff
  const sign = u & 0x80
  const exponent = (u >> 4) & 0x07
  const mantissa = u & 0x0f
  let sample = ((mantissa << 3) + 0x84) << exponent
  sample -= 0x84
  return sign ? -sample : sample
}

function alawToPcm16(byte: number): number {
  const a = byte ^ 0x55
  const sign = a & 0x80
  const exponent = (a >> 4) & 0x07
  const mantissa = a & 0x0f
  let sample: number
  if (exponent === 0) sample = (mantissa << 4) + 8
  else sample = ((mantissa << 4) + 0x108) << (exponent - 1)
  return sign ? sample : -sample
}

function writeWavHeader(
  out: Uint8Array,
  channels: number,
  sampleRate: number,
  dataBytes: number,
): void {
  const view = new DataView(out.buffer, out.byteOffset, 44)
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) out[offset + i] = text.charCodeAt(i)
  }
  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true)
  view.setUint16(34, 16, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataBytes, true)
}

/** 把 AIFF/AIFC 字节转成标准 16-bit PCM WAV 字节;结构错误抛 RasterPreviewError。 */
export function aiffBytesToWav(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 12) throw new RasterPreviewError('corrupt')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (ascii(bytes, 0) !== 'FORM') throw new RasterPreviewError('corrupt')
  const formType = ascii(bytes, 8)
  if (formType !== 'AIFF' && formType !== 'AIFC') throw new RasterPreviewError('corrupt')

  let channels = 0
  let numFrames = 0
  let sampleSize = 0
  let sampleRate = 0
  let compression = 'NONE'
  let soundOffset = 0
  let soundStart = -1
  let soundEnd = -1

  let pos = 12
  while (pos + 8 <= bytes.length) {
    const id = ascii(bytes, pos)
    const size = u32be(view, pos + 4)
    const body = pos + 8
    const bodyEnd = Math.min(bytes.length, body + size)
    if (id === 'COMM' && size >= 18) {
      channels = u16be(view, body)
      numFrames = u32be(view, body + 2)
      sampleSize = u16be(view, body + 6)
      sampleRate = readExtendedRate(view, body + 8)
      if (formType === 'AIFC' && size >= 22) compression = ascii(bytes, body + 18)
    } else if (id === 'SSND' && size >= 8) {
      soundOffset = u32be(view, body)
      soundStart = body + 8 + soundOffset
      soundEnd = bodyEnd
    }
    pos = body + size + (size % 2)
  }

  if (channels < 1 || channels > 8) throw new RasterPreviewError('corrupt')
  if (!Number.isFinite(sampleRate) || sampleRate < 1000 || sampleRate > 768000) {
    throw new RasterPreviewError('corrupt')
  }
  if (soundStart < 0 || soundEnd <= soundStart || soundStart >= bytes.length) {
    throw new RasterPreviewError('corrupt')
  }
  const rate = Math.round(sampleRate)
  const dataEnd = Math.min(soundEnd, bytes.length)
  const data = bytes.subarray(soundStart, dataEnd)
  const codec = compression.toUpperCase()
  const isFloat32 = codec === 'FL32'
  const isFloat64 = codec === 'FL64'
  const isUlaw = codec === 'ULAW'
  const isAlaw = codec === 'ALAW'
  const isLittle = codec === 'SOWT'
  if (!['NONE', 'TWOS', 'SOWT', 'FL32', 'FL64', 'ULAW', 'ALAW'].includes(codec)) {
    throw new RasterPreviewError('unsupported')
  }
  if ((isFloat32 || isFloat64) && sampleSize !== (isFloat32 ? 32 : 64)) {
    throw new RasterPreviewError('corrupt')
  }
  if ((isUlaw || isAlaw) && sampleSize !== 8) throw new RasterPreviewError('corrupt')
  if (!isFloat32 && !isFloat64 && !isUlaw && !isAlaw && ![8, 16, 24, 32].includes(sampleSize)) {
    throw new RasterPreviewError('unsupported')
  }

  const bytesPerSample = isFloat32 ? 4 : isFloat64 ? 8 : Math.max(1, Math.ceil(sampleSize / 8))
  const frameBytes = bytesPerSample * channels
  if (frameBytes <= 0 || data.length < frameBytes) throw new RasterPreviewError('corrupt')
  let frames = Math.floor(data.length / frameBytes)
  if (numFrames > 0) frames = Math.min(frames, numFrames)
  if (frames <= 0) throw new RasterPreviewError('corrupt')
  const outDataBytes = frames * channels * 2
  if (outDataBytes > MAX_AUDIO_BYTES) throw new RasterPreviewError('tooLarge')

  const out = new Uint8Array(44 + outDataBytes)
  writeWavHeader(out, channels, rate, outDataBytes)
  const outView = new DataView(out.buffer, out.byteOffset + 44, outDataBytes)
  let p = 0
  let o = 0
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < channels; c++) {
      let sample16 = 0
      if (isUlaw) {
        sample16 = ulawToPcm16(data[p] ?? 0)
      } else if (isAlaw) {
        sample16 = alawToPcm16(data[p] ?? 0)
      } else if (isFloat32) {
        const raw = isLittle
          ? view.getFloat32(soundStart + p, true)
          : view.getFloat32(soundStart + p, false)
        sample16 = Math.max(-1, Math.min(1, Number.isFinite(raw) ? raw : 0)) * 32767
      } else if (isFloat64) {
        const raw = isLittle
          ? view.getFloat64(soundStart + p, true)
          : view.getFloat64(soundStart + p, false)
        sample16 = Math.max(-1, Math.min(1, Number.isFinite(raw) ? raw : 0)) * 32767
      } else if (sampleSize === 8) {
        const raw = ((data[p] ?? 0) << 24) >> 24
        sample16 = raw * 256
      } else if (sampleSize === 16) {
        const raw = isLittle
          ? (data[p] ?? 0) | ((data[p + 1] ?? 0) << 8)
          : ((data[p] ?? 0) << 8) | (data[p + 1] ?? 0)
        sample16 = (raw << 16) >> 16
      } else if (sampleSize === 24) {
        const raw = isLittle
          ? (data[p] ?? 0) | ((data[p + 1] ?? 0) << 8) | ((data[p + 2] ?? 0) << 16)
          : ((data[p] ?? 0) << 16) | ((data[p + 1] ?? 0) << 8) | (data[p + 2] ?? 0)
        const signed = raw & 0x800000 ? raw - 0x1000000 : raw
        sample16 = Math.round(signed / 256)
      } else {
        const raw = isLittle
          ? (data[p] ?? 0) |
            ((data[p + 1] ?? 0) << 8) |
            ((data[p + 2] ?? 0) << 16) |
            ((data[p + 3] ?? 0) << 24)
          : ((data[p] ?? 0) << 24) |
            ((data[p + 1] ?? 0) << 16) |
            ((data[p + 2] ?? 0) << 8) |
            (data[p + 3] ?? 0)
        sample16 = raw >> 16
      }
      outView.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(sample16))), true)
      o += 2
      p += bytesPerSample
    }
  }
  return out
}

export async function aiffBlobToWavBlob(source: Blob): Promise<Blob> {
  if (source.size > MAX_AUDIO_BYTES * 2) throw new RasterPreviewError('tooLarge')
  const bytes = new Uint8Array(await source.arrayBuffer())
  const wav = aiffBytesToWav(bytes)
  return new Blob([wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength)], {
    type: 'audio/wav',
  })
}
