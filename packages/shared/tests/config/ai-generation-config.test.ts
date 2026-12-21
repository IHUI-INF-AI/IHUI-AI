// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import {
  AI_GENERATION_STYLE_OPTIONS,
  AI_IMAGE_SIZES,
  AI_IMAGE_SIZES_STAR,
  AI_VIDEO_ASPECT_RATIOS,
  BYOK_PROVIDERS,
  MODEL_CONFIG_ASPECT_RATIOS,
} from '../../src/config/ai-generation-config'

describe('ai-generation-config', () => {
  it('BYOK 厂商清单 11 家且每条字段齐全', () => {
    expect(BYOK_PROVIDERS).toHaveLength(11)
    for (const p of BYOK_PROVIDERS) {
      expect(p.code).toBeTruthy()
      expect(p.baseUrl).toMatch(/^https:\/\//)
      expect(p.signupUrl).toMatch(/^https:\/\//)
    }
  })

  it('图片尺寸两种分隔写法由同一组基准尺寸派生', () => {
    expect(AI_IMAGE_SIZES).toEqual(['1024x1024', '1280x720', '720x1280'])
    expect(AI_IMAGE_SIZES_STAR).toEqual(['1024*1024', '1280*720', '720*1280'])
  })

  it('风格、视频比例与模型配置比例顺序稳定', () => {
    expect(AI_GENERATION_STYLE_OPTIONS.map((s) => s.value)).toEqual([
      'photo',
      'anime',
      'oil',
      'watercolor',
    ])
    expect(AI_VIDEO_ASPECT_RATIOS).toEqual(['16:9', '9:16', '1:1'])
    expect(MODEL_CONFIG_ASPECT_RATIOS).toEqual(['1:1', '3:4', '4:3', '16:9', '9:16'])
  })
})
