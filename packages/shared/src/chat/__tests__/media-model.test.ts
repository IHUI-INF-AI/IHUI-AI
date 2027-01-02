// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 非对话媒体模型判型 / 通道准入单一源守卫（2027-01-02）。
 *
 * 钉住三类历史误判：音频对话模型被 `audio|voice` 泛词误吞成语音合成；
 * 第三方 whisper/ocr 被无条件放行到本地 SenseVoice/RapidOCR；已禁用的 Agnes 视频档仍可执行。
 */
import { describe, expect, it } from 'vitest'
import {
  freeSpeechEngineOfModel,
  mediaKindOfModel,
  mediaModelUnavailableReason,
  mediaToolNameOfKind,
} from '../media-model'

describe('mediaKindOfModel', () => {
  it('音频对话模型不被泛词误判成语音合成', () => {
    expect(mediaKindOfModel('gpt-4o-audio-preview')).toBeNull()
    expect(mediaKindOfModel('openai/qwen-omni-voice-preview')).toBeNull()
    expect(mediaKindOfModel('auto')).toBeNull()
  })

  it('五类媒体模型按明确词根判型', () => {
    expect(mediaKindOfModel('ihui_local_media/piper-zh-huayan-tts')).toBe('speech')
    expect(mediaKindOfModel('edge/edge-xiaoxiao-tts')).toBe('speech')
    expect(mediaKindOfModel('ihui_local_media/sensevoice-small-asr')).toBe('asr')
    expect(mediaKindOfModel('openai/whisper-large-v3')).toBe('asr')
    expect(mediaKindOfModel('ihui_local_media/rapidocr-zh-local')).toBe('ocr')
    expect(mediaKindOfModel('ihui_local_media/agnes-video-local')).toBe('video')
    expect(mediaKindOfModel('pollinations/sana')).toBe('image')
  })
})

describe('freeSpeechEngineOfModel', () => {
  it('只认 Piper / Edge 免费档，付费外部 TTS 返回 null', () => {
    expect(freeSpeechEngineOfModel('ihui_local_media/piper-zh-huayan-tts')).toBe('piper')
    expect(freeSpeechEngineOfModel('edge/edge-xiaoxiao-tts')).toBe('edge')
    expect(freeSpeechEngineOfModel('minimax/speech-02-hd')).toBeNull()
    expect(freeSpeechEngineOfModel('openai/gpt-4o-mini-tts')).toBeNull()
  })
})

describe('mediaModelUnavailableReason', () => {
  it('图像 / 视频复用目录单一真相源', () => {
    expect(mediaModelUnavailableReason('image', 'pollinations/sana')).toBeNull()
    expect(mediaModelUnavailableReason('image', 'gemini/gemini-2.5-flash-image')).toContain(
      '没有接通的生成通道',
    )
    expect(mediaModelUnavailableReason('video', 'ihui_local_media/agnes-video-local')).toBeNull()
    expect(mediaModelUnavailableReason('video', 'agnes/agnes-video-2.5')).toContain(
      '没有接通的生成通道',
    )
    expect(mediaModelUnavailableReason('video', 'agnes/agnes-video-2.5-flash')).toContain(
      '没有接通的生成通道',
    )
  })

  it('ASR / OCR 只放行本地 SenseVoice / RapidOCR 引擎，不把第三方模型指到本地引擎', () => {
    expect(mediaModelUnavailableReason('asr', 'ihui_local_media/sensevoice-small-asr')).toBeNull()
    expect(mediaModelUnavailableReason('asr', 'openai/whisper-large-v3')).toContain('SenseVoice')
    expect(mediaModelUnavailableReason('ocr', 'ihui_local_media/rapidocr-zh-local')).toBeNull()
    expect(mediaModelUnavailableReason('ocr', 'qwen/qwen-vl-ocr')).toContain('RapidOCR')
  })

  it('语音合成只放行 Piper / Edge', () => {
    expect(mediaModelUnavailableReason('speech', 'ihui_local_media/piper-zh-huayan-tts')).toBeNull()
    expect(mediaModelUnavailableReason('speech', 'openai/gpt-4o-mini-tts')).toContain(
      '未接入零付费通道',
    )
  })

  it('工具名映射稳定', () => {
    expect(mediaToolNameOfKind('image')).toBe('image_generation')
    expect(mediaToolNameOfKind('speech')).toBe('voice_tts')
    expect(mediaToolNameOfKind('ocr')).toBe('ocr')
  })
})
