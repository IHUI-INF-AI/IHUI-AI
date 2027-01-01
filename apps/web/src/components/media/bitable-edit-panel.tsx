// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Redo2, Save, Undo2, X } from 'lucide-react'
import { Loading, Button, StatusPill } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { useOfficeCollabDocument } from '@/hooks/use-office-collab-document'
import { useBeforeUnloadGuard } from '@/hooks/use-before-unload-guard'
import { OfficeCollabPresence } from './office-collab-presence'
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
  /** 与其它编辑面板保持同一签名；传入文件 ID 时复用统一办公实时协同底座同步整份表格文档。 */
  readonly collabFileId?: string
  /** 把未保存状态与保存能力交给查看器：退出编辑或关闭查看器前确认，避免丢改稿。 */
  readonly registerSaveHandle?: (
    handle: {
      isDirty: () => boolean
      save: () => Promise<boolean>
    } | null,
  ) => void
}

const HISTORY_LIMIT = 50

interface EditHistory {
  readonly past: BitableDoc[]
  readonly future: BitableDoc[]
}

/** 多维表格编辑面板：加载 .ibase → 网格编辑 → 实时协同 → 保存为新的文件版本。 */
export function BitableEditPanel({
  file,
  name,
  onClose,
  onSaved,
  collabFileId,
  registerSaveHandle,
}: BitableEditPanelProps) {
  const t = useTranslations('docs.projectFiles')
  const [doc, setDoc] = React.useState<BitableDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)
  const [dirty, setDirty] = React.useState(false)
  useBeforeUnloadGuard(dirty)
  const [history, setHistory] = React.useState<EditHistory>({ past: [], future: [] })
  const docRef = React.useRef<BitableDoc | null>(null)

  const handleRemoteFields = React.useCallback((fields: Record<string, unknown>) => {
    const remote = fields.document
    if (!remote || typeof remote !== 'object') return
    const candidate = remote as BitableDoc
    if (!Array.isArray(candidate.tables) || candidate.tables.length === 0) return
    docRef.current = candidate
    setDoc(candidate)
    setDirty(true)
    setHistory({ past: [], future: [] })
  }, [])

  const collabFields = React.useMemo(() => ({ document: doc }), [doc])
  const collab = useOfficeCollabDocument({
    fileId: doc && collabFileId ? collabFileId : undefined,
    scope: 'ibase',
    fields: collabFields,
    onRemoteFields: handleRemoteFields,
    onConflict: () => toast.warning(t('collabConflict')),
  })

  React.useEffect(() => {
    let cancelled = false
    docRef.current = null
    setDoc(null)
    setError(null)
    setDirty(false)
    setHistory({ past: [], future: [] })
    void file
      .text()
      .then((text) => {
        if (cancelled) return
        const parsed = parseBitable(text)
        docRef.current = parsed
        setDoc(parsed)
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
    const current = docRef.current
    if (!current) return
    const next = updater(current)
    if (next === current) return
    docRef.current = next
    setDoc(next)
    setHistory((previous) => ({
      past: [...previous.past.slice(-(HISTORY_LIMIT - 1)), current],
      future: [],
    }))
    setDirty(true)
  }

  const undo = (): void => {
    const previous = history.past[history.past.length - 1]
    const current = docRef.current
    if (!previous || !current) return
    docRef.current = previous
    setDoc(previous)
    setHistory({
      past: history.past.slice(0, -1),
      future: [current, ...history.future].slice(0, HISTORY_LIMIT),
    })
    setDirty(true)
  }

  const redo = (): void => {
    const next = history.future[0]
    const current = docRef.current
    if (!next || !current) return
    docRef.current = next
    setDoc(next)
    setHistory({
      past: [...history.past.slice(-(HISTORY_LIMIT - 1)), current],
      future: history.future.slice(1),
    })
    setDirty(true)
  }

  const save = (): void => {
    if (!doc) return
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    setDirty(false)
    onSaved?.(blob, name)
  }

  React.useEffect(() => {
    if (!registerSaveHandle) return
    registerSaveHandle({
      isDirty: () => dirty,
      save: async () => {
        const current = docRef.current
        if (!current) return false
        const blob = new Blob([serializeBitable(current)], { type: 'application/json' })
        setDirty(false)
        onSaved?.(blob, name)
        return true
      },
    })
    return () => registerSaveHandle(null)
  })

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      const target = event.target as HTMLElement | null
      const tagName = target?.tagName
      if (tagName === 'INPUT' || tagName === 'TEXTAREA') {
        event.preventDefault()
        target?.blur()
      }
      return
    }
    const mod = event.metaKey || event.ctrlKey
    if (!mod) return
    const key = event.key.toLowerCase()
    if (key === 'z') {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
    } else if (key === 'y') {
      event.preventDefault()
      redo()
    } else if (key === 's') {
      event.preventDefault()
      event.stopPropagation()
      if (doc && dirty) save()
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 根容器监听编辑器级快捷键(Ctrl+Z/Y/S 等)，具体交互由内部控件处理，容器本身无需交互 role。
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden bg-shell-panel p-4"
      data-testid="bitable-edit-panel"
      aria-busy={!doc && !error}
      onKeyDown={handleKeyDown}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-medium">{doc?.name || name}</span>
        {dirty ? (
          <StatusPill className="bg-muted-soft text-foreground">{t('bitableUnsaved')}</StatusPill>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <OfficeCollabPresence
            active={Boolean(doc && collabFileId)}
            connected={collab.connected}
            peers={collab.peers}
          />
          <Tooltip content={`${t('bitableUndo')} · Ctrl+Z`}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon"
                data-testid="bitable-undo"
                aria-label={t('bitableUndo')}
                disabled={!doc || history.past.length === 0}
                onClick={undo}
              >
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={`${t('bitableRedo')} · Ctrl+Y`}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon"
                data-testid="bitable-redo"
                aria-label={t('bitableRedo')}
                disabled={!doc || history.future.length === 0}
                onClick={redo}
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="mr-1 h-3.5 w-3.5" />
            {t('bitableCancel')}
          </Button>
          <Tooltip content={`${t('bitableSave')} · Ctrl+S`}>
            <span className="inline-flex">
              <Button size="sm" data-testid="bitable-save" disabled={!doc || !dirty} onClick={save}>
                <Save className="mr-1 h-3.5 w-3.5" />
                {t('bitableSave')}
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-lg border border-line-container p-8 text-body text-muted-foreground"
        >
          <p>{error === 'invalid' ? t('bitableInvalidFile') : t('bitableLoadFailed')}</p>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t('bitableCancel')}
          </Button>
        </div>
      ) : !doc ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 rounded-lg border border-line-container p-8 text-body text-muted-foreground"
        >
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('loading')}
        </div>
      ) : (
        <BitableGrid
          doc={doc}
          editable
          fileId={collabFileId}
          onChange={handleChange}
          className="min-h-0 flex-1 overflow-auto"
        />
      )}
      <p className="text-label text-muted-foreground" data-testid="bitable-shortcut-hint">
        {t('bitableShortcutHint')}
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
