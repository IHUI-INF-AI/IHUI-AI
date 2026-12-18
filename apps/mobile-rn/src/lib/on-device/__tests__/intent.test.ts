// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { buildIntentPrompt, combineSignals, parseIntentLabel, signalsToTools } from '../intent'

describe('parseIntentLabel', () => {
  it('识别四个标签词', () => {
    expect(parseIntentLabel('UI')).toBe('ui')
    expect(parseIntentLabel('API')).toBe('api')
    expect(parseIntentLabel('BOTH')).toBe('both')
    expect(parseIntentLabel('NONE')).toBe('none')
  })

  it('容错 markdown 与前后缀', () => {
    expect(parseIntentLabel('标签：**UI**')).toBe('ui')
    expect(parseIntentLabel('结果: API\n')).toBe('api')
    expect(parseIntentLabel('我认为是 BOTH 。')).toBe('both')
  })

  it('不把 BUILD 里的 UI 片段误判成标签', () => {
    expect(parseIntentLabel('BUILD')).toBe('none')
    expect(parseIntentLabel('')).toBe('none')
  })
})

describe('combineSignals', () => {
  it('关键词与模型取并集', () => {
    expect(combineSignals({ ui: true, api: false }, { ui: false, api: true })).toEqual({
      ui: true,
      api: true,
    })
  })

  it('无模型结果时保留关键词原判', () => {
    expect(combineSignals({ ui: false, api: true }, null)).toEqual({ ui: false, api: true })
  })
})

describe('signalsToTools', () => {
  it('ui 命中带整族 7 个 mobile_ui 工具', () => {
    const tools = signalsToTools({ ui: true, api: false })
    expect(tools).toHaveLength(7)
    expect(tools.every((name) => name.startsWith('mobile_ui_'))).toBe(true)
  })

  it('api 命中带成对的两个入口工具', () => {
    expect(signalsToTools({ ui: false, api: true })).toEqual([
      'api_endpoints_search',
      'api_endpoint_call',
    ])
  })

  it('空信号返回空数组(调用方据此完全不传 agentTools)', () => {
    expect(signalsToTools({ ui: false, api: false })).toEqual([])
  })
})

describe('buildIntentPrompt', () => {
  it('使用 ChatML 模板并截断超长输入', () => {
    const prompt = buildIntentPrompt('打开设置'.repeat(300))
    expect(prompt.startsWith('<|im_start|>system')).toBe(true)
    expect(prompt).toContain('<|im_start|>assistant')
    expect(prompt.length).toBeLessThan(1200)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
