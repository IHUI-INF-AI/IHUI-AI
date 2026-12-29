// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { demoCompaction } from '@ihui/api-client'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Badge,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  Textarea,
} from '@ihui/ui-react'

import type { CompactionDemoResult, CompactionStrategy } from './types'
import { AiAlert } from '@/components/ai/ai-assist'

const STRATEGIES: { value: CompactionStrategy; label: string }[] = [
  { value: 'rtk_caveman', label: 'RTK_CAVEMAN' },
  { value: 'rtk', label: 'RTK' },
  { value: 'caveman', label: 'CAVEMAN' },
]

const PREVIEW_LIMIT = 500

export function CompactionTab() {
  const t = useTranslations('settings.gateway.compaction')

  const [text, setText] = React.useState(() => t('sampleText'))
  const [strategy, setStrategy] = React.useState<CompactionStrategy>('rtk_caveman')
  const [keepRecent, setKeepRecent] = React.useState(6)
  const [result, setResult] = React.useState<CompactionDemoResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState(false)
  const [showDecompressed, setShowDecompressed] = React.useState(false)

  const run = async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await demoCompaction({
        messages: [{ role: 'user', content: text }],
        strategy,
        keep_recent: keepRecent,
      })
      setResult(r)
      setExpanded(false)
      setShowDecompressed(false)
    } catch (e) {
      setError(toFriendlyOr(e, 'Error'))
    } finally {
      setLoading(false)
    }
  }

  const ratioPct = result ? Math.round(result.compression_ratio * 100) : 0
  const ratioBadge =
    ratioPct >= 80
      ? {
          label: t('excellent'),
          class: 'border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-500',
        }
      : ratioPct >= 50
        ? {
            label: t('good'),
            class: 'border-transparent bg-amber-500/15 text-amber-600 dark:text-amber-500',
          }
        : { label: t('poor'), class: 'border-transparent bg-muted text-muted-foreground' }

  const compressedText = result?.compressed_messages.map((m) => m.content).join('\n\n') ?? ''
  const decompressedText = result?.decompressed_messages.map((m) => m.content).join('\n\n') ?? ''

  return (
    <div className="grid grid-cols-1 gap-3 min-[1024px]:grid-cols-2">
      {/* Input */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="space-y-1">
            <Label className="text-label">{t('input')}</Label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={12}
              placeholder={t('inputPlaceholder')}
              className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-label">{t('strategy')}</Label>
              <Select value={strategy} onValueChange={(v) => setStrategy(v as CompactionStrategy)}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STRATEGIES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-label">{t('keepRecent')}</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={keepRecent}
                onChange={(e) => setKeepRecent(Number(e.target.value) || 0)}
                className="w-[100px]"
              />
            </div>
            <Button size="sm" onClick={run} disabled={loading || !text.trim()}>
              {loading && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
              {t('run')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Result */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {error && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.settings.gateway.error' }}
              variant="danger"
              title="Error"
              description={error}
            />
          )}

          {!result && !error && !loading && (
            <p className="py-8 text-center text-label text-muted-foreground">{t('empty')}</p>
          )}

          {loading && (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="h-4 w-4" />
            </div>
          )}

          {result && (
            <>
              <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-3">
                <MetricCard label={t('original')} value={String(result.original_tokens)} />
                <MetricCard label={t('compressed')} value={String(result.compressed_tokens)} />
                <div className="rounded-md p-2">
                  <p className="text-size-caption text-muted-foreground">{t('ratio')}</p>
                  <div className="flex items-center gap-1">
                    <p className="text-lg font-bold text-emerald-600 dark:text-emerald-500">
                      {ratioPct}%
                    </p>
                    <Badge className={`text-size-badge ${ratioBadge.class}`}>
                      {ratioBadge.label}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-label font-medium">{t('compressedPreview')}</p>
                <pre className="max-h-[180px] overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/40 p-2 text-size-caption leading-relaxed">
                  {expanded ? compressedText : compressedText.slice(0, PREVIEW_LIMIT)}
                  {!expanded && compressedText.length > PREVIEW_LIMIT && '…'}
                </pre>
                {compressedText.length > PREVIEW_LIMIT && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-size-caption"
                    onClick={() => setExpanded((v) => !v)}
                  >
                    {expanded ? 'Collapse' : 'Expand'}
                  </Button>
                )}
              </div>

              <p className="text-size-caption text-muted-foreground">
                {t('rtkMapSize')}:{' '}
                <span className="font-medium text-foreground">{result.rtk_map_size}</span>
              </p>

              <Collapsible open={showDecompressed} onOpenChange={setShowDecompressed}>
                <CollapsibleTrigger className="inline-flex h-7 w-auto items-center justify-center rounded-md border border-line-container px-3 text-label font-medium transition-colors hover:bg-accent">
                  <ChevronDown
                    className={`mr-1 h-3.5 w-3.5 transition-transform ${showDecompressed ? 'rotate-180' : ''}`}
                  />
                  {showDecompressed ? t('hideDecompressed') : t('showDecompressed')}
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <pre className="mt-2 max-h-[180px] overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/40 p-2 text-size-caption leading-relaxed">
                    {decompressedText}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg p-2">
      <p className="text-size-caption text-muted-foreground">{label}</p>
      <p className="text-lg font-bold tabular-nums">{value}</p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
