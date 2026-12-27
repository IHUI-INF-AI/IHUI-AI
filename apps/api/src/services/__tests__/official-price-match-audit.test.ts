import { describe, expect, it } from 'vitest'
import {
  auditOfficialPriceMatches,
  formatOfficialPriceAuditSummary,
} from '../pricing/official-price-match-audit.js'

describe('官方价别名归一匹配巡检', () => {
  it('识别官方牌价与专用计费命中，并把无明确归类的未命中模型列入待核实', () => {
    const result = auditOfficialPriceMatches([
      { modelId: 'openai/claude-opus-5', providerCode: 'openai', billingMode: 'token' },
      {
        modelId: 'gemini/gemini-embedding-001',
        providerCode: 'gemini',
        billingMode: 'token',
      },
      { modelId: 'brand/new-model-xyz', providerCode: 'unknown', billingMode: 'token' },
    ])
    expect(result.total).toBe(3)
    expect(result.matchedList).toBeGreaterThanOrEqual(1)
    expect(result.matchedSpecialized).toBeGreaterThanOrEqual(1)
    expect(result.matchedByNormalization).toBeGreaterThanOrEqual(2)
    expect(result.pendingCount).toBe(1)
    expect(result.pending[0]?.modelId).toBe('brand/new-model-xyz')
    expect(result.pending[0]?.normalizedKey).toBe('new-model-xyz')
    const statusTotal = Object.values(result.statusCounts).reduce((sum, value) => sum + value, 0)
    expect(statusTotal).toBe(3)
  })

  it('待核实条目附带最接近的官方目录候选型号，便于人工确认归类', () => {
    const result = auditOfficialPriceMatches([
      { modelId: 'vendor/qwen3.7-text-embeddingx', providerCode: 'qwen', billingMode: 'token' },
    ])
    expect(result.pendingCount).toBe(1)
    expect(result.pending[0]?.suggestedOfficialModels).toContain('qwen3.7-text-embedding')
  })

  it('摘要包含命中、状态分布与待核实数', () => {
    const summary = formatOfficialPriceAuditSummary(
      auditOfficialPriceMatches([
        { modelId: 'claude-opus-5', providerCode: 'openai', billingMode: 'token' },
        { modelId: 'brand/unknown-model', providerCode: 'unknown', billingMode: 'token' },
      ]),
    )
    expect(summary).toContain('共 2 个模型')
    expect(summary).toContain('待核实 1 个')
    expect(summary).toContain('verified=1')
  })
})
