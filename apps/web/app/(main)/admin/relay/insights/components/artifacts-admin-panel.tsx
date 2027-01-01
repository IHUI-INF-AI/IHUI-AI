// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Work › Artifacts 管理面板（2026-12-24 第 505 批，对标 Magpie Work › Artifacts GUI）。
 *
 * 复用 `/api/admin/relay/artifacts` 管理接口与 relay-magpie-artifacts-manage.ts 单一实现，
 * 提供筛选 chips、文件夹 pills、置顶优先排序、行操作对话框与可重开的新手引导。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  ChevronRight,
  Copy,
  Database,
  Folder,
  FolderInput,
  Globe,
  PackageOpen,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Upload,
  User,
  X,
} from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { toast } from 'sonner'

import { TapTarget, Loading, Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { unifiedArtifactText } from '@ihui/shared/artifact'
import { useConfirm } from '@/hooks/use-confirm'
import {
  ARTIFACTS_ADMIN_QUERY_KEY,
  artifactIconLabel,
  artifactsAdminRequest,
  filterAdminArtifacts,
  folderNamesOf,
  formatArtifactBytes,
  formatArtifactTime,
  type AdminArtifact,
  type AdminArtifactList,
  type ArtifactFilterChip,
} from './artifacts-admin-helpers'
import {
  ArtifactsImportDialog,
  ArtifactsNewDialog,
  ArtifactsShareSiteDialog,
} from './artifacts-admin-actions'

const GUIDE_STORAGE_KEY = 'ihui.magpie.artifacts.guide.open'
const CHIP_IDS: ArtifactFilterChip[] = ['all', 'pinned', 'shared', 'archived']
const CHIP_LABEL_KEYS: Record<ArtifactFilterChip, string> = {
  all: 'chipAll',
  pinned: 'chipPinned',
  shared: 'chipShared',
  archived: 'chipArchived',
}

type ClearWhat = 'db' | 'assets'

interface ClearResult {
  cleared: number
  stats: {
    versionsBytes: number
    dbDocs: number
    dbBytes: number
    assetFiles: number
    assetBytes: number
    totalBytes: number
  }
}

interface DuplicateResult {
  id: string
  title: string
  url: string
}

interface MetaBody {
  id: string
  title?: string
  icon?: string
  pinned?: boolean
  archived?: boolean
  folder?: string
}

function dialogBackdropClose(event: React.MouseEvent<HTMLDivElement>, onClose: () => void): void {
  if (event.target === event.currentTarget) onClose()
}

export function ArtifactsAdminPanel() {
  const t = useTranslations('admin.artifactsAdminPanel') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const qc = useQueryClient()
  const copy = React.useCallback(
    (key: Parameters<typeof unifiedArtifactText>[1], values?: Record<string, string | number>) =>
      unifiedArtifactText(
        typeof document !== 'undefined' && document.documentElement.lang
          ? document.documentElement.lang
          : 'zh-CN',
        key,
        values,
      ),
    [],
  )
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [chip, setChip] = React.useState<ArtifactFilterChip>('all')
  const [folder, setFolder] = React.useState('')
  const [ownerFilter, setOwnerFilter] = React.useState('')
  const [guideOpen, setGuideOpen] = React.useState(true)
  const [ownerId, setOwnerId] = React.useState<string | null>(null)
  const [ownerValue, setOwnerValue] = React.useState('')
  const [renameId, setRenameId] = React.useState<string | null>(null)
  const [renameValue, setRenameValue] = React.useState('')
  const [iconValue, setIconValue] = React.useState('')
  const [folderId, setFolderId] = React.useState<string | null>(null)
  const [folderValue, setFolderValue] = React.useState('')
  const [storageId, setStorageId] = React.useState<string | null>(null)
  const [shareSiteOpen, setShareSiteOpen] = React.useState(false)
  const [newOpen, setNewOpen] = React.useState(false)
  const [importOpen, setImportOpen] = React.useState(false)

  React.useEffect(() => {
    try {
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) === '0') setGuideOpen(false)
    } catch {
      /* 隐私模式或禁用存储时保持默认展开 */
    }
  }, [])

  const toggleGuide = React.useCallback(() => {
    setGuideOpen((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(GUIDE_STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* 忽略存储失败 */
      }
      return next
    })
  }, [])

  const q = useQuery({
    queryKey: ARTIFACTS_ADMIN_QUERY_KEY,
    queryFn: () => artifactsAdminRequest<AdminArtifactList>('/api/admin/relay/artifacts'),
  })
  const all = React.useMemo(() => q.data?.artifacts ?? [], [q.data?.artifacts])
  const folders = React.useMemo(() => folderNamesOf(all), [all])
  const visible = React.useMemo(
    () => filterAdminArtifacts(all, chip, folder, ownerFilter),
    [all, chip, folder, ownerFilter],
  )
  const ownerTarget = all.find((item) => item.id === ownerId) ?? null
  const renameTarget = all.find((item) => item.id === renameId) ?? null
  const folderTarget = all.find((item) => item.id === folderId) ?? null
  const storageTarget = all.find((item) => item.id === storageId) ?? null

  const invalidate = React.useCallback(
    () => void qc.invalidateQueries({ queryKey: ARTIFACTS_ADMIN_QUERY_KEY }),
    [qc],
  )

  const metaMut = useMutation({
    mutationFn: (body: MetaBody) =>
      artifactsAdminRequest<AdminArtifact>('/api/admin/relay/artifacts/meta', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => invalidate(),
    onError: (err) => toast.error(err instanceof Error ? err.message : t('actionFailed')),
  })

  const duplicateMut = useMutation({
    mutationFn: (id: string) =>
      artifactsAdminRequest<DuplicateResult>('/api/admin/relay/artifacts/duplicate', {
        method: 'POST',
        body: JSON.stringify({ id }),
      }),
    onSuccess: (out) => {
      toast.success(t('duplicatedToast', { title: out.title }))
      invalidate()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('duplicateFailed')),
  })

  const clearMut = useMutation({
    mutationFn: (vars: { id: string; what: ClearWhat }) =>
      artifactsAdminRequest<ClearResult>('/api/admin/relay/artifacts/clear', {
        method: 'POST',
        body: JSON.stringify(vars),
      }),
    onSuccess: (out, vars) => {
      toast.success(
        t('clearedToast', {
          what: vars.what === 'db' ? t('whatDb') : t('whatAssets'),
          count: out.cleared,
        }),
      )
      invalidate()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('clearFailed')),
  })

  const ownerMut = useMutation({
    mutationFn: (vars: { id: string; ownerUserId: string }) =>
      artifactsAdminRequest<{ id: string; ownerUserId: string | null }>(
        '/api/admin/relay/artifacts/owner',
        {
          method: 'POST',
          body: JSON.stringify(vars),
        },
      ),
    onSuccess: (out) => {
      toast.success(
        out.ownerUserId ? copy('ownerSaved', { owner: out.ownerUserId }) : copy('ownerRecycled'),
      )
      setOwnerId(null)
      invalidate()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : copy('ownerFailed')),
  })

  const busy =
    metaMut.isPending || duplicateMut.isPending || clearMut.isPending || ownerMut.isPending

  const closeDialogs = React.useCallback(() => {
    setRenameId(null)
    setFolderId(null)
    setStorageId(null)
    setOwnerId(null)
  }, [])
  const closeShareSite = React.useCallback(() => setShareSiteOpen(false), [])
  const closeNew = React.useCallback(() => setNewOpen(false), [])
  const closeImport = React.useCallback(() => setImportOpen(false), [])

  React.useEffect(() => {
    if (!renameId && !folderId && !storageId && !ownerId) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDialogs()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [renameId, folderId, storageId, ownerId, closeDialogs])

  const openRename = (item: AdminArtifact) => {
    setRenameValue(item.title)
    setIconValue(item.icon ?? '')
    setRenameId(item.id)
  }

  const openFolder = (item: AdminArtifact) => {
    setFolderValue(item.folder)
    setFolderId(item.id)
  }

  const submitRename = (event: React.FormEvent) => {
    event.preventDefault()
    if (!renameTarget) return
    const title = renameValue.trim()
    if (!title) return
    metaMut.mutate(
      { id: renameTarget.id, title, icon: artifactIconLabel(iconValue) },
      {
        onSuccess: () => {
          toast.success(t('titleUpdated'))
          setRenameId(null)
        },
      },
    )
  }

  const submitFolder = (event: React.FormEvent) => {
    event.preventDefault()
    if (!folderTarget) return
    const next = folderValue.trim()
    metaMut.mutate(
      { id: folderTarget.id, folder: next },
      {
        onSuccess: () => {
          toast.success(next ? t('movedToFolder', { folder: next }) : t('movedToRoot'))
          setFolderId(null)
        },
      },
    )
  }

  const submitOwner = (event: React.FormEvent) => {
    event.preventDefault()
    if (!ownerTarget) return
    const next = ownerValue.trim()
    if (next.toLowerCase() === 'system') {
      ownerMut.mutate({ id: ownerTarget.id, ownerUserId: '' })
    } else {
      ownerMut.mutate({ id: ownerTarget.id, ownerUserId: next })
    }
  }

  const togglePinned = (item: AdminArtifact) => {
    const pinned = !item.pinned
    metaMut.mutate(
      { id: item.id, pinned },
      { onSuccess: () => toast.success(pinned ? t('pinnedToast') : t('unpinnedToast')) },
    )
  }

  const toggleArchived = (item: AdminArtifact) => {
    const archived = !item.archived
    metaMut.mutate(
      { id: item.id, archived },
      { onSuccess: () => toast.success(archived ? t('archivedToast') : t('unarchivedToast')) },
    )
  }

  const askClear = async (item: AdminArtifact, what: ClearWhat) => {
    const label = what === 'db' ? t('whatDb') : t('whatAssets')
    const ok = await confirm({
      title: t('clearTitle', { label }),
      description: t('clearDesc', { title: item.title || item.id, label }),
    })
    if (!ok) return
    clearMut.mutate({ id: item.id, what })
  }

  return (
    <Card data-testid="artifacts-admin-panel">
      <CardContent className="space-y-4 p-3 min-[640px]:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-title font-medium">
              <PackageOpen className="h-5 w-5" aria-hidden />
              {t('title')}
            </h2>
            <p className="page-subtitle">
              {t('subtitleBefore')}
              CLI
              <code className="mx-1 rounded bg-muted px-1">artifacts</code>
              {t('subtitleAfter')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShareSiteOpen(true)}
              data-testid="artifacts-share-site-open"
            >
              <Globe className="h-4 w-4" aria-hidden />
              {t('shareSite')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewOpen(true)}
              data-testid="artifacts-new-open"
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t('newArtifact')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setImportOpen(true)}
              data-testid="artifacts-import-open"
            >
              <Upload className="h-4 w-4" aria-hidden />
              {t('importShare')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={toggleGuide}
              aria-expanded={guideOpen}
              aria-controls="artifacts-admin-guide"
              data-testid="artifacts-guide-toggle"
            >
              <BookOpen className="h-4 w-4" aria-hidden />
              {t('guide')}
              {guideOpen ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              )}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void q.refetch()}
              disabled={q.isFetching}
            >
              <RefreshCw
                className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                aria-hidden
              />
              {t('refresh')}
            </Button>
          </div>
        </div>

        {guideOpen && (
          <section
            id="artifacts-admin-guide"
            data-testid="artifacts-guide"
            className="space-y-2 rounded-lg border border-line-container bg-muted p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-body font-medium">{t('guideTitle')}</h3>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={toggleGuide}
                aria-label={t('guideCollapse')}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
              <li>{t('guideStep1')}</li>
              <li>{t('guideStep2')}</li>
              <li>{t('guideStep3')}</li>
              <li>{t('guideStep4')}</li>
            </ol>
            <p className="text-label text-muted-foreground">{t('guideFooter')}</p>
          </section>
        )}

        {q.isLoading ? (
          <div className="flex items-center justify-center py-8 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loadingList')}
          </div>
        ) : q.error ? (
          <div className="space-y-2 rounded-md bg-destructive-soft p-3">
            <p className="text-body text-destructive">
              {q.error instanceof Error ? q.error.message : t('loadListFailed')}
            </p>
            <Button size="xs" variant="outline" onClick={() => void q.refetch()}>
              {t('retry')}
            </Button>
          </div>
        ) : (
          <>
            <div
              className="flex flex-wrap items-center gap-1.5"
              data-testid="artifacts-filter-chips"
            >
              {CHIP_IDS.map((c) => (
                <Button
                  key={c}
                  size="xs"
                  variant={chip === c ? 'default' : 'outline'}
                  aria-pressed={chip === c}
                  onClick={() => setChip(c)}
                  data-testid={`artifacts-filter-${c}`}
                >
                  {t(CHIP_LABEL_KEYS[c])}
                </Button>
              ))}
              {folders.map((name) => (
                <Button
                  key={name}
                  size="xs"
                  variant={folder === name ? 'default' : 'outline'}
                  aria-pressed={folder === name}
                  onClick={() => setFolder((prev) => (prev === name ? '' : name))}
                  data-testid={`artifacts-folder-${name}`}
                >
                  <Folder className="h-3.5 w-3.5" aria-hidden />
                  {name}
                </Button>
              ))}
              <Input
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                placeholder={copy('ownerFilterPlaceholder')}
                aria-label={copy('ownerFilterPlaceholder')}
                className="h-7 w-44"
                data-testid="artifacts-owner-filter"
              />
              <Button
                size="xs"
                variant={ownerFilter.trim().toLowerCase() === 'system' ? 'default' : 'outline'}
                aria-pressed={ownerFilter.trim().toLowerCase() === 'system'}
                onClick={() =>
                  setOwnerFilter((prev) => (prev.trim().toLowerCase() === 'system' ? '' : 'system'))
                }
                data-testid="artifacts-owner-system"
              >
                {copy('ownerSystem')}
              </Button>
            </div>

            {ownerFilter.trim() && (
              <p className="text-label text-muted-foreground">
                {copy('currentOwner', { owner: ownerFilter.trim() })}
              </p>
            )}
            {folder && (
              <p className="text-label text-muted-foreground">{t('currentFolder', { folder })}</p>
            )}
            {Array.isArray(q.data?.broken) && q.data.broken.length > 0 && (
              <p className="rounded-md bg-muted-soft p-2 text-label text-muted-foreground">
                {t('brokenDirs', { count: q.data.broken.length })}
              </p>
            )}

            {visible.length === 0 ? (
              <p className="py-6 text-center text-body text-muted-foreground">
                {all.length === 0 ? t('emptyAll') : t('emptyFiltered')}
              </p>
            ) : (
              <div className="rounded-lg border border-line-container" data-testid="artifacts-list">
                {visible.map((item) => {
                  const pendingMeta = metaMut.isPending && metaMut.variables?.id === item.id
                  const pendingDup = duplicateMut.isPending && duplicateMut.variables === item.id
                  const iconLabel = artifactIconLabel(item.icon)
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 p-3"
                      data-testid={`artifact-row-${item.id}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.pinned && (
                              <span className="rounded bg-secondary px-1.5 py-0.5 text-label text-secondary-foreground">
                                {t('badgePinned')}
                              </span>
                            )}
                            {item.archived && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                                {t('badgeArchived')}
                              </span>
                            )}
                            {item.shared && (
                              <span className="rounded bg-secondary px-1.5 py-0.5 text-label text-secondary-foreground">
                                {t('badgeShared')}
                                {item.sharedVersion ? ` v${item.sharedVersion}` : ''}
                              </span>
                            )}
                            {item.folder && (
                              <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                                <Folder className="h-3 w-3" aria-hidden />
                                {item.folder}
                              </span>
                            )}
                            <span
                              className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                              data-testid={`artifact-owner-${item.id}`}
                            >
                              <User className="h-3 w-3" aria-hidden />
                              {item.ownerUserId
                                ? copy('ownerBadge', { owner: item.ownerUserId })
                                : copy('ownerSystem')}
                            </span>
                          </div>
                          <div className="flex min-w-0 items-center gap-1.5">
                            {iconLabel && (
                              <span
                                className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label leading-none text-muted-foreground"
                                data-tooltip={t('iconTitle')}
                                data-testid={`artifact-icon-${item.id}`}
                              >
                                {iconLabel}
                              </span>
                            )}
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="min-w-0 truncate text-body font-medium hover:underline"
                            >
                              {item.title || item.id}
                            </a>
                          </div>
                          {item.description && (
                            <p className="line-clamp-2 text-label text-muted-foreground">
                              {item.description}
                            </p>
                          )}
                          <p className="text-label text-muted-foreground">
                            {t('metaLine', {
                              latest: item.latestVersion,
                              versions: item.versionCount,
                              dbDocs: item.dbDocs,
                              assets: item.assetFiles,
                              bytes: formatArtifactBytes(item.totalBytes),
                              updated: formatArtifactTime(item.updated),
                            })}
                          </p>
                          {item.shared && (
                            <p className="truncate text-label text-muted-foreground">
                              {t('shareLink', { url: item.shared })}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={item.pinned ? t('unpin') : t('pin')}
                            onClick={() => togglePinned(item)}
                            disabled={busy}
                          >
                            {pendingMeta ? (
                              <Loading iconOnly size="md" className="h-4 w-4" />
                            ) : item.pinned ? (
                              <PinOff className="h-4 w-4" aria-hidden />
                            ) : (
                              <Pin className="h-4 w-4" aria-hidden />
                            )}
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={item.archived ? t('unarchive') : t('archive')}
                            onClick={() => toggleArchived(item)}
                            disabled={busy}
                          >
                            {item.archived ? (
                              <ArchiveRestore className="h-4 w-4" aria-hidden />
                            ) : (
                              <Archive className="h-4 w-4" aria-hidden />
                            )}
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={t('rename')}
                            onClick={() => openRename(item)}
                            disabled={busy}
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={t('moveToFolder')}
                            onClick={() => openFolder(item)}
                            disabled={busy}
                          >
                            <FolderInput className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={t('storage')}
                            onClick={() => setStorageId(item.id)}
                            disabled={busy}
                          >
                            <Database className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={copy('ownerTransfer')}
                            onClick={() => {
                              setOwnerValue(item.ownerUserId ?? '')
                              setOwnerId(item.id)
                            }}
                            disabled={busy}
                            data-testid={`artifacts-owner-btn-${item.id}`}
                          >
                            <User className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={t('duplicate')}
                            onClick={() => duplicateMut.mutate(item.id)}
                            disabled={busy}
                          >
                            {pendingDup ? (
                              <Loading iconOnly size="md" className="h-4 w-4" />
                            ) : (
                              <Copy className="h-4 w-4" aria-hidden />
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </CardContent>

      {renameTarget && (
        <TapTarget asChild><div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('renameTitle')}
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-rename-dialog"
        >
          <form
            className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-elevation-xl"
            onSubmit={submitRename}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">{t('renameTitle')}</h4>
                <p className="text-label text-muted-foreground">{renameTarget.id}</p>
              </div>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label={t('renameClose')}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-rename-input">{t('fieldTitle')}</Label>
              <Input
                id="artifact-rename-input"
                value={renameValue}
                maxLength={200}
                autoFocus
                onChange={(e) => setRenameValue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-icon-input">{t('fieldIcon')}</Label>
              <Input
                id="artifact-icon-input"
                value={iconValue}
                maxLength={32}
                placeholder={t('iconPlaceholder')}
                onChange={(e) => setIconValue(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="tertiary" onClick={closeDialogs}>
                {t('cancel')}
              </Button>
              <Button size="sm" type="submit" disabled={!renameValue.trim() || busy}>
                {t('save')}
              </Button>
            </div>
          </form>
        </div></TapTarget>
      )}

      {folderTarget && (
        <TapTarget asChild><div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('moveToFolder')}
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-folder-dialog"
        >
          <form
            className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-elevation-xl"
            onSubmit={submitFolder}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">{t('moveToFolder')}</h4>
                <p className="text-label text-muted-foreground">
                  {folderTarget.title || folderTarget.id}
                </p>
              </div>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label={t('folderClose')}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-folder-input">{t('targetFolder')}</Label>
              <Input
                id="artifact-folder-input"
                value={folderValue}
                maxLength={120}
                placeholder={t('folderPlaceholder')}
                autoFocus
                onChange={(e) => setFolderValue(e.target.value)}
              />
              <p className="text-label text-muted-foreground">{t('folderHint')}</p>
            </div>
            {folders.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {folders.map((name) => (
                  <Button
                    key={name}
                    size="xs"
                    variant="outline"
                    onClick={() => setFolderValue(name)}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="tertiary" onClick={closeDialogs}>
                {t('cancel')}
              </Button>
              <Button size="sm" type="submit" disabled={busy}>
                {t('move')}
              </Button>
            </div>
          </form>
        </div></TapTarget>
      )}

      {ownerTarget && (
        <TapTarget asChild><div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={copy('ownerDialogTitle')}
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-owner-dialog"
        >
          <form
            className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-elevation-xl"
            onSubmit={submitOwner}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">{copy('ownerDialogTitle')}</h4>
                <p className="text-label text-muted-foreground">
                  {ownerTarget.title || ownerTarget.id}
                </p>
              </div>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label={copy('ownerClose')}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-owner-input">{copy('ownerLabel')}</Label>
              <Input
                id="artifact-owner-input"
                value={ownerValue}
                maxLength={120}
                placeholder={copy('ownerPlaceholder')}
                autoFocus
                onChange={(e) => setOwnerValue(e.target.value)}
                data-testid="artifacts-owner-input"
              />
              <p className="text-label text-muted-foreground">{copy('ownerHint')}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="tertiary" type="button" onClick={closeDialogs}>
                {t('cancel')}
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={ownerMut.isPending}
                data-testid="artifacts-owner-save"
              >
                {t('save')}
              </Button>
            </div>
          </form>
        </div></TapTarget>
      )}

      {storageTarget && (
        <TapTarget asChild><div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('storage')}
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-storage-dialog"
        >
          <div className="w-full max-w-lg space-y-3 rounded-xl bg-background p-4 shadow-elevation-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">{t('storage')}</h4>
                <p className="text-label text-muted-foreground">
                  {storageTarget.title || storageTarget.id}
                </p>
              </div>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label={t('storageClose')}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-label">
              <div className="rounded-lg bg-muted-soft p-2.5">
                <dt className="text-muted-foreground">{t('whatDb')}</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {t('dbDocsValue', {
                    count: storageTarget.dbDocs,
                    bytes: formatArtifactBytes(storageTarget.dbBytes),
                  })}
                </dd>
              </div>
              <div className="rounded-lg bg-muted-soft p-2.5">
                <dt className="text-muted-foreground">{t('whatAssets')}</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {t('assetsValue', {
                    count: storageTarget.assetFiles,
                    bytes: formatArtifactBytes(storageTarget.assetBytes),
                  })}
                </dd>
              </div>
              <div className="rounded-lg bg-muted-soft p-2.5">
                <dt className="text-muted-foreground">{t('versions')}</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {t('versionsValue', {
                    count: storageTarget.versionCount,
                    bytes: formatArtifactBytes(storageTarget.versionsBytes),
                  })}
                </dd>
              </div>
              <div className="rounded-lg bg-muted-soft p-2.5">
                <dt className="text-muted-foreground">{t('totalUsage')}</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {formatArtifactBytes(storageTarget.totalBytes)}
                </dd>
              </div>
            </dl>
            <p className="text-label text-muted-foreground">{t('clearFootnote')}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void askClear(storageTarget, 'db')}
                disabled={busy || storageTarget.dbDocs === 0}
              >
                {t('clearDb')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void askClear(storageTarget, 'assets')}
                disabled={busy || storageTarget.assetFiles === 0}
              >
                {t('clearAssets')}
              </Button>
              <Button size="sm" onClick={closeDialogs}>
                {t('done')}
              </Button>
            </div>
          </div>
        </div></TapTarget>
      )}

      {shareSiteOpen && <ArtifactsShareSiteDialog onClose={closeShareSite} />}
      {newOpen && <ArtifactsNewDialog onClose={closeNew} />}
      {importOpen && <ArtifactsImportDialog onClose={closeImport} />}

      <ConfirmDialogRenderer />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
