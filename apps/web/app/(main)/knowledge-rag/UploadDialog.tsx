// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { unwrapApiResult } from '@/lib/api-result'
import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Upload, FileText } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  Input,
} from '@ihui/ui-react'
import { Textarea } from '@/components/form'
import { cn } from '@/lib/utils'

type Mode = 'file' | 'text'

export function UploadDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const t = useTranslations('knowledgeRag.upload')
  const tCommon = useTranslations('common')
  const qc = useQueryClient()
  const [mode, setMode] = React.useState<Mode>('file')
  const [title, setTitle] = React.useState('')
  const [text, setText] = React.useState('')
  const [file, setFile] = React.useState<File | null>(null)
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; msg: string } | null>(
    null,
  )

  const reset = () => {
    setTitle('')
    setText('')
    setFile(null)
    setFeedback(null)
    setMode('file')
  }

  const fileMut = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error(t('noFile'))
      const fd = new FormData()
      fd.append('file', file)
      if (title.trim()) fd.append('title', title.trim())
      const r = await fetchApi<{ chunkCount: number; docId: number }>('/api/knowledge/upload', {
        method: 'POST',
        body: fd,
      })
      return unwrapApiResult(r)
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['knowledgeRag', 'docs'] })
      setFeedback({ type: 'success', msg: t('success', { count: data.chunkCount }) })
      setTimeout(() => {
        onOpenChange(false)
        reset()
      }, 1200)
    },
    onError: (e) => setFeedback({ type: 'error', msg: toUserFriendlyMessage(e) }),
  })

  const textMut = useMutation({
    mutationFn: async () => {
      if (!text.trim()) throw new Error(t('noText'))
      const r = await fetchApi<{ chunkCount: number }>('/api/knowledge/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || t('defaultTitle'),
          text: text.trim(),
        }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['knowledgeRag', 'docs'] })
      setFeedback({ type: 'success', msg: t('success', { count: data.chunkCount }) })
      setTimeout(() => {
        onOpenChange(false)
        reset()
      }, 1200)
    },
    onError: (e) => setFeedback({ type: 'error', msg: toUserFriendlyMessage(e) }),
  })

  const pending = fileMut.isPending || textMut.isPending
  const canSubmit = mode === 'file' ? !!file : !!text.trim()

  const onSubmit = () => {
    if (mode === 'file') fileMut.mutate()
    else textMut.mutate()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        if (!v) reset()
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>

        <div className="flex gap-1 rounded-md bg-muted/40 p-1">
          <Button
            variant="bare"
            type="button"
            onClick={() => setMode('file')}
            className={cn(
              'h-auto',
              'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-body transition-colors',
              mode === 'file'
                ? 'bg-background font-medium shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Upload className="h-3.5 w-3.5" />
            {t('modeFile')}
          </Button>
          <Button
            variant="bare"
            type="button"
            onClick={() => setMode('text')}
            className={cn(
              'h-auto',
              'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-body transition-colors',
              mode === 'text'
                ? 'bg-background font-medium shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            {t('modeText')}
          </Button>
        </div>

        <div className="space-y-1.5">
          <label className="text-body font-medium">{t('titleLabel')}</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('titlePlaceholder')}
            className="h-9"
          />
        </div>

        {mode === 'file' ? (
          <div className="space-y-1.5">
            <label className="text-body font-medium">{t('fileLabel')}</label>
            <div className="rounded-md p-3">
              {/* 与 apps/api/src/routes/knowledge-rag.ts 的可解析白名单对齐;
                  新增格式先改后端，再改这里，禁止只在前端加承诺。 */}
              <Input
                type="file"
                accept=".pdf,.docx,.xls,.xlsx,.xlsm,.csv,.txt,.md,.markdown,.log,.html,.htm"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="inline-block h-auto w-full rounded-none border-0 px-0 py-0 text-body text-muted-foreground shadow-none file:mr-3 file:rounded-md file:border-0 file:bg-cta file:px-3 file:py-1.5 file:text-body file:font-normal file:text-cta-foreground hover:file:bg-cta/90"
              />
              {file && (
                <p className="mt-2 text-label text-muted-foreground">
                  {file.name} ({(file.size / 1024).toFixed(1)} KB)
                </p>
              )}
              <p className="mt-1.5 text-label text-muted-foreground">{t('fileHint')}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-body font-medium">{t('textLabel')}</label>
            <Textarea
              value={text}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
              placeholder={t('textPlaceholder')}
              rows={6}
              maxLength={32000}
            />
            <p className="text-label text-muted-foreground">
              {t('charCount', { count: text.length })}
            </p>
          </div>
        )}

        {feedback && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-md border border-line-container px-3 py-2 text-body',
              feedback.type === 'success'
                ? 'border-line-selected bg-primary/10 text-primary'
                : 'bg-destructive/10 text-destructive',
            )}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{feedback.msg}</span>
          </div>
        )}

        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button onClick={onSubmit} disabled={pending || !canSubmit}>
            {pending ? (
              <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" />
            )}
            {t('submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
