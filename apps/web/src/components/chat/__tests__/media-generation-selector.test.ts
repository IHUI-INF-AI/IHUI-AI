// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 选择器模态判据行为锁(2026-11-21 立,2026-12-21 更新)。
 *
 * 锁四条边界:
 *   ① 视频、音频、图像等面向用户的用途分类全部保留(不再按"通没通"把整类藏掉);
 *   ② 只挡 embedding/rerank/guard/other 流水线中间件与 legacy 旧代;
 *   ③ 高频限流的免费对话档仍不进默认列表;
 *   ④ 视觉(vision)与语音/OCR 档同样展示,发送侧按类型处理。
 * 另锁 `isExecutableMediaModel` 仍保持只认真实生成通道前缀,给独立生成页用。
 */

import { describe, expect, it } from 'vitest'

import { isExecutableMediaModel, isSelectableChatModel } from '@ihui/shared'

describe('isExecutableMediaModel', () => {
  it('只认 agnes 图像生成通道前缀(含裸名形态)', () => {
    expect(isExecutableMediaModel('agnes/agnes-image-2.5-flash', 'image')).toBe(true)
    expect(isExecutableMediaModel('agnes/agnes-image-2.1-flash', 'image')).toBe(true)
    expect(isExecutableMediaModel('agnes-image-2.5-flash', 'image')).toBe(true)
  })

  it('执行判据仍只认已验证通道;选择器分类已不受它限制', () => {
    expect(isExecutableMediaModel('agnes/agnes-video-2.5', 'video')).toBe(false)
    expect(isExecutableMediaModel('agnes/agnes-video-2.5-flash', 'video')).toBe(false)
    expect(isSelectableChatModel('video', 'standard', 'agnes/agnes-video-2.5')).toBe(true)
    expect(isSelectableChatModel('video', 'standard', 'agnes/agnes-video-2.5-flash')).toBe(true)
  })

  it('非生成器 / 需参考图的图像视频档不算有通道', () => {
    expect(isExecutableMediaModel('@cf/runwayml/stable-diffusion-v1-5-inpainting', 'image')).toBe(
      false,
    )
    expect(isExecutableMediaModel('nvidia/ai-synthetic-video-detector', 'video')).toBe(false)
    expect(isExecutableMediaModel('@cf/black-forest-labs/flux-1-schnell', 'image')).toBe(false)
  })

  it('非图像/视频类别不受通道判据影响', () => {
    expect(isExecutableMediaModel('@cf/myshell-ai/melotts', 'tts')).toBe(true)
    expect(isExecutableMediaModel('@cf/openai/whisper-large-v3-turbo', 'asr')).toBe(true)
    expect(isExecutableMediaModel('any/ocr-model', 'ocr')).toBe(true)
    expect(isExecutableMediaModel('openai/gpt-5.5', 'chat')).toBe(true)
  })
})

describe('isSelectableChatModel 第三判据', () => {
  it('视频、图像、音频等面向用户的用途分类全部展示', () => {
    expect(isSelectableChatModel('image', 'standard', 'agnes/agnes-image-2.5-flash')).toBe(true)
    expect(isSelectableChatModel('video', 'standard', 'agnes/agnes-video-2.5-flash')).toBe(true)
    expect(isSelectableChatModel('video', 'standard', 'seedance-2-0')).toBe(true)
    expect(isSelectableChatModel('video', 'standard', 'kling-video-v3')).toBe(true)
    expect(
      isSelectableChatModel('image', 'standard', '@cf/runwayml/stable-diffusion-v1-5-inpainting'),
    ).toBe(true)
  })

  it('高频限流的免费档不展示,稳定的对话档展示', () => {
    expect(isSelectableChatModel('chat', 'standard', 'pollinations/openai-fast')).toBe(false)
    expect(
      isSelectableChatModel('chat', 'latest', 'openrouter/inclusionai/ling-3.2-flash:free'),
    ).toBe(false)
    expect(
      isSelectableChatModel('chat', 'latest', 'openrouter/baidu/ernie-5.5-flash-preview:free'),
    ).toBe(true)
    expect(isSelectableChatModel('chat', 'standard', 'openrouter/particle-ai/particle-1:free')).toBe(
      true,
    )
  })

  it('语音/OCR 档同样展示,不再因暂时没有通道整类隐藏', () => {
    expect(isSelectableChatModel('tts', 'standard', '@cf/myshell-ai/melotts')).toBe(true)
    expect(isSelectableChatModel('tts', 'standard', 'gemini/gemini-3.8-flash-tts')).toBe(true)
    expect(isSelectableChatModel('asr', 'standard', '@cf/openai/whisper-large-v3-turbo')).toBe(
      true,
    )
    expect(isSelectableChatModel('ocr', 'standard', 'qwen/qwen-vl-ocr')).toBe(true)
  })

  it('原有判据不变:legacy 与中间件一概不展示', () => {
    expect(isSelectableChatModel('chat', 'legacy', 'agnes/agnes-2.5-flash')).toBe(false)
    for (const category of ['embedding', 'rerank', 'guard', 'other'] as const) {
      expect(isSelectableChatModel(category, 'standard', 'x/y')).toBe(false)
    }
    expect(isSelectableChatModel('chat', 'latest', 'openai/gpt-5.5')).toBe(true)
    expect(isSelectableChatModel('vision', 'standard', 'opencode/nemotron-3.5-super-vl-free')).toBe(
      true,
    )
  })

  it('不传 modelId 时不下架任何模态档(向后兼容)', () => {
    expect(isSelectableChatModel('image', 'standard')).toBe(true)
    expect(isSelectableChatModel('video', 'standard')).toBe(true)
    expect(isSelectableChatModel('image', 'legacy')).toBe(false)
    expect(isSelectableChatModel('embedding', 'latest')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
