// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  evaluateNewsPrefilterBench,
  evaluateNewsWritingBench,
  parseNewsPrefilterGoldJsonl,
  parseNewsWritingGoldJsonl,
} from '../news-quality-eval'

describe('预筛评测（pass / reject / either）', () => {
  it('解析 JSONL 预筛金标并拒绝非法值', () => {
    const cases = parseNewsPrefilterGoldJsonl(
      [
        '# 注释',
        JSON.stringify({
          caseId: 'p1',
          input: { title: 'OpenAI 发布 GPT-6 模型，支持百万上下文', summary: 'OpenAI 今日发布新模型并开放 API。', sourceTier: 'T1' },
          gold: 'pass',
        }),
        JSON.stringify({
          caseId: 'p2',
          input: { title: '限时特惠课程推荐', summary: '扫码领取资料' },
          gold: { decision: 'reject' },
          prediction: { passed: false },
        }),
      ].join('\n'),
    )
    expect(cases).toHaveLength(2)
    expect(cases[1]?.prediction?.decision).toBe('reject')
    expect(() =>
      parseNewsPrefilterGoldJsonl(JSON.stringify({ caseId: 'x', input: { title: 'A' }, gold: 'maybe' })),
    ).toThrow('gold 必须是 pass / reject / either')
    expect(() =>
      parseNewsPrefilterGoldJsonl(
        [
          JSON.stringify({ caseId: 'dup', input: { title: 'A' }, gold: 'pass' }),
          JSON.stringify({ caseId: 'dup', input: { title: 'B' }, gold: 'reject' }),
        ].join('\n'),
      ),
    ).toThrow('第 2 行 caseId 重复')
  })

  it('either 不计入分母，失败样本计入 completeAccuracy 但不进 accuracy', () => {
    const report = evaluateNewsPrefilterBench([
      {
        caseId: 'p1',
        input: { title: 'OpenAI 发布 GPT-6 模型，支持百万上下文', summary: 'OpenAI 今日发布新模型并开放 API 给开发者。', sourceName: '官方', sourceTier: 'T1' },
        gold: 'pass',
      },
      {
        caseId: 'p2',
        input: { title: '限时特惠课程推荐', summary: '限时特惠课程，扫码领取资料', sourceName: '推广', sourceTier: 'T2' },
        gold: 'reject',
      },
      {
        caseId: 'p3',
        input: { title: '模型公司完成新一轮融资', summary: '某公司宣布完成 1 亿元融资。', sourceName: '媒体', sourceTier: 'T2' },
        gold: 'pass',
        prediction: { decision: 'reject' },
      },
      {
        caseId: 'p4',
        input: { title: '某公司举办招聘宣讲会', summary: '活动预告，欢迎投递简历。', sourceName: '媒体', sourceTier: 'T2' },
        gold: 'reject',
        prediction: { decision: 'pass' },
      },
      {
        caseId: 'p5',
        input: { title: '短讯：模型更新', summary: '', sourceName: '媒体', sourceTier: 'T2' },
        gold: 'either',
      },
      {
        caseId: 'p6',
        input: { title: '芯片厂商发布新一代 GPU', summary: '芯片厂商发布新一代 GPU，算力提升。', sourceName: '媒体', sourceTier: 'T2' },
        gold: 'pass',
        prediction: { decision: null, error: '模型超时' },
      },
    ])
    expect(report).toMatchObject({
      total: 6,
      eitherCount: 1,
      scored: 5,
      evaluated: 4,
      failed: 1,
      coverage: 0.8,
      accuracy: 0.5,
      completeAccuracy: 0.4,
      truePositive: 1,
      falsePositive: 1,
      trueNegative: 1,
      falseNegative: 1,
      precision: 0.5,
      recall: 0.5,
      f1: 0.5,
    })
    expect(report.items[0]).toMatchObject({ source: 'heuristic', predicted: 'pass', correct: true })
    expect(report.items[1]).toMatchObject({ source: 'heuristic', predicted: 'reject', correct: true })
    expect(report.items[4]).toMatchObject({ either: true, correct: null })
    expect(report.items[5]).toMatchObject({ predicted: null, error: '模型超时', correct: false })
  })
})

describe('写作质量评测（防编造 / 分类 / 事实 / 翻译）', () => {
  it('解析写作评测 JSONL 并校验分类与重复编号', () => {
    const cases = parseNewsWritingGoldJsonl(
      [
        JSON.stringify({
          caseId: 'w1',
          input: { title: 'OpenAI 发布 GPT-6 模型，支持 100 万 token 上下文', summary: 'OpenAI 今日发布 GPT-6 模型，上下文窗口达到 100 万 token。' },
          output: {
            title: 'OpenAI 发布 GPT-6 模型，支持 100 万 token 上下文',
            summary: 'OpenAI 今日发布 GPT-6 模型，上下文窗口达到 100 万 token。',
            category: '模型发布',
            translationExcerpt: 'OpenAI releases GPT-6.',
          },
          gold: { category: '模型发布', requiredFacts: ['GPT-6'], translationNeeded: true },
        }),
      ].join('\n'),
    )
    expect(cases).toHaveLength(1)
    expect(cases[0]?.gold?.requiredFacts).toEqual(['GPT-6'])
    expect(() =>
      parseNewsWritingGoldJsonl(
        JSON.stringify({ caseId: 'bad', input: { title: 'A' }, gold: { category: '不存在' } }),
      ),
    ).toThrow('gold.category 不在支持的分类中')
  })

  it('统计核验通过率、分类准确率、必含事实覆盖、禁用词、翻译与长度合规', () => {
    const report = evaluateNewsWritingBench([
      {
        caseId: 'w1',
        input: {
          title: 'OpenAI 发布 GPT-6 模型，支持百万上下文',
          summary: 'OpenAI 今日发布 GPT-6 模型，上下文窗口达到 100 万 token，面向开发者开放。',
          sourceName: '官方',
          sourceTier: 'T1',
        },
        gold: { category: '模型发布', requiredFacts: ['GPT-6', '100 万'] },
      },
      {
        caseId: 'w2',
        input: {
          title: 'OpenAI 发布 GPT-6 模型，支持百万上下文',
          summary: 'OpenAI 官方发布 GPT-6 模型，提供 100 万 token 上下文。',
          sourceName: '官方',
          sourceTier: 'T1',
        },
        output: {
          title: 'Anthropic 发布 Claude 9 模型',
          summary: 'Anthropic 推出 Claude 9，性能提升 300%。',
          category: '模型发布',
        },
        gold: {
          category: '模型发布',
          requiredFacts: ['GPT-6'],
          forbiddenTerms: ['Claude', '300%'],
          translationNeeded: true,
        },
      },
      {
        caseId: 'w3',
        input: { title: '某芯片公司发布新一代 GPU', summary: '芯片公司发布新一代 GPU，算力提升。' },
        error: '模型超时',
        gold: { category: '芯片算力' },
      },
    ])
    expect(report).toMatchObject({
      total: 3,
      evaluated: 2,
      failed: 1,
      coverage: 0.6667,
      factCheckPassed: 1,
      factCheckPassRate: 0.5,
      categoryTotal: 3,
      categoryEvaluated: 2,
      categoryCorrect: 2,
      categoryAccuracy: 1,
      requiredFactsTotal: 3,
      requiredFactsPreserved: 2,
      requiredFactCoverage: 0.6667,
      forbiddenHits: 2,
      translationNeeded: 1,
      translationProvided: 0,
      translationCoverage: 0,
      lengthCompliant: 2,
      lengthComplianceRate: 1,
    })
    expect(report.items[0]).toMatchObject({
      source: 'heuristic',
      evaluated: true,
      factCheckPassed: true,
      category: '模型发布',
      categoryCorrect: true,
      missingFacts: [],
    })
    expect(report.items[1]).toMatchObject({
      source: 'provided',
      evaluated: true,
      factCheckPassed: false,
      categoryCorrect: true,
      missingFacts: ['GPT-6'],
      forbiddenHitTerms: ['Claude', '300%'],
      translated: false,
    })
    expect(report.items[1]?.issues.join(' ')).toContain('Anthropic')
    expect(report.items[2]).toMatchObject({ evaluated: false, error: '模型超时', factCheckPassed: false })
    expect(report.items[2]?.issues).toContain('模型超时')
  })
})
