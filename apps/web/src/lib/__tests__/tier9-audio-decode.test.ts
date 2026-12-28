// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  decodeAudioBytesToWav,
  decodedAudioDataToWavBytes,
  isDecodeAudioExt,
} from '../audio-decode-preview'
import { RasterPreviewError } from '../raster-preview'

const QOA_SAMPLE_BASE64 =
  'cW9hZgAABkABAB9ABkACmAAAAAAAAAAAAAAAAOAAQAChmaySiAgCQU//IKSkQTDZPtgoJIIMFigbxJJFAwxaWRSASAIBDDBRFAAogAkMNEEQGCCEwGiAUwTe0RVHz2VaD4AFUHRQpqwEA5U9kk1cEgAIT2UAqqgAANHKQFdfHYMGUEYGO9sEKgOWRTFz21LgBANOXbJyppENGKdJAh49oAc7z20/OCAaDx5QAlA6JrgOAE40A8iRTgUADB22jBQTDJj0ByNdoBoA2LEFZw8kAQKCeAbX0QKqC5ABgxRJOPQBA5VdgEQLkAgaZySI9YD0BruPZMVp7IMCrscR+8EE0QWQjlTiQIYeAY4kePRyuPYNhyHgBWOAHADFj2zFYDyICkA6ENg7IrgOjkmug9kQ0AOyYqD2Tlh2Dahg7aNdw6IGP5dsKGADAwFB2gIsO0DFAAzGUfPQUcADsgVdknKrhABljyiDXXwQBzp5IOcWJBoGLscqP1ggLhKIADTThIJAB6AUOJCOBzAAqnFEkVU4gQLvHgFVFigVBC4QoshParkHtsqLDtg14w2yYaT2Q6sUEFMJhEgkkAgUyASiC0wCmhYKaIJBKcYDGVAkBppMAMAMEgHlFACgdg0qoR2QLVwACjmDAIgPBAMDHtsO04kAwwkSQVgB2VnRDaIhoA5EWPYNGR7tc3bcjAJ7cQFHFkQQCwA7NUnbIUUE9tmQcE5x+gmUADyQBAciBJpnJJi0nbYKuwdinW4o9wLT2jXIT2K4Dp5AcrKJAoAHsVR49kOrFBBTCYRIJJAIFMgEogtMApoWCmiCQSnGAxlQJAaaTADADBIB5RQAoHYNKqEdkC1cAAo5gwCIDwQDAx7bDtOJAMMJEkFYAdlZ0Q2iIaAORFj2'

// 1 秒 AMR-NB 语音样本(audiojs/decode 测试夹,50 帧静音底噪,用来钉住 opencore-amr 解码通路)。
const AMR_SAMPLE_BASE64 =
  'IyFBTVIKBAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAA='

function base64Bytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length))
}

describe('第九档:压缩音频解码转 WAV', () => {
  it('识别新增音频解码扩展名(含点号与大小写)', () => {
    for (const ext of ['amr', '.WV', 'mpc', 'tta', 'qoa', 'dsf', 'dff', 'gsm', 'wma', 'ape']) {
      expect(isDecodeAudioExt(ext)).toBe(true)
    }
    for (const ext of ['mka', 'mp3', 'wav']) {
      expect(isDecodeAudioExt(ext)).toBe(false)
    }
  })

  it('Float32 平面声道转 16-bit PCM WAV:头字段、声道交错与削波正确', () => {
    const left = new Float32Array([0, 0.5, 1, -1])
    const right = new Float32Array([0.25, -0.25, 2, -2])
    const wav = decodedAudioDataToWavBytes({ channelData: [left, right], sampleRate: 22050 })
    expect(wav.byteLength).toBe(44 + 4 * 2 * 2)
    expect(asciiAt(wav, 0, 4)).toBe('RIFF')
    expect(asciiAt(wav, 8, 4)).toBe('WAVE')
    expect(asciiAt(wav, 12, 4)).toBe('fmt ')
    expect(asciiAt(wav, 36, 4)).toBe('data')
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(view.getUint16(22, true)).toBe(2)
    expect(view.getUint32(24, true)).toBe(22050)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getUint32(40, true)).toBe(16)
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((i) => view.getInt16(44 + i * 2, true))).toEqual([
      0, 8192, 16384, -8192, 32767, 32767, -32767, -32767,
    ])
  })

  it('异常声道数据与超限采样率抛 RasterPreviewError', () => {
    expect(() =>
      decodedAudioDataToWavBytes({ channelData: [new Float32Array(0)], sampleRate: 8000 }),
    ).toThrow(RasterPreviewError)
    expect(() =>
      decodedAudioDataToWavBytes({ channelData: [new Float32Array(4)], sampleRate: 100 }),
    ).toThrow(RasterPreviewError)
  })

  it('QOA 样本经统一解码器转成可播放的 16-bit PCM WAV', async () => {
    const wav = await decodeAudioBytesToWav(base64Bytes(QOA_SAMPLE_BASE64), 'qoa')
    expect(asciiAt(wav, 0, 4)).toBe('RIFF')
    expect(asciiAt(wav, 8, 4)).toBe('WAVE')
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(8000)
    expect(view.getUint32(40, true)).toBe(1600 * 2)
    let sumSquares = 0
    for (let i = 0; i < 1600; i++) {
      const sample = view.getInt16(44 + i * 2, true) / 32768
      sumSquares += sample * sample
    }
    expect(Math.sqrt(sumSquares / 1600)).toBeGreaterThan(0.2)
  })

  it('AMR-NB 语音样本经 opencore-amr 解码为 8 kHz 单声道 WAV', async () => {
    const wav = await decodeAudioBytesToWav(base64Bytes(AMR_SAMPLE_BASE64), 'amr')
    expect(asciiAt(wav, 0, 4)).toBe('RIFF')
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(8000)
    expect(view.getUint32(40, true)).toBe(8000 * 2)
  })

  it('损坏文件解码失败映射为 corrupt,不把异常透传成页面崩溃', async () => {
    await expect(decodeAudioBytesToWav(new Uint8Array([1, 2, 3, 4]), 'qoa')).rejects.toMatchObject({
      failure: 'corrupt',
    })
    await expect(
      decodeAudioBytesToWav(base64Bytes(QOA_SAMPLE_BASE64), 'mka'),
    ).rejects.toMatchObject({
      failure: 'unsupported',
    })
  })

  it('七种新增解码器的动态导入均可加载,损坏输入统一收敛为错误而不崩溃', async () => {
    for (const ext of ['amr', 'wv', 'mpc', 'tta', 'qoa', 'dsf', 'dff', 'gsm', 'wma', 'ape']) {
      const failure = await decodeAudioBytesToWav(new Uint8Array([1, 2, 3, 4]), ext).then(
        () => 'decoded',
        (error: unknown) => (error as { failure?: string }).failure,
      )
      expect(['corrupt', 'unsupported'], `${ext} 应明确报损坏/不支持`).toContain(failure)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
