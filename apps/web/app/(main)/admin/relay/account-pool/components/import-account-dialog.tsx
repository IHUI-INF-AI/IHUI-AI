// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FileText,
  Label,
  Loading,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'

import {
  EXAMPLE_JSON,
  IMPORT_STATUS_LABEL_KEY,
  PROVIDER_OPTIONS,
  textareaClass,
  type ImportItem,
  type ImportResult,
  type ProviderCode,
} from '../account-pool-shared'
import { importRelayAccounts, providerFromPayload } from '../account-import'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'

/**
 * 导入账号弹窗(2026-12-12 从 3000 行页面抽出)
 *
 * 自己持有平台、JSON、文件名、拖拽态与导入结果;父页面只留 open 与「导入完成后
 * 清掉一键重登态」一个回调。
 *
 * 顺带修掉一个真实使用不便:JSON 顶层带 providerCode 时,旧代码先 setState 再立刻
 * 读旧 state,首次提交仍报「请选择平台」,必须点第二次。这里改为把识别结果作为本次
 * 提交的局部值,一次就过。
 */
export function ImportAccountDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported?: (result: ImportResult) => void
}) {
  const t = useTranslations('admin.accountPoolImportDialog')
  const qc = useQueryClient()
  const fileRef = React.useRef<HTMLInputElement | null>(null)
  const [provider, setProvider] = React.useState<ProviderCode | ''>('')
  const [text, setText] = React.useState('')
  const [result, setResult] = React.useState<ImportResult | null>(null)
  const [dragOver, setDragOver] = React.useState(false)
  const [fileName, setFileName] = React.useState('')

  const reset = React.useCallback(() => {
    setProvider('')
    setText('')
    setResult(null)
    setDragOver(false)
    setFileName('')
  }, [])

  const importMut = useMutation({
    mutationFn: importRelayAccounts,
    onSuccess: (d) => {
      setResult(d)
      setFileName('')
      toast.success(
        t('importDone', { imported: d.imported, updated: d.updated, skipped: d.skipped, failed: d.failed }),
      )
      onImported?.(d)
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('importFailed')),
  })

  const applyFile = (file: File | null | undefined): void => {
    if (!file) return
    const name = file.name || 'pasted.json'
    if (!/\.(json|txt)$/i.test(name)) {
      toast.error(t('onlyJson'))
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(t('tooLarge', { mb: Math.round(file.size / 1048576) }))
      return
    }
    file
      .text()
      .then((content) => {
        if (!content.trim()) {
          toast.error(t('fileEmpty'))
          return
        }
        setText(content)
        setFileName(name)
        toast.success(t('fileLoaded', { name }))
      })
      .catch(() => toast.error(t('readFailed')))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = text.trim()
    if (!raw) {
      toast.error(t('emptyInput'))
      return
    }
    let accounts: unknown[]
    let parsedTop: unknown
    try {
      parsedTop = JSON.parse(raw)
      if (Array.isArray(parsedTop)) {
        accounts = parsedTop
      } else if (
        parsedTop &&
        typeof parsedTop === 'object' &&
        Array.isArray((parsedTop as { accounts?: unknown }).accounts)
      ) {
        accounts = (parsedTop as { accounts: unknown[] }).accounts
      } else if (parsedTop && typeof parsedTop === 'object' && !Array.isArray(parsedTop)) {
        // 单条账号对象也吃(最傻瓜:workbuddy-switch 等工具常一文件一号)
        accounts = [parsedTop]
      } else {
        toast.error(t('shapeError'))
        return
      }
    } catch {
      toast.error(t('parseFailed'))
      return
    }

    // 导出包顶层自带 providerCode 时自动选平台(用户手选过则尊重手选)。
    // 注意用局部值参与本次校验,不能 setState 后立刻读旧 state。
    const detected = providerFromPayload(parsedTop)
    if (!provider && detected) setProvider(detected)
    const effectiveProvider = provider || detected
    if (!effectiveProvider) {
      toast.error(t('providerRequired'))
      return
    }
    if (accounts.length === 0) {
      toast.error(t('accountsEmpty'))
      return
    }
    if (accounts.length > 500) {
      toast.error(t('tooMany', { count: accounts.length }))
      return
    }
    importMut.mutate({ providerCode: effectiveProvider, accounts })
  }

  const resultColumns: Column<ImportItem>[] = [
    {
      key: 'index',
      title: '#',
      width: '56px',
      render: (it) => <span className="tabular-nums">{it.index}</span>,
    },
    { key: 'name', title: t('colName'), render: (it) => it.name ?? '-' },
    {
      key: 'uid',
      title: 'uid',
      render: (it) => <span className="font-mono">{it.uid ?? '-'}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (it) => {
        const key = IMPORT_STATUS_LABEL_KEY[it.status]
        return key ? t(key) : it.status
      },
    },
    {
      key: 'reason',
      title: t('colReason'),
      render: (it) => (
        <Tooltip content={it.reason ?? undefined}>
          <span className="block max-w-[16rem] truncate">{it.reason ?? '-'}</span>
        </Tooltip>
      ),
    },
  ]

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>{t('platform')}</Label>
              <Select
                value={provider || 'none'}
                onValueChange={(v) => v !== 'none' && setProvider(v as ProviderCode)}
              >
                <SelectTrigger aria-label={t('platformAria')}>
                  <SelectValue placeholder={t('choosePlatform')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    {t('choosePlatform')}
                  </SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="a-import-json">{t('jsonLabel')}</Label>
              <div className="flex items-center gap-1">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  className="hidden"
                  onChange={(e) => applyFile(e.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="px-2 text-label"
                  onClick={() => fileRef.current?.click()}
                >
                  <FileText className="mr-1 h-3 w-3" />
                  {t('chooseFile')}
                </Button>
              </div>
            </div>
            <Textarea
              id="a-import-json"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                applyFile(e.dataTransfer.files?.[0])
              }}
              placeholder={`${t('placeholderBefore')} { "accounts": [...] } ${t('placeholderAfter')}`}
              className={
                textareaClass +
                ' transition-colors' +
                (dragOver ? 'border-line-selected bg-primary/5 ring-1 ring-line-selected' : '')
              }
            />
            <p className="text-label text-muted-foreground">
              {fileName
                ? t('loadedFile', { name: fileName })
                : t('fieldsHint')}
            </p>
            <pre className="max-h-40 overflow-auto rounded-md bg-muted/50 p-2 text-label text-muted-foreground">
              {EXAMPLE_JSON}
            </pre>
          </div>
          {result && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-label">
                <span className="text-muted-foreground">{t('resultSummary', { count: result.total })}</span>
                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400">
                  {t('added', { count: result.imported })}
                </span>
                <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400">
                  {t('updated', { count: result.updated })}
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                  {t('skipped', { count: result.skipped })}
                </span>
                <span className="rounded-md bg-red-500/10 px-2 py-0.5 text-red-600 dark:text-red-400">
                  {t('failed', { count: result.failed })}
                </span>
              </div>
              <DataTable<ImportItem>
                columns={resultColumns}
                data={result.items}
                rowKey={(it) => String(it.index)}
                emptyState={t('noItems')}
                maxHeight={240}
                rowClassName={(it) =>
                  it.status === 'failed' ? 'bg-red-500/5 text-red-600 dark:text-red-400' : ''
                }
              />
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              onClick={() => {
                reset()
                onOpenChange(false)
              }}
            >
              {t('close')}
            </Button>
            <Button type="submit" disabled={importMut.isPending}>
              {importMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠