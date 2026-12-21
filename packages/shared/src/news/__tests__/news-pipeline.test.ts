// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  NEWS_PIPELINE_VERSION,
  buildHeuristicNewsWriting,
  buildNewsPipelineModelWriting,
  classifyNewsPipelineCategory,
  combineNewsPipelineDualScore,
  evaluateNewsSelectBench,
  extractNewsPipelineFacts,
  normalizeNewsPipelineConfig,
  parseNewsPipelineScorePass,
  parseNewsPipelineWritingPayload,
  prefilterNewsItem,
  rankNewsSelectBenchModels,
  scoreNewsPipelineHeuristic,
  validateNewsPipelineWriting,
  type NewsPipelineInput,
} from '../pipeline'

const strongInput: NewsPipelineInput = {
  title: 'OpenAI 发布 GPT-6 推理模型，API 价格下降 50%',
  summary:
    'OpenAI 正式发布 GPT-6 模型，推理速度提升 40%，同时 API 价格下降 50%，开发者今天起可通过 API 调用。',
  sourceName: 'OpenAI News',
  sourceTier: 'T1',
  participationMode: 'editorial',
  url: 'https://openai.com/news/gpt-6',
}

describe('资讯生产流水线共享规则', () => {
  it('预筛过滤招聘推广并放行高价值事件', () => {
    const noise = prefilterNewsItem({
      title: '限时特惠！AI 课程推荐扫码领取',
      summary: '本次课程推荐优惠折扣，抽奖活动预告',
      sourceName: '某公众号',
      sourceTier: 'T2',
      participationMode: 'editorial',
    })
    expect(noise.passed).toBe(false)
    expect(noise.reason).toContain('疑似推广')
    const pass = prefilterNewsItem(strongInput)
    expect(pass.passed).toBe(true)
    expect(pass.score).toBeGreaterThanOrEqual(90)
  })

  it('独立双评给出均分与分级门槛，规则通道为两次不同侧重', () => {
    const dual = scoreNewsPipelineHeuristic(strongInput)
    expect(dual.passes).toHaveLength(2)
    expect(dual.passes[0].pass).toBe('first')
    expect(dual.passes[1].pass).toBe('second')
    expect(dual.score).toBe(Math.round((dual.passes[0].score + dual.passes[1].score) / 2))
    expect(dual.threshold).toBe(84)
    expect(dual.selected).toBe(true)
    expect(dual.summary).toContain('双评均分')
  })

  it('双评偏差过大时触发人工复核提示且默认不入选', () => {
    const dual = combineNewsPipelineDualScore(
      'T2',
      { pass: 'first', score: 95, reason: '高', mode: 'heuristic' },
      { pass: 'second', score: 40, reason: '低', mode: 'heuristic' },
    )
    expect(dual.selected).toBe(false)
    expect(dual.summary).toContain('偏差较大')
  })

  it('解析模型评分与写作 JSON，并校验标题幻觉公司', () => {
    const pass = parseNewsPipelineScorePass('```json\n{"score":88,"reason":"事件明确"}\n```', 'first')
    expect(pass).toEqual({ pass: 'first', score: 88, reason: '事件明确', mode: 'model' })
    expect(parseNewsPipelineScorePass('不是 JSON', 'second')).toBeNull()

    const dual = scoreNewsPipelineHeuristic(strongInput)
    const payload = parseNewsPipelineWritingPayload(
      '{"title":"Anthropic 发布新模型","summary":"答案先行摘要","reason":"值得关注","category":"模型发布","tags":["Anthropic"]}',
    )
    expect(payload?.title).toBe('Anthropic 发布新模型')
    const writing = buildNewsPipelineModelWriting(
      strongInput,
      dual,
      payload ?? {},
      `${strongInput.title} ${strongInput.summary}`,
    )
    expect(writing.provider).toBe('model')
    expect(writing.title).toBe(strongInput.title)
    const check = validateNewsPipelineWriting(writing, `${strongInput.title} ${strongInput.summary}`)
    expect(check.passed).toBe(true)
  })

  it('事实抽取与分类覆盖公司、数字和融资事件', () => {
    const facts = extractNewsPipelineFacts('OpenAI 宣布融资 60 亿美元，估值达到 900 亿美元')
    expect(facts.companies).toContain('OpenAI')
    expect(facts.numbers).toContain('60')
    expect(classifyNewsPipelineCategory('OpenAI 完成新一轮融资收购')).toBe('融资并购')
    expect(validateNewsPipelineWriting).toBeTypeOf('function')
  })

  it('规则写作输出答案先行摘要与推荐理由', () => {
    const dual = scoreNewsPipelineHeuristic(strongInput)
    const writing = buildHeuristicNewsWriting(strongInput, dual)
    expect(writing.title).toBe(strongInput.title)
    expect(writing.summary.length).toBeGreaterThan(10)
    expect(writing.reason).toContain('推荐理由')
    expect(writing.category).toBe('模型发布')
  })

  it('SelectBench 可从人工标注样本计算准确率/精确率/召回率', () => {
    const bench = evaluateNewsSelectBench([
      { id: 'a', ...strongInput, expectedSelected: true },
      {
        id: 'b',
        title: '限时特惠课程推荐',
        summary: '优惠折扣',
        sourceTier: 'T2',
        expectedSelected: false,
      },
      {
        id: 'c',
        title: '某公司举办招聘宣讲会',
        summary: '内推实习',
        sourceTier: 'T2',
        expectedSelected: false,
      },
    ])
    expect(bench.total).toBe(3)
    expect(bench.truePositive).toBe(1)
    expect(bench.falsePositive).toBe(0)
    expect(bench.trueNegative).toBe(2)
    expect(bench.accuracy).toBe(1)
    expect(bench.precision).toBe(1)
    expect(bench.recall).toBe(1)
    expect(bench.configHash).toBeTruthy()
    expect(bench.eitherCount).toBe(0)
    expect(bench.thresholdSweep).toHaveLength(26)
    expect(bench.thresholdSweep[0]?.threshold).toBe(40)
    expect(bench.thresholdSweep.at(-1)?.threshold).toBe(90)
    expect(bench.bestThreshold?.f1).toBe(1)

    const withEither = evaluateNewsSelectBench([
      { id: 'a', ...strongInput, expectedDecision: 'select' },
      { id: 'b', title: '限时特惠课程推荐', summary: '优惠折扣', sourceTier: 'T2', expectedDecision: 'reject' },
      { id: 'c', title: '某公司举办招聘宣讲会', summary: '内推实习', sourceTier: 'T2', expectedDecision: 'either' },
    ])
    expect(withEither.total).toBe(2)
    expect(withEither.eitherCount).toBe(1)
    expect(withEither.predictions).toHaveLength(3)
    expect(withEither.thresholdSweep.every((point) => point.truePositive + point.falsePositive + point.trueNegative + point.falseNegative === 2)).toBe(true)
  })

  it('SelectBench 支持注入外部模型预测并按 F1/准确率排序', () => {
    const samples = [
      { id: 'a', title: '强事件', summary: '', sourceTier: 'T1' as const, expectedDecision: 'select' as const },
      { id: 'b', title: '弱事件', summary: '', sourceTier: 'T2' as const, expectedDecision: 'reject' as const },
    ]
    const good = evaluateNewsSelectBench(samples, [
      { score: 85, prefilterPassed: true, selected: true },
      { score: 50, prefilterPassed: true, selected: false },
    ])
    expect(good.total).toBe(2)
    expect(good.accuracy).toBe(1)
    expect(good.predictions[0]?.score).toBe(85)
    expect(good.predictions[0]?.threshold).toBe(84)
    const bad = evaluateNewsSelectBench(samples, [
      { score: 50, prefilterPassed: true, selected: false },
      { score: 90, prefilterPassed: true, selected: true },
    ])
    expect(bad.accuracy).toBe(0)
    const ranked = rankNewsSelectBenchModels([
      { model: 'bad', report: bad },
      { model: 'good', report: good },
    ])
    expect(ranked.map((entry) => entry.model)).toEqual(['good', 'bad'])
    expect(ranked[0]?.rank).toBe(1)
    expect(ranked[0]?.f1GapFromBest).toBe(0)
    expect(ranked[1]?.rank).toBe(2)
    expect(ranked[1]?.f1GapFromBest).toBe(1)
  })

  it('配置归一化带边界与默认值', () => {
    const config = normalizeNewsPipelineConfig({
      useModel: true,
      budgetLimit: 999,
      batchSize: 0,
      models: { write: '  trae/demo  ' },
    })
    expect(config.useModel).toBe(true)
    expect(config.budgetLimit).toBe(200)
    expect(config.batchSize).toBe(1)
    expect(config.models.write).toBe('trae/demo')
    expect(config.models.prefilter).toBe('')
    expect(NEWS_PIPELINE_VERSION).toBe(2)
  })
})