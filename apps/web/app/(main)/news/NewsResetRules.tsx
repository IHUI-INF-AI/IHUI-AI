// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Code2, Rss, ShieldCheck } from 'lucide-react'
import type { NewsResetProviderMeta } from '@ihui/shared/news'

/** 口径说明 + Agent 接入入口：说明数据来源、统计口径与我们比 AIHOT 多给的推算窗口与订阅源。 */
export function NewsResetRules({ provider }: { provider: NewsResetProviderMeta }) {
  const t = useTranslations('aiNews')
  return (
    <section className="rounded-2xl bg-muted/50 px-4 py-3 text-caption leading-relaxed text-muted-foreground">
      <h3 className="flex items-center gap-1.5 text-body-sm font-semibold text-foreground">
        <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />
        {t('resetMonitor.rulesTitle')}
      </h3>
      <ul className="mt-1.5 list-disc space-y-1 pl-4">
        <li>{t('resetMonitor.rulesSource', { monitors: provider.monitors.join(' / ') })}</li>
        <li>{t('resetMonitor.rulesWindow')}</li>
        <li>{t('resetMonitor.rulesPrediction')}</li>
        <li>{t('resetMonitor.rulesTranslation')}</li>
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="inline-flex items-center gap-1">
          <Code2 className="h-3.5 w-3.5" aria-hidden />
          {t('resetMonitor.rulesAgentApi')}
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href={`/api/news/agent/resets/${provider.id}`}
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/agent/resets/{provider.id}
          </a>
          {t('resetMonitor.rulesMarkdown')}
        </span>
        <span className="inline-flex items-center gap-1">
          <Rss className="h-3.5 w-3.5" aria-hidden />
          {t('resetMonitor.rulesAtom')}
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href="/api/news/resets.xml"
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/resets.xml
          </a>
        </span>
        <span className="inline-flex items-center gap-1">
          {t('resetMonitor.rulesJson')}
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href="/api/news/resets"
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/resets
          </a>
          {t('resetMonitor.rulesIncrement')}
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href={`/api/news/resets/${provider.id}/recent`}
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/resets/{provider.id}/recent
          </a>
        </span>
      </div>
    </section>
  )
}