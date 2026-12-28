// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 非浏览器原生 PCM 音频统一转 WAV(纯内存):
 * Sun AU(.au/.snd) 与 Apple Core Audio Format(.caf) 解析器,复用 aiff-preview 的
 * WAV 头与 μ-law/A-law 解码;输出 16-bit PCM WAV 后交给现有 <audio> 播放器。
 */

import { aiffBytesToWav, alawToPcm16, isAiffExt, ulawToPcm16, writeWavHeader } from './aiff-preview'
import { RasterPreviewError } from './raster-preview'

const MAX_OUT_DATA_BYTES = 120 * 1024 * 1024

export function isPcmAudioExt(ext: string): boolean {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  return (
    isAiffExt(normalized) || normalized === 'au' || normalized === 'snd' || normalized === 'caf'
  )
}

function asciiAt(bytes: Uint8Array, start: number, length: number): string {
  let text = ''
  for (let i = 0; i < length; i++) text += String.fromCharCode(bytes[start + i] ?? 0)
  return text
}

interface PcmDecodeSpec {
  readonly channels: number
  readonly sampleRate: number
  readonly frames: number
  readonly bytesPerSample: number
  readonly dataStart: number
  readonly ulaw?: boolean
  readonly alaw?: boolean
  readonly floatBytes?: 4 | 8
  readonly littleEndian?: boolean
  readonly unsigned8?: boolean
}

function pcmToWav(bytes: Uint8Array, spec: PcmDecodeSpec): Uint8Array {
  const { channels, sampleRate, frames, bytesPerSample, dataStart } = spec
  if (channels < 1 || channels > 8) throw new RasterPreviewError('corrupt')
  if (!Number.isFinite(sampleRate) || sampleRate < 1000 || sampleRate > 768000) {
    throw new RasterPreviewError('corrupt')
  }
  if (![1, 2, 3, 4, 8].includes(bytesPerSample)) throw new RasterPreviewError('unsupported')
  if (frames <= 0) throw new RasterPreviewError('corrupt')
  const outDataBytes = frames * channels * 2
  if (outDataBytes > MAX_OUT_DATA_BYTES) throw new RasterPreviewError('tooLarge')
  if (dataStart < 0 || dataStart >= bytes.length) throw new RasterPreviewError('corrupt')
  const availableFrames = Math.floor((bytes.length - dataStart) / (bytesPerSample * channels))
  const usableFrames = Math.min(frames, availableFrames)
  if (usableFrames <= 0) throw new RasterPreviewError('corrupt')
  const outBytes = usableFrames * channels * 2
  const out = new Uint8Array(44 + outBytes)
  writeWavHeader(out, channels, Math.round(sampleRate), outBytes)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const outView = new DataView(out.buffer, out.byteOffset + 44, outBytes)
  let p = dataStart
  let o = 0
  for (let f = 0; f < usableFrames; f++) {
    for (let c = 0; c < channels; c++) {
      let sample16 = 0
      if (spec.ulaw) {
        sample16 = ulawToPcm16(bytes[p] ?? 0)
      } else if (spec.alaw) {
        sample16 = alawToPcm16(bytes[p] ?? 0)
      } else if (spec.floatBytes === 4) {
        const raw = view.getFloat32(p, spec.littleEndian === true)
        sample16 = Math.max(-1, Math.min(1, Number.isFinite(raw) ? raw : 0)) * 32767
      } else if (spec.floatBytes === 8) {
        const raw = view.getFloat64(p, spec.littleEndian === true)
        sample16 = Math.max(-1, Math.min(1, Number.isFinite(raw) ? raw : 0)) * 32767
      } else if (bytesPerSample === 1) {
        const byte = bytes[p] ?? 0
        sample16 = spec.unsigned8 ? (byte - 128) * 256 : ((byte << 24) >> 24) * 256
      } else if (bytesPerSample === 2) {
        const raw = spec.littleEndian
          ? (bytes[p] ?? 0) | ((bytes[p + 1] ?? 0) << 8)
          : ((bytes[p] ?? 0) << 8) | (bytes[p + 1] ?? 0)
        sample16 = (raw << 16) >> 16
      } else if (bytesPerSample === 3) {
        const raw = spec.littleEndian
          ? (bytes[p] ?? 0) | ((bytes[p + 1] ?? 0) << 8) | ((bytes[p + 2] ?? 0) << 16)
          : ((bytes[p] ?? 0) << 16) | ((bytes[p + 1] ?? 0) << 8) | (bytes[p + 2] ?? 0)
        const signed = raw & 0x800000 ? raw - 0x1000000 : raw
        sample16 = Math.round(signed / 256)
      } else {
        const raw = spec.littleEndian
          ? (bytes[p] ?? 0) |
            ((bytes[p + 1] ?? 0) << 8) |
            ((bytes[p + 2] ?? 0) << 16) |
            ((bytes[p + 3] ?? 0) << 24)
          : ((bytes[p] ?? 0) << 24) |
            ((bytes[p + 1] ?? 0) << 16) |
            ((bytes[p + 2] ?? 0) << 8) |
            (bytes[p + 3] ?? 0)
        sample16 = raw >> 16
      }
      outView.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(sample16))), true)
      o += 2
      p += bytesPerSample
    }
  }
  return out
}

/** Sun AU(.snd):大端头 + 大端 PCM/μ-law/A-law 数据。 */
export function auBytesToWav(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 24) throw new RasterPreviewError('corrupt')
  if (asciiAt(bytes, 0, 4) !== '.snd') throw new RasterPreviewError('corrupt')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const dataOffset = view.getUint32(4, false)
  const declaredSize = view.getUint32(8, false)
  const encoding = view.getUint32(12, false)
  const sampleRate = view.getUint32(16, false)
  const channels = view.getUint32(20, false)
  if (dataOffset < 24 || dataOffset >= bytes.length) throw new RasterPreviewError('corrupt')
  const dataBytes =
    declaredSize === 0xffffffff || dataOffset + declaredSize > bytes.length
      ? bytes.length - dataOffset
      : declaredSize
  const specs: Record<
    number,
    { bytesPerSample: number; ulaw?: boolean; alaw?: boolean; floatBytes?: 4 | 8 }
  > = {
    1: { bytesPerSample: 1, ulaw: true },
    2: { bytesPerSample: 1 },
    3: { bytesPerSample: 2 },
    4: { bytesPerSample: 3 },
    5: { bytesPerSample: 4 },
    6: { bytesPerSample: 4, floatBytes: 4 },
    7: { bytesPerSample: 8, floatBytes: 8 },
    27: { bytesPerSample: 1, alaw: true },
  }
  const spec = specs[encoding]
  if (!spec) throw new RasterPreviewError('unsupported')
  const frameBytes = spec.bytesPerSample * channels
  if (channels < 1 || frameBytes <= 0) throw new RasterPreviewError('corrupt')
  const frames = Math.floor(dataBytes / frameBytes)
  return pcmToWav(bytes, {
    channels,
    sampleRate,
    frames,
    bytesPerSample: spec.bytesPerSample,
    dataStart: dataOffset,
    ulaw: spec.ulaw,
    alaw: spec.alaw,
    floatBytes: spec.floatBytes,
  })
}

/** Apple CAF:desc 块声明 lpcm/ulaw/alaw,data 块存放采样。 */
export function cafBytesToWav(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 8 || asciiAt(bytes, 0, 4) !== 'caff') throw new RasterPreviewError('corrupt')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const version = view.getUint16(4, false)
  if (version !== 1) throw new RasterPreviewError('unsupported')
  let pos = 8
  let sampleRate = 0
  let formatId = ''
  let formatFlags = 0
  let bytesPerPacket = 0
  let framesPerPacket = 0
  let channels = 0
  let bitsPerChannel = 0
  let dataStart = -1
  let dataEnd = -1
  while (pos + 12 <= bytes.length) {
    const type = asciiAt(bytes, pos, 4)
    const sizeHigh = view.getUint32(pos + 4, false)
    const sizeLow = view.getUint32(pos + 8, false)
    const size = sizeHigh * 4294967296 + sizeLow
    const body = pos + 12
    let bodyEnd: number
    if (sizeHigh === 0xffffffff && sizeLow === 0xffffffff) {
      bodyEnd = bytes.length
    } else {
      if (size < 0 || body + size > bytes.length) throw new RasterPreviewError('corrupt')
      bodyEnd = body + size
    }
    if (type === 'desc') {
      if (size < 32) throw new RasterPreviewError('corrupt')
      sampleRate = view.getFloat64(body, false)
      formatId = asciiAt(bytes, body + 8, 4)
      formatFlags = view.getUint32(body + 12, false)
      bytesPerPacket = view.getUint32(body + 16, false)
      framesPerPacket = view.getUint32(body + 20, false)
      channels = view.getUint32(body + 24, false)
      bitsPerChannel = view.getUint32(body + 28, false)
    } else if (type === 'data') {
      if (bodyEnd - body < 4) throw new RasterPreviewError('corrupt')
      dataStart = body + 4
      dataEnd = bodyEnd
    }
    if (bodyEnd <= pos) break
    pos = bodyEnd
  }
  if (!formatId || dataStart < 0 || dataEnd <= dataStart || channels < 1) {
    throw new RasterPreviewError('corrupt')
  }
  if (formatId !== 'lpcm' && formatId !== 'ulaw' && formatId !== 'alaw') {
    throw new RasterPreviewError('unsupported')
  }
  const isUlaw = formatId === 'ulaw'
  const isAlaw = formatId === 'alaw'
  const isFloat = (formatFlags & 0x1) !== 0
  const isLittle = (formatFlags & 0x2) !== 0
  const isSigned = (formatFlags & 0x4) !== 0
  const bits = isUlaw || isAlaw ? 8 : bitsPerChannel
  if (![8, 16, 24, 32, 64].includes(bits)) throw new RasterPreviewError('unsupported')
  const naturalBytes = Math.ceil(bits / 8)
  let frameBytes = naturalBytes * channels
  if (bytesPerPacket > 0 && framesPerPacket > 0) {
    const computed = bytesPerPacket / framesPerPacket
    if (!Number.isFinite(computed) || computed < naturalBytes * channels) {
      throw new RasterPreviewError('corrupt')
    }
    frameBytes = computed
  }
  if (frameBytes <= 0 || !Number.isInteger(frameBytes)) throw new RasterPreviewError('corrupt')
  const bytesPerSample = frameBytes / channels
  if (!Number.isInteger(bytesPerSample) || bytesPerSample < naturalBytes) {
    throw new RasterPreviewError('unsupported')
  }
  const frames = Math.floor((dataEnd - dataStart) / frameBytes)
  const floatBytes = isFloat && bits === 32 ? 4 : isFloat && bits === 64 ? 8 : undefined
  if (isFloat && (!floatBytes || bytesPerSample !== floatBytes))
    throw new RasterPreviewError('unsupported')
  return pcmToWav(bytes, {
    channels,
    sampleRate,
    frames,
    bytesPerSample,
    dataStart,
    ulaw: isUlaw,
    alaw: isAlaw,
    floatBytes,
    littleEndian: isLittle,
    unsigned8: !isFloat && bits === 8 && !isSigned && !isUlaw && !isAlaw,
  })
}

export function pcmAudioBytesToWav(bytes: Uint8Array, ext: string): Uint8Array {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (isAiffExt(normalized)) return aiffBytesToWav(bytes)
  if (normalized === 'au' || normalized === 'snd') return auBytesToWav(bytes)
  if (normalized === 'caf') return cafBytesToWav(bytes)
  throw new RasterPreviewError('unsupported')
}

export async function pcmAudioBlobToWavBlob(source: Blob, ext: string): Promise<Blob> {
  if (source.size > MAX_OUT_DATA_BYTES * 2) throw new RasterPreviewError('tooLarge')
  const bytes = new Uint8Array(await source.arrayBuffer())
  const wav = pcmAudioBytesToWav(bytes, ext)
  return new Blob([wav.slice()], { type: 'audio/wav' })
}
