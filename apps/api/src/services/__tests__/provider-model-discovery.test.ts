// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect } from 'vitest'
import { isLikelyChatModel, pickChatModelCandidates } from '../provider-model-discovery.js'

describe('provider model discovery', () => {
  it('过滤 embedding/语音/图像/视频/重排/审核等非对话模型', () => {
    const excluded = [
      'text-embedding-3-small',
      'tts-1',
      'tts-1-hd',
      'whisper-1',
      'gpt-4o-mini-transcribe',
      'gpt-4o-realtime-preview',
      'dall-e-3',
      'gpt-image-1',
      'omni-moderation-latest',
      'rerank-v3',
      'sora-2',
      'veo-3',
      'imagen-4',
      'wanx2.1-t2i-turbo',
      'cogview-4',
      'stable-diffusion-xl',
      'flux-pro',
      'suno-music',
      'some-video-model',
    ]
    for (const id of excluded) {
      expect(isLikelyChatModel(id), id).toBe(false)
    }
  })

  it('对话模型保留，包含推理/多模态对话/带厂商前缀模型', () => {
    const kept = [
      'deepseek-chat',
      'deepseek-reasoner',
      'gpt-4o',
      'gpt-4o-mini',
      'claude-3-5-sonnet',
      'gemini-2.0-flash-exp',
      'qwen-vl-max',
      'glm-4-flash',
      'moonshot-v1-8k',
      'doubao-pro-32k',
      'openrouter/auto',
      'o3-mini',
    ]
    for (const id of kept) {
      expect(isLikelyChatModel(id), id).toBe(true)
    }
  })

  it('归一化并去重、模板默认模型置顶、过滤上下文异常值、限制上限', () => {
    const candidates = pickChatModelCandidates(
      [
        { id: 'deepseek-reasoner', context_length: 64000 },
        { id: 'DeepSeek-Chat', context_length: 'bad' },
        { id: 'deepseek-chat' },
        { id: 'text-embedding-3-small', context_length: 8192 },
        { id: 'qwen-max', context_length: 10 },
      ],
      { templateDefaultModelId: 'deepseek-chat', defaultContextLength: 128000, max: 10 },
    )
    expect(candidates.map((x) => x.modelId)).toEqual([
      'deepseek-chat',
      'deepseek-reasoner',
      'qwen-max',
    ])
    expect(candidates[0]).toEqual({ modelId: 'deepseek-chat', contextLength: 128000 })
    expect(candidates[2]?.contextLength).toBe(128000)
  })

  it('超过上限时截断，仍保证默认模型在最前', () => {
    const upstream = Array.from({ length: 20 }, (_, i) => ({ id: `model-${i}` }))
    upstream.push({ id: 'deepseek-chat' })
    const candidates = pickChatModelCandidates(upstream, {
      templateDefaultModelId: 'deepseek-chat',
      max: 5,
    })
    expect(candidates).toHaveLength(5)
    expect(candidates[0]?.modelId).toBe('deepseek-chat')
  })

  it('空列表或非对象条目安全返回空数组', () => {
    expect(pickChatModelCandidates([])).toEqual([])
    expect(pickChatModelCandidates([{} as never, { id: '   ' }])).toEqual([])
  })
})
