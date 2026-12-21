// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 关系评测服务：把金标 JSONL / 结构化样本交给规则聚簇判定或接收外部模型预测，
 * 复用共享 evaluateNewsRelations 计算混淆矩阵、覆盖率、完整准确率与置信度门槛扫描。
 */
import {
  assessNewsEngineClusterPair,
  clusterRelationToEvalLabel,
  evaluateNewsRelations,
  isNewsRelationLabel,
  parseNewsRelationGoldJsonl,
  type NewsRelationEvalReport,
  type NewsRelationGoldCase,
  type NewsRelationLabel,
} from '@ihui/shared/news'

export interface NewsRelationPredictionOverride {
  relation?: NewsRelationLabel | null
  confidence?: number | null
  error?: string | null
}

export type NewsRelationBenchCase = NewsRelationGoldCase & {
  prediction?: NewsRelationPredictionOverride
}

export interface NewsRelationBenchReport extends NewsRelationEvalReport {
  split: string
  predictionMode: 'heuristic' | 'provided' | 'mixed'
}

export function runNewsRelationBench(input: {
  goldJsonl?: string
  cases?: NewsRelationBenchCase[]
  thresholds?: number[]
  split?: string
}): NewsRelationBenchReport {
  const split = (input.split ?? 'all').trim() || 'all'
  let cases: NewsRelationBenchCase[]
  if (Array.isArray(input.cases) && input.cases.length > 0) {
    cases = input.cases
  } else if (typeof input.goldJsonl === 'string' && input.goldJsonl.trim()) {
    cases = parseNewsRelationGoldJsonl(input.goldJsonl)
  } else {
    throw new Error('请提供 cases 或 goldJsonl 标注样本')
  }
  if (split !== 'all') {
    cases = cases.filter((item) => item.samplingContext?.benchmarkSplit === split)
  }
  if (cases.length === 0) {
    throw new Error('当前分组下没有可评测的标注样本')
  }
  let providedCount = 0
  const inputs = cases.map((item) => {
    if (item.prediction) {
      providedCount += 1
      const predicted =
        item.prediction.relation && isNewsRelationLabel(item.prediction.relation)
          ? item.prediction.relation
          : null
      return {
        caseId: item.caseId,
        gold: item.gold.relation,
        predicted,
        confidence: item.prediction.confidence ?? null,
        error: item.prediction.error ?? (predicted ? null : '模型未返回有效关系'),
      }
    }
    const a = {
      id: `${item.caseId}::a`,
      title: item.a.title,
      url: item.a.url ?? '',
      publishedAt: item.a.publishedAt ?? null,
      fetchedAt: item.a.publishedAt ?? '1970-01-01T00:00:00.000Z',
    }
    const b = {
      id: `${item.caseId}::b`,
      title: item.b.title,
      url: item.b.url ?? '',
      publishedAt: item.b.publishedAt ?? null,
      fetchedAt: item.b.publishedAt ?? '1970-01-01T00:00:00.000Z',
    }
    const assessment = assessNewsEngineClusterPair(a, b)
    return {
      caseId: item.caseId,
      gold: item.gold.relation,
      predicted: clusterRelationToEvalLabel(assessment.relation),
      confidence: assessment.confidence,
      error: null,
    }
  })
  const report = evaluateNewsRelations(inputs, { thresholds: input.thresholds })
  const predictionMode: NewsRelationBenchReport['predictionMode'] =
    providedCount === 0 ? 'heuristic' : providedCount === inputs.length ? 'provided' : 'mixed'
  return { ...report, split, predictionMode }
}
