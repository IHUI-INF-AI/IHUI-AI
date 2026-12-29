// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { OnDeviceEngine } from '../types'

const mockState = vi.hoisted(() => ({ hasModel: true, output: 'UI' }))

vi.mock('../device', () => ({
  probeDeviceCapability: async () => ({
    platform: 'ios',
    osVersion: '18.0',
    apiLevel: null,
    memoryGb: 8,
    supported: true,
    reason: null,
  }),
}))

vi.mock('../model-store', () => ({
  hasModelFile: () => mockState.hasModel,
  getModelBytes: () => 1_100_000_000,
  modelFilePath: () => 'mock://model.gguf',
}))

import {
  __resetOnDeviceForTests,
  ensureOnDeviceReady,
  getOnDeviceStatus,
  isOnDeviceReady,
  prepareOutbound,
  resolveAgentToolsFor,
  tryOfflineReply,
  warmIntent,
} from '../facade'
import { registerOnDeviceEngineFactory } from '../engine'

function createFakeEngine(): OnDeviceEngine {
  return {
    id: 'fake-llama',
    load: vi.fn(async () => {}),
    generate: vi.fn(async () => mockState.output),
    release: vi.fn(async () => {}),
    isLoaded: () => true,
  }
}

let fakeEngine: OnDeviceEngine

beforeEach(() => {
  __resetOnDeviceForTests()
  mockState.hasModel = true
  mockState.output = 'UI'
  fakeEngine = createFakeEngine()
  registerOnDeviceEngineFactory(() => fakeEngine)
})

describe('端侧门面', () => {
  it('关键词命中时零成本短路,不走模型', async () => {
    await warmIntent('打开设置页')
    expect(fakeEngine.generate).not.toHaveBeenCalled()
    expect(resolveAgentToolsFor('打开设置页')).toHaveLength(7)
  })

  it('关键词未命中时由端侧模型补漏并缓存', async () => {
    await warmIntent('把当前这块屏幕收起来')
    expect(fakeEngine.generate).toHaveBeenCalledTimes(1)
    expect(resolveAgentToolsFor('把当前这块屏幕收起来')).toHaveLength(7)
    expect(getOnDeviceStatus().state).toBe('ready')
  })

  it('画布意图零成本携带 canvas_ops', () => {
    const tools = resolveAgentToolsFor('在画布加一个文本节点')
    expect(tools).toContain('canvas_ops')
    expect(fakeEngine.generate).not.toHaveBeenCalled()
  })

  it('模型输出 NONE 时不带任何 agentTools', async () => {
    mockState.output = 'NONE'
    await warmIntent('今天天气怎么样')
    expect(resolveAgentToolsFor('今天天气怎么样')).toEqual([])
  })

  it('没有注册引擎时整层降级,不抛错', async () => {
    __resetOnDeviceForTests()
    registerOnDeviceEngineFactory(null)
    await expect(ensureOnDeviceReady()).resolves.toBe(false)
    expect(isOnDeviceReady()).toBe(false)
    expect(getOnDeviceStatus().state).toBe('no_engine')
    expect(resolveAgentToolsFor('你好')).toEqual([])
  })

  it('模型文件缺失时状态为 no_model', async () => {
    mockState.hasModel = false
    await expect(ensureOnDeviceReady()).resolves.toBe(false)
    expect(getOnDeviceStatus().state).toBe('no_model')
  })

  it('离线兜底只在引擎就绪时返回文本', async () => {
    mockState.output = '当前离线,这块内容需要联网确认。'
    const reply = await tryOfflineReply('帮我查一下订单')
    expect(reply).toContain('当前离线')
  })

  it('脱敏出口只改出站副本', () => {
    const outbound = prepareOutbound('身份证 11010519491231002X')
    expect(outbound.text).toBe('身份证 110***********002X')
    expect(outbound.redacted).toBe(true)
    expect(outbound.hits).toEqual([{ kind: 'id_card', count: 1 }])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
