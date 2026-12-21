// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 资讯模型调用遥测（进程内环形缓冲）。
 *
 * 每次模型调用结束后记录步骤、模型、成败、耗时与 token 用量，最多保留最近 500 条；
 * 不保存提示词与模型输出正文，接口重启后清零。
 */
import {
  NEWS_MODEL_TELEMETRY_MAX_RECORDS,
  summarizeNewsModelTelemetry,
  type NewsModelCallRecord,
  type NewsModelTelemetrySummary,
  type NewsPipelineModelStep,
} from '@ihui/shared/news'

const records: NewsModelCallRecord[] = []

export function recordNewsModelCall(record: NewsModelCallRecord): void {
  records.push(record)
  if (records.length > NEWS_MODEL_TELEMETRY_MAX_RECORDS) {
    records.splice(0, records.length - NEWS_MODEL_TELEMETRY_MAX_RECORDS)
  }
}

export function getNewsModelCallRecords(): NewsModelCallRecord[] {
  return [...records]
}

export function resetNewsModelTelemetryForTests(): void {
  records.length = 0
}

export function getNewsModelTelemetrySummary(input: {
  models?: Partial<Record<NewsPipelineModelStep, string>>
  windowSize?: number
  recentWindow?: number
  steps?: NewsPipelineModelStep[]
  now?: Date
} = {}): NewsModelTelemetrySummary {
  return summarizeNewsModelTelemetry({
    records: getNewsModelCallRecords(),
    models: input.models,
    windowSize: input.windowSize,
    recentWindow: input.recentWindow,
    steps: input.steps,
    now: input.now,
  })
}