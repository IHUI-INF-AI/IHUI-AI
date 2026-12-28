// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  computeOfficialRate,
  lookupOfficialListPrice,
  officialListLookupKey,
} from '../pricing/official-list-price.js'

describe('厂商官方牌价基准倍率', () => {
  it('按渠道前缀归一后仍能命中官方牌价', () => {
    expect(officialListLookupKey('anthropic/claude-opus-5')).toBe('claude-opus-5')
    expect(officialListLookupKey('swiftapi/kimi-k3-1-pro')).toBe('kimi-k3-1-pro')
    expect(lookupOfficialListPrice('aihubmix/kimi-k3')?.inputPer1k).toBe(2)
    expect(lookupOfficialListPrice('aihubmix/kimi-k3')?.outputPer1k).toBe(10)
    expect(lookupOfficialListPrice('~anthropic/claude-opus-latest')?.inputYuanPerMillion).toBe(28.8)
    expect(lookupOfficialListPrice('~openai/gpt-astra-latest')?.inputYuanPerMillion).toBe(57.6)
    expect(lookupOfficialListPrice('~google/gemini-flash-latest')?.outputYuanPerMillion).toBe(54)
  })

  it('Claude Opus 5 用标准价 5/25 美元,不用 Fast mode 的 10/50', () => {
    const quote = lookupOfficialListPrice('claude-opus-5')
    expect(quote?.inputYuanPerMillion).toBe(36)
    expect(quote?.outputYuanPerMillion).toBe(180)
    const rate = computeOfficialRate('openrouter/claude-opus-5', {
      inputPer1k: 10.8,
      outputPer1k: 54,
    })
    expect(rate?.inputMultiplier).toBe(3)
    expect(rate?.outputMultiplier).toBe(3)
  })

  it('Kimi K3 与我方现价换算为 0.27x,修正后 0.30x', () => {
    const now = computeOfficialRate('swiftapi/kimi-k3', {
      inputPer1k: 0.54,
      outputPer1k: 2.7,
    })
    expect(now?.inputMultiplier).toBe(0.27)
    expect(now?.outputMultiplier).toBe(0.27)
    const fixed = computeOfficialRate('swiftapi/kimi-k3', {
      inputPer1k: 0.6,
      outputPer1k: 3,
    })
    expect(fixed?.inputMultiplier).toBe(0.3)
    expect(fixed?.outputMultiplier).toBe(0.3)
  })

  it('Kimi K3.1 Pro 修正到官方价 0.30x', () => {
    const rate = computeOfficialRate('swiftapi/kimi-k3.1-pro', {
      inputPer1k: 0.39,
      outputPer1k: 2.04,
    })
    expect(rate?.inputMultiplier).toBe(0.3)
    expect(rate?.outputMultiplier).toBe(0.3)
  })

  it('未收录官方价的模型返回 null,不拿售价冒充官方价', () => {
    expect(lookupOfficialListPrice('some-unknown-model')).toBeNull()
    expect(computeOfficialRate('some-unknown-model', { inputPer1k: 1, outputPer1k: 2 })).toBeNull()
  })

  it('Claude Fable 5 按官方 $10/$50 修正,Fable 5.2 维持 $8/$40', () => {
    const fable5 = lookupOfficialListPrice('claude-fable-5')
    expect(fable5?.inputYuanPerMillion).toBe(72)
    expect(fable5?.outputYuanPerMillion).toBe(360)
    const fable52 = lookupOfficialListPrice('claude-fable-5-2')
    expect(fable52?.inputYuanPerMillion).toBe(57.6)
    expect(fable52?.outputYuanPerMillion).toBe(288)
  })

  it('Claude 5.5/5.6 与 Haiku 4.5/5.5 按官方牌价命中', () => {
    expect(lookupOfficialListPrice('claude-opus-5-5')?.inputYuanPerMillion).toBe(28.8)
    expect(lookupOfficialListPrice('claude-opus-5.6')?.outputYuanPerMillion).toBe(144)
    expect(lookupOfficialListPrice('claude-sonnet-5.5')?.inputYuanPerMillion).toBe(14.4)
    expect(lookupOfficialListPrice('claude-haiku-5-5')?.inputYuanPerMillion).toBe(0.72)
    expect(lookupOfficialListPrice('claude-haiku-4-5')?.outputYuanPerMillion).toBe(36)
  })

  it('OpenAI 与 Gemini 4 按标准短上下文官方牌价命中', () => {
    expect(lookupOfficialListPrice('gpt-6.3-astra')?.inputYuanPerMillion).toBe(57.6)
    expect(lookupOfficialListPrice('gpt-6.3-astra')?.outputYuanPerMillion).toBe(288)
    expect(lookupOfficialListPrice('gpt-6.2-sol')?.inputYuanPerMillion).toBe(14.4)
    expect(lookupOfficialListPrice('gpt-6.1-terra')?.inputYuanPerMillion).toBe(7.2)
    expect(lookupOfficialListPrice('gpt-6-luna')?.outputYuanPerMillion).toBe(3.6)
    expect(lookupOfficialListPrice('gemini-4-carbon')?.inputYuanPerMillion).toBe(28.8)
    expect(lookupOfficialListPrice('gemini-4-neon')?.outputYuanPerMillion).toBe(108)
    expect(lookupOfficialListPrice('gemini-4-hydrogen')?.inputYuanPerMillion).toBe(10.8)
    expect(lookupOfficialListPrice('gemini-3.8-flash')?.inputYuanPerMillion).toBe(10.8)
  })

  it('国内主流模型按官方人民币牌价命中', () => {
    expect(lookupOfficialListPrice('glm-5.3')?.inputYuanPerMillion).toBe(8)
    expect(lookupOfficialListPrice('glm-5p3-flash')?.outputYuanPerMillion).toBe(2.8)
    expect(lookupOfficialListPrice('glm-5.3-flashx')?.outputYuanPerMillion).toBe(7)
    expect(lookupOfficialListPrice('qwen4-max')?.inputYuanPerMillion).toBe(10)
    expect(lookupOfficialListPrice('qwen3.8-max-0902')?.outputYuanPerMillion).toBe(36)
    expect(lookupOfficialListPrice('qwen3.8-27b')?.inputYuanPerMillion).toBe(3)
    expect(lookupOfficialListPrice('deepseek-v4-pro')?.outputYuanPerMillion).toBe(27)
    expect(lookupOfficialListPrice('deepseek-flash')?.inputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('minimax-m3')?.inputYuanPerMillion).toBe(4.2)
    expect(lookupOfficialListPrice('MiniMaxAI/MiniMax-M3.1-Flash')?.outputYuanPerMillion).toBe(4.32)
    expect(lookupOfficialListPrice('minimax-m2.7-highspeed')?.inputYuanPerMillion).toBe(4.2)
    expect(lookupOfficialListPrice('kimi-k3.1-pro-highspeed')?.outputYuanPerMillion).toBe(136)
    expect(lookupOfficialListPrice('kimi-k2.7-code')?.inputYuanPerMillion).toBe(6.5)
    expect(lookupOfficialListPrice('grok-4.6')?.outputYuanPerMillion).toBe(43.2)
    expect(lookupOfficialListPrice('Doubao-Seed-2.1-Pro')?.outputYuanPerMillion).toBe(30)
    expect(lookupOfficialListPrice('bytedance-seed/seed-2-1-turbo')?.inputYuanPerMillion).toBe(3)
    expect(lookupOfficialListPrice('doubao-seed-2.1-turbo')?.inputYuanPerMillion).toBe(3)
    expect(lookupOfficialListPrice('xiaomi/mimo-v2.6-flash')?.outputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('stepfun/step-5-preview')?.outputYuanPerMillion).toBe(20)
    expect(lookupOfficialListPrice('deepseek-v4-pro-official')?.inputYuanPerMillion).toBe(9)
    expect(lookupOfficialListPrice('deepseek-v41-flash-1017')?.outputYuanPerMillion).toBe(8)
    expect(lookupOfficialListPrice('hy4flash')?.inputYuanPerMillion).toBe(0.5)
    expect(lookupOfficialListPrice('hy4')?.outputYuanPerMillion).toBe(18)
    expect(lookupOfficialListPrice('hy4-preview')?.inputYuanPerMillion).toBe(6)
    expect(lookupOfficialListPrice('hy3')?.outputYuanPerMillion).toBe(4)
  })

  it('批处理模型按厂商已公告折扣换算官方牌价,未核实厂商仍为 null', () => {
    expect(lookupOfficialListPrice('claude-opus-5:batch')?.inputYuanPerMillion).toBe(18)
    expect(lookupOfficialListPrice('gpt-6.2-sol:batch')?.outputYuanPerMillion).toBe(36)
    expect(lookupOfficialListPrice('gemini-4-neon:batch')?.inputYuanPerMillion).toBe(10.8)
    expect(lookupOfficialListPrice('grok-4.6:batch')?.outputYuanPerMillion).toBe(34.56)
    expect(lookupOfficialListPrice('deepseek-v4.1-flash:batch')).toBeNull()
  })

  it('扩展到 OpenAI/Gemini/Kimi/GLM/Qwen/MiniMax/MiMo 等厂商当前与历史官方牌价', () => {
    expect(lookupOfficialListPrice('openai/gpt-6-astra')?.inputYuanPerMillion).toBe(72)
    expect(lookupOfficialListPrice('openai/gpt-chat-latest')?.outputYuanPerMillion).toBe(216)
    expect(lookupOfficialListPrice('gemini-3.5-flash-lite')?.outputYuanPerMillion).toBe(18)
    expect(lookupOfficialListPrice('models/gemini-robotics-er-2-preview')?.inputYuanPerMillion).toBe(14.4)
    expect(lookupOfficialListPrice('kimi-k3.2-flash')?.inputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('workbuddy/kimi-k3-1')?.outputYuanPerMillion).toBe(68)
    expect(lookupOfficialListPrice('glm-4.7')?.inputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('qwen-plus-2025-07-14')?.outputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('qwen3.5-plus-2026-02-15')?.outputYuanPerMillion).toBe(4.8)
    expect(lookupOfficialListPrice('minimax-m4')?.inputYuanPerMillion).toBe(5)
    expect(lookupOfficialListPrice('mimo-v2.5-pro')?.outputYuanPerMillion).toBe(6)
    expect(lookupOfficialListPrice('deepseek-v4-flash-free')?.inputYuanPerMillion).toBe(2)
  })

  it('补齐别名与历史型号官方牌价,避免因模型名差异漏匹配', () => {
    expect(lookupOfficialListPrice('gpt-6.1-sol-pro')?.inputYuanPerMillion).toBe(14.4)
    expect(lookupOfficialListPrice('gpt-6.1-sol-pro')?.outputYuanPerMillion).toBe(72)
    expect(lookupOfficialListPrice('gpt-6.1-terra-pro')?.inputYuanPerMillion).toBe(7.2)
    expect(lookupOfficialListPrice('gpt-6.2-sol-pro')?.outputYuanPerMillion).toBe(72)
    expect(lookupOfficialListPrice('gpt-6.2-astra-pro')?.outputYuanPerMillion).toBe(288)
    expect(lookupOfficialListPrice('gpt-6.2-astra-pro:batch')?.inputYuanPerMillion).toBeCloseTo(28.8, 6)
    expect(lookupOfficialListPrice('gpt-6.1-terra-pro:batch')?.outputYuanPerMillion).toBeCloseTo(18, 6)
    expect(lookupOfficialListPrice('qwen-plus-2025-01-25')?.inputYuanPerMillion).toBe(0.8)
    expect(lookupOfficialListPrice('qwen-plus-2025-01-25')?.outputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('qwen-plus-2025-01-25:batch')).toBeNull()
    expect(lookupOfficialListPrice('qwen3.8-max-prime')?.inputYuanPerMillion).toBe(24)
    expect(lookupOfficialListPrice('qwen3.8-max-prime')?.outputYuanPerMillion).toBe(72)
    expect(lookupOfficialListPrice('cmaas-qwen3.8-flash')?.inputYuanPerMillion).toBe(3.2)
    expect(lookupOfficialListPrice('cmaas-qwen3.8-flash')?.outputYuanPerMillion).toBe(10)
    expect(lookupOfficialListPrice('glm-5.3-prime')?.inputYuanPerMillion).toBe(16)
    expect(lookupOfficialListPrice('z-ai/glm-5.3-prime')?.outputYuanPerMillion).toBe(56)
    expect(lookupOfficialListPrice('kimi-k2-thinking')?.inputYuanPerMillion).toBe(4)
    expect(lookupOfficialListPrice('kimi-k2-thinking')?.outputYuanPerMillion).toBe(16)
    expect(lookupOfficialListPrice('deepseek-chat')?.inputYuanPerMillion).toBe(2)
    expect(lookupOfficialListPrice('deepseek-chat')?.outputYuanPerMillion).toBe(3)
    expect(lookupOfficialListPrice('deepseek-chat-v3-0324')?.outputYuanPerMillion).toBe(8)
    expect(lookupOfficialListPrice('deepseek-chat-v3.1')?.inputYuanPerMillion).toBe(4)
    expect(lookupOfficialListPrice('deepseek-r1-0528')?.outputYuanPerMillion).toBe(16)
    expect(lookupOfficialListPrice('siliconflow/deepseek-r1')?.inputYuanPerMillion).toBe(4)
    expect(lookupOfficialListPrice('deepseek-v4-flash-0731')?.inputYuanPerMillion).toBe(3)
    expect(lookupOfficialListPrice('deepseek-v4-flash-0731')?.outputYuanPerMillion).toBe(9)
    expect(lookupOfficialListPrice('deepseek-v4-flash-0731:batch')).toBeNull()
    expect(lookupOfficialListPrice('hy4std')?.outputYuanPerMillion).toBe(18)
  })

  it('扩展到 Cohere/Mistral/Perplexity/Meta/Upstage/Bedrock/Liquid/Morph/Reka 等海外官方牌价', () => {
    expect(lookupOfficialListPrice('cohere/command-r-08-2024')?.inputYuanPerMillion).toBe(1.08)
    expect(lookupOfficialListPrice('mistralai/mistral-large-2512')?.outputYuanPerMillion).toBe(10.8)
    expect(lookupOfficialListPrice('sonar')?.inputYuanPerMillion).toBe(1.8)
    expect(lookupOfficialListPrice('sonar-pro')).toBeNull()
    expect(lookupOfficialListPrice('muse-wonder-1.0')?.outputYuanPerMillion).toBe(144)
    expect(lookupOfficialListPrice('solar-pro4')?.inputYuanPerMillion).toBe(2.16)
    expect(lookupOfficialListPrice('nova-2-lite-v1')?.outputYuanPerMillion).toBe(18)
    expect(lookupOfficialListPrice('liquid/lfm-3-1.7b:free')?.inputYuanPerMillion).toBe(0.576)
    expect(lookupOfficialListPrice('morph-v3-large')?.outputYuanPerMillion).toBe(13.68)
    expect(lookupOfficialListPrice('reka-flash-3')?.outputYuanPerMillion).toBe(1.44)
    expect(lookupOfficialListPrice('agnes-3.0-flash')?.inputYuanPerMillion).toBe(0.36)
  })

  it('Batch 折扣按精确型号核定:Kimi 6 折、GLM/Qwen/Mistral/Nova 5 折,不支持型号返回 null', () => {
    const kimiBatch = lookupOfficialListPrice('moonshotai/kimi-k3.1-pro:batch')
    expect(kimiBatch?.inputYuanPerMillion).toBeCloseTo(7.8, 6)
    expect(kimiBatch?.outputYuanPerMillion).toBeCloseTo(40.8, 6)
    expect(lookupOfficialListPrice('kimi-k3.1-pro-highspeed:batch')).toBeNull()
    expect(lookupOfficialListPrice('kimi-k3.2-flash:batch')).toBeNull()
    expect(lookupOfficialListPrice('z-ai/glm-5.3:batch')?.inputYuanPerMillion).toBe(4)
    expect(lookupOfficialListPrice('z-ai/glm-5.3-flash:batch')?.outputYuanPerMillion).toBeCloseTo(1.4, 6)
    expect(lookupOfficialListPrice('qwen-plus:batch')?.inputYuanPerMillion).toBe(0.4)
    expect(lookupOfficialListPrice('qwen3.8-max:batch')?.outputYuanPerMillion).toBe(18)
    expect(lookupOfficialListPrice('qwen3.8-max-0902:batch')).toBeNull()
    expect(lookupOfficialListPrice('qwen3.8-27b:batch')).toBeNull()
    expect(lookupOfficialListPrice('mistralai/mistral-medium-3-5:batch')?.inputYuanPerMillion).toBe(5.4)
    expect(lookupOfficialListPrice('nova-2-lite-v1:batch')?.outputYuanPerMillion).toBe(9)
    expect(lookupOfficialListPrice('mimo-v2.6-pro:batch')?.inputYuanPerMillion).toBe(1.5)
    expect(lookupOfficialListPrice('mimo-v2.6-pro-ultraspeed:batch')).toBeNull()
    expect(lookupOfficialListPrice('morph/morph-v3-large:batch')).toBeNull()
  })

  it('Azure ML 版本化注册路径取型号名而非版本号', () => {
    expect(officialListLookupKey('azureml://registries/azure-openai/models/gpt-4o/versions/2')).toBe('gpt-4o')
    expect(lookupOfficialListPrice('azureml://registries/azure-openai/models/gpt-4o/versions/2')?.inputYuanPerMillion).toBe(18)
    expect(lookupOfficialListPrice('azureml://registries/azure-openai/models/gpt-4o-mini/versions/1')?.outputYuanPerMillion).toBe(4.32)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
