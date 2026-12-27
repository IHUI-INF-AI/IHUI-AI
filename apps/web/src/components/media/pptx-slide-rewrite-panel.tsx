'use client'

import * as React from 'react'
import { RefreshCw, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, NativeSelect, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import type { PptxSpeakerNotesPayload } from './pptx-speaker-notes'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

const MagicIcon = semanticIconComponent('aiMagic')

export const SLIDE_REWRITE_TONES = ['concise', 'formal', 'engaging'] as const
export type SlideRewriteTone = (typeof SLIDE_REWRITE_TONES)[number]

export interface PptxSlideRewriteResult {
  title: string
  points: string[]
}

interface PptxSlideRewritePanelProps {
  slideKey: string
  slideNumber: number
  getPayload: () => PptxSpeakerNotesPayload | null
  onApply: (result: PptxSlideRewriteResult) => void
  onClose: () => void
}

interface SlideRewriteResponse {
  title: string
  points?: string[]
}

const MAX_INSTRUCTION_CHARS = 200

export function PptxSlideRewritePanel({
  slideKey,
  slideNumber,
  getPayload,
  onApply,
  onClose,
}: PptxSlideRewritePanelProps) {
  const t = useTranslations('pptxEdit')
  const [tone, setTone] = React.useState<SlideRewriteTone>('concise')
  const [instruction, setInstruction] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [result, setResult] = React.useState<PptxSlideRewriteResult | null>(null)
  const requestSeq = React.useRef(0)

  React.useEffect(() => {
    requestSeq.current += 1
    setInstruction('')
    setError(null)
    setResult(null)
    setBusy(false)
  }, [slideKey])

  React.useEffect(() => {
    return () => {
      requestSeq.current += 1
    }
  }, [])

  const run = async () => {
    if (busy) return
    const payload = getPayload()
    if (!payload) {
      setError(t('aiRewriteEmpty'))
      setResult(null)
      return
    }
    const seq = ++requestSeq.current
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetchApi<SlideRewriteResponse>('/api/office/slide-rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slideNumber: payload.slideNumber,
          title: payload.slideTitle,
          points: payload.points,
          tone,
          instruction: instruction.trim() || undefined,
        }),
        timeoutMs: 180_000,
      })
      if (seq !== requestSeq.current) return
      if (!res.success) throw new Error(res.error || 'AI_SLIDE_REWRITE_FAILED')
      const title = typeof res.data?.title === 'string' ? res.data.title.trim() : ''
      if (!title) throw new Error('AI_BAD_SLIDE_REWRITE')
      const points = Array.isArray(res.data?.points)
        ? res.data.points
            .map((point) => (typeof point === 'string' ? point.trim() : ''))
            .filter(Boolean)
            .slice(0, 6)
        : []
      setResult({ title, points })
    } catch (err) {
      if (seq !== requestSeq.current) return
      const message = err instanceof Error ? err.message : ''
      setError(/[\u4e00-\u9fff]/.test(message) ? message : t('aiRewriteFailed'))
    } finally {
      if (seq === requestSeq.current) setBusy(false)
    }
  }

  return (
    <section
      className="rounded-lg border border-line-divider bg-background p-3"
      data-testid="pptx-slide-rewrite-panel"
      aria-label={t('aiRewriteTitle')}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-body font-medium text-foreground">
            <MagicIcon className="h-4 w-4 shrink-0" />
            {t('aiRewriteTitle')}
          </div>
          <p className="mt-1 text-size-badge text-muted-foreground">
            {t('aiRewriteHint', { number: slideNumber })}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-2xs"
          onClick={onClose}
          aria-label={t('aiRewriteClose')}
          data-testid="pptx-rewrite-close"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-label text-muted-foreground">
          {t('aiRewriteToneLabel')}
          <NativeSelect
            value={tone}
            onChange={(event) =>
              setTone(
                SLIDE_REWRITE_TONES.includes(event.target.value as SlideRewriteTone)
                  ? (event.target.value as SlideRewriteTone)
                  : 'concise',
              )
            }
            disabled={busy}
            data-testid="pptx-rewrite-tone"
            aria-label={t('aiRewriteToneLabel')}
          >
            <option value="concise">{t('aiRewriteToneConcise')}</option>
            <option value="formal">{t('aiRewriteToneFormal')}</option>
            <option value="engaging">{t('aiRewriteToneEngaging')}</option>
          </NativeSelect>
        </label>
        <Button
          variant="default"
          size="xs"
          onClick={() => void run()}
          disabled={busy}
          className="ml-auto gap-1"
          data-testid="pptx-rewrite-run"
        >
          {busy ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : result ? (
            <RefreshCw className="h-3.5 w-3.5" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {busy ? t('aiRewriteRunning') : result ? t('aiRewriteRegenerate') : t('aiRewriteRun')}
        </Button>
      </div>

      <div className="mt-2">
        <label
          className="mb-1 block text-label text-muted-foreground"
          htmlFor="pptx-rewrite-instruction"
        >
          {t('aiRewriteInstructionLabel')}
        </label>
        <Textarea
          id="pptx-rewrite-instruction"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value.slice(0, MAX_INSTRUCTION_CHARS))}
          placeholder={t('aiRewriteInstructionPlaceholder')}
          maxLength={MAX_INSTRUCTION_CHARS}
          rows={2}
          disabled={busy}
          data-testid="pptx-rewrite-instruction"
        />
        <div className="mt-1 text-right text-size-badge text-muted-foreground">
          {instruction.length}/{MAX_INSTRUCTION_CHARS}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-2 rounded-md bg-destructive/5 px-2.5 py-2 text-label text-destructive"
          data-testid="pptx-rewrite-error"
        >
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="mt-3 space-y-2" data-testid="pptx-rewrite-result">
          <div className="text-label font-medium text-foreground">{t('aiRewritePreviewTitle')}</div>
          <div
            className="rounded-md border border-line-divider bg-muted/20 px-2.5 py-2 text-label font-medium text-foreground"
            data-testid="pptx-rewrite-title"
          >
            {result.title}
          </div>
          {result.points.length > 0 ? (
            <ul
              className="space-y-1 pl-4 text-label text-foreground"
              data-testid="pptx-rewrite-points"
            >
              {result.points.map((point, index) => (
                <li key={`${index}-${point}`} className="list-disc">
                  {point}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="default"
              size="xs"
              onClick={() => onApply(result)}
              data-testid="pptx-rewrite-apply"
            >
              {t('aiRewriteApply')}
            </Button>
            <Button
              variant="outline"
              size="xs"
              onClick={() => setResult(null)}
              data-testid="pptx-rewrite-discard"
            >
              {t('aiRewriteDiscard')}
            </Button>
          </div>
          <p className="text-size-badge text-muted-foreground">{t('aiRewriteDisclaimer')}</p>
        </div>
      ) : null}
    </section>
  )
}