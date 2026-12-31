// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Braces, Globe2, Send, Terminal } from 'lucide-react'
import type { NewsEngineSourceTypeMeta } from '@ihui/shared/news'

import { cn } from '@/lib/utils'

const CURL_TEMPLATE = (sourceName: string, title: string, summary: string) =>
  `curl -X POST https://www.aizhs.top/api/news/engine/ingest \\
  -H "Authorization: Bearer <NEWS_ENGINE_INGEST_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"sourceName":"${sourceName}","items":[{"title":"${title}","url":"https://example.com/post","summary":"${summary}","publishedAt":"2026-12-20T12:00:00Z"}]}'`

export function NewsEngineCapabilities({
  sourceTypes,
}: {
  sourceTypes: readonly NewsEngineSourceTypeMeta[]
}) {
  const t = useTranslations('aiNews')
  const sourceTypeLabels: Record<string, string> = {
    rss: t('newsEngine.sourceTypes.rss.label'),
    web_list: t('newsEngine.sourceTypes.web_list.label'),
    json_list: t('newsEngine.sourceTypes.json_list.label'),
    x_search: t('newsEngine.sourceTypes.x_search.label'),
    mp_account: t('newsEngine.sourceTypes.mp_account.label'),
    external: t('newsEngine.sourceTypes.external.label'),
  }
  const sourceTypeDescriptions: Record<string, string> = {
    rss: t('newsEngine.sourceTypes.rss.description'),
    web_list: t('newsEngine.sourceTypes.web_list.description'),
    json_list: t('newsEngine.sourceTypes.json_list.description'),
    x_search: t('newsEngine.sourceTypes.x_search.description'),
    mp_account: t('newsEngine.sourceTypes.mp_account.description'),
    external: t('newsEngine.sourceTypes.external.description'),
  }
  const sourceTypeCostNotes: Record<string, string> = {
    rss: t('newsEngine.sourceTypes.rss.costNote'),
    web_list: t('newsEngine.sourceTypes.web_list.costNote'),
    json_list: t('newsEngine.sourceTypes.json_list.costNote'),
    x_search: t('newsEngine.sourceTypes.x_search.costNote'),
    mp_account: t('newsEngine.sourceTypes.mp_account.costNote'),
    external: t('newsEngine.sourceTypes.external.costNote'),
  }
  const curlExample = CURL_TEMPLATE(
    t('newsEngine.capCurlSourceName'),
    t('newsEngine.capCurlTitle'),
    t('newsEngine.capCurlSummary'),
  )
  return (
    <section aria-label={t('newsEngine.capAria')} className="space-y-3">
      <div>
        <h2 className="section-title-sm tracking-tight text-foreground">
          {t('newsEngine.capTitle')}
        </h2>
        <p className="text-caption text-muted-foreground">{t('newsEngine.capDesc')}</p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-2.5">
        {sourceTypes.map((type) => (
          <article key={type.id} className="rounded-xl bg-card p-3.5 shadow-elevation-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {type.fetchMode === 'active' ? (
                  <Globe2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" aria-hidden />
                ) : (
                  <Send className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" aria-hidden />
                )}
                <h3 className="text-body-sm font-semibold tracking-tight text-foreground">
                  {sourceTypeLabels[type.id] ?? type.label}
                </h3>
              </div>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-badge font-semibold',
                  type.fetchMode === 'active'
                    ? 'bg-info-tint text-sky-700 dark:text-sky-300'
                    : 'bg-warning-tint text-amber-700 dark:text-amber-300',
                )}
              >
                {type.fetchMode === 'active' ? t('newsEngine.capActive') : t('newsEngine.capPush')}
              </span>
            </div>
            <p className="mt-1.5 text-caption leading-relaxed text-muted-foreground">
              {sourceTypeDescriptions[type.id] ?? type.description}
            </p>
            <p className="mt-1.5 text-badge text-muted-foreground/80">
              {sourceTypeCostNotes[type.id] ?? type.costNote}
            </p>
          </article>
        ))}
      </div>

      <div className="rounded-2xl bg-card p-4 shadow-elevation-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Terminal className="h-4 w-4 text-violet-600 dark:text-violet-300" aria-hidden />
              <h3 className="text-body-sm font-semibold tracking-tight text-foreground">
                {t('newsEngine.capIngestTitle')}
              </h3>
            </div>
            <p className="mt-1 max-w-2xl text-caption leading-relaxed text-muted-foreground">
              {t.rich('newsEngine.capIngestDesc', {
                code: (chunks) => (
                  <code className="rounded-md bg-muted px-1 py-0.5 text-badge">{chunks}</code>
                ),
              })}
            </p>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-muted-soft px-2.5 py-1.5 text-caption text-muted-foreground">
            <Braces className="h-3.5 w-3.5" aria-hidden />
            <span className="font-mono text-badge">POST /api/news/engine/ingest</span>
          </div>
        </div>
        <pre className="mt-3 overflow-x-auto rounded-md bg-muted-soft p-3 font-mono text-badge leading-relaxed text-foreground">
          {curlExample}
        </pre>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
