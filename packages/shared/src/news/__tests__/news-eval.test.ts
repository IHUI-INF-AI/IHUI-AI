// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  clusterRelationToEvalLabel,
  evaluateNewsRelations,
  parseNewsRelationGoldJsonl,
} from '../news-eval'

describe('资讯关系评测与金标解析', () => {
  it('解析 JSONL 金标并指出格式错误行号', () => {
    const text = [
      '# 注释',
      JSON.stringify({
        caseId: 'release-001',
        a: { title: '模型发布', source: '官方', publishedAt: '2026-12-01T09:00:00+08:00' },
        b: { title: '媒体解读模型发布', source: '媒体' },
        samplingContext: { benchmarkSplit: 'development', samplingStratum: 'same-release' },
        gold: { relation: 'SAME_OCCURRENCE' },
      }),
      '',
      JSON.stringify({ caseId: 'other-002', a: { title: 'A' }, b: { title: 'B' }, gold: { relation: 'ROUNDUP' } }),
    ].join('\n')
    const cases = parseNewsRelationGoldJsonl(text)
    expect(cases).toHaveLength(2)
    expect(cases[0]).toMatchObject({
      caseId: 'release-001',
      samplingContext: { benchmarkSplit: 'development', samplingStratum: 'same-release' },
      gold: { relation: 'SAME_OCCURRENCE' },
    })
    expect(() => parseNewsRelationGoldJsonl('{bad json')).toThrow('第 1 行不是合法 JSON')
    expect(() =>
      parseNewsRelationGoldJsonl(
        JSON.stringify({ caseId: 'x', a: { title: 'A' }, b: { title: 'B' }, gold: { relation: 'BAD' } }),
      ),
    ).toThrow('gold.relation 必须是')
    expect(() =>
      parseNewsRelationGoldJsonl(
        [
          JSON.stringify({ caseId: 'dup', a: { title: 'A' }, b: { title: 'B' }, gold: { relation: 'UNRELATED' } }),
          JSON.stringify({ caseId: 'dup', a: { title: 'C' }, b: { title: 'D' }, gold: { relation: 'UNRELATED' } }),
        ].join('\n'),
      ),
    ).toThrow('第 2 行 caseId 重复')
  })

  it('计算混淆矩阵、逐类指标、覆盖率、完整准确率与置信度门槛扫描', () => {
    const report = evaluateNewsRelations(
      [
        { caseId: '1', gold: 'SAME_OCCURRENCE', predicted: 'SAME_OCCURRENCE', confidence: 0.9 },
        { caseId: '2', gold: 'SAME_OCCURRENCE', predicted: 'SAME_STORY', confidence: 0.65 },
        { caseId: '3', gold: 'SAME_STORY', predicted: 'SAME_STORY', confidence: 0.8 },
        { caseId: '4', gold: 'UNRELATED', predicted: 'UNRELATED', confidence: 0.95 },
        { caseId: '5', gold: 'ROUNDUP', predicted: 'ROUNDUP', confidence: 0.7 },
        { caseId: '6', gold: 'SAME_OCCURRENCE', predicted: null, error: '超时' },
      ],
      { thresholds: [0.9, 0.6, 0.8] },
    )
    expect(report).toMatchObject({
      total: 6,
      evaluated: 5,
      failed: 1,
      coverage: 0.8333,
      accuracy: 0.8,
      completeAccuracy: 0.6667,
    })
    expect(report.confusionMatrix.SAME_OCCURRENCE).toEqual({
      SAME_OCCURRENCE: 1,
      SAME_STORY: 1,
      UNRELATED: 0,
      ROUNDUP: 0,
    })
    expect(report.confusionMatrix.SAME_STORY.SAME_STORY).toBe(1)
    expect(report.confusionMatrix.UNRELATED.UNRELATED).toBe(1)
    expect(report.confusionMatrix.ROUNDUP.ROUNDUP).toBe(1)
    expect(report.perClass.find((metric) => metric.label === 'SAME_OCCURRENCE')).toMatchObject({
      support: 2,
      predicted: 1,
      truePositive: 1,
      precision: 1,
      recall: 0.5,
    })
    expect(report.perClass.find((metric) => metric.label === 'SAME_STORY')).toMatchObject({
      support: 1,
      predicted: 2,
      truePositive: 1,
      precision: 0.5,
      recall: 1,
    })
    expect(report.macroF1).toBeCloseTo(0.8334, 4)
    expect(report.thresholds.map((point) => point.threshold)).toEqual([0.6, 0.8, 0.9])
    expect(report.thresholds[0]).toMatchObject({
      goldLinks: 4,
      predictedLinks: 3,
      truePositive: 3,
      falsePositive: 0,
      falseNegative: 1,
      trueNegative: 2,
      precision: 1,
      recall: 0.75,
      coverage: 0.8333,
      completeAccuracy: 0.6667,
    })
    expect(report.thresholds[1]).toMatchObject({ truePositive: 2, falseNegative: 2, recall: 0.5 })
    expect(report.thresholds[2]).toMatchObject({ truePositive: 1, falseNegative: 3, recall: 0.25 })
    expect(report.items[5]).toMatchObject({ predicted: null, correct: false, error: '超时' })
  })

  it('规则三分类映射到评测四类标签', () => {
    expect(clusterRelationToEvalLabel('same_event')).toBe('SAME_OCCURRENCE')
    expect(clusterRelationToEvalLabel('follow_up')).toBe('SAME_STORY')
    expect(clusterRelationToEvalLabel('unrelated')).toBe('UNRELATED')
    expect(clusterRelationToEvalLabel('roundup')).toBe('ROUNDUP')
  })
})
