// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  assessNewsEngineClusterPair,
  buildNewsEngineClusters,
  buildNewsEngineItems,
  newsEngineClusterPairKey,
  type NewsEngineRawItem,
} from '../engine'

const NOW = Date.parse('2026-12-21T12:00:00.000Z')

function raw(overrides: Partial<NewsEngineRawItem> & { id: string; title: string }): NewsEngineRawItem {
  return {
    sourceId: 'src-a',
    sourceName: '信源A',
    sourceKind: 'rss',
    sourceTier: 'T2',
    participationMode: 'editorial',
    summary: '摘要',
    url: `https://example.com/${overrides.id}`,
    author: null,
    publishedAt: '2026-12-21T08:00:00.000Z',
    fetchedAt: '2026-12-21T08:30:00.000Z',
    ...overrides,
  }
}

describe('news engine multi-source clustering', () => {
  it('把跨信源的同一中文事件合并为多信源事件并给出涨速/置信度', () => {
    const items = buildNewsEngineItems([
      raw({ id: 'a', sourceId: 's1', sourceName: 'InfoQ', title: 'OpenAI 发布 GPT-6 模型，支持百万上下文' }),
      raw({
        id: 'b',
        sourceId: 's2',
        sourceName: '量子位',
        title: 'OpenAI 正式发布 GPT-6 大模型：百万上下文免费开放',
        publishedAt: '2026-12-21T10:00:00.000Z',
      }),
      raw({
        id: 'c',
        sourceId: 's3',
        sourceName: '钛媒体',
        title: 'OpenAI GPT-6 发布，百万上下文能力引热议',
        publishedAt: '2026-12-21T11:00:00.000Z',
      }),
    ])
    const clusters = buildNewsEngineClusters(items, { now: NOW })
    expect(clusters).toHaveLength(1)
    expect(clusters[0]?.sourceCount).toBe(3)
    expect(clusters[0]?.itemCount).toBe(3)
    expect(clusters[0]?.confidence).toBeGreaterThanOrEqual(50)
    expect(clusters[0]?.isNew).toBe(true)
    expect(clusters[0]?.growthRate).toBeGreaterThanOrEqual(0)
  })

  it('后续进展只判 follow_up，不并入同一事件簇', () => {
    const a = raw({ id: 'a', title: 'OpenAI 发布 GPT-6 模型，支持百万上下文' })
    const b = raw({
      id: 'b',
      title: 'OpenAI 回应 GPT-6 定价争议：下周公布开发者补贴',
      publishedAt: '2026-12-22T08:00:00.000Z',
    })
    const assessment = assessNewsEngineClusterPair(a, b)
    expect(assessment.relation).toBe('follow_up')
    const clusters = buildNewsEngineClusters(buildNewsEngineItems([a, b]), { now: NOW })
    expect(clusters).toHaveLength(2)
  })

  it('人工 force_isolate 强制单独成簇并标记锁定', () => {
    const items = buildNewsEngineItems([
      raw({ id: 'a', title: 'OpenAI 发布 GPT-6 模型，支持百万上下文' }),
      raw({ id: 'b', sourceId: 's2', title: 'OpenAI 发布 GPT-6 模型，支持百万上下文' }),
    ])
    const clusters = buildNewsEngineClusters(items, {
      now: NOW,
      overrides: { b: { action: 'force_isolate' } },
    })
    expect(clusters).toHaveLength(2)
    const locked = clusters.find((cluster) => cluster.items.some((item) => item.id === 'b'))
    expect(locked?.locked).toBe(true)
    expect(locked?.itemCount).toBe(1)
  })

  it('不同期日报与涨跌方向相反的同版式标题不合并', () => {
    const a = raw({ id: 'a', title: 'Edge AI Daily 早报（12月21日）' })
    const b = raw({ id: 'b', title: 'Edge AI Daily 早报（12月20日）' })
    expect(assessNewsEngineClusterPair(a, b).relation).toBe('unrelated')
    const c = raw({ id: 'c', title: '价值判断：跌停板的机会与风险（12月18日）' })
    const d = raw({ id: 'd', title: '价值判断：涨停板的机会与风险（12月18日）' })
    expect(assessNewsEngineClusterPair(c, d).relation).toBe('unrelated')
  })

  it('多话题汇总稿判 roundup，不并入单事件簇；机构名不误判为日报', () => {
    const roundup = raw({ id: 'r', title: 'AI 早报｜OpenAI 发布新模型、谷歌开源框架、字节调整组织' })
    const event = raw({ id: 'e', title: 'OpenAI 发布新模型，谷歌开源框架同步更新' })
    const assessment = assessNewsEngineClusterPair(roundup, event)
    expect(assessment.relation).toBe('roundup')
    const clusters = buildNewsEngineClusters(buildNewsEngineItems([roundup, event]), {
      now: NOW,
      threshold: 0.1,
    })
    expect(clusters).toHaveLength(2)
    const merged = buildNewsEngineClusters(buildNewsEngineItems([roundup, event]), {
      now: NOW,
      pairDecisions: { [newsEngineClusterPairKey('r', 'e')]: 'roundup' },
    })
    expect(merged).toHaveLength(2)
    const paper = raw({ id: 'p', title: '人民日报：OpenAI 发布新模型' })
    const official = raw({ id: 'o', title: 'OpenAI 发布新模型' })
    expect(assessNewsEngineClusterPair(paper, official).relation).toBe('same_event')
  })

  it('模型 pairDecisions 能覆盖规则判定', () => {
    const items = buildNewsEngineItems([
      raw({ id: 'a', title: 'Alpha 模型今日发布' }),
      raw({ id: 'b', title: 'Beta 芯片完成流片' }),
    ])
    const pairKey = newsEngineClusterPairKey('a', 'b')
    const merged = buildNewsEngineClusters(items, {
      now: NOW,
      pairDecisions: { [pairKey]: 'same_event' },
    })
    expect(merged).toHaveLength(1)
    expect(merged[0]?.itemCount).toBe(2)
    const split = buildNewsEngineClusters(
      buildNewsEngineItems([
        raw({ id: 'a', title: 'OpenAI 发布 GPT-6 模型，支持百万上下文' }),
        raw({ id: 'b', sourceId: 's2', title: 'OpenAI 发布 GPT-6 模型，支持百万上下文' }),
      ]),
      { now: NOW, pairDecisions: { [newsEngineClusterPairKey('a', 'b')]: 'unrelated' } },
    )
    expect(split).toHaveLength(2)
  })
})