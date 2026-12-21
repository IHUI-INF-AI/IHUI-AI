// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Copy, Play, Terminal } from 'lucide-react'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'

type PlaygroundEndpoint = 'latest' | 'hot' | 'search' | 'daily' | 'weekly' | 'monthly'

const ENDPOINTS: Array<{ id: PlaygroundEndpoint; labelKey: string }> = [
  { id: 'latest', labelKey: 'epLatest' },
  { id: 'hot', labelKey: 'epHot' },
  { id: 'search', labelKey: 'epSearch' },
  { id: 'daily', labelKey: 'epDaily' },
  { id: 'weekly', labelKey: 'epWeekly' },
  { id: 'monthly', labelKey: 'epMonthly' },
]

function endpointPath(endpoint: PlaygroundEndpoint, query: string): string {
  const limit = 'limit=5'
  if (endpoint === 'latest') return `/api/news/agent/latest?window=24h&${limit}`
  if (endpoint === 'hot') return `/api/news/agent/hot?${limit}`
  if (endpoint === 'search') {
    return `/api/news/agent/search?q=${encodeURIComponent(query.trim())}&window=7d&${limit}`
  }
  return `/api/news/agent/${endpoint}`
}

interface RunResult {
  status: number
  ms: number
  bytes: number
  contentType: string
  body: string
  url: string
}

/** 在线试跑：直接匿名调用公开 Agent 接口，实时展示状态码、耗时与 Markdown 返回。 */
export function NewsAgentPlayground() {
  const t = useTranslations('newsAgentHub')
  const [endpoint, setEndpoint] = React.useState<PlaygroundEndpoint>('latest')
  const [query, setQuery] = React.useState('OpenAI')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [runResult, setRunResult] = React.useState<RunResult | null>(null)
  const [copied, setCopied] = React.useState(false)

  const run = async () => {
    const trimmed = query.trim()
    if (endpoint === 'search' && !trimmed) {
      setError(t('playground.searchEmpty'))
      return
    }
    const url = endpointPath(endpoint, trimmed)
    setLoading(true)
    setError('')
    const startedAt = performance.now()
    try {
      const response = await fetch(url, {
        headers: { Accept: 'text/markdown, application/json;q=0.8' },
        cache: 'no-store',
      })
      const body = await response.text()
      const ms = Math.max(1, Math.round(performance.now() - startedAt))
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}${body ? ` · ${body.slice(0, 160)}` : ''}`)
      }
      setRunResult({
        status: response.status,
        ms,
        bytes: new Blob([body]).size,
        contentType: response.headers.get('content-type') || 'text/markdown',
        body,
        url,
      })
      setCopied(false)
    } catch (err) {
      setError(t('playground.error', { message: err instanceof Error ? err.message : String(err) }))
    } finally {
      setLoading(false)
    }
  }

  const copyResult = async () => {
    if (!runResult) return
    const ok = await copyTextToClipboard(runResult.body)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied((prev) => (prev ? false : prev)), 1600)
  }

  return (
    <section
      aria-label={t('playground.title')}
      className="space-y-3 rounded-2xl bg-card p-5 shadow-elevation-sm"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
          <Terminal className="h-4.5 w-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-title font-semibold tracking-tight text-foreground">
            {t('playground.title')}
          </h2>
          <p className="mt-1 text-body-sm leading-relaxed text-muted-foreground">
            {t('playground.desc')}
          </p>
        </div>
      </div>

      <div
        role="group"
        aria-label={t('playground.endpointAria')}
        className="flex flex-wrap gap-1.5"
      >
        {ENDPOINTS.map((item) => {
          const active = endpoint === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setEndpoint(item.id)
                setError('')
              }}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-caption font-medium transition-colors',
                active
                  ? 'bg-foreground text-background'
                  : 'bg-muted/55 text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {t(`playground.${item.labelKey}`)}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {endpoint === 'search' ? (
          <label className="min-w-[180px] flex-1">
            <span className="sr-only">{t('playground.queryAria')}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void run()
              }}
              placeholder={t('playground.queryPlaceholder')}
              className="h-9 w-full rounded-lg bg-muted/55 px-3 text-body-sm text-foreground outline-none ring-0 transition-shadow placeholder:text-muted-foreground focus:ring-2 focus:ring-line-focus"
            />
          </label>
        ) : (
          <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-muted/55 px-3 py-2 font-mono text-caption text-muted-foreground">
            GET {endpointPath(endpoint, query)}
          </code>
        )}
        <button
          type="button"
          onClick={() => void run()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-caption font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-55"
        >
          <Play className="h-3.5 w-3.5" aria-hidden />
          {loading ? t('playground.running') : t('playground.run')}
        </button>
      </div>
      <p className="text-badge leading-relaxed text-muted-foreground">{t('playground.note')}</p>

      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-3 py-2 text-caption leading-relaxed text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      {runResult ? (
        <div className="overflow-hidden rounded-xl bg-muted/45">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line-divider px-3 py-2 text-caption text-muted-foreground">
            <span className="font-semibold text-foreground">
              {t('playground.status', { status: runResult.status, ms: runResult.ms })}
            </span>
            <span>{t('playground.size', { kb: Math.max(1, Math.round(runResult.bytes / 102.4) / 10) })}</span>
            <code className="truncate font-mono text-badge">{runResult.url}</code>
            <button
              type="button"
              onClick={() => void copyResult()}
              className="ml-auto inline-flex items-center gap-1 rounded-md bg-card px-2 py-1 text-badge font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {copied ? (
                <Check className="h-3 w-3 text-emerald-600" aria-hidden />
              ) : (
                <Copy className="h-3 w-3" aria-hidden />
              )}
              {copied ? t('copied') : t('copy')}
            </button>
          </div>
          <pre
            data-testid="news-agent-playground-output"
            aria-live="polite"
            className="max-h-[360px] overflow-auto whitespace-pre-wrap break-words px-3 py-2.5 font-mono text-caption leading-relaxed text-foreground"
          >
            {runResult.body}
          </pre>
        </div>
      ) : null}
    </section>
  )
}