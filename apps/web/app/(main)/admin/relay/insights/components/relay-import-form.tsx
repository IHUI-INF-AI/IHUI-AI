// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍‌​‌‌​‌⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, PlusCircle, Search } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { RelayImportCommitView, RelayImportPreview } from './relay-import-preview'
import type { RelayImportCommitResult, RelayImportPreviewData } from './relay-import-types'

type TFn = (key: string, values?: Record<string, string | number>) => string
interface Props {
  initialLink?: string
  onConsumeInitialLink?: () => void
}

export function RelayImportForm({ initialLink = '', onConsumeInitialLink }: Props) {
  const t = useTranslations('admin.relayImportForm') as unknown as TFn
  const [link, setLink] = React.useState(initialLink)
  const [keyOverride, setKeyOverride] = React.useState('')
  const [preview, setPreview] = React.useState<RelayImportPreviewData | null>(null)
  const [result, setResult] = React.useState<RelayImportCommitResult | null>(null)
  const [parsing, setParsing] = React.useState(false)
  const [committing, setCommitting] = React.useState(false)

  React.useEffect(() => {
    if (!initialLink) return
    setLink(initialLink)
    setPreview(null)
    setResult(null)
    onConsumeInitialLink?.()
  }, [initialLink, onConsumeInitialLink])

  const parse = async () => {
    if (!link.trim()) {
      toast.error(t('pasteFirst'))
      return
    }
    setParsing(true)
    setResult(null)
    try {
      const r = await fetchApi<RelayImportPreviewData>('/api/admin/relay/import/preview', {
        method: 'POST',
        body: JSON.stringify({
          link: link.trim(),
          ...(keyOverride.trim() ? { key: keyOverride.trim() } : {}),
        }),
      })
      if (!r.success) throw apiFailureToError(r)
      setPreview(r.data)
    } catch (e) {
      setPreview(null)
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('parseFailed'))
    } finally {
      setParsing(false)
    }
  }

  const commit = async () => {
    if (!preview) return
    setCommitting(true)
    try {
      const r = await fetchApi<RelayImportCommitResult>('/api/admin/relay/import/commit', {
        method: 'POST',
        body: JSON.stringify({
          link: link.trim(),
          confirm: true,
          ...(keyOverride.trim() ? { key: keyOverride.trim() } : {}),
        }),
      })
      if (!r.success) throw apiFailureToError(r)
      setResult(r.data)
      toast.success(t('providerAdded', { name: r.data.provider.name }))
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('addFailed'))
    } finally {
      setCommitting(false)
    }
  }

  const busy = parsing || committing

  return (
    <div className="space-y-2.5" data-testid="relay-import-form">
      <div className="space-y-1">
        <Label htmlFor="relay-import-link">
          {t('linkLabel')}
        </Label>
        <textarea
          id="relay-import-link"
          value={link}
          onChange={(e) => {
            setLink(e.target.value)
            setPreview(null)
            setResult(null)
          }}
          rows={2}
          placeholder="magpie://import?preset=deepseek&key=sk-…&models=deepseek-chat"
          className="w-full rounded-md bg-background px-2 py-1.5 font-mono text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="relay-import-key">{t('keyLabel')}</Label>
        <Input
          id="relay-import-key"
          type="password"
          autoComplete="off"
          value={keyOverride}
          onChange={(e) => setKeyOverride(e.target.value)}
          placeholder={t('keyPlaceholder')}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => void parse()} disabled={busy}>
          {parsing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          {t('parsePreview')}
        </Button>
        <Button
          size="sm"
          onClick={() => void commit()}
          disabled={!preview || busy || committing || (preview.needsKey && !keyOverride.trim())}
        >
          {committing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <PlusCircle className="h-3.5 w-3.5" />
          )}
          {t('confirmAdd')}
        </Button>
        <span className="text-label text-muted-foreground">
          {t('hint')}
        </span>
      </div>

      {preview ? (
        <div className="space-y-2">
          <RelayImportPreview preview={preview} />
          {preview.needsKey ? (
            <p className="text-label text-amber-600 dark:text-amber-400">
              {t('needsKeyWarning')}
            </p>
          ) : null}
        </div>
      ) : null}
      {result ? <RelayImportCommitView result={result} /> : null}
    </div>
  )
}