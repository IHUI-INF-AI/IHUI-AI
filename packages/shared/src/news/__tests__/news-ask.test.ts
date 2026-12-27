// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  analyzeNewsAskQuery,
  buildNewsAskResult,
  normalizeNewsAskQuery,
  normalizeNewsAskResult,
  rankNewsAskCandidates,
  resolveNewsSearchKeyword,
} from '../ask'

const NOW = Date.parse('2026-12-20T08:00:00.000Z')

const ARTICLES = [
  {
    id: 'a1',
    title: 'Google 发布 Gemini 3.5 新模型',
    summary: 'Google DeepMind 宣布 Gemini 3.5 在推理与多模态上提升。',
    authorName: 'Google Blog',
    publishedAt: '2026-12-20T06:00:00.000Z',
    aiScore: 92,
    isSelected: true,
    topicTags: ['google', 'model-release'],
  },
  {
    id: 'a2',
    title: 'OpenAI 推出企业智能体工具',
    summary: 'OpenAI 面向企业发布 Agent 工作流能力。',
    authorName: 'OpenAI',
    publishedAt: '2026-12-20T05:00:00.000Z',
    aiScore: 88,
    isSelected: true,
    topicTags: ['openai', 'agent'],
  },
  {
    id: 'a3',
    title: 'Gemini 编程基准评测结果公布',
    summary: '第三方基准显示 Google Gemini 编码能力提升。',
    authorName: 'Benchmark',
    publishedAt: '2026-12-18T05:00:00.000Z',
    aiScore: 80,
    isSelected: false,
    topicTags: ['google', 'coding'],
  },
  {
    id: 'a4',
    title: '完全无关的芯片新闻',
    summary: '某厂商发布新款存储芯片。',
    authorName: 'Chip News',
    publishedAt: '2026-12-19T05:00:00.000Z',
    aiScore: 99,
    isSelected: true,
    topicTags: [],
  },
]

describe('情报直答共享模型(Web / RN / 后端唯一实现)', () => {
  it('自然语言问句能去掉虚词并命中公司主题与同义词', () => {
    const analysis = analyzeNewsAskQuery('请问 Google 最近发布了什么？')
    expect(analysis.terms).toContain('google')
    expect(analysis.topicSlugs).toContain('google')
    // 主题目录同义扩展:Gemini / DeepMind 也进入检索词
    expect(analysis.terms).toContain('gemini')
    expect(analysis.terms).toContain('deepmind')
  })

  it('自然语言问句归一为列表检索核心词与直答标题实体', () => {
    expect(resolveNewsSearchKeyword('Google 最近发布了什么')).toBe('Google')
    expect(resolveNewsSearchKeyword('请问 OpenAI 最近有什么新闻？')).toBe('OpenAI')
    expect(resolveNewsSearchKeyword('量子计算突破')).toBe('量子计算突破')
    expect(resolveNewsSearchKeyword('   ')).toBe('')

    const { analysis, ranked, searchedCount } = rankNewsAskCandidates(
      ARTICLES,
      'Google 最近发布了什么',
      5,
      NOW,
    )
    const result = buildNewsAskResult({
      query: 'Google 最近发布了什么',
      ranked,
      analysis,
      searchedCount,
      nowMs: NOW,
    })
    expect(result.headline).toBe('关于「Google」找到 2 条高相关情报')
  })

  it('问句归一折叠空白并截断到 80 字上限', () => {
    expect(normalizeNewsAskQuery('   Google   Gemini  ')).toBe('Google Gemini')
    expect(normalizeNewsAskQuery('a'.repeat(120))).toHaveLength(80)
    expect(normalizeNewsAskQuery('')).toBe('')
  })

  it('按相关度排序并只返回匹配文章,不把高分无关文章塞进直答', () => {
    const { ranked, searchedCount } = rankNewsAskCandidates(
      ARTICLES,
      'Google 最近发布了什么',
      5,
      NOW,
    )
    expect(searchedCount).toBe(4)
    const ids = ranked.map((row) => row.item.id)
    expect(ids.slice(0, 2)).toEqual(['a1', 'a3'])
    expect(ids).not.toContain('a4')
  })

  it('综述只用真实标题与摘要,并给每条引用生成站内链接', () => {
    const { analysis, ranked, searchedCount } = rankNewsAskCandidates(
      ARTICLES,
      'Google Gemini',
      3,
      NOW,
    )
    const result = buildNewsAskResult({
      query: 'Google Gemini',
      ranked,
      analysis,
      searchedCount,
      generatedAt: '2026-12-20T08:00:00.000Z',
      nowMs: NOW,
    })
    expect(result.bullets.length).toBeGreaterThan(0)
    expect(result.answer).toContain(result.bullets[0]?.title ?? '')
    expect(result.bullets[0]?.url).toBe('/news/a1')
    expect(result.matchedTopics.map((t) => t.slug)).toContain('google')
    expect(result.headline).toContain('Google Gemini')
  })

  it('直答 2.0 输出覆盖统计与可点击延伸追问', () => {
    const { analysis, ranked, searchedCount } = rankNewsAskCandidates(
      ARTICLES,
      'Google 最近发布了什么',
      5,
      NOW,
    )
    const result = buildNewsAskResult({
      query: 'Google 最近发布了什么',
      ranked,
      analysis,
      searchedCount,
      nowMs: NOW,
    })
    expect(result.stats).toMatchObject({
      sourceCount: 2,
      topicCount: 1,
      avgScore: 86,
      latestAt: '2026-12-20T06:00:00.000Z',
      earliestAt: '2026-12-18T05:00:00.000Z',
    })
    expect(result.followUps.length).toBeGreaterThan(0)
    expect(result.followUps.length).toBeLessThanOrEqual(3)
    expect(result.followUps.every((item) => item.query.length > 0 && item.label.length > 0)).toBe(
      true,
    )
    expect(result.followUps.map((item) => item.query)).not.toContain('Google 最近发布了什么')
  })

  it('无命中时直答明确说没找到,不编造结论', () => {
    const { analysis, ranked, searchedCount } = rankNewsAskCandidates(
      ARTICLES,
      '量子计算突破',
      5,
      NOW,
    )
    const result = buildNewsAskResult({
      query: '量子计算突破',
      ranked,
      analysis,
      searchedCount,
      nowMs: NOW,
    })
    expect(result.bullets).toEqual([])
    expect(result.answer).toContain('暂未检索到')
    expect(result.headline).toContain('暂未找到')
  })

  it('响应归一能吃脏数据并保持结构稳定', () => {
    const normalized = normalizeNewsAskResult({
      query: '  Google  ',
      headline: '关于「Google」找到 1 条高相关情报',
      answer: '最相关的是《标题》',
      bullets: [
        { id: 'x1', title: '标题', summary: null, kind: 'article', url: '/news/x1' },
        null,
        { id: '', title: '缺 id' },
      ],
      searchedCount: 12.9,
    })
    expect(normalized.query).toBe('Google')
    expect(normalized.bullets).toHaveLength(1)
    expect(normalized.bullets[0]).toMatchObject({
      id: 'x1',
      title: '标题',
      url: '/news/x1',
      summary: '',
    })
    expect(normalized.searchedCount).toBe(12)
    expect(normalized.stats).toEqual({
      sourceCount: 0,
      topicCount: 0,
      latestAt: null,
      earliestAt: null,
      avgScore: null,
    })
    expect(normalized.followUps).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
