// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 流水线质量评测服务：预筛与首评写作的离线评测入口。
 * 支持 JSONL 金标或结构化样本；未提供外部预测时用共享规则生成基线。
 */
import {
  evaluateNewsPrefilterBench,
  evaluateNewsWritingBench,
  parseNewsPrefilterGoldJsonl,
  parseNewsWritingGoldJsonl,
  type NewsPrefilterBenchReport,
  type NewsPrefilterEvalCase,
  type NewsWritingBenchReport,
  type NewsWritingEvalCase,
} from '@ihui/shared/news'

export type NewsPrefilterBenchResult = NewsPrefilterBenchReport & {
  predictionMode: 'heuristic' | 'provided' | 'mixed'
}

export type NewsWritingBenchResult = NewsWritingBenchReport & {
  predictionMode: 'heuristic' | 'provided' | 'mixed'
}

function resolveMode(items: Array<{ source: 'heuristic' | 'provided' }>): 'heuristic' | 'provided' | 'mixed' {
  const provided = items.filter((item) => item.source === 'provided').length
  if (provided === 0) return 'heuristic'
  if (provided === items.length) return 'provided'
  return 'mixed'
}

export function runNewsPrefilterBench(input: {
  goldJsonl?: string
  cases?: NewsPrefilterEvalCase[]
}): NewsPrefilterBenchResult {
  const cases =
    Array.isArray(input.cases) && input.cases.length > 0
      ? input.cases
      : typeof input.goldJsonl === 'string' && input.goldJsonl.trim()
        ? parseNewsPrefilterGoldJsonl(input.goldJsonl)
        : []
  if (cases.length === 0) throw new Error('请提供 cases 或 goldJsonl 预筛标注样本')
  const report = evaluateNewsPrefilterBench(cases)
  return { ...report, predictionMode: resolveMode(report.items) }
}

export function runNewsWritingBench(input: {
  goldJsonl?: string
  cases?: NewsWritingEvalCase[]
}): NewsWritingBenchResult {
  const cases =
    Array.isArray(input.cases) && input.cases.length > 0
      ? input.cases
      : typeof input.goldJsonl === 'string' && input.goldJsonl.trim()
        ? parseNewsWritingGoldJsonl(input.goldJsonl)
        : []
  if (cases.length === 0) throw new Error('请提供 cases 或 goldJsonl 写作标注样本')
  const report = evaluateNewsWritingBench(cases)
  return { ...report, predictionMode: resolveMode(report.items) }
}
