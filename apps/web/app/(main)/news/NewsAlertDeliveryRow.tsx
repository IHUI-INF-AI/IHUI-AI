// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type { NewsAlertDelivery } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import {
  CHANNEL_RESULT_KEYS,
  DELIVERY_STATUS_KEYS,
  DELIVERY_STATUS_STYLE,
  formatAlertTime,
} from './NewsAlertCenterModel'

const CHANNEL_LABEL_KEYS: Record<string, string> = {
  in_app: 'channelInApp',
  feishu: 'channelFeishu',
  dingtalk: 'channelDingtalk',
}

export function NewsAlertDeliveryRow({ delivery }: { delivery: NewsAlertDelivery }) {
  const t = useTranslations('newsAlert')
  const locale = useLocale()
  return (
    <div className="space-y-1 rounded-xl bg-muted-soft p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={cn(
              'rounded-lg px-1.5 py-0.5 text-caption font-medium',
              DELIVERY_STATUS_STYLE[delivery.status],
            )}
          >
            {t(DELIVERY_STATUS_KEYS[delivery.status])}
          </span>
          <span className="text-caption text-muted-foreground">{delivery.ruleName}</span>
          <span className="text-caption text-muted-foreground">
            {formatAlertTime(delivery.createdAt, locale, t('neverRun'))}
          </span>
        </div>
        {typeof delivery.aiScore === 'number' ? (
          <span className="text-caption tabular-nums text-muted-foreground">
            AI {delivery.aiScore}
          </span>
        ) : null}
      </div>
      {delivery.articleId ? (
        <Link
          href={`/news/${delivery.articleId}`}
          className="block truncate text-body-sm font-medium text-foreground hover:underline"
        >
          {delivery.title}
        </Link>
      ) : (
        <p className="truncate text-body-sm font-medium text-foreground">{delivery.title}</p>
      )}
      {delivery.summary ? (
        <p className="line-clamp-2 text-caption text-muted-foreground">{delivery.summary}</p>
      ) : null}
      {delivery.matchedReasons.length > 0 ? (
        <p className="text-caption text-muted-foreground">
          {t('matchedReasons', { reasons: delivery.matchedReasons.join(t('reasonSeparator')) })}
        </p>
      ) : null}
      {delivery.channelResults.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {delivery.channelResults.map((item) => (
            <span
              key={`${delivery.id}-${item.channel}`}
              className="rounded-lg bg-background px-1.5 py-0.5 text-caption text-muted-foreground"
              data-tooltip={item.detail}
            >
              {t('channelResult', {
                channel: t(CHANNEL_LABEL_KEYS[item.channel] ?? 'channelFallback'),
                result: CHANNEL_RESULT_KEYS[item.status]
                  ? t(CHANNEL_RESULT_KEYS[item.status]!)
                  : item.status,
              })}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
