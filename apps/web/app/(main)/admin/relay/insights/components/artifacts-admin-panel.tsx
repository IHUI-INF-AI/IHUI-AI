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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Folder,
  FolderInput,
  Globe,
  Loader2,
  PackageOpen,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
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
const CHIPS: Array<{ id: ArtifactFilterChip; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'pinned', label: '置顶' },
  { id: 'shared', label: '已分享' },
  { id: 'archived', label: '已归档' },
]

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
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [chip, setChip] = React.useState<ArtifactFilterChip>('all')
  const [folder, setFolder] = React.useState('')
  const [guideOpen, setGuideOpen] = React.useState(true)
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
  const visible = React.useMemo(() => filterAdminArtifacts(all, chip, folder), [all, chip, folder])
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
    onError: (err) => toast.error(err instanceof Error ? err.message : '操作失败'),
  })

  const duplicateMut = useMutation({
    mutationFn: (id: string) =>
      artifactsAdminRequest<DuplicateResult>('/api/admin/relay/artifacts/duplicate', {
        method: 'POST',
        body: JSON.stringify({ id }),
      }),
    onSuccess: (out) => {
      toast.success(`已复制为「${out.title}」`)
      invalidate()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '复制失败'),
  })

  const clearMut = useMutation({
    mutationFn: (vars: { id: string; what: ClearWhat }) =>
      artifactsAdminRequest<ClearResult>('/api/admin/relay/artifacts/clear', {
        method: 'POST',
        body: JSON.stringify(vars),
      }),
    onSuccess: (out, vars) => {
      toast.success(`已清空${vars.what === 'db' ? '数据库文档' : '上传资产'} ${out.cleared} 项`)
      invalidate()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '清空失败'),
  })

  const busy = metaMut.isPending || duplicateMut.isPending || clearMut.isPending

  const closeDialogs = React.useCallback(() => {
    setRenameId(null)
    setFolderId(null)
    setStorageId(null)
  }, [])
  const closeShareSite = React.useCallback(() => setShareSiteOpen(false), [])
  const closeNew = React.useCallback(() => setNewOpen(false), [])
  const closeImport = React.useCallback(() => setImportOpen(false), [])

  React.useEffect(() => {
    if (!renameId && !folderId && !storageId) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDialogs()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [renameId, folderId, storageId, closeDialogs])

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
          toast.success('标题已更新')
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
          toast.success(next ? `已移到文件夹「${next}」` : '已移回根目录')
          setFolderId(null)
        },
      },
    )
  }

  const togglePinned = (item: AdminArtifact) => {
    const pinned = !item.pinned
    metaMut.mutate(
      { id: item.id, pinned },
      { onSuccess: () => toast.success(pinned ? '已置顶' : '已取消置顶') },
    )
  }

  const toggleArchived = (item: AdminArtifact) => {
    const archived = !item.archived
    metaMut.mutate(
      { id: item.id, archived },
      { onSuccess: () => toast.success(archived ? '已归档' : '已取消归档') },
    )
  }

  const askClear = async (item: AdminArtifact, what: ClearWhat) => {
    const label = what === 'db' ? '数据库文档' : '上传资产'
    const ok = await confirm({
      title: `清空${label}`,
      description: `将清空制品「${item.title || item.id}」的全部${label}，此操作无法恢复。确定继续吗？`,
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
              Artifacts 制品管理
            </h2>
            <p className="page-subtitle">
              管理本机 Magpie 制品：置顶、归档、文件夹、复制、模板新建、分享导入与存储清理；数据与
              CLI
              <code className="mx-1 rounded bg-muted px-1">artifacts</code>
              共用同一套后端实现。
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
              分享站点
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewOpen(true)}
              data-testid="artifacts-new-open"
            >
              <Plus className="h-4 w-4" aria-hidden />
              新建
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setImportOpen(true)}
              data-testid="artifacts-import-open"
            >
              <Upload className="h-4 w-4" aria-hidden />
              导入分享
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
              使用指南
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
              刷新
            </Button>
          </div>
        </div>

        {guideOpen && (
          <section
            id="artifacts-admin-guide"
            data-testid="artifacts-guide"
            className="space-y-2 rounded-lg border border-line-container bg-muted/30 p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-body font-medium">新手引导：四步用好 Artifacts</h3>
              <Button
                size="icon-3xs"
                variant="ghost"
                onClick={toggleGuide}
                aria-label="收起使用指南"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
              <li>
                让 Agent 通过 Artifacts MCP 的 publish_artifact 发布 HTML
                页面；再次发布会自动生成新版本。
              </li>
              <li>
                常用的制品点「置顶」，同项目制品用「移动到文件夹」归类，不常用的点「归档」保留版本但不打扰列表。
              </li>
              <li>
                通过外壳生成分享链接后，可用「已分享」筛选快速找到；本页也可以复制出带独立地址的副本。
              </li>
              <li>
                点「存储与数据」查看数据库文档、上传资产和版本占用，必要时分别清空；清空不可恢复。
              </li>
            </ol>
            <p className="text-label text-muted-foreground">
              展开状态会记在当前浏览器，之后可随时点右上角「使用指南」重新打开。
            </p>
          </section>
        )}

        {q.isLoading ? (
          <div className="flex items-center justify-center py-8 text-label text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            读取制品列表中…
          </div>
        ) : q.error ? (
          <div className="space-y-2 rounded-md bg-destructive/5 p-3">
            <p className="text-body text-destructive">
              {q.error instanceof Error ? q.error.message : '读取制品列表失败'}
            </p>
            <Button size="xs" variant="outline" onClick={() => void q.refetch()}>
              重试
            </Button>
          </div>
        ) : (
          <>
            <div
              className="flex flex-wrap items-center gap-1.5"
              data-testid="artifacts-filter-chips"
            >
              {CHIPS.map((c) => (
                <Button
                  key={c.id}
                  size="xs"
                  variant={chip === c.id ? 'default' : 'outline'}
                  aria-pressed={chip === c.id}
                  onClick={() => setChip(c.id)}
                  data-testid={`artifacts-filter-${c.id}`}
                >
                  {c.label}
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
            </div>

            {folder && (
              <p className="text-label text-muted-foreground">
                当前文件夹：{folder}（再次点击文件夹按钮可取消筛选）
              </p>
            )}
            {Array.isArray(q.data?.broken) && q.data.broken.length > 0 && (
              <p className="rounded-md bg-muted/40 p-2 text-label text-muted-foreground">
                另有 {q.data.broken.length} 个损坏目录无法读取，未列入下方列表。
              </p>
            )}

            {visible.length === 0 ? (
              <p className="py-6 text-center text-body text-muted-foreground">
                {all.length === 0
                  ? '还没有制品。让 Agent 通过 Artifacts MCP 发布第一个页面后，会出现在这里。'
                  : '当前筛选下没有制品，切换筛选或点击已选中的文件夹按钮取消筛选。'}
              </p>
            ) : (
              <div
                className="divide-y divide-line-container rounded-lg border border-line-container"
                data-testid="artifacts-list"
              >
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
                                置顶
                              </span>
                            )}
                            {item.archived && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                                已归档
                              </span>
                            )}
                            {item.shared && (
                              <span className="rounded bg-secondary px-1.5 py-0.5 text-label text-secondary-foreground">
                                已分享{item.sharedVersion ? ` v${item.sharedVersion}` : ''}
                              </span>
                            )}
                            {item.folder && (
                              <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                                <Folder className="h-3 w-3" aria-hidden />
                                {item.folder}
                              </span>
                            )}
                          </div>
                          <div className="flex min-w-0 items-center gap-1.5">
                            {iconLabel && (
                              <span
                                className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label leading-none text-muted-foreground"
                                title="制品图标"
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
                            v{item.latestVersion}（共 {item.versionCount} 版） · 数据库{' '}
                            {item.dbDocs} 项 · 资产 {item.assetFiles} 个 · 占用{' '}
                            {formatArtifactBytes(item.totalBytes)} · 更新{' '}
                            {formatArtifactTime(item.updated)}
                          </p>
                          {item.shared && (
                            <p className="truncate text-label text-muted-foreground">
                              分享链接：{item.shared}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={item.pinned ? '取消置顶' : '置顶'}
                            onClick={() => togglePinned(item)}
                            disabled={busy}
                          >
                            {pendingMeta ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                            ) : item.pinned ? (
                              <PinOff className="h-4 w-4" aria-hidden />
                            ) : (
                              <Pin className="h-4 w-4" aria-hidden />
                            )}
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={item.archived ? '取消归档' : '归档'}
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
                            aria-label="重命名"
                            onClick={() => openRename(item)}
                            disabled={busy}
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label="移动到文件夹"
                            onClick={() => openFolder(item)}
                            disabled={busy}
                          >
                            <FolderInput className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label="存储与数据"
                            onClick={() => setStorageId(item.id)}
                            disabled={busy}
                          >
                            <Database className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label="复制制品"
                            onClick={() => duplicateMut.mutate(item.id)}
                            disabled={busy}
                          >
                            {pendingDup ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="重命名制品"
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-rename-dialog"
        >
          <form
            className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-xl"
            onSubmit={submitRename}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">重命名制品</h4>
                <p className="text-label text-muted-foreground">{renameTarget.id}</p>
              </div>
              <Button
                size="icon-3xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label="关闭重命名对话框"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-rename-input">标题</Label>
              <Input
                id="artifact-rename-input"
                value={renameValue}
                maxLength={200}
                autoFocus
                onChange={(e) => setRenameValue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-icon-input">图标</Label>
              <Input
                id="artifact-icon-input"
                value={iconValue}
                maxLength={32}
                placeholder="表情符号或简短标识，留空清除"
                onChange={(e) => setIconValue(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" onClick={closeDialogs}>
                取消
              </Button>
              <Button size="sm" type="submit" disabled={!renameValue.trim() || busy}>
                保存
              </Button>
            </div>
          </form>
        </div>
      )}

      {folderTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="移动到文件夹"
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-folder-dialog"
        >
          <form
            className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-xl"
            onSubmit={submitFolder}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">移动到文件夹</h4>
                <p className="text-label text-muted-foreground">
                  {folderTarget.title || folderTarget.id}
                </p>
              </div>
              <Button
                size="icon-3xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label="关闭文件夹对话框"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-folder-input">目标文件夹</Label>
              <Input
                id="artifact-folder-input"
                value={folderValue}
                maxLength={120}
                placeholder="留空表示根目录"
                autoFocus
                onChange={(e) => setFolderValue(e.target.value)}
              />
              <p className="text-label text-muted-foreground">留空保存会移回根目录。</p>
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
              <Button size="sm" variant="outline" onClick={closeDialogs}>
                取消
              </Button>
              <Button size="sm" type="submit" disabled={busy}>
                移动
              </Button>
            </div>
          </form>
        </div>
      )}

      {storageTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="存储与数据"
          onMouseDown={(e) => dialogBackdropClose(e, closeDialogs)}
          data-testid="artifacts-storage-dialog"
        >
          <div className="w-full max-w-lg space-y-3 rounded-xl bg-background p-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-body font-medium">存储与数据</h4>
                <p className="text-label text-muted-foreground">
                  {storageTarget.title || storageTarget.id}
                </p>
              </div>
              <Button
                size="icon-3xs"
                variant="ghost"
                onClick={closeDialogs}
                aria-label="关闭存储与数据对话框"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-label">
              <div className="rounded-lg bg-muted/40 p-2.5">
                <dt className="text-muted-foreground">数据库文档</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {storageTarget.dbDocs} 项 · {formatArtifactBytes(storageTarget.dbBytes)}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/40 p-2.5">
                <dt className="text-muted-foreground">上传资产</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {storageTarget.assetFiles} 个 · {formatArtifactBytes(storageTarget.assetBytes)}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/40 p-2.5">
                <dt className="text-muted-foreground">版本页面</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {storageTarget.versionCount} 版 ·{' '}
                  {formatArtifactBytes(storageTarget.versionsBytes)}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/40 p-2.5">
                <dt className="text-muted-foreground">总占用</dt>
                <dd className="mt-0.5 text-body font-medium">
                  {formatArtifactBytes(storageTarget.totalBytes)}
                </dd>
              </div>
            </dl>
            <p className="text-label text-muted-foreground">
              清空只影响该制品的数据文档或上传资产，不会删除页面版本与元信息；操作不可恢复。
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void askClear(storageTarget, 'db')}
                disabled={busy || storageTarget.dbDocs === 0}
              >
                清空数据库文档
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void askClear(storageTarget, 'assets')}
                disabled={busy || storageTarget.assetFiles === 0}
              >
                清空上传资产
              </Button>
              <Button size="sm" onClick={closeDialogs}>
                完成
              </Button>
            </div>
          </div>
        </div>
      )}

      {shareSiteOpen && <ArtifactsShareSiteDialog onClose={closeShareSite} />}
      {newOpen && <ArtifactsNewDialog onClose={closeNew} />}
      {importOpen && <ArtifactsImportDialog onClose={closeImport} />}

      <ConfirmDialogRenderer />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
