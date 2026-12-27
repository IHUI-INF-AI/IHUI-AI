'use client'

import * as React from 'react'
import { Mic, RefreshCw, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, NativeSelect } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import {
  SPEAKER_NOTES_DURATIONS,
  SPEAKER_NOTES_STYLES,
  type PptxSpeakerNotesPayload,
  type SpeakerNotesDuration,
  type SpeakerNotesStyle,
} from './pptx-speaker-notes'

interface PptxSpeakerNotesPanelProps {
  slideKey: string
  slideNumber: number
  hasExistingNotes: boolean
  getPayload: () => PptxSpeakerNotesPayload | null
  onApply: (script: string, mode: 'append' | 'replace') => void
  onClose: () => void
}

interface SpeakerNotesResponse {
  script: string
  deliveryTips?: string[]
}

interface SpeakerNotesDraft {
  script: string
  deliveryTips: string[]
}

export function PptxSpeakerNotesPanel({
  slideKey,
  slideNumber,
  hasExistingNotes,
  getPayload,
  onApply,
  onClose,
}: PptxSpeakerNotesPanelProps) {
  const t = useTranslations('pptxEdit')
  const [style, setStyle] = React.useState<SpeakerNotesStyle>('natural')
  const [duration, setDuration] = React.useState<SpeakerNotesDuration>('60')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [result, setResult] = React.useState<SpeakerNotesDraft | null>(null)
  const requestSeq = React.useRef(0)

  React.useEffect(() => {
    requestSeq.current += 1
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
      setError(t('aiSpeakerEmpty'))
      setResult(null)
      return
    }
    const seq = ++requestSeq.current
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetchApi<SpeakerNotesResponse>('/api/office/speaker-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          style,
          durationSeconds: Number(duration),
        }),
        timeoutMs: 180_000,
      })
      if (seq !== requestSeq.current) return
      if (!res.success) throw new Error(res.error || 'AI_SPEAKER_NOTES_FAILED')
      const script = typeof res.data?.script === 'string' ? res.data.script.trim() : ''
      if (!script) throw new Error('AI_BAD_SPEAKER_NOTES')
      const tips = Array.isArray(res.data?.deliveryTips)
        ? res.data.deliveryTips
            .map((tip) => (typeof tip === 'string' ? tip.trim() : ''))
            .filter(Boolean)
            .slice(0, 3)
        : []
      setResult({ script, deliveryTips: tips })
    } catch (err) {
      if (seq !== requestSeq.current) return
      const message = err instanceof Error ? err.message : ''
      setError(/[\u4e00-\u9fff]/.test(message) ? message : t('aiSpeakerFailed'))
    } finally {
      if (seq === requestSeq.current) setBusy(false)
    }
  }

  return (
    <section
      className="rounded-lg border border-line-divider bg-background p-3"
      data-testid="pptx-speaker-notes-panel"
      aria-label={t('aiSpeakerTitle')}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-body font-medium text-foreground">
            <Mic className="h-4 w-4 shrink-0" />
            {t('aiSpeakerTitle')}
          </div>
          <p className="mt-1 text-size-badge text-muted-foreground">
            {t('aiSpeakerHint', { number: slideNumber })}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-2xs"
          onClick={onClose}
          aria-label={t('aiSpeakerClose')}
          data-testid="pptx-speaker-close"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-label text-muted-foreground">
          {t('aiSpeakerStyleLabel')}
          <NativeSelect
            value={style}
            onChange={(event) =>
              setStyle(
                SPEAKER_NOTES_STYLES.includes(event.target.value as SpeakerNotesStyle)
                  ? (event.target.value as SpeakerNotesStyle)
                  : 'natural',
              )
            }
            disabled={busy}
            data-testid="pptx-speaker-style"
            aria-label={t('aiSpeakerStyleLabel')}
          >
            <option value="natural">{t('aiSpeakerStyleNatural')}</option>
            <option value="professional">{t('aiSpeakerStyleProfessional')}</option>
            <option value="lively">{t('aiSpeakerStyleLively')}</option>
          </NativeSelect>
        </label>
        <label className="flex items-center gap-1.5 text-label text-muted-foreground">
          {t('aiSpeakerDurationLabel')}
          <NativeSelect
            value={duration}
            onChange={(event) =>
              setDuration(
                SPEAKER_NOTES_DURATIONS.includes(event.target.value as SpeakerNotesDuration)
                  ? (event.target.value as SpeakerNotesDuration)
                  : '60',
              )
            }
            disabled={busy}
            data-testid="pptx-speaker-duration"
            aria-label={t('aiSpeakerDurationLabel')}
          >
            {SPEAKER_NOTES_DURATIONS.map((value) => (
              <option key={value} value={value}>
                {t('aiSpeakerDurationOption', { seconds: value })}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button
          variant="default"
          size="xs"
          onClick={() => void run()}
          disabled={busy}
          className="ml-auto gap-1"
          data-testid="pptx-speaker-run"
        >
          {busy ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : result ? (
            <RefreshCw className="h-3.5 w-3.5" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {busy ? t('aiSpeakerRunning') : result ? t('aiSpeakerRegenerate') : t('aiSpeakerRun')}
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-2 rounded-md bg-destructive/5 px-2.5 py-2 text-label text-destructive"
          data-testid="pptx-speaker-error"
        >
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="mt-3 space-y-2" data-testid="pptx-speaker-result">
          <div className="text-label font-medium text-foreground">{t('aiSpeakerPreviewTitle')}</div>
          <p
            className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-line-divider bg-muted/20 px-2.5 py-2 text-label leading-relaxed text-foreground"
            data-testid="pptx-speaker-script"
          >
            {result.script}
          </p>
          {result.deliveryTips.length > 0 ? (
            <div>
              <div className="mb-1 text-label font-medium text-foreground">
                {t('aiSpeakerTips')}
              </div>
              <ul
                className="space-y-1 pl-4 text-size-badge text-muted-foreground"
                data-testid="pptx-speaker-tips"
              >
                {result.deliveryTips.map((tip, index) => (
                  <li key={`${index}-${tip}`} className="list-disc">
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="default"
              size="xs"
              onClick={() => onApply(result.script, 'append')}
              data-testid="pptx-speaker-append"
            >
              {hasExistingNotes ? t('aiSpeakerAppend') : t('aiSpeakerInsert')}
            </Button>
            {hasExistingNotes ? (
              <Button
                variant="outline"
                size="xs"
                onClick={() => onApply(result.script, 'replace')}
                data-testid="pptx-speaker-replace"
              >
                {t('aiSpeakerReplace')}
              </Button>
            ) : null}
          </div>
          <p className="text-size-badge text-muted-foreground">{t('aiSpeakerDisclaimer')}</p>
        </div>
      ) : null}
    </section>
  )
}
