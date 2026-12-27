// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { isPcmAudioExt, pcmAudioBytesToWav } from '@/lib/pcm-audio-preview'

const encoder = new TextEncoder()

function ascii(target: Uint8Array, offset: number, text: string): void {
  target.set(encoder.encode(text), offset)
}

function buildAu(samples: number[]): Uint8Array {
  const data = new Uint8Array(samples.length * 2)
  const dataView = new DataView(data.buffer)
  samples.forEach((sample, index) => dataView.setInt16(index * 2, sample, false))
  const out = new Uint8Array(24 + data.length)
  const view = new DataView(out.buffer)
  ascii(out, 0, '.snd')
  view.setUint32(4, 24, false)
  view.setUint32(8, data.length, false)
  view.setUint32(12, 3, false)
  view.setUint32(16, 8000, false)
  view.setUint32(20, 2, false)
  out.set(data, 24)
  return out
}

function buildCaf(samples: number[]): Uint8Array {
  const data = new Uint8Array(samples.length * 2)
  const dataView = new DataView(data.buffer)
  samples.forEach((sample, index) => dataView.setInt16(index * 2, sample, false))
  const desc = new Uint8Array(32)
  const descView = new DataView(desc.buffer)
  descView.setFloat64(0, 44100, false)
  ascii(desc, 8, 'lpcm')
  descView.setUint32(12, 0, false)
  descView.setUint32(16, 4, false)
  descView.setUint32(20, 1, false)
  descView.setUint32(24, 2, false)
  descView.setUint32(28, 16, false)
  const out = new Uint8Array(8 + 12 + 32 + 12 + 4 + data.length)
  const view = new DataView(out.buffer)
  ascii(out, 0, 'caff')
  view.setUint16(4, 1, false)
  ascii(out, 8, 'desc')
  view.setUint32(16, 32, false)
  out.set(desc, 20)
  const pos = 52
  ascii(out, pos, 'data')
  view.setUint32(pos + 4, 0, false)
  view.setUint32(pos + 8, 4 + data.length, false)
  out.set(data, pos + 16)
  return out
}

describe('pcm-audio-preview 第九轮(AU/CAF 转 WAV)', () => {
  it('识别可转码音频扩展名', () => {
    for (const ext of ['aif', 'aiff', 'aifc', 'au', 'snd', 'caf', '.AU']) {
      expect(isPcmAudioExt(ext), ext).toBe(true)
    }
    for (const ext of ['mp3', 'wav', 'flac', 'ogg']) {
      expect(isPcmAudioExt(ext), ext).toBe(false)
    }
  })

  it('AU 16-bit 双声道大端 PCM 转标准 WAV', () => {
    const wav = pcmAudioBytesToWav(buildAu([256, -256, 1024, -1024]), 'au')
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...wav.subarray(8, 12))).toBe('WAVE')
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(view.getUint16(22, true)).toBe(2)
    expect(view.getUint32(24, true)).toBe(8000)
    expect(view.getInt16(44, true)).toBe(256)
    expect(view.getInt16(46, true)).toBe(-256)
    expect(view.getInt16(48, true)).toBe(1024)
    expect(view.getInt16(50, true)).toBe(-1024)
  })

  it('CAF lpcm 双声道大端 PCM 转标准 WAV', () => {
    const wav = pcmAudioBytesToWav(buildCaf([300, -300, 600, -600]), 'caf')
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(view.getUint16(22, true)).toBe(2)
    expect(view.getUint32(24, true)).toBe(44100)
    expect(view.getInt16(44, true)).toBe(300)
    expect(view.getInt16(46, true)).toBe(-300)
  })

  it('损坏头与未知格式给出错误', () => {
    expect(() => pcmAudioBytesToWav(encoder.encode('bad'), 'au')).toThrow()
    expect(() => pcmAudioBytesToWav(encoder.encode('bad'), 'caf')).toThrow()
    expect(() => pcmAudioBytesToWav(new Uint8Array(4), 'mp3')).toThrow()
  })
})
