// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
'use client'

import * as React from 'react'
import {
  Check,
  Copy,
  History,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input } from '@ihui/ui-react'
import {
  dockedBrowserContainerCreate,
  dockedBrowserContainerDelete,
  dockedBrowserContainerRename,
  dockedBrowserContainerSelect,
  getDockedBrowserContainers,
  type DockedBrowserContainer,
  type DockedBrowserContainersState,
  type DockedBrowserTab,
} from '@/lib/tauri-bridge'

type Translate = (key: string, values?: Record<string, string | number>) => string

interface DockContainersMenuProps {
  t: Translate
  x: number
  y: number
  menuRef?: React.RefObject<HTMLDivElement | null>
  containers: DockedBrowserContainer[]
  active: string
  onClose: () => void
  onChanged: (state: DockedBrowserContainersState) => void
  onOpenTabIn: (containerId: string) => void
}

/**
 * 身份容器管理浮层：每个容器拥有独立的 Cookie / 本地存储 / 登录态，
 * 可切换、新建、重命名、删除，并支持「在指定容器中新建标签」。
 */
export function DockContainersMenu({
  t,
  x,
  y,
  menuRef,
  containers,
  active,
  onClose,
  onChanged,
  onOpenTabIn,
}: DockContainersMenuProps) {
  const [newName, setNewName] = React.useState('')
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [editName, setEditName] = React.useState('')
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  const refresh = React.useCallback(async () => {
    const next = await getDockedBrowserContainers()
    onChanged(next)
  }, [onChanged])

  const handleSelect = async (id: string) => {
    if (busy) return
    if (id === active) {
      onClose()
      return
    }
    setBusy(true)
    const err = await dockedBrowserContainerSelect(id)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    await refresh()
    toast.success(t('dockContainerSwitched'))
    onClose()
  }

  const handleCreate = async () => {
    const name = newName.trim()
    if (!name || busy) return
    setBusy(true)
    const err = await dockedBrowserContainerCreate(name)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    setNewName('')
    await refresh()
    toast.success(t('dockContainerCreated', { name }))
  }

  const startRename = (c: DockedBrowserContainer) => {
    setPendingDeleteId(null)
    setEditingId(c.id)
    setEditName(c.name)
  }

  const submitRename = async (c: DockedBrowserContainer) => {
    const name = editName.trim()
    if (!name || busy) return
    if (name === c.name) {
      setEditingId(null)
      return
    }
    setBusy(true)
    const err = await dockedBrowserContainerRename(c.id, name)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    setEditingId(null)
    await refresh()
    toast.success(t('dockContainerRenamed'))
  }

  const handleDelete = async (c: DockedBrowserContainer) => {
    if (busy) return
    if (pendingDeleteId !== c.id) {
      setPendingDeleteId(c.id)
      return
    }
    setBusy(true)
    const err = await dockedBrowserContainerDelete(c.id)
    setBusy(false)
    setPendingDeleteId(null)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    await refresh()
    toast.success(t('dockContainerDeleted', { name: c.name }))
  }

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label={t('dockContainersTitle')}
      data-testid="dock-containers-menu"
      className="absolute z-[1400] w-72 rounded-lg border border-line-container-strong bg-popover p-2 shadow-elevation-lg"
      style={{ left: x, top: y }}
    >
      <div className="flex items-start justify-between gap-2 px-1 pb-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
            <Layers aria-hidden="true" className="h-3.5 w-3.5" />
            {t('dockContainersTitle')}
          </div>
          <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            {t('dockContainerIsolationHint')}
          </div>
        </div>
        <Button
          type="button"
          size="icon-2xs"
          variant="icon-muted"
          aria-label={t('close')}
          onClick={onClose}
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {containers.map((c) => {
          const isActive = c.id === active
          const isEditing = editingId === c.id
          const confirmDelete = pendingDeleteId === c.id
          return (
            <div
              key={c.id}
              data-testid={`dock-container-row-${c.id}`}
              className={
                isActive
                  ? 'flex items-center gap-1.5 rounded-md bg-accent px-2 py-1.5'
                  : 'flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-muted/50'
              }
            >
              {isEditing ? (
                <>
                  <Input
                    autoFocus
                    value={editName}
                    maxLength={24}
                    aria-label={t('dockContainerRename')}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void submitRename(c)
                      } else if (e.key === 'Escape') {
                        e.preventDefault()
                        setEditingId(null)
                      }
                    }}
                    className="h-7 min-w-0 flex-1 text-label"
                  />
                  <Button
                    type="button"
                    size="icon-2xs"
                    variant="icon-muted"
                    disabled={busy || !editName.trim()}
                    aria-label={t('dockContainerRenameConfirm')}
                    onClick={() => void submitRename(c)}
                  >
                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    disabled={busy}
                    onClick={() => void handleSelect(c.id)}
                  >
                    <span
                      aria-hidden="true"
                      className={
                        isActive
                          ? 'flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-brand text-white'
                          : 'h-4 w-4 shrink-0 rounded-md border border-line-container'
                      }
                    >
                      {isActive ? <Check className="h-3 w-3" /> : null}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-label text-foreground">
                      {c.name}
                    </span>
                    {c.default || c.id === 'default' ? (
                      <span className="shrink-0 rounded-xs bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                        {t('dockContainerDefault')}
                      </span>
                    ) : null}
                  </button>
                  <Button
                    type="button"
                    size="icon-2xs"
                    variant="icon-muted"
                    disabled={busy}
                    aria-label={`${t('dockContainerOpenTab')}: ${c.name}`}
                    title={t('dockContainerOpenTab')}
                    onClick={() => {
                      onClose()
                      onOpenTabIn(c.id)
                    }}
                  >
                    <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-2xs"
                    variant="icon-muted"
                    disabled={busy}
                    aria-label={`${t('dockContainerRename')}: ${c.name}`}
                    title={t('dockContainerRename')}
                    onClick={() => startRename(c)}
                  >
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size={confirmDelete ? '2xs' : 'icon-2xs'}
                    variant={confirmDelete ? 'destructive' : 'icon-muted'}
                    disabled={busy || c.default || c.id === 'default'}
                    aria-label={
                      confirmDelete
                        ? t('dockContainerDeleteConfirm')
                        : `${t('dockContainerDelete')}: ${c.name}`
                    }
                    title={t('dockContainerDelete')}
                    onClick={() => void handleDelete(c)}
                  >
                    {confirmDelete ? (
                      t('dockContainerDeleteConfirmShort')
                    ) : (
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-2 border-t border-line-divider pt-2">
        <div className="flex items-center gap-1.5">
          <Input
            value={newName}
            maxLength={24}
            aria-label={t('dockContainerNew')}
            placeholder={t('dockContainerNamePlaceholder')}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleCreate()
              }
            }}
            className="h-7 min-w-0 flex-1 text-label"
          />
          <Button
            type="button"
            size="2xs"
            variant="tertiary"
            disabled={busy || !newName.trim()}
            onClick={() => void handleCreate()}
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            {t('dockContainerCreate')}
          </Button>
        </div>
      </div>
    </div>
  )
}

interface DockTabSearchMenuProps {
  t: Translate
  x: number
  y: number
  menuRef?: React.RefObject<HTMLDivElement | null>
  tabs: DockedBrowserTab[]
  containers: DockedBrowserContainer[]
  onClose: () => void
  onSelectTab: (id: number) => void
  onDuplicateTab: (id: number) => void
  onReopenClosedTab: () => void
}

/** 标签搜索与管理浮层：搜索全部标签、切换/复制标签、重开关闭过的标签。 */
export function DockTabSearchMenu({
  t,
  x,
  y,
  menuRef,
  tabs,
  containers,
  onClose,
  onSelectTab,
  onDuplicateTab,
  onReopenClosedTab,
}: DockTabSearchMenuProps) {
  const [query, setQuery] = React.useState('')
  const containerNames = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const c of containers) map.set(c.id, c.name)
    return map
  }, [containers])

  const keyword = query.trim().toLowerCase()
  const matched = React.useMemo(() => {
    if (!keyword) return tabs
    return tabs.filter((tab) => {
      const name = containerNames.get(tab.container || 'default') || ''
      return (
        (tab.title || '').toLowerCase().includes(keyword) ||
        (tab.url || '').toLowerCase().includes(keyword) ||
        name.toLowerCase().includes(keyword)
      )
    })
  }, [tabs, keyword, containerNames])

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label={t('dockTabSearchTitle')}
      data-testid="dock-tab-search-menu"
      className="absolute z-[1400] w-80 rounded-lg border border-line-container-strong bg-popover p-2 shadow-elevation-lg"
      style={{ left: x, top: y }}
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
        <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
          <Search aria-hidden="true" className="h-3.5 w-3.5" />
          {t('dockTabSearchTitle')}
        </div>
        <Button
          type="button"
          size="2xs"
          variant="tertiary"
          className="gap-1"
          onClick={() => {
            onClose()
            onReopenClosedTab()
          }}
        >
          <History aria-hidden="true" className="h-3.5 w-3.5" />
          {t('dockReopenClosedTab')}
        </Button>
      </div>
      <Input
        autoFocus
        value={query}
        aria-label={t('dockTabSearchTitle')}
        placeholder={t('dockTabSearchPlaceholder')}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && matched[0]) {
            e.preventDefault()
            onClose()
            onSelectTab(matched[0].id)
          }
        }}
        className="mb-1.5 h-7 w-full text-label"
      />
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {matched.length === 0 ? (
          <div className="px-2 py-5 text-center text-label text-muted-foreground">
            {t('dockTabSearchEmpty')}
          </div>
        ) : (
          matched.map((tab) => {
            const cid = tab.container || 'default'
            const cname = containerNames.get(cid) || cid
            return (
              <div
                key={tab.id}
                className={
                  tab.active
                    ? 'flex items-center gap-1 rounded-md bg-accent px-2 py-1.5'
                    : 'flex items-center gap-1 rounded-md px-2 py-1.5 hover:bg-muted/50'
                }
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    onClose()
                    onSelectTab(tab.id)
                  }}
                >
                  <div className="truncate text-label text-foreground">
                    {tab.title || tab.url || `#${tab.id}`}
                  </div>
                  <div className="truncate text-[10px] text-muted-foreground">
                    {cname} · {tab.url}
                  </div>
                </button>
                <Button
                  type="button"
                  size="icon-2xs"
                  variant="icon-muted"
                  aria-label={`${t('dockDuplicateTab')}: ${tab.title || tab.url}`}
                  title={t('dockDuplicateTab')}
                  onClick={() => {
                    onClose()
                    onDuplicateTab(tab.id)
                  }}
                >
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                </Button>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}