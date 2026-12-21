// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  LEADERBOARD_RULES,
  applyLeaderboardSlice,
  buildLeaderboardMarkdown,
  buildLeaderboardVendorIndex,
  leaderboardEntryTraits,
  parseLeaderboardPrice,
  summarizeLeaderboardInsights,
  type LeaderboardInsightEntry,
} from '../leaderboard-insights'

const entries: LeaderboardInsightEntry[] = [
  {
    id: '1',
    modelId: 'claude-fable-5',
    modelName: 'Claude Fable 5',
    vendor: 'Anthropic',
    category: 'llm',
    subcategory: 'general',
    arenaScore: 1500,
    arenaRank: 1,
    inputPrice: '$10',
    outputPrice: '$50',
    license: 'Proprietary',
    isOverall: false,
  },
  {
    id: '2',
    modelId: 'kimi-k3',
    modelName: 'Kimi K3',
    vendor: 'Moonshot',
    category: 'llm',
    subcategory: 'general',
    arenaScore: 1400,
    arenaRank: 2,
    inputPrice: '¥3',
    outputPrice: '¥12',
    license: '开源',
    isOverall: false,
  },
  {
    id: '3',
    modelId: 'gpt-5-6',
    modelName: 'GPT-5.6',
    vendor: 'OpenAI',
    category: 'llm',
    subcategory: 'coding',
    arenaScore: 1480,
    arenaRank: 1,
    inputPrice: '$2',
    outputPrice: '$8',
    license: 'Proprietary',
    isOverall: false,
  },
  {
    id: '4',
    modelId: 'claude-fable-5',
    modelName: 'Claude Fable 5',
    vendor: 'Anthropic',
    category: 'overall',
    arenaScore: 1500,
    arenaRank: 1,
    inputPrice: '$10',
    outputPrice: '$50',
    license: 'Proprietary',
    isOverall: true,
  },
  {
    id: '5',
    modelId: 'bge-m3',
    modelName: 'BGE-M3',
    vendor: 'BAAI',
    category: 'embedding',
    arenaScore: 1200,
    arenaRank: 3,
    inputPrice: 'N/A',
    outputPrice: 'N/A',
    license: '开源',
    isOverall: false,
  },
]

describe('leaderboard insights', () => {
  it('解析美元、人民币、免费、开源与空价格', () => {
    expect(parseLeaderboardPrice('$5')).toMatchObject({ usd: 5, free: false, open: false })
    expect(parseLeaderboardPrice('¥7.2').usd).toBe(1)
    expect(parseLeaderboardPrice('开源')).toMatchObject({ usd: null, open: true })
    expect(parseLeaderboardPrice('免费')).toMatchObject({ usd: 0, free: true })
    expect(parseLeaderboardPrice('N/A').usd).toBeNull()
    expect(parseLeaderboardPrice('').usd).toBeNull()
  })

  it('识别开源权重与国产厂商并计算性价比', () => {
    const kimi = leaderboardEntryTraits(entries[1]!)
    expect(kimi.openWeights).toBe(true)
    expect(kimi.domestic).toBe(true)
    expect(kimi.inputUsd).toBeCloseTo(0.42, 2)
    expect(kimi.valueScore).toBeGreaterThan(2000)
    const deepseek = leaderboardEntryTraits({ ...entries[0]!, id: 'x', vendor: 'DeepSeek' })
    expect(deepseek.domestic).toBe(true)
    expect(leaderboardEntryTraits({ ...entries[0]!, id: 'y', vendor: 'Anthropic' }).domestic).toBe(false)
  })

  it('切片返回正确子集且不修改入参顺序', () => {
    const categoryOnly = entries.filter((entry) => !entry.isOverall)
    expect(applyLeaderboardSlice(entries, 'all')).toHaveLength(entries.length)
    expect(applyLeaderboardSlice(entries, 'open-source').map((e) => e.modelId)).toEqual(['kimi-k3', 'bge-m3'])
    expect(applyLeaderboardSlice(entries, 'domestic').map((e) => e.modelId)).toEqual(['kimi-k3', 'bge-m3'])
    expect(applyLeaderboardSlice(entries, 'low-cost').map((e) => e.modelId)).toEqual(['kimi-k3', 'gpt-5-6'])
    // 切片保持入参顺序，排序由调用方负责
    expect(applyLeaderboardSlice(categoryOnly, 'value').map((e) => e.modelId)).toEqual([
      'claude-fable-5',
      'kimi-k3',
      'gpt-5-6',
    ])
  })

  it('厂商索引按最好名次聚合，并排除总榜快照', () => {
    const index = buildLeaderboardVendorIndex(entries)
    expect(index.map((row) => row.vendor)).toContain('Anthropic')
    const anthropic = index.find((row) => row.vendor === 'Anthropic')!
    expect(anthropic.count).toBe(1)
    expect(anthropic.bestRank).toBe(1)
    const baai = index.find((row) => row.vendor === 'BAAI')!
    expect(baai).toMatchObject({ domestic: true, openCount: 1, count: 1 })
  })

  it('概览按 modelId 去重，不把总榜快照重复计数', () => {
    const summary = summarizeLeaderboardInsights(entries)
    expect(summary).toMatchObject({ total: 4, openWeights: 2, domestic: 2, lowCost: 2, valued: 3, vendors: 4 })
  })

  it('生成 Markdown 包含总榜、开源、国产、低价、高性价比、厂商索引与口径说明', () => {
    const md = buildLeaderboardMarkdown(entries, {
      generatedAt: '2026-12-21T00:00:00.000Z',
      origin: 'https://www.aizhs.top',
    })
    expect(md).toContain('# AI 模型榜 · 情报版（Markdown）')
    expect(md).toContain('## 总榜 Top 10')
    expect(md).toContain('Claude Fable 5')
    expect(md).toContain('## 开源权重模型')
    expect(md).toContain('Kimi K3')
    expect(md).toContain('## 国产模型')
    expect(md).toContain('## 低价档（输入价 ≤ $3 / 百万 tokens）')
    expect(md).toContain('## 高性价比 Top 10')
    expect(md).toContain('## 厂商索引')
    expect(md).toContain('https://www.aizhs.top/news/leaderboard')
    expect(md).toContain('https://www.aizhs.top/news/models/{modelId}')
    for (const rule of LEADERBOARD_RULES) expect(md).toContain(rule)
  })
})