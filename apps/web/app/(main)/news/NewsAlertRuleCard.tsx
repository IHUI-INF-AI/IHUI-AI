// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Pencil, Play, Send, Trash2 } from 'lucide-react'
import {
  maskNewsAlertWebhookUrl,
  newsTopicLabel,
  type NewsAlertRule,
} from '@ihui/shared/news'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatAlertTime } from './NewsAlertCenterModel'

export interface NewsAlertRuleCardProps {
  rule: NewsAlertRule
  busy: boolean
  onScan: () => void
  onTest: () => void
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

export function NewsAlertRuleCard({
  rule,
  busy,
  onScan,
  onTest,
  onToggle,
  onEdit,
  onDelete,
}: NewsAlertRuleCardProps) {
  const [confirming, setConfirming] = React.useState(false)
  const t = useTranslations('newsAlert')
  const locale = useLocale()
  const channelLabels: Record<string, string> = {
    in_app: t('channelInApp'),
    feishu: t('channelFeishu'),
    dingtalk: t('channelDingtalk'),
  }
  const summaryParts: string[] = []
  if (rule.topics.length > 0) {
    summaryParts.push(
      t('topicsPrefix', { value: rule.topics.map((slug) => newsTopicLabel(slug)).join(' / ') }),
    )
  }
  if (rule.keywords.length > 0) {
    summaryParts.push(t('keywordsPrefix', { value: rule.keywords.join(t('keywordSeparator')) }))
  }
  if (rule.onlySelected) summaryParts.push(t('onlySelected'))
  if (rule.minScore > 0) summaryParts.push(t('scoreAtLeast', { score: rule.minScore }))
  const channelsText =
    rule.channels.map((channel) => channelLabels[channel] ?? channel).join(' + ') ||
    t('noChannel')

  return (
    <div className="space-y-2.5 rounded-xl bg-muted/60 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body-sm font-semibold text-foreground">{rule.name}</span>
            <span
              className={cn(
                'rounded-lg px-1.5 py-0.5 text-caption font-medium',
                rule.enabled
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {rule.enabled ? t('ruleRunning') : t('ruleDisabled')}
            </span>
          </div>
          <p className="text-caption text-muted-foreground">{summaryParts.join(' · ')}</p>
          <p className="text-caption text-muted-foreground">
            {t('ruleMeta', {
              channels: channelsText,
              lastRun: formatAlertTime(rule.lastRunAt, locale, t('neverRun')),
              lastMatch: formatAlertTime(rule.lastMatchAt, locale, t('neverRun')),
            })}
          </p>
          {rule.channels.includes('feishu') && rule.feishuWebhookUrl ? (
            <p className="truncate text-caption text-muted-foreground">
              {t('feishuMask', { url: maskNewsAlertWebhookUrl(rule.feishuWebhookUrl) })}
            </p>
          ) : null}
          {rule.channels.includes('dingtalk') && rule.dingtalkWebhookUrl ? (
            <p className="truncate text-caption text-muted-foreground">
              {t('dingtalkMask', { url: maskNewsAlertWebhookUrl(rule.dingtalkWebhookUrl) })}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="secondary" size="sm" onClick={onToggle} disabled={busy}>
            {rule.enabled ? t('disable') : t('enable')}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onScan} disabled={busy}>
            <Play className="h-3.5 w-3.5" aria-hidden />
            {t('scanNow')}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onTest} disabled={busy}>
            <Send className="h-3.5 w-3.5" aria-hidden />
            {t('test')}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onEdit} disabled={busy}>
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            {t('edit')}
          </Button>
          {confirming ? (
            <>
              <Button type="button" size="sm" onClick={onDelete} disabled={busy}>
                {t('confirmDelete')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                {t('cancel')}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirming(true)}
              disabled={busy}
              aria-label={t('deleteAria', { name: rule.name })}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
