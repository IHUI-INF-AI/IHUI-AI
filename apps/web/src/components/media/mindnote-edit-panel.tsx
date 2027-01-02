// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronRight, Plus, Redo2, Save, Trash2, Undo2, X } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { Button, Input, Loading, StatusPill } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { useBeforeUnloadGuard } from '@/hooks/use-before-unload-guard'
import { useOfficeCollabDocument } from '@/hooks/use-office-collab-document'
import { toast } from '@/components/common'
import { OfficeCollabPresence } from './office-collab-presence'
import {
  addMindNoteChild,
  addMindNoteSibling,
  findMindNoteNode,
  flattenMindNoteOutline,
  indentMindNoteNode,
  mindNoteToMarkdown,
  outdentMindNoteNode,
  parseMindNote,
  removeMindNoteNode,
  serializeMindNote,
  toggleMindNoteCollapsed,
  updateMindNoteText,
  type MindNoteDoc,
} from './mindnote-model'

interface MindNoteEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览并写入版本链。 */
  readonly onSaved?: (blob: Blob, name: string) => void
  /** 与其它编辑面板保持同一签名；传入文件 ID 时复用统一办公实时协同底座同步整份思维笔记。 */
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

/** 思维笔记编辑面板：加载 .imind → 大纲编辑（改文案/加子项/缩进反缩进/折叠/删除）→ 保存为新版本。 */
export function MindNoteEditPanel({
  file,
  name,
  onClose,
  onSaved,
  collabFileId,
  registerSaveHandle,
}: MindNoteEditPanelProps) {
  const t = useTranslations('docs.projectFiles')
  const [doc, setDoc] = React.useState<MindNoteDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)
  const [dirty, setDirty] = React.useState(false)
  useBeforeUnloadGuard(dirty)
  const [focusNodeId, setFocusNodeId] = React.useState<string | null>(null)
  const docRef = React.useRef<MindNoteDoc | null>(null)
  const nodeInputRefs = React.useRef(new Map<string, HTMLInputElement>())
  const [history, setHistory] = React.useState<{ past: MindNoteDoc[]; future: MindNoteDoc[] }>({
    past: [],
    future: [],
  })

  const handleRemoteFields = React.useCallback((fields: Record<string, unknown>) => {
    const remote = fields.document
    if (!remote || typeof remote !== 'object') return
    const candidate = remote as MindNoteDoc
    if (!candidate.root || typeof candidate.root !== 'object' || !Array.isArray(candidate.root.children)) return
    docRef.current = candidate
    setDoc(candidate)
    setDirty(true)
    setHistory({ past: [], future: [] })
  }, [])

  const collabFields = React.useMemo(() => ({ document: doc }), [doc])
  const collab = useOfficeCollabDocument({
    fileId: doc && collabFileId ? collabFileId : undefined,
    scope: 'imind',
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
        const parsed = parseMindNote(text)
        docRef.current = parsed
        setDoc(parsed)
      })
      .catch(() => {
        if (cancelled) return
        setError('invalid')
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const apply = (updater: (current: MindNoteDoc) => MindNoteDoc): void => {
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

  React.useEffect(() => {
    if (!focusNodeId) return
    const input = nodeInputRefs.current.get(focusNodeId)
    if (input) {
      input.focus()
      input.select()
    }
    setFocusNodeId(null)
  }, [focusNodeId, doc])

  const addChildAndFocus = (parentId: string): void => {
    const current = docRef.current
    if (!current) return
    const next = addMindNoteChild(current, parentId, t('mindnoteNewNode'))
    if (next === current) return
    const knownIds = new Set(flattenMindNoteOutline(current).map(({ node }) => node.id))
    apply(() => next)
    const parent = findMindNoteNode(next.root, parentId)
    const added = parent?.children[parent.children.length - 1]
    if (added && !knownIds.has(added.id)) setFocusNodeId(added.id)
  }

  const addSiblingAndFocus = (nodeId: string): void => {
    const current = docRef.current
    if (!current) return
    const next = addMindNoteSibling(current, nodeId, t('mindnoteNewNode'))
    if (next === current) return
    const knownIds = new Set(flattenMindNoteOutline(current).map(({ node }) => node.id))
    apply(() => next)
    const added = flattenMindNoteOutline(next)
      .map(({ node }) => node)
      .find((node) => !knownIds.has(node.id))
    if (added) setFocusNodeId(added.id)
  }

  const save = (): void => {
    if (!doc) return
    const blob = new Blob([serializeMindNote(doc)], { type: 'application/json' })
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
        const blob = new Blob([serializeMindNote(current)], { type: 'application/json' })
        setDirty(false)
        onSaved?.(blob, name)
        return true
      },
    })
    return () => registerSaveHandle(null)
  })

  const handleSaveShortcut = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing) return
    const mod = event.metaKey || event.ctrlKey
    if (!mod) return
    const key = event.key.toLowerCase()
    if (key === 's') {
      event.preventDefault()
      event.stopPropagation()
      if (dirty) save()
    } else if (key === 'z') {
      event.preventDefault()
      event.stopPropagation()
      if (event.shiftKey) redo()
      else undo()
    } else if (key === 'y') {
      event.preventDefault()
      event.stopPropagation()
      redo()
    }
  }

  const exportMarkdown = (): void => {
    if (!doc) return
    const markdown = mindNoteToMarkdown(doc)
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${(doc.title || name || t('mindnoteUntitled')).replace(/\.imind$/i, '')}.md`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (error) {
    return (
      <div
        role="alert"
        data-testid="mindnote-edit-error"
        className="m-4 rounded-xl bg-destructive-soft px-3 py-3 text-body text-destructive"
      >
        {t('mindnoteEditInvalidFile')}
      </div>
    )
  }
  if (!doc) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="mindnote-edit-loading"
        className="empty-state-center"
      >
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  const items = flattenMindNoteOutline(doc)
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 根容器监听编辑器级保存快捷键(Ctrl+S)，具体交互由内部控件处理，容器本身无需交互 role。
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden bg-shell-panel p-4"
      data-testid="mindnote-edit-panel"
      onKeyDown={handleSaveShortcut}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-medium">{doc.title || name}</span>
        {dirty ? (
          <StatusPill className="bg-muted-soft text-foreground">{t('mindnoteUnsaved')}</StatusPill>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <OfficeCollabPresence
            active={Boolean(doc && collabFileId)}
            connected={collab.connected}
            peers={collab.peers}
          />
          <Tooltip content={`${t('mindnoteUndo')} · Ctrl+Z`}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-xs"
                data-testid="mindnote-undo"
                aria-label={t('mindnoteUndo')}
                disabled={!doc || history.past.length === 0}
                onClick={undo}
              >
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={`${t('mindnoteRedo')} · Ctrl+Y`}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-xs"
                data-testid="mindnote-redo"
                aria-label={t('mindnoteRedo')}
                disabled={!doc || history.future.length === 0}
                onClick={redo}
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Button
            variant="outline"
            size="sm"
            data-testid="mindnote-export-md"
            onClick={exportMarkdown}
          >
            {t('mindnoteExportMarkdown')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="mr-1 h-3.5 w-3.5" />
            {t('mindnoteCancel')}
          </Button>
          <Tooltip content={`${t('mindnoteSave')} · Ctrl+S`}>
            <span className="inline-flex">
              <Button size="sm" data-testid="mindnote-save" disabled={!dirty} onClick={save}>
                <Save className="mr-1 h-3.5 w-3.5" />
                {t('mindnoteSave')}
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {items.map(({ node, depth, hasChildren }) => (
          <div
            key={node.id}
            className="flex items-center gap-1"
            style={{ paddingLeft: depth * 18 }}
          >
            {hasChildren ? (
              <Tooltip
                content={
                  node.collapsed ? t('mindnoteExpandChildren') : t('mindnoteCollapseChildren')
                }
              >
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="auto"
                    type="button"
                    className="w-4 text-label"
                    aria-label={node.collapsed ? t('mindnoteExpand') : t('mindnoteCollapse')}
                    onClick={() => apply((current) => toggleMindNoteCollapsed(current, node.id))}
                  >
                    {node.collapsed ? (
                      <ChevronRight className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <span className="flex w-4 items-center justify-center text-muted-foreground">
                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-muted-foreground" />
              </span>
            )}
            <Input
              ref={(element) => {
                if (element) nodeInputRefs.current.set(node.id, element)
                else nodeInputRefs.current.delete(node.id)
              }}
              type="text"
              aria-label={t('mindnoteNodeText')}
              value={node.text}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return
                if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
                  event.preventDefault()
                  if (event.shiftKey) addSiblingAndFocus(node.id)
                  else addChildAndFocus(node.id)
                } else if (event.key === 'Tab') {
                  event.preventDefault()
                  apply((current) =>
                    event.shiftKey
                      ? outdentMindNoteNode(current, node.id)
                      : indentMindNoteNode(current, node.id),
                  )
                }
              }}
              onChange={(event) =>
                apply((current) => updateMindNoteText(current, node.id, event.target.value))
              }
              className="h-8 min-w-0 flex-1 bg-background px-2 text-body"
            />
            <Tooltip content={`${t('mindnoteAddChild')}（Enter）`}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('mindnoteAddChild')}
                  onClick={() =>
                    apply((current) => addMindNoteChild(current, node.id, t('mindnoteNewNode')))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
            {depth > 0 ? (
              <>
                <Tooltip content={`${t('mindnoteAddSibling')}（Shift+Enter）`}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="xs"
                      type="button"
                      className="text-label"
                      data-testid="mindnote-add-sibling"
                      onClick={() => addSiblingAndFocus(node.id)}
                    >
                      {t('mindnoteAddSibling')}
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={`${t('mindnoteIndent')}（Tab）`}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="xs"
                      type="button"
                      className="text-label"
                      onClick={() => apply((current) => indentMindNoteNode(current, node.id))}
                    >
                      {t('mindnoteIndent')}
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={`${t('mindnoteOutdent')}（Shift+Tab）`}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="xs"
                      type="button"
                      className="text-label"
                      onClick={() => apply((current) => outdentMindNoteNode(current, node.id))}
                    >
                      {t('mindnoteOutdent')}
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={t('mindnoteDeleteNode')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('mindnoteDeleteNode')}
                      onClick={() => apply((current) => removeMindNoteNode(current, node.id))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                </Tooltip>
              </>
            ) : null}
          </div>
        ))}
      </div>
      <p className="text-label text-muted-foreground">{t('mindnoteHint')}</p>
    </div>
  )
}
