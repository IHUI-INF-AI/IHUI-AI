// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, X } from 'lucide-react'
import {
  NEWS_ALERT_CHANNELS,
  NEWS_ALERT_KEYWORDS_MAX,
  NEWS_ALERT_NAME_MAX,
  NEWS_TOPIC_GROUPS,
  normalizeNewsAlertInput,
  validateNewsAlertRuleInput,
  type NewsAlertChannel,
  type NewsAlertRuleInput,
} from '@ihui/shared/news'
import { Button, NativeSelect } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { alertKeywordsToText, parseAlertKeywordsText } from './NewsAlertCenterModel'

const FIELD_CLASS =
  'h-9 w-full rounded-lg bg-background px-3 text-body-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-line-focus'

interface NewsAlertRuleFormProps {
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
  const t = useTranslations('newsAlert')
  const channelLabels: Record<NewsAlertChannel, string> = {
    in_app: t('channelInApp'),
    feishu: t('channelFeishu'),
    dingtalk: t('channelDingtalk'),
  }
  const localizeValidationError = (raw: string) => {
    const map: Record<string, string> = {
      ['请填写规则名称']: t('validationNameRequired'),
      [`规则名称不能超过 ${NEWS_ALERT_NAME_MAX} 个字`]: t('validationNameTooLong', {
        max: NEWS_ALERT_NAME_MAX,
      }),
      ['请至少添加一个关键词或选择一个主题']: t('validationTargetRequired'),
      ['请至少选择一种提醒渠道']: t('validationChannelRequired'),
      ['启用飞书机器人后请填写 Webhook 地址']: t('validationFeishuUrlRequired'),
      ['启用钉钉机器人后请填写 Webhook 地址']: t('validationDingtalkUrlRequired'),
      ['Webhook 地址格式不正确']: t('validationInvalidUrl'),
      ['Webhook 地址必须使用 https']: t('validationHttpsRequired'),
      ['飞书 Webhook 需为 open.feishu.cn/open-apis/bot/v2/hook/ 地址']:
        t('validationFeishuUrlRule'),
      ['钉钉 Webhook 需为 oapi.dingtalk.com/robot/send?access_token=... 地址']: t(
        'validationDingtalkUrlRule',
      ),
    }
    return map[raw] ?? raw
  }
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
      setFormError(localizeValidationError(invalid))
      return
    }
    setFormError(null)
    onSubmit(input)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl bg-muted/60 p-4"
      aria-label={editingId ? t('formEditTitle') : t('formNewTitle')}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-title-sm font-semibold text-foreground">
          {editingId ? t('formEditTitle') : t('formNewTitle')}
        </h3>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={onCancel}
          className="text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label={t('closeFormAria')}
        >
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </div>

      <label className="block space-y-1.5">
        <span className="text-caption font-medium text-muted-foreground">{t('nameLabel')}</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NEWS_ALERT_NAME_MAX}
          placeholder={t('namePlaceholder')}
          className={FIELD_CLASS}
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-caption font-medium text-muted-foreground">
          {t('keywordsLabel', { max: NEWS_ALERT_KEYWORDS_MAX })}
        </span>
        <input
          value={keywordsText}
          onChange={(event) => setKeywordsText(event.target.value)}
          placeholder={t('keywordsPlaceholder')}
          className={FIELD_CLASS}
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-caption font-medium text-muted-foreground">{t('topicsLabel')}</span>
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
                  <Button
                    variant="bare"
                    key={topic.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTopic(topic.slug)}
                    className={cn(
                      'rounded-md px-2 py-1 text-caption font-medium transition-colors',
                      active
                        ? 'bg-foreground text-background'
                        : 'bg-muted text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {topic.label}
                  </Button>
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
          {t('onlySelectedLabel')}
        </label>
        <label className="flex items-center gap-2 text-body-sm text-foreground">
          {t('scoreLabel')}
          <NativeSelect
            value={minScore}
            onChange={(event) => setMinScore(event.target.value)}
            className="h-8 rounded-md bg-background px-2 text-body-sm text-foreground outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-line-focus"
          >
            <option value="0">{t('scoreAny')}</option>
            <option value="60">{t('scoreAbove', { score: 60 })}</option>
            <option value="70">{t('scoreAbove', { score: 70 })}</option>
            <option value="80">{t('scoreAbove', { score: 80 })}</option>
            <option value="85">{t('scoreAbove', { score: 85 })}</option>
            <option value="90">{t('scoreAbove', { score: 90 })}</option>
          </NativeSelect>
        </label>
      </div>

      <div className="space-y-2">
        <span className="text-caption font-medium text-muted-foreground">{t('channelsLabel')}</span>
        <div className="flex flex-wrap gap-2">
          {NEWS_ALERT_CHANNELS.map((channel) => {
            const active = channels.includes(channel)
            return (
              <Button
                variant="bare"
                size="auto"
                key={channel}
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => toggleChannel(channel)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-body-sm font-medium transition-colors',
                  active
                    ? 'bg-foreground text-background'
                    : 'bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {active ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                {channelLabels[channel]}
              </Button>
            )
          })}
        </div>
      </div>

      {channels.includes('feishu') ? (
        <label className="block space-y-1.5">
          <span className="text-caption font-medium text-muted-foreground">
            {t('feishuWebhookLabel')}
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
            {t('dingtalkWebhookLabel')}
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
          {saving ? t('saving') : editingId ? t('save') : t('create')}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
