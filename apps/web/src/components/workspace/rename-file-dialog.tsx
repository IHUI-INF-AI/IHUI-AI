// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
} from '@ihui/ui-react'
import { fileBaseName, fileExtension } from './file-actions'

interface Props {
  open: boolean
  /** 当前文件名（含扩展名）；弹窗只编辑主体，扩展名固定显示不可改。 */
  fileName: string
  onOpenChange: (open: boolean) => void
  /** 提交新文件名（含原扩展名）；抛错时弹窗内展示失败文案并保持打开。 */
  onSubmit: (nextName: string) => Promise<void>
}

/**
 * 工作区 / 文档中心共用的文件重命名弹窗（P16，2026-12-27 立）。
 * 与创建空白文件弹窗同一套 Dialog/Input 视觉，扩展名锁定避免把 docx 改成不可预览后缀。
 */
export function RenameFileDialog({ open, fileName, onOpenChange, onSubmit }: Props) {
  const t = useTranslations('workspace')
  const [base, setBase] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const ext = fileExtension(fileName)

  React.useEffect(() => {
    if (!open) return
    setBase(fileBaseName(fileName))
    setFailed(false)
  }, [open, fileName])

  const trimmed = base.trim()
  const submit = async (): Promise<void> => {
    if (saving || !trimmed) return
    setSaving(true)
    setFailed(false)
    try {
      await onSubmit(`${trimmed}${ext}`)
      onOpenChange(false)
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="rename-file-dialog">
        <DialogHeader>
          <DialogTitle>{t('renameTitle')}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <div className="grid gap-1.5">
            <label htmlFor="rename-file-name" className="text-label font-medium">
              {t('renameLabel')}
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="rename-file-name"
                data-testid="rename-file-name"
                value={base}
                onChange={(event) => setBase(event.target.value)}
                placeholder={t('renamePlaceholder')}
                maxLength={Math.max(1, 120 - ext.length)}
                autoFocus
              />
              {ext ? (
                <span
                  data-testid="rename-file-ext"
                  className="shrink-0 rounded-md border border-line-container bg-muted-soft px-2 py-1.5 text-body text-muted-foreground"
                >
                  {ext}
                </span>
              ) : null}
            </div>
          </div>
          {failed ? (
            <p className="text-label text-destructive" role="alert">
              {t('renameFailed')}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              data-testid="rename-file-submit"
              disabled={saving || !trimmed}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  {t('renameSaving')}
                </>
              ) : (
                t('renameSubmit')
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}