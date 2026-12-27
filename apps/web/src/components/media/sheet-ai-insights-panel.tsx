'use client'

import * as React from 'react'
import { RefreshCw, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

const MagicIcon = semanticIconComponent('aiMagic')

export interface SheetInsightsPayload {
  sheetName: string
  headers: string[]
  sampleRows: string[][]
}

interface SheetInsightAnalysis {
  title: string
  overview: string
  findings: string[]
  suggestions: string[]
}

interface SheetAiInsightsPanelProps {
  sheetKey: string
  sheetName: string
  getPayload: () => SheetInsightsPayload | null
  onClose: () => void
}

interface SheetInsightsResponse {
  analysis: SheetInsightAnalysis
}

const MAX_QUESTION_CHARS = 300

export function SheetAiInsightsPanel({
  sheetKey,
  sheetName,
  getPayload,
  onClose,
}: SheetAiInsightsPanelProps) {
  const t = useTranslations('xlsxEdit')
  const [question, setQuestion] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [analysis, setAnalysis] = React.useState<SheetInsightAnalysis | null>(null)
  const requestSeq = React.useRef(0)

  React.useEffect(() => {
    requestSeq.current += 1
    setQuestion('')
    setError(null)
    setAnalysis(null)
    setBusy(false)
  }, [sheetKey])

  React.useEffect(() => {
    return () => {
      requestSeq.current += 1
    }
  }, [])

  const run = async () => {
    if (busy) return
    const payload = getPayload()
    if (!payload || payload.sampleRows.length === 0) {
      setError(t('aiInsightsEmpty'))
      setAnalysis(null)
      return
    }
    const seq = ++requestSeq.current
    setBusy(true)
    setError(null)
    setAnalysis(null)
    try {
      const res = await fetchApi<SheetInsightsResponse>('/api/office/sheet-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          question: question.trim() || undefined,
        }),
        timeoutMs: 120_000,
      })
      if (seq !== requestSeq.current) return
      if (!res.success) throw new Error(res.error || 'AI_SHEET_INSIGHTS_FAILED')
      const received = res.data?.analysis
      const next: SheetInsightAnalysis = {
        title: typeof received?.title === 'string' ? received.title.trim() : '',
        overview: typeof received?.overview === 'string' ? received.overview.trim() : '',
        findings: Array.isArray(received?.findings)
          ? received.findings
              .map((item) => (typeof item === 'string' ? item.trim() : ''))
              .filter(Boolean)
          : [],
        suggestions: Array.isArray(received?.suggestions)
          ? received.suggestions
              .map((item) => (typeof item === 'string' ? item.trim() : ''))
              .filter(Boolean)
          : [],
      }
      if (!next.overview && next.findings.length === 0) {
        throw new Error('AI_BAD_SHEET_INSIGHT')
      }
      setAnalysis(next)
    } catch (err) {
      if (seq !== requestSeq.current) return
      const message = err instanceof Error ? err.message : ''
      setError(/[\u4e00-\u9fff]/.test(message) ? message : t('aiInsightsFailed'))
    } finally {
      if (seq === requestSeq.current) setBusy(false)
    }
  }

  return (
    <section
      className="rounded-xl border border-line-divider bg-background p-3"
      data-testid="xlsx-edit-ai-insights-panel"
      aria-label={t('aiInsightsTitle')}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-body font-medium text-foreground">
            <Sparkles className="h-4 w-4 shrink-0" />
            {t('aiInsightsTitle')}
          </div>
          <p className="mt-1 text-size-badge text-muted-foreground">
            {t('aiInsightsHint', { sheet: sheetName })}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-2xs"
          onClick={onClose}
          aria-label={t('aiInsightsClose')}
          data-testid="xlsx-edit-ai-insights-close"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <Textarea
        value={question}
        onChange={(event) => {
          setQuestion(event.target.value)
          if (error) setError(null)
        }}
        rows={2}
        maxLength={MAX_QUESTION_CHARS}
        placeholder={t('aiInsightsPlaceholder')}
        disabled={busy}
        data-testid="xlsx-edit-ai-insights-question"
        aria-label={t('aiInsightsPlaceholder')}
      />

      <div className="mt-2 flex items-center justify-end">
        <Button
          variant="default"
          size="xs"
          onClick={() => void run()}
          disabled={busy}
          className="gap-1"
          data-testid="xlsx-edit-ai-insights-run"
        >
          {busy ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : analysis ? (
            <RefreshCw className="h-3.5 w-3.5" />
          ) : (
            <MagicIcon className="h-3.5 w-3.5" />
          )}
          {busy
            ? t('aiInsightsRunning')
            : analysis
              ? t('aiInsightsRegenerate')
              : t('aiInsightsRun')}
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-2 rounded-md bg-destructive/5 px-2.5 py-2 text-label text-destructive"
          data-testid="xlsx-edit-ai-insights-error"
        >
          {error}
        </div>
      ) : null}

      {analysis ? (
        <div className="mt-3 space-y-2" data-testid="xlsx-edit-ai-insights-result">
          <div
            className="text-body font-medium text-foreground"
            data-testid="xlsx-edit-ai-insights-title"
          >
            {analysis.title || t('aiInsightsResultTitle')}
          </div>
          {analysis.overview ? (
            <p
              className="rounded-md border border-line-divider bg-muted/20 px-2.5 py-2 text-label leading-relaxed text-foreground"
              data-testid="xlsx-edit-ai-insights-overview"
            >
              {analysis.overview}
            </p>
          ) : null}
          {analysis.findings.length > 0 ? (
            <div>
              <div className="mb-1 text-label font-medium text-foreground">
                {t('aiInsightsFindings')}
              </div>
              <ul
                className="space-y-1 pl-4 text-label text-foreground"
                data-testid="xlsx-edit-ai-insights-findings"
              >
                {analysis.findings.map((item, index) => (
                  <li key={`${index}-${item}`} className="list-disc">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {analysis.suggestions.length > 0 ? (
            <div>
              <div className="mb-1 text-label font-medium text-foreground">
                {t('aiInsightsSuggestions')}
              </div>
              <ul
                className="space-y-1 pl-4 text-label text-foreground"
                data-testid="xlsx-edit-ai-insights-suggestions"
              >
                {analysis.suggestions.map((item, index) => (
                  <li key={`${index}-${item}`} className="list-disc">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-size-badge text-muted-foreground">{t('aiInsightsDisclaimer')}</p>
        </div>
      ) : null}
    </section>
  )
}
