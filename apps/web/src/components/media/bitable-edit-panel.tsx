// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Save, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { BitableGrid } from './bitable-grid'
import {
  BitableFormatError,
  parseBitable,
  serializeBitable,
  type BitableDoc,
} from './bitable-model'

interface BitableEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览并写入版本链。 */
  readonly onSaved?: (blob: Blob, name: string) => void
  /** 与其它编辑面板保持同一签名；多维表格当前走文件版本链，不启用单元格协同。 */
  readonly collabFileId?: string
}

/** 多维表格编辑面板：加载 .ibase → 网格编辑 → 保存为新的文件版本。 */
export function BitableEditPanel({ file, name, onClose, onSaved }: BitableEditPanelProps) {
  const t = useTranslations('docs.projectFiles')
  const [doc, setDoc] = React.useState<BitableDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)
  const [dirty, setDirty] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    setDoc(null)
    setError(null)
    setDirty(false)
    void file
      .text()
      .then((text) => {
        if (cancelled) return
        setDoc(parseBitable(text))
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof BitableFormatError ? 'invalid' : 'load')
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const handleChange = (updater: (current: BitableDoc) => BitableDoc): void => {
    setDoc((current) => (current ? updater(current) : current))
    setDirty(true)
  }

  const save = (): void => {
    if (!doc) return
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    setDirty(false)
    onSaved?.(blob, name)
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4"
      data-testid="bitable-edit-panel"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body font-medium">{doc?.name || name}</span>
        {dirty ? (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-label text-muted-foreground">
            {t('bitableUnsaved')}
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="mr-1 h-3.5 w-3.5" />
            {t('bitableCancel')}
          </Button>
          <Button size="sm" data-testid="bitable-save" disabled={!doc || !dirty} onClick={save}>
            <Save className="mr-1 h-3.5 w-3.5" />
            {t('bitableSave')}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-line-container p-8 text-body text-muted-foreground">
          <p>{error === 'invalid' ? t('bitableInvalidFile') : t('bitableLoadFailed')}</p>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t('bitableCancel')}
          </Button>
        </div>
      ) : !doc ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-line-container p-8 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : (
        <BitableGrid
          doc={doc}
          editable
          onChange={handleChange}
          className="min-h-0 flex-1 overflow-auto"
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
