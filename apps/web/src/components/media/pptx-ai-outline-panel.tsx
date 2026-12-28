'use client'

import * as React from 'react'
import { RefreshCw, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, NativeSelect, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import type { PptxAiOutlineSlide } from './pptx-ai-outline'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

const MagicIcon = semanticIconComponent('aiMagic')

interface PptxAiOutlinePanelProps {
  activeSlideNumber: number
  onInsert: (slides: PptxAiOutlineSlide[], position: 'after' | 'end') => void
  onClose: () => void
}

interface SlidesResponse {
  slides: PptxAiOutlineSlide[]
  slideCount: number
}

const COUNT_OPTIONS = ['', '3', '5', '8', '10'] as const
const MAX_TOPIC_CHARS = 2000

export function PptxAiOutlinePanel({
  activeSlideNumber,
  onInsert,
  onClose,
}: PptxAiOutlinePanelProps) {
  const t = useTranslations('pptxEdit')
  const [topic, setTopic] = React.useState('')
  const [count, setCount] = React.useState('')
  const [position, setPosition] = React.useState<'after' | 'end'>('end')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [slides, setSlides] = React.useState<PptxAiOutlineSlide[] | null>(null)
  const requestSeq = React.useRef(0)

  React.useEffect(() => {
    return () => {
      requestSeq.current += 1
    }
  }, [])

  const run = async () => {
    if (busy) return
    const text = topic.trim()
    if (!text) {
      setError(t('aiSlidesErrorEmpty'))
      return
    }
    const seq = ++requestSeq.current
    setBusy(true)
    setError(null)
    setSlides(null)
    try {
      const res = await fetchApi<SlidesResponse>('/api/office/slides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: text,
          ...(count ? { slideCount: Number(count) } : {}),
        }),
        timeoutMs: 180_000,
      })
      if (seq !== requestSeq.current) return
      if (!res.success) throw new Error(res.error || 'AI_SLIDES_FAILED')
      const received = Array.isArray(res.data?.slides) ? res.data.slides : []
      const next = received
        .map((item) => ({
          title: typeof item?.title === 'string' ? item.title.trim() : '',
          points: Array.isArray(item?.points)
            ? item.points
                .map((point) => (typeof point === 'string' ? point.trim() : ''))
                .filter(Boolean)
            : [],
        }))
        .filter((item) => item.title.length > 0)
      if (next.length === 0) throw new Error('AI_BAD_SLIDES')
      setSlides(next)
    } catch (err) {
      if (seq !== requestSeq.current) return
      const message = err instanceof Error ? err.message : ''
      setError(/^[\u4e00-\u9fff]/.test(message) ? message : t('aiSlidesFailed'))
    } finally {
      if (seq === requestSeq.current) setBusy(false)
    }
  }

  return (
    <section
      className="rounded-xl border border-line-divider bg-background p-3"
      data-testid="pptx-ai-outline-panel"
      aria-label={t('aiSlidesTitle')}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-body font-medium text-foreground">
            <Sparkles className="h-4 w-4 shrink-0" />
            {t('aiSlidesTitle')}
          </div>
          <p className="mt-1 text-size-badge text-muted-foreground">{t('aiSlidesHint')}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-2xs"
          onClick={onClose}
          aria-label={t('aiSlidesClose')}
          data-testid="pptx-ai-outline-close"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <Textarea
        value={topic}
        onChange={(event) => {
          setTopic(event.target.value)
          if (error) setError(null)
        }}
        rows={3}
        maxLength={MAX_TOPIC_CHARS}
        placeholder={t('aiSlidesPlaceholder')}
        disabled={busy}
        data-testid="pptx-ai-outline-input"
        aria-label={t('aiSlidesPlaceholder')}
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-label text-muted-foreground">
          {t('aiSlidesCountLabel')}
          <NativeSelect
            value={count}
            onChange={(event) => setCount(event.target.value)}
            disabled={busy}
            data-testid="pptx-ai-outline-count"
            aria-label={t('aiSlidesCountLabel')}
          >
            <option value="">{t('aiSlidesCountAuto')}</option>
            {COUNT_OPTIONS.filter(Boolean).map((value) => (
              <option key={value} value={value}>
                {t('aiSlidesCountOption', { count: value })}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-1.5 text-label text-muted-foreground">
          {t('aiSlidesPositionLabel')}
          <NativeSelect
            value={position}
            onChange={(event) => setPosition(event.target.value === 'after' ? 'after' : 'end')}
            disabled={busy}
            data-testid="pptx-ai-outline-position"
            aria-label={t('aiSlidesPositionLabel')}
          >
            <option value="end">{t('aiSlidesInsertAtEnd')}</option>
            <option value="after">
              {t('aiSlidesInsertAfterActive', { number: activeSlideNumber || 1 })}
            </option>
          </NativeSelect>
        </label>
        <Button
          variant="default"
          size="xs"
          onClick={() => void run()}
          disabled={busy || !topic.trim()}
          className="ml-auto gap-1"
          data-testid="pptx-ai-outline-run"
        >
          {busy ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : slides ? (
            <RefreshCw className="h-3.5 w-3.5" />
          ) : (
            <MagicIcon className="h-3.5 w-3.5" />
          )}
          {busy ? t('aiSlidesRunning') : slides ? t('aiSlidesRegenerate') : t('aiSlidesRun')}
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-2 rounded-md bg-destructive/5 px-2.5 py-2 text-label text-destructive"
          data-testid="pptx-ai-outline-error"
        >
          {error}
        </div>
      ) : null}

      {slides ? (
        <div className="mt-3" data-testid="pptx-ai-outline-result">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="text-label font-medium text-foreground">
              {t('aiSlidesPreviewTitle', { count: slides.length })}
            </div>
            <Button
              variant="default"
              size="xs"
              onClick={() => onInsert(slides, position)}
              data-testid="pptx-ai-outline-insert"
            >
              {t('aiSlidesInsert')}
            </Button>
          </div>
          <p className="mb-2 text-size-badge text-muted-foreground">{t('aiSlidesPreviewHint')}</p>
          <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-md border border-line-divider bg-muted/20 p-2">
            {slides.map((slide, index) => (
              <div
                key={`${index}-${slide.title}`}
                className="rounded-md bg-background px-2.5 py-2"
                data-testid={`pptx-ai-outline-slide-${index + 1}`}
              >
                <div className="text-label font-medium text-foreground">
                  {index + 1}. {slide.title}
                </div>
                {slide.points.length > 0 ? (
                  <ul className="mt-1 space-y-0.5 pl-3 text-size-badge text-muted-foreground">
                    {slide.points.map((point, pointIndex) => (
                      <li key={`${pointIndex}-${point}`} className="list-disc">
                        {point}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
