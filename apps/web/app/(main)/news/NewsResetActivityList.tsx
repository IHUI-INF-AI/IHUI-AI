// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Radio } from 'lucide-react'
import type { NewsResetActivity } from '@ihui/shared/news'
import { formatNewsDateTime } from './helpers'

export function NewsResetActivityList({ activities }: { activities: NewsResetActivity[] }) {
  const t = useTranslations('aiNews')
  const visible = activities.slice(0, 8)
  if (visible.length === 0) return null
  return (
    <section className="rounded-2xl bg-card px-4 py-3" aria-label={t('resetMonitor.activityAria')}>
      <h3 className="flex items-center gap-1.5 section-title-sm text-foreground">
        <Radio className="h-4 w-4 text-emerald-600" aria-hidden />
        {t('resetMonitor.activityTitle')}
      </h3>
      <p className="mt-0.5 text-caption text-muted-foreground">{t('resetMonitor.activityDesc')}</p>
      <ol className="mt-2 space-y-2">
        {visible.map((item) => (
          <li key={item.id} className="border-line-divider pt-2 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
              {item.author ? (
                <span className="font-medium text-foreground">@{item.author}</span>
              ) : null}
              {item.publishedAt ? (
                <span className="tabular-nums">{formatNewsDateTime(item.publishedAt)}</span>
              ) : null}
              {item.action ? (
                <span className="rounded-md bg-muted px-1.5 py-0.5">{item.action}</span>
              ) : null}
              {item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ml-auto text-foreground hover:text-primary"
                >
                  {t('resetMonitor.originalPost')}
                </a>
              ) : null}
            </div>
            <p className="mt-1 text-body-sm leading-relaxed text-foreground">
              {item.text ?? item.originalText ?? ''}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
