// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  NEWS_ALERT_KEYWORDS_MAX,
  normalizeNewsAlertOverview,
  type NewsAlertDelivery,
  type NewsAlertOverview,
  type NewsAlertRule,
  type NewsAlertRuleInput,
} from '@ihui/shared/news'

export const DELIVERY_STATUS_LABEL: Record<NewsAlertDelivery['status'], string> = {
  sent: '已投递',
  partial: '部分送达',
  failed: '投递失败',
  pending: '处理中',
}

export const DELIVERY_STATUS_KEYS: Record<NewsAlertDelivery['status'], string> = {
  sent: 'statusSent',
  partial: 'statusPartial',
  failed: 'statusFailed',
  pending: 'statusPending',
}

export const DELIVERY_STATUS_STYLE: Record<NewsAlertDelivery['status'], string> = {
  sent: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  partial: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  failed: 'bg-destructive/10 text-destructive',
  pending: 'bg-muted text-muted-foreground',
}

export const CHANNEL_RESULT_LABEL: Record<string, string> = {
  sent: '已送达',
  failed: '失败',
  skipped: '已跳过',
  pending: '处理中',
  unknown: '结果未知',
}

export const CHANNEL_RESULT_KEYS: Record<string, string> = {
  sent: 'resultSent',
  failed: 'resultFailed',
  skipped: 'resultSkipped',
  pending: 'resultPending',
  unknown: 'resultUnknown',
}

export function formatAlertTime(value: string | null, locale = 'zh-CN', neverLabel = '尚未运行'): string {
  if (!value) return neverLabel
  const date = new Date(value)
  if (!Number.isFinite(date.getTime()) || date.getTime() === 0) return neverLabel
  try {
    return new Intl.DateTimeFormat(locale, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

export function parseAlertKeywordsText(text: string): string[] {
  return text
    .split(/[,，\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, NEWS_ALERT_KEYWORDS_MAX)
}

export function alertKeywordsToText(keywords: readonly string[]): string {
  return keywords.join('，')
}

export function alertRuleToDraft(rule: NewsAlertRule): NewsAlertRuleInput {
  return {
    name: rule.name,
    enabled: rule.enabled,
    keywords: [...rule.keywords],
    topics: [...rule.topics],
    minScore: rule.minScore,
    onlySelected: rule.onlySelected,
    channels: [...rule.channels],
    feishuWebhookUrl: rule.feishuWebhookUrl,
    dingtalkWebhookUrl: rule.dingtalkWebhookUrl,
  }
}

export function extractNewsAlertOverview(data: unknown): NewsAlertOverview | null {
  if (!data || typeof data !== 'object') return null
  const record = data as Record<string, unknown>
  if (record.overview && typeof record.overview === 'object') {
    return normalizeNewsAlertOverview(record.overview)
  }
  return normalizeNewsAlertOverview(data)
}

export function newsAlertErrorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
