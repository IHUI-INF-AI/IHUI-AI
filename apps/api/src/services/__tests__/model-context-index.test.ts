// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildContextIndex,
  contextKeysForRow,
  MIN_CONTEXT_WINDOW,
  type ModelContextRow,
} from '../model-context-index-core.js'

const vendors = new Set(['swiftapi', 'openrouter', 'moonshot', 'minimax', 'siliconflow', 'zhipu'])
const row = (
  model_id: string,
  context_length: number,
  provider_code = 'openrouter',
): ModelContextRow => ({ model_id, provider_code, context_length })

describe('模型上下文窗口索引 — 只取明确上报值里的最大值', () => {
  it('同模型多通道取最大,不被 0/200K 先命中的行盖住', () => {
    const index = buildContextIndex(
      [row('gpt-6-luna', 200_000, 'swiftapi'), row('gpt-6-luna', 1_050_000)],
      vendors,
    )
    expect(index.get('|gpt-6-luna')).toBe(1_050_000)
  })

  it('32000 占位值、低于 4096 的音频字段不参与', () => {
    const index = buildContextIndex(
      [row('legacy-model', 32_000), row('whisper-large-v3', 448), row('guard', 512)],
      vendors,
    )
    expect(index.size).toBe(0)
  })

  it('带厂商命名空间的 id 同时登记裸名键,平台腿能命中', () => {
    const index = buildContextIndex([row('moonshotai/kimi-k3.1-pro', 1_048_576)], vendors)
    expect(index.get('|moonshotai/kimi-k3.1-pro')).toBe(1_048_576)
    expect(index.get('|kimi-k3.1-pro')).toBe(1_048_576)
  })

  it('路由别名没有版本号,不继承任何真实模型窗口', () => {
    const index = buildContextIndex(
      [row('auto', 2_000_000), row('default', 2_000_000), row('gmodel', 2_000_000)],
      vendors,
    )
    expect(index.size).toBe(0)
  })

  it('同裸名不同厂商按最大真实窗口收敛', () => {
    const index = buildContextIndex(
      [row('minimax/minimax-m2.7', 196_608), row('MiniMax-M2.7', 1_048_576)],
      vendors,
    )
    expect(index.get('|minimax-m2.7')).toBe(1_048_576)
  })

  it('身份键与目录聚合同源(poolModelIdentity)', () => {
    expect(contextKeysForRow(row('kimi-k3', 1_048_576, 'moonshot'), vendors)).toContain('|kimi-k3')
  })

  it('低于最小可信窗口的 4K 以下值被挡住', () => {
    expect(MIN_CONTEXT_WINDOW).toBe(4_096)
    const index = buildContextIndex([row('tiny-chat', 4_000)], vendors)
    expect(index.size).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
