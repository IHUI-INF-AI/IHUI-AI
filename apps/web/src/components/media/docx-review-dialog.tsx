// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, CheckCheck, FileDiff, RotateCcw, Upload, X } from 'lucide-react'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  StatusPill,
} from '@ihui/ui-react'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import {
  applyAllDocxRevisions,
  applyDocxRevisionAt,
  compareDocxDocuments,
  readDocxRevisions,
  type DocxCompareResult,
  type DocxRevisionAction,
  type DocxRevisionSummary,
} from '@/lib/docx-track-changes'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

interface DocxReviewDialogProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly file: Blob
  readonly name: string
  /** 提供后，审阅处理出的当前稿可直接写回当前文档（走编辑面板既有保存回调落版本链）。 */
  readonly onSaveProcessed?: (blob: Blob, name: string) => void
}

function withSuffix(name: string, suffix: string): string {
  const base = name.replace(/\.docx$/i, '')
  return `${base}-${suffix}.docx`
}

function isDocxName(name: string): boolean {
  return /\.docx$/i.test(name.trim())
}

function formatDate(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

/**
 * Word 审阅弹窗：列出待处理修订，支持全部接受/拒绝并导出；
 * 同时可选取另一份 Word 修订稿与当前文档比较，生成带修订标记的比较稿。
 */
export function DocxReviewDialog({
  open,
  onClose,
  file,
  name,
  onSaveProcessed,
}: DocxReviewDialogProps) {
  const t = useTranslations('docxReview')
  const [summary, setSummary] = React.useState<DocxRevisionSummary | null>(null)
  // 逐条接受/拒绝后在内存中累积的当前稿与对应修订列表；未做任何逐条处理时为 null，
  // 全部接受/全部拒绝仍始终基于原始文件导出副本。
  const [workingBytes, setWorkingBytes] = React.useState<Uint8Array | null>(null)
  const [workingSummary, setWorkingSummary] = React.useState<DocxRevisionSummary | null>(null)
  const [checking, setChecking] = React.useState(false)
  const [loadFailed, setLoadFailed] = React.useState(false)
  const [busy, setBusy] = React.useState<'accept' | 'reject' | 'compare' | null>(null)
  const [author, setAuthor] = React.useState('IHUI 文档比较')
  const [revisedFile, setRevisedFile] = React.useState<File | null>(null)
  const [compareResult, setCompareResult] = React.useState<DocxCompareResult | null>(null)
  const [compareError, setCompareError] = React.useState('')
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    if (!open) return
    let cancelled = false
    setSummary(null)
    setWorkingBytes(null)
    setWorkingSummary(null)
    setLoadFailed(false)
    setCompareResult(null)
    setCompareError('')
    setRevisedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    setChecking(true)
    void file
      .arrayBuffer()
      .then((buffer) => readDocxRevisions(new Uint8Array(buffer)))
      .then((result) => {
        if (!cancelled) setSummary(result)
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
      .finally(() => {
        if (!cancelled) setChecking(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, file])

  const applyRevisions = async (action: DocxRevisionAction): Promise<void> => {
    if (!summary || summary.revisions.length === 0 || busy) return
    setBusy(action)
    try {
      const buffer = await file.arrayBuffer()
      const result = await applyAllDocxRevisions(new Uint8Array(buffer), action)
      if (!result.bytes) {
        toast.error(t('applyFailed'))
        return
      }
      const copy = new Uint8Array(result.bytes.byteLength)
      copy.set(result.bytes)
      const outputName = withSuffix(
        name,
        t(action === 'accept' ? 'acceptedSuffix' : 'rejectedSuffix'),
      )
      downloadBlob(new Blob([copy], { type: DOCX_MIME }), outputName, { revokeDelayMs: 30_000 })
      toast.success(t('downloadSuccess', { name: outputName }))
    } catch {
      toast.error(t('applyFailed'))
    } finally {
      setBusy(null)
    }
  }

  // 逐条接受/拒绝：在当前内存稿上只处理指定序号的修订，其余修订原样保留，
  // 处理后重新读取修订列表刷新；当前稿仍只随「下载当前稿」导出副本。
  const applyRevisionAt = async (index: number, action: DocxRevisionAction): Promise<void> => {
    if (busy) return
    setBusy(action)
    try {
      const current = workingBytes ?? new Uint8Array(await file.arrayBuffer())
      const result = await applyDocxRevisionAt(current, action, index)
      if (!result.bytes || result.applied === 0) {
        toast.error(t('applyFailed'))
        return
      }
      const copy = new Uint8Array(result.bytes.byteLength)
      copy.set(result.bytes)
      setWorkingBytes(copy)
      const nextSummary = await readDocxRevisions(copy)
      setWorkingSummary(nextSummary)
    } catch {
      toast.error(t('applyFailed'))
    } finally {
      setBusy(null)
    }
  }

  const downloadProcessed = (): void => {
    if (!workingBytes) return
    const copy = new Uint8Array(workingBytes.byteLength)
    copy.set(workingBytes)
    const outputName = withSuffix(name, t('processedSuffix'))
    downloadBlob(new Blob([copy], { type: DOCX_MIME }), outputName, { revokeDelayMs: 30_000 })
    toast.success(t('downloadSuccess', { name: outputName }))
  }

  const saveProcessedToDocument = (): void => {
    if (!workingBytes || !onSaveProcessed) return
    const copy = new Uint8Array(workingBytes.byteLength)
    copy.set(workingBytes)
    onSaveProcessed(new Blob([copy], { type: DOCX_MIME }), name)
    toast.success(t('saveProcessedSuccess'))
  }

  const runCompare = async (selected: File): Promise<void> => {
    setBusy('compare')
    setCompareError('')
    setCompareResult(null)
    try {
      const [baseBuffer, revisedBuffer] = await Promise.all([
        file.arrayBuffer(),
        selected.arrayBuffer(),
      ])
      const result = await compareDocxDocuments(
        new Uint8Array(baseBuffer),
        new Uint8Array(revisedBuffer),
        { author: author.trim() || 'IHUI 文档比较' },
      )
      if (result.reason) {
        setCompareError(t('compareFailed'))
        return
      }
      setCompareResult(result)
    } catch {
      setCompareError(t('compareFailed'))
    } finally {
      setBusy(null)
    }
  }

  const onPickRevised = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const selected = event.target.files?.[0] ?? null
    if (!selected) return
    if (!isDocxName(selected.name)) {
      toast.error(t('chooseDocx'))
      event.target.value = ''
      return
    }
    setRevisedFile(selected)
    void runCompare(selected)
  }

  const downloadCompare = (): void => {
    if (!compareResult?.bytes || compareResult.changes.length === 0) return
    const copy = new Uint8Array(compareResult.bytes.byteLength)
    copy.set(compareResult.bytes)
    const outputName = withSuffix(name, t('compareSuffix'))
    downloadBlob(new Blob([copy], { type: DOCX_MIME }), outputName, { revokeDelayMs: 30_000 })
    toast.success(t('downloadSuccess', { name: outputName }))
  }

  const shownSummary = workingSummary ?? summary
  const revisions = shownSummary?.revisions ?? []
  const hasRevisions = revisions.length > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        className="max-h-[86vh] max-w-2xl overflow-y-auto"
        data-testid="docx-review-dialog"
      >
        <DialogHeader className="items-center gap-1.5 space-y-0 border-b border-line-container px-8 pb-4 text-center">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted text-foreground"
            aria-hidden="true"
          >
            <FileDiff className="h-5 w-5" />
          </span>
          <DialogTitle className="text-title font-semibold leading-snug">{t('title')}</DialogTitle>
        </DialogHeader>

        <div className="mt-1 space-y-4 text-label">
          <section className="space-y-2.5 rounded-lg border border-line-container bg-muted p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium text-foreground">{t('existingTitle')}</div>
                <p className="text-muted-foreground">{t('existingHint')}</p>
              </div>
              {hasRevisions ? (
                <StatusPill
                  toneClassName="bg-muted-soft text-size-badge text-foreground font-normal whitespace-normal"
                  data-testid="docx-review-count"
                >
                  {t('revisionsCount', {
                    inserts: shownSummary?.insertCount ?? 0,
                    deletes: shownSummary?.deleteCount ?? 0,
                  })}
                </StatusPill>
              ) : null}
            </div>

            {checking ? (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                {t('checking')}
              </p>
            ) : loadFailed ? (
              <p className="text-destructive">{t('loadFailed')}</p>
            ) : !hasRevisions ? (
              <p className="rounded-md bg-background px-3 py-2 text-muted-foreground">
                {t('noRevisions')}
              </p>
            ) : (
              <>
                {shownSummary && shownSummary.authors.length > 0 ? (
                  <p className="text-muted-foreground">
                    {t('authors', { authors: shownSummary.authors.join('、') })}
                  </p>
                ) : null}
                <ul
                  className="max-h-44 space-y-1.5 overflow-y-auto rounded-md bg-background p-2"
                  data-testid="docx-review-list"
                >
                  {revisions.map((revision, index) => (
                    <li
                      key={revision.id}
                      className="flex items-start gap-2 rounded border border-line-divider px-2 py-1.5"
                      data-testid={`docx-review-item-${revision.id}`}
                    >
                      <span
                        className={
                          revision.kind === 'insert'
                            ? 'shrink-0 rounded bg-success-tint px-1.5 py-0.5 text-size-badge text-emerald-700'
                            : 'shrink-0 rounded bg-destructive-soft px-1.5 py-0.5 text-size-badge text-destructive'
                        }
                      >
                        {t(revision.kind === 'insert' ? 'revisionInsert' : 'revisionDelete')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="break-words text-foreground">{revision.text}</div>
                        <div className="text-size-badge text-muted-foreground">
                          {revision.author}
                          {revision.date ? ` · ${formatDate(revision.date)}` : ''}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void applyRevisionAt(index, 'accept')}
                          aria-label={t('acceptRevision')}
                          data-testid={`docx-review-accept-${revision.id}`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void applyRevisionAt(index, 'reject')}
                          aria-label={t('rejectRevision')}
                          data-testid={`docx-review-reject-${revision.id}`}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    type="button"
                    data-testid="docx-review-accept-all"
                    disabled={busy !== null}
                    onClick={() => void applyRevisions('accept')}
                  >
                    {busy === 'accept' ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCheck className="h-3.5 w-3.5" />
                    )}
                    {t('acceptAll')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    data-testid="docx-review-reject-all"
                    disabled={busy !== null}
                    onClick={() => void applyRevisions('reject')}
                  >
                    {busy === 'reject' ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    {t('rejectAll')}
                  </Button>
                  {workingBytes ? (
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      onClick={downloadProcessed}
                      data-testid="docx-review-download-processed"
                    >
                      <FileDiff className="h-3.5 w-3.5" />
                      {t('downloadProcessed')}
                    </Button>
                  ) : null}
                  {workingBytes && onSaveProcessed ? (
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      onClick={saveProcessedToDocument}
                      data-testid="docx-review-save-processed"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t('saveProcessed')}
                    </Button>
                  ) : null}
                  <span className="text-size-badge text-muted-foreground">{t('applyHint')}</span>
                </div>
              </>
            )}
          </section>

          <section className="space-y-2.5 rounded-lg border border-line-container bg-muted p-3.5">
            <div>
              <div className="font-medium text-foreground">{t('compareTitle')}</div>
              <p className="text-muted-foreground">{t('compareHint')}</p>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('authorLabel')}</span>
              <Input
                type="text"
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                data-testid="docx-review-author"
                className="h-9 w-full rounded-md border border-line-container bg-background px-2.5 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                placeholder={t('authorPlaceholder')}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                ref={fileInputRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={onPickRevised}
                data-testid="docx-review-compare-file"
              />
              <Button
                variant="outline"
                size="sm"
                type="button"
                disabled={busy !== null}
                onClick={() => fileInputRef.current?.click()}
                data-testid="docx-review-compare-pick"
              >
                {busy === 'compare' ? (
                  <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {t('chooseRevised')}
              </Button>
              {revisedFile ? (
                <span
                  className="min-w-0 truncate text-muted-foreground"
                  data-tooltip={revisedFile.name}
                >
                  {t('revisedFileLabel', { name: revisedFile.name })}
                </span>
              ) : null}
              {revisedFile && busy !== 'compare' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => void runCompare(revisedFile)}
                  data-testid="docx-review-recompare"
                >
                  {t('compareAgain')}
                </Button>
              ) : null}
            </div>
            {busy === 'compare' ? (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                {t('comparing')}
              </p>
            ) : null}
            {compareError ? <p className="text-destructive">{compareError}</p> : null}
            {compareResult ? (
              <div className="space-y-2" data-testid="docx-review-compare-result">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted-soft px-2 py-1.5">
                  <span data-testid="docx-review-compare-summary">
                    {t('compareSummary', {
                      inserted: compareResult.inserted,
                      deleted: compareResult.deleted,
                      unchanged: compareResult.unchanged,
                    })}
                  </span>
                  {compareResult.changes.length > 0 ? (
                    <Button
                      variant="default"
                      size="sm"
                      type="button"
                      onClick={downloadCompare}
                      data-testid="docx-review-download-compare"
                    >
                      <FileDiff className="h-3.5 w-3.5" />
                      {t('downloadCompare')}
                    </Button>
                  ) : null}
                </div>
                {compareResult.changes.length === 0 ? (
                  <p className="rounded-md bg-muted-soft px-2 py-2 text-muted-foreground">
                    {t('noChanges')}
                  </p>
                ) : (
                  <ul
                    className="max-h-44 space-y-1.5 overflow-y-auto rounded-md p-2"
                    data-testid="docx-review-compare-list"
                  >
                    {compareResult.changes.map((change) => (
                      <li
                        key={change.id}
                        className="flex items-start gap-2 px-1 py-0.5"
                        data-testid={`docx-review-change-${change.id}`}
                      >
                        <span
                          className={
                            change.kind === 'insert'
                              ? 'shrink-0 rounded bg-success-tint px-1.5 py-0.5 text-size-badge text-emerald-700'
                              : 'shrink-0 rounded bg-destructive-soft px-1.5 py-0.5 text-size-badge text-destructive'
                          }
                        >
                          {t(change.kind === 'insert' ? 'revisionInsert' : 'revisionDelete')}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-foreground">
                          {change.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </section>

          <div className="flex justify-end">
            <Button variant="ghost" size="sm" type="button" onClick={onClose}>
              <X className="h-3.5 w-3.5" />
              {t('close')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
