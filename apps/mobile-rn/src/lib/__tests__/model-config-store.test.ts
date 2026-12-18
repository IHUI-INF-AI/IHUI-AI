// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it } from 'vitest'

import { DEFAULT_MODEL_CONFIG, resolveModelConfig } from '../model-config'
import { useModelConfigStore } from '../../stores/model-config-store'

describe('model-config-store 会话级覆盖', () => {
  beforeEach(() => {
    useModelConfigStore.setState({ defaults: {}, byConversation: {} })
  })

  it('会话参数只落在该会话，其他会话仍用默认', () => {
    useModelConfigStore.getState().setParam('c1', 'temperature', 0.25)
    const state = useModelConfigStore.getState()
    expect(state.byConversation.c1).toEqual({ temperature: 0.25 })
    expect(resolveModelConfig(state.defaults, state.byConversation.c1).temperature).toBe(0.25)
    expect(resolveModelConfig(state.defaults, state.byConversation.c2).temperature).toBe(
      DEFAULT_MODEL_CONFIG.temperature,
    )
  })

  it('清空某个键会删除覆盖并回落默认，不留下 undefined 假覆盖', () => {
    const store = useModelConfigStore.getState()
    store.setParam('c1', 'topK', 40)
    store.setParam('c1', 'topK', undefined)
    const state = useModelConfigStore.getState()
    expect(state.byConversation.c1).toBeUndefined()
    expect(resolveModelConfig(state.defaults).topK).toBeUndefined()
  })

  it('systemPrompt 去首尾空白，空串视为未设置', () => {
    const store = useModelConfigStore.getState()
    store.setParam('c1', 'systemPrompt', '  你是翻译官  ')
    expect(useModelConfigStore.getState().byConversation.c1?.systemPrompt).toBe('你是翻译官')
    store.setParam('c1', 'systemPrompt', '   ')
    expect(useModelConfigStore.getState().byConversation.c1).toBeUndefined()
  })

  it('会话 id 为空写全局默认；clearConversation 只清指定会话', () => {
    const store = useModelConfigStore.getState()
    store.setParam(null, 'topP', 0.4)
    store.setParam('c1', 'temperature', 0.1)
    store.setParam('c2', 'temperature', 0.2)
    expect(useModelConfigStore.getState().defaults).toEqual({ topP: 0.4 })

    useModelConfigStore.getState().clearConversation('c1')
    const state = useModelConfigStore.getState()
    expect(state.byConversation.c1).toBeUndefined()
    expect(state.byConversation.c2).toEqual({ temperature: 0.2 })
    expect(resolveModelConfig(state.defaults, state.byConversation.c2).topP).toBe(0.4)
  })

  it('非有限数字不写入，避免把 NaN 发上游', () => {
    const store = useModelConfigStore.getState()
    store.setParam('c1', 'temperature', Number.NaN)
    store.setParam('c1', 'topP', Number.POSITIVE_INFINITY)
    expect(useModelConfigStore.getState().byConversation.c1).toBeUndefined()
  })

  it('promoteToDefaults 把会话覆盖并入全局默认并清掉会话覆盖', () => {
    const store = useModelConfigStore.getState()
    store.setParam(null, 'topP', 0.4)
    store.setParam('c1', 'temperature', 1.1)
    store.setParam('c1', 'systemPrompt', '你是老师')
    useModelConfigStore.getState().promoteToDefaults('c1')

    const state = useModelConfigStore.getState()
    expect(state.defaults).toEqual({ topP: 0.4, temperature: 1.1, systemPrompt: '你是老师' })
    expect(state.byConversation.c1).toBeUndefined()
    expect(resolveModelConfig(state.defaults).temperature).toBe(1.1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
