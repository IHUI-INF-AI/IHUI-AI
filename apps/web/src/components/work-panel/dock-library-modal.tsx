// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Bookmark,
  History,
  X,
  DownloadCloud,
  Upload,
  Download,
  Pencil,
  Check,
  Puzzle,
} from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import { Button, Input, InputShell, SearchInput } from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { formatMonthDayTime } from '@/lib/format'
import { Tooltip } from '@/components/feedback'
import type { DockBookmark, DockBrowserData } from '@/lib/tauri-bridge'
import { DockExtensionsPanel } from './dock-extensions-panel'
import { useDockDialogFocus } from './use-dock-dialog-focus'

type Translate = (key: string, values?: Record<string, string | number>) => string
type LibraryTab = 'bookmarks' | 'history' | 'extensions'

export interface DockLibraryModalProps {
  data: DockBrowserData
  initialTab?: LibraryTab
  currentUrl: string
  currentTitle: string
  t: Translate
  onClose: () => void
  onOpen: (url: string) => void
  onAddBookmark: (url: string, title: string) => Promise<boolean>
  onUpdateBookmark: (id: string, title: string, url?: string) => Promise<boolean>
  onDeleteBookmark: (id: string) => void
  onDeleteHistory: (url: string) => void
  onClearHistory: () => void
  onImport: () => Promise<void>
  onImportHtml: () => Promise<void>
  onExportHtml: () => Promise<void>
}

function formatTime(ms: number): string {
  if (!ms) return ''
  return formatMonthDayTime(ms, { locale: null, empty: '' })
}

/** 书签与历史管理面板：搜索、重命名、单条删除、导入系统浏览器书签。 */
export function DockLibraryModal({
  data,
  initialTab = 'bookmarks',
  currentUrl,
  currentTitle,
  t,
  onClose,
  onOpen,
  onAddBookmark,
  onUpdateBookmark,
  onDeleteBookmark,
  onDeleteHistory,
  onClearHistory,
  onImport,
  onImportHtml,
  onExportHtml,
}: DockLibraryModalProps) {
  const [tab, setTab] = React.useState<LibraryTab>(initialTab)
  const [extensionCount, setExtensionCount] = React.useState<number | null>(null)
  const [query, setQuery] = React.useState('')
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [editTitle, setEditTitle] = React.useState('')
  const [editUrl, setEditUrl] = React.useState('')
  const [newUrl, setNewUrl] = React.useState('')
  const [newTitle, setNewTitle] = React.useState('')
  const [importing, setImporting] = React.useState(false)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const editInputRef = React.useRef<HTMLInputElement>(null)
  const editReturnIdRef = React.useRef<string | null>(null)
  const baseId = React.useId().replace(/:/g, '')
  const bookmarksTabId = `${baseId}-bookmarks-tab`
  const historyTabId = `${baseId}-history-tab`
  const extensionsTabId = `${baseId}-extensions-tab`
  const tabPanelId = `${baseId}-library-panel`
  useDockDialogFocus(panelRef)
  React.useEffect(() => {
    if (editingId) {
      editInputRef.current?.focus()
      return
    }
    const id = editReturnIdRef.current
    if (!id) return
    editReturnIdRef.current = null
    const trigger = Array.from(
      panelRef.current?.querySelectorAll<HTMLButtonElement>('[data-dock-rename-id]') ?? [],
    ).find((el) => el.dataset.dockRenameId === id)
    trigger?.focus({ preventScroll: true })
  }, [editingId])

  const handleTabListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    const order: LibraryTab[] = ['bookmarks', 'history', 'extensions']
    const currentIndex = order.indexOf(tab)
    const next: LibraryTab =
      event.key === 'Home'
        ? 'bookmarks'
        : event.key === 'End'
          ? 'extensions'
          : event.key === 'ArrowLeft'
            ? (order[(currentIndex - 1 + order.length) % order.length] ?? tab)
            : (order[(currentIndex + 1) % order.length] ?? tab)
    setTab(next)
    event.currentTarget
      .querySelector<HTMLElement>(`[data-dock-library-tab="${next}"]`)
      ?.focus({ preventScroll: true })
  }

  const q = query.trim().toLowerCase()
  const bookmarks = q
    ? data.bookmarks.filter(
        (b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q),
      )
    : data.bookmarks
  const history = q
    ? data.history.filter(
        (h) => h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q),
      )
    : data.history

  const handleAdd = async () => {
    const url = newUrl.trim()
    if (!url) return
    const ok = await onAddBookmark(url, newTitle.trim())
    if (ok) {
      setNewUrl('')
      setNewTitle('')
    }
  }

  const handleSaveEdit = async (b: DockBookmark) => {
    const title = editTitle.trim()
    const nextUrl = editUrl.trim()
    if (!title || !/^https?:\/\//i.test(nextUrl)) return
    const ok = await onUpdateBookmark(b.id, title, nextUrl)
    if (ok) {
      setEditingId(null)
      setEditTitle('')
      setEditUrl('')
    }
  }
  const cancelEdit = () => {
    setEditingId(null)
    setEditTitle('')
    setEditUrl('')
  }

  const handleImport = async () => {
    if (importing) return
    setImporting(true)
    try {
      await onImport()
    } finally {
      setImporting(false)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
    <div
      className="absolute inset-0 z-[1200] flex items-start justify-center bg-black/25 p-4 pt-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('libraryTitle')}
        data-testid="dock-library-modal"
        className="flex max-h-[min(78vh,100%)] w-[min(760px,95%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div
            role="tablist"
            aria-label={t('libraryTitle')}
            tabIndex={-1}
            className="flex items-center gap-1"
            onKeyDown={handleTabListKeyDown}
          >
            <Button
              id={bookmarksTabId}
              type="button"
              role="tab"
              aria-selected={tab === 'bookmarks'}
              aria-controls={tabPanelId}
              tabIndex={tab === 'bookmarks' ? 0 : -1}
              data-dock-library-tab="bookmarks"
              size="xs"
              variant={tab === 'bookmarks' ? 'secondary' : 'ghost'}
              onClick={() => setTab('bookmarks')}
              className="gap-1"
            >
              <Bookmark aria-hidden="true" className="h-3.5 w-3.5" />
              {t('libraryBookmarks')}
              <span className="text-size-badge text-muted-foreground">{data.bookmarks.length}</span>
            </Button>
            <Button
              id={historyTabId}
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              aria-controls={tabPanelId}
              tabIndex={tab === 'history' ? 0 : -1}
              data-dock-library-tab="history"
              size="xs"
              variant={tab === 'history' ? 'secondary' : 'ghost'}
              onClick={() => setTab('history')}
              className="gap-1"
            >
              <History aria-hidden="true" className="h-3.5 w-3.5" />
              {t('libraryHistory')}
              <span className="text-size-badge text-muted-foreground">{data.history.length}</span>
            </Button>
            <Button
              id={extensionsTabId}
              type="button"
              role="tab"
              aria-selected={tab === 'extensions'}
              aria-controls={tabPanelId}
              tabIndex={tab === 'extensions' ? 0 : -1}
              data-dock-library-tab="extensions"
              size="xs"
              variant={tab === 'extensions' ? 'secondary' : 'ghost'}
              onClick={() => setTab('extensions')}
              className="gap-1"
            >
              <Puzzle aria-hidden="true" className="h-3.5 w-3.5" />
              {t('libraryExtensions')}
              {extensionCount !== null && (
                <span className="text-size-badge text-muted-foreground">{extensionCount}</span>
              )}
            </Button>
          </div>
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            aria-label={t('libraryClose')}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        {tab !== 'extensions' && (
          <div className="flex items-center gap-2 px-4 py-2">
            <SearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('librarySearchPlaceholder')}
              aria-label={t('librarySearchPlaceholder')}
              wrapperClassName="min-w-0 flex-1"
            />
            {tab === 'history' && data.history.length > 0 && (
              <RowDeleteButton
                type="button"
                size="xs"
                variant="tertiary"
                tone="default"
                iconClassName="h-3.5 w-3.5"
                iconProps={{ 'aria-hidden': true }}
                onClick={onClearHistory}
                className="shrink-0 gap-1"
              >
                {t('clearHistory')}
              </RowDeleteButton>
            )}
          </div>
        )}

        <div
          id={tabPanelId}
          role="tabpanel"
          aria-labelledby={
            tab === 'bookmarks'
              ? bookmarksTabId
              : tab === 'history'
                ? historyTabId
                : extensionsTabId
          }
          className="hover-scroll min-h-0 flex-1 overflow-y-auto p-2"
        >
          {tab === 'extensions' ? (
            <DockExtensionsPanel t={t} onCountChange={setExtensionCount} />
          ) : tab === 'bookmarks' ? (
            <div className="space-y-0.5">
              <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-muted/40 p-2">
                <InputShell className="h-7 min-w-[12rem] flex-1 rounded-md bg-background px-0">
                  <Input
                    type="text"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder={t('libraryAddUrlPlaceholder')}
                    aria-label={t('libraryAddUrlPlaceholder')}
                    className="font-[weight:inherit] h-full px-3 py-0 text-label"
                  />
                </InputShell>
                <InputShell className="h-7 w-40 rounded-md bg-background px-0">
                  <Input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={t('libraryAddTitlePlaceholder')}
                    aria-label={t('libraryAddTitlePlaceholder')}
                    className="font-[weight:inherit] h-full px-3 py-0 text-label"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleAdd()
                    }}
                  />
                </InputShell>
                <Button
                  type="button"
                  size="xs"
                  variant="tertiary"
                  disabled={!newUrl.trim()}
                  onClick={() => void handleAdd()}
                >
                  {t('libraryAddBookmark')}
                </Button>
                {currentUrl && (
                  <Button
                    type="button"
                    size="xs"
                    variant="tertiary"
                    onClick={() => {
                      setNewUrl(currentUrl)
                      setNewTitle(currentTitle)
                    }}
                  >
                    {t('libraryUseCurrentPage')}
                  </Button>
                )}
              </div>
              {bookmarks.length === 0 ? (
                <div className="font-[weight:inherit] px-2 py-8 text-center text-label text-muted-foreground">
                  {data.bookmarks.length === 0 ? t('libraryEmptyBookmarks') : t('libraryNoMatches')}
                </div>
              ) : (
                bookmarks.map((b) => (
                  <div
                    key={b.id}
                    className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      {editingId === b.id ? (
                        <div className="flex items-start gap-1">
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <InputShell className="h-7 min-w-0 rounded-md bg-background px-0">
                              <Input
                                ref={editInputRef}
                                type="text"
                                value={editTitle}
                                aria-label={`${t('libraryRename')}: ${b.title || b.url}`}
                                data-dock-escape-local=""
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleSaveEdit(b)
                                  if (e.key === 'Escape') {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    cancelEdit()
                                  }
                                }}
                                className="font-[weight:inherit] h-full px-3 py-0 text-label"
                              />
                            </InputShell>
                            <InputShell className="h-7 min-w-0 rounded-md bg-background px-0">
                              <Input
                                type="url"
                                value={editUrl}
                                aria-label={t('libraryEditUrlLabel')}
                                placeholder={t('libraryAddUrlPlaceholder')}
                                data-dock-escape-local=""
                                onChange={(e) => setEditUrl(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleSaveEdit(b)
                                  if (e.key === 'Escape') {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    cancelEdit()
                                  }
                                }}
                                className="font-[weight:inherit] h-full px-3 py-0 text-label"
                              />
                            </InputShell>
                          </div>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="icon-muted"
                            aria-label={t('librarySaveTitle')}
                            onClick={() => void handleSaveEdit(b)}
                          >
                            <Check aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="icon-muted"
                            aria-label={t('libraryCancelEdit')}
                            onClick={cancelEdit}
                          >
                            <X aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Tooltip content={b.title || b.url}>
                            <Button
                              variant="bare"
                              size="auto"
                              type="button"
                              onClick={() => {
                                onOpen(b.url)
                                onClose()
                              }}
                              className="font-[weight:inherit] block w-full truncate text-left text-label text-foreground hover:underline"
                            >
                              {b.title || b.url}
                            </Button>
                          </Tooltip>
                          <div className="truncate text-size-badge text-muted-foreground">
                            {b.url}
                          </div>
                        </>
                      )}
                    </div>
                    {editingId !== b.id && (
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <span className="mr-1 text-size-badge tabular-nums text-muted-foreground">
                          {formatTime(b.createdAt)}
                        </span>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="icon-muted"
                          aria-label={`${t('libraryRename')}: ${b.title || b.url}`}
                          data-dock-rename-id={b.id}
                          onClick={() => {
                            editReturnIdRef.current = b.id
                            setEditingId(b.id)
                            setEditTitle(b.title)
                            setEditUrl(b.url)
                          }}
                        >
                          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                        </Button>
                        <RowDeleteButton
                          type="button"
                          size="icon-xs"
                          variant="icon-muted"
                          tone="default"
                          iconClassName="h-3.5 w-3.5"
                          iconProps={{ 'aria-hidden': true }}
                          aria-label={`${t('libraryDelete')}: ${b.title || b.url}`}
                          onClick={() => onDeleteBookmark(b.id)}
                        />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : history.length === 0 ? (
            <div className="font-[weight:inherit] px-2 py-8 text-center text-label text-muted-foreground">
              {data.history.length === 0 ? t('emptyHistory') : t('libraryNoMatches')}
            </div>
          ) : (
            <div className="space-y-0.5">
              {history.map((h) => (
                <div
                  key={h.url}
                  className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50"
                >
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => {
                      onOpen(h.url)
                      onClose()
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="font-[weight:inherit] truncate text-label text-foreground hover:underline">
                      {h.title || h.url}
                    </div>
                    <div className="truncate text-size-badge text-muted-foreground">{h.url}</div>
                  </Button>
                  <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                    {formatTime(h.visitedAt)}
                  </span>
                  <RowDeleteButton
                    type="button"
                    size="icon-xs"
                    variant="icon-muted"
                    tone="default"
                    iconClassName="h-3.5 w-3.5"
                    iconProps={{ 'aria-hidden': true }}
                    aria-label={`${t('libraryDelete')}: ${h.title || h.url}`}
                    className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                    onClick={() => onDeleteHistory(h.url)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          {tab === 'extensions' ? (
            <div className="min-w-0 flex-1 text-size-caption text-muted-foreground">
              {t('extensionsFooterHint')}
            </div>
          ) : (
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="tertiary"

                onClick={() => void handleImport()}
                disabled={importing}
              >
                <DownloadCloud aria-hidden="true" className="h-3.5 w-3.5" />
                {importing ? t('libraryImporting') : t('libraryImport')}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="tertiary"

                onClick={() => void onImportHtml()}
                disabled={importing}
              >
                <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                {t('libraryImportHtml')}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="tertiary"

                onClick={() => void onExportHtml()}
                disabled={data.bookmarks.length === 0}
              >
                <Download aria-hidden="true" className="h-3.5 w-3.5" />
                {t('libraryExportHtml')}
              </Button>
            </div>
          )}
          <div className="flex shrink-0 items-center gap-1">
            {tab !== 'extensions' && currentUrl && (
              <Button
                type="button"
                size="xs"
                variant="tertiary"

                onClick={() => {
                  onOpen(currentUrl)
                  onClose()
                }}
              >
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                {t('libraryOpenCurrent')}
              </Button>
            )}
            <Button type="button" size="xs" variant="tertiary" onClick={onClose}>
              {t('libraryClose')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
