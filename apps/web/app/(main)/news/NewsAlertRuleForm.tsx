// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check, X } from 'lucide-react'
import {
  NEWS_ALERT_CHANNELS,
  NEWS_ALERT_CHANNEL_LABELS,
  NEWS_ALERT_KEYWORDS_MAX,
  NEWS_ALERT_NAME_MAX,
  NEWS_TOPIC_GROUPS,
  normalizeNewsAlertInput,
  validateNewsAlertRuleInput,
  type NewsAlertChannel,
  type NewsAlertRuleInput,
} from '@ihui/shared/news'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { alertKeywordsToText, parseAlertKeywordsText } from './NewsAlertCenterModel'

const FIELD_CLASS =
  'h-9 w-full rounded-lg bg-background px-3 text-body-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-line-focus'

export interface NewsAlertRuleFormProps {
  initial: NewsAlertRuleInput
  editingId: string | null
  saving: boolean
  onCancel: () => void
  onSubmit: (input: NewsAlertRuleInput) => void
}

export function NewsAlertRuleForm({
  initial,
  editingId,
  saving,
  onCancel,
  onSubmit,
}: NewsAlertRuleFormProps) {
  const [name, setName] = React.useState(initial.name)
  const [keywordsText, setKeywordsText] = React.useState(alertKeywordsToText(initial.keywords))
  const [topics, setTopics] = React.useState<string[]>(initial.topics)
  const [minScore, setMinScore] = React.useState(String(initial.minScore))
  const [onlySelected, setOnlySelected] = React.useState(initial.onlySelected)
  const [channels, setChannels] = React.useState<NewsAlertChannel[]>(initial.channels)
  const [feishuWebhookUrl, setFeishuWebhookUrl] = React.useState(initial.feishuWebhookUrl)
  const [dingtalkWebhookUrl, setDingtalkWebhookUrl] = React.useState(initial.dingtalkWebhookUrl)
  const [formError, setFormError] = React.useState<string | null>(null)

  const toggleTopic = (slug: string) => {
    setTopics((current) => {
      if (current.includes(slug)) return current.filter((item) => item !== slug)
      if (current.length >= 6) return [...current.slice(1), slug]
      return [...current, slug]
    })
  }

  const toggleChannel = (channel: NewsAlertChannel) => {
    setChannels((current) => {
      if (current.includes(channel)) {
        if (current.length === 1) return current
        return current.filter((item) => item !== channel)
      }
      return NEWS_ALERT_CHANNELS.filter((item) => item === channel || current.includes(item))
    })
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const input = normalizeNewsAlertInput({
      name,
      enabled: initial.enabled,
      keywords: parseAlertKeywordsText(keywordsText),
      topics,
      minScore: Number(minScore) || 0,
      onlySelected,
      channels,
      feishuWebhookUrl,
      dingtalkWebhookUrl,
    })
    const invalid = validateNewsAlertRuleInput(input)
    if (invalid) {
      setFormError(invalid)
      return
    }
    setFormError(null)
    onSubmit(input)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl bg-muted/60 p-4"
      aria-label={editingId ? '编辑提醒规则' : '新建提醒规则'}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-title-sm font-semibold text-foreground">
          {editingId ? '编辑提醒规则' : '新建提醒规则'}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label="关闭规则表单"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <label className="block space-y-1.5">
        <span className="text-caption font-medium text-muted-foreground">规则名称</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NEWS_ALERT_NAME_MAX}
          placeholder="例如：AI 编码动态"
          className={FIELD_CLASS}
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-caption font-medium text-muted-foreground">
          关键词（逗号或换行分隔，任意一个命中，最多 {NEWS_ALERT_KEYWORDS_MAX} 个）
        </span>
        <input
          value={keywordsText}
          onChange={(event) => setKeywordsText(event.target.value)}
          placeholder="例如：Claude，编程，Codex"
          className={FIELD_CLASS}
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-caption font-medium text-muted-foreground">
            主题范围（可多选，限定命中范围；与关键词同时设置时需同时满足）
          </span>
          <span className="text-caption tabular-nums text-muted-foreground">{topics.length}/6</span>
        </div>
        <div className="max-h-36 space-y-2 overflow-y-auto rounded-lg bg-background p-2.5">
          {NEWS_TOPIC_GROUPS.map((group) => (
            <div key={group.id} className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 w-16 shrink-0 text-caption text-muted-foreground">
                {group.label}
              </span>
              {group.topics.map((topic) => {
                const active = topics.includes(topic.slug)
                return (
                  <button
                    key={topic.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTopic(topic.slug)}
                    className={cn(
                      'rounded-lg px-2 py-1 text-caption font-medium transition-colors',
                      active
                        ? 'bg-foreground text-background'
                        : 'bg-muted text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {topic.label}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-body-sm text-foreground">
          <input
            type="checkbox"
            checked={onlySelected}
            onChange={(event) => setOnlySelected(event.target.checked)}
            className="h-4 w-4 accent-foreground"
          />
          仅精选文章
        </label>
        <label className="flex items-center gap-2 text-body-sm text-foreground">
          AI 评分门槛
          <select
            value={minScore}
            onChange={(event) => setMinScore(event.target.value)}
            className="h-8 rounded-lg bg-background px-2 text-body-sm text-foreground outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-line-focus"
          >
            <option value="0">不限</option>
            <option value="60">60 分以上</option>
            <option value="70">70 分以上</option>
            <option value="80">80 分以上</option>
            <option value="85">85 分以上</option>
            <option value="90">90 分以上</option>
          </select>
        </label>
      </div>

      <div className="space-y-2">
        <span className="text-caption font-medium text-muted-foreground">提醒渠道</span>
        <div className="flex flex-wrap gap-2">
          {NEWS_ALERT_CHANNELS.map((channel) => {
            const active = channels.includes(channel)
            return (
              <button
                key={channel}
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => toggleChannel(channel)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-body-sm font-medium transition-colors',
                  active
                    ? 'bg-foreground text-background'
                    : 'bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {active ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                {NEWS_ALERT_CHANNEL_LABELS[channel]}
              </button>
            )
          })}
        </div>
      </div>

      {channels.includes('feishu') ? (
        <label className="block space-y-1.5">
          <span className="text-caption font-medium text-muted-foreground">
            飞书机器人 Webhook（仅接受 open.feishu.cn 官方地址）
          </span>
          <input
            value={feishuWebhookUrl}
            onChange={(event) => setFeishuWebhookUrl(event.target.value)}
            placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..."
            autoComplete="off"
            className={FIELD_CLASS}
          />
        </label>
      ) : null}

      {channels.includes('dingtalk') ? (
        <label className="block space-y-1.5">
          <span className="text-caption font-medium text-muted-foreground">
            钉钉机器人 Webhook（仅接受 oapi.dingtalk.com 官方地址）
          </span>
          <input
            value={dingtalkWebhookUrl}
            onChange={(event) => setDingtalkWebhookUrl(event.target.value)}
            placeholder="https://oapi.dingtalk.com/robot/send?access_token=..."
            autoComplete="off"
            className={FIELD_CLASS}
          />
        </label>
      ) : null}

      {formError ? (
        <p role="alert" className="text-caption text-destructive">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? '保存中…' : editingId ? '保存修改' : '创建规则'}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
          取消
        </Button>
      </div>
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
