// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { buildMasterPersonaPatch, type MasterPersonaSnapshot } from '../master-persona-options'

const EMPTY: MasterPersonaSnapshot = {
  style: null,
  proactivity: null,
  preferredName: null,
  modelTier: null,
  modelTierModels: { auto: null, fast: null, strong: null },
}

describe('buildMasterPersonaPatch', () => {
  it('只提交真正变化的档位，不把未加载的默认偏好整包覆盖到服务端', () => {
    const patch = buildMasterPersonaPatch(EMPTY, {
      ...EMPTY,
      modelTier: 'strong',
      modelTierModels: { auto: null, fast: null, strong: 'qoder/gfmodel' },
    })
    expect(patch).toEqual({
      modelTier: 'strong',
      modelTierModels: { strong: 'qoder/gfmodel' },
    })
  })

  it('档位模型按档位逐个比较，只提交发生变化的档位', () => {
    const current: MasterPersonaSnapshot = {
      style: 'brief',
      proactivity: 'proactive',
      preferredName: '李总',
      modelTier: 'fast',
      modelTierModels: { auto: 'doubao/a', fast: 'qoder/fast', strong: null },
    }
    const patch = buildMasterPersonaPatch(current, {
      ...current,
      modelTierModels: { auto: 'doubao/a', fast: null, strong: 'workbuddy/strong' },
    })
    expect(patch).toEqual({
      modelTierModels: { fast: null, strong: 'workbuddy/strong' },
    })
  })

  it('全部相同时返回空补丁，不覆盖任何服务端偏好', () => {
    expect(buildMasterPersonaPatch(EMPTY, { ...EMPTY })).toEqual({})
  })
})