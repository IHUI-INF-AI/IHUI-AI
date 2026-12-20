// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Pencil, Play, Send, Trash2 } from 'lucide-react'
import {
  describeNewsAlertChannels,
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
  const summaryParts: string[] = []
  if (rule.topics.length > 0) {
    summaryParts.push(`主题：${rule.topics.map((slug) => newsTopicLabel(slug)).join(' / ')}`)
  }
  if (rule.keywords.length > 0) summaryParts.push(`关键词：${rule.keywords.join('、')}`)
  if (rule.onlySelected) summaryParts.push('仅精选')
  if (rule.minScore > 0) summaryParts.push(`评分 ≥ ${rule.minScore}`)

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
              {rule.enabled ? '运行中' : '已停用'}
            </span>
          </div>
          <p className="text-caption text-muted-foreground">{summaryParts.join(' · ')}</p>
          <p className="text-caption text-muted-foreground">
            {describeNewsAlertChannels(rule.channels)} · 上次扫描 {formatAlertTime(rule.lastRunAt)}{' '}
            · 上次命中 {formatAlertTime(rule.lastMatchAt)}
          </p>
          {rule.channels.includes('feishu') && rule.feishuWebhookUrl ? (
            <p className="truncate text-caption text-muted-foreground">
              飞书：{maskNewsAlertWebhookUrl(rule.feishuWebhookUrl)}
            </p>
          ) : null}
          {rule.channels.includes('dingtalk') && rule.dingtalkWebhookUrl ? (
            <p className="truncate text-caption text-muted-foreground">
              钉钉：{maskNewsAlertWebhookUrl(rule.dingtalkWebhookUrl)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="secondary" size="sm" onClick={onToggle} disabled={busy}>
            {rule.enabled ? '停用' : '启用'}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onScan} disabled={busy}>
            <Play className="h-3.5 w-3.5" aria-hidden />
            立即扫描
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onTest} disabled={busy}>
            <Send className="h-3.5 w-3.5" aria-hidden />
            测试
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onEdit} disabled={busy}>
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            编辑
          </Button>
          {confirming ? (
            <>
              <Button type="button" size="sm" onClick={onDelete} disabled={busy}>
                确认删除
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                取消
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirming(true)}
              disabled={busy}
              aria-label={`删除规则 ${rule.name}`}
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
