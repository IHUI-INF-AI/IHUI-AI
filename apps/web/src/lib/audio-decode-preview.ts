// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器 `<audio>` 不能直接解码的压缩音频统一转 WAV(纯内存)。
 *
 * 复用现有音频播放器:解码器输出 Float32 平面声道后写成 16-bit PCM WAV Blob,
 * 交给同一套 `<audio>` 控件播放。编解码依赖全部选用 Apache-2.0/MIT/BSD 宽松许可:
 *  - AMR: opencore-amr WASM(`@audio/decode-amr`,Apache-2.0)
 *  - WavPack / Musepack / TTA / QOA / DSD / GSM: `@audio/decode-*`
 * 仅含解包依赖,不把源码复制进本仓。
 */

import { writeWavHeader } from './aiff-preview'
import { RasterPreviewError, type RasterPreviewFailure } from './raster-preview'

const MAX_INPUT_BYTES = 160 * 1024 * 1024
const MAX_OUT_DATA_BYTES = 120 * 1024 * 1024

export interface DecodedAudioData {
  readonly channelData: Float32Array[]
  readonly sampleRate: number
}

const DECODE_AUDIO_EXTS: ReadonlySet<string> = new Set([
  'amr',
  'wv',
  'mpc',
  'tta',
  'qoa',
  'dsf',
  'dff',
  'gsm',
  'wma',
  'ape',
])

/** 是否走本模块的压缩音频解码(AMR/WavPack/Musepack/TTA/QOA/DSD/GSM)。 */
export function isDecodeAudioExt(ext: string): boolean {
  return DECODE_AUDIO_EXTS.has(ext.replace(/^\./, '').toLowerCase())
}

type AudioDecodeFn = (bytes: Uint8Array) => Promise<DecodedAudioData> | DecodedAudioData

async function loadDecoder(ext: string): Promise<AudioDecodeFn> {
  switch (ext) {
    case 'amr':
      return (await import('@audio/decode-amr')).default
    case 'wv':
      return (await import('@audio/decode-wavpack')).default
    case 'mpc':
      return (await import('@audio/decode-mpc')).default
    case 'tta':
      return (await import('@audio/decode-tta')).default
    case 'qoa':
      return (await import('@audio/decode-qoa')).default
    case 'dsf':
    case 'dff':
      return (await import('@audio/decode-dsd')).default
    case 'gsm':
      return (await import('@audio/decode-gsm')).default
    case 'wma':
      return (await import('@audio/decode-wma')).default
    case 'ape':
      return (await import('@audio/decode-ape')).default
    default:
      throw new RasterPreviewError('unsupported')
  }
}

/** Float32 平面声道转 16-bit PCM WAV 字节;超限/损坏分别抛 tooLarge / corrupt。 */
export function decodedAudioDataToWavBytes(data: DecodedAudioData): Uint8Array {
  const channelData = data?.channelData
  if (!Array.isArray(channelData) || channelData.length === 0) {
    throw new RasterPreviewError('corrupt')
  }
  const channels = channelData.length
  if (channels > 8) throw new RasterPreviewError('unsupported')
  const sampleRate = Math.round(data.sampleRate)
  if (!Number.isFinite(sampleRate) || sampleRate < 1000 || sampleRate > 768000) {
    throw new RasterPreviewError('corrupt')
  }
  let frames = Number.POSITIVE_INFINITY
  for (const channel of channelData) {
    if (!(channel instanceof Float32Array)) throw new RasterPreviewError('corrupt')
    frames = Math.min(frames, channel.length)
  }
  if (!Number.isFinite(frames) || frames <= 0) throw new RasterPreviewError('corrupt')
  const dataBytes = frames * channels * 2
  if (dataBytes > MAX_OUT_DATA_BYTES) throw new RasterPreviewError('tooLarge')

  const out = new Uint8Array(44 + dataBytes)
  writeWavHeader(out, channels, sampleRate, dataBytes)
  const view = new DataView(out.buffer, out.byteOffset + 44, dataBytes)
  let offset = 0
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const raw = channelData[channel]![frame] ?? 0
      const clamped = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0
      view.setInt16(offset, Math.max(-32768, Math.min(32767, Math.round(clamped * 32767))), true)
      offset += 2
    }
  }
  return out
}

/** 解码完整音频文件并转成 16-bit PCM WAV 字节。 */
export async function decodeAudioBytesToWav(bytes: Uint8Array, ext: string): Promise<Uint8Array> {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (!isDecodeAudioExt(normalized)) throw new RasterPreviewError('unsupported')
  if (bytes.length === 0) throw new RasterPreviewError('corrupt')
  if (bytes.length > MAX_INPUT_BYTES) throw new RasterPreviewError('tooLarge')

  let decode: AudioDecodeFn
  try {
    decode = await loadDecoder(normalized)
  } catch (error) {
    if (error instanceof RasterPreviewError) throw error
    throw new RasterPreviewError('failed')
  }

  let decoded: DecodedAudioData
  try {
    decoded = await decode(bytes)
  } catch (error) {
    if (error instanceof RasterPreviewError) throw error
    const message = error instanceof Error ? error.message.toLowerCase() : ''
    const failure: RasterPreviewFailure =
      message.includes('unsupported') || message.includes('not supported')
        ? 'unsupported'
        : 'corrupt'
    throw new RasterPreviewError(failure)
  }
  return decodedAudioDataToWavBytes(decoded)
}

/** 读入 Blob、内部解码并转成 audio/wav Blob。 */
export async function decodedAudioBlobToWavBlob(source: Blob, ext: string): Promise<Blob> {
  if (source.size > MAX_INPUT_BYTES) throw new RasterPreviewError('tooLarge')
  const bytes = new Uint8Array(await source.arrayBuffer())
  const wav = await decodeAudioBytesToWav(bytes, ext)
  return new Blob([wav.slice()], { type: 'audio/wav' })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
