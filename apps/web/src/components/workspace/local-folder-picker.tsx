// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle,
  ArrowUp,
  CornerDownLeft,
  Folder,
  FolderOpen,
  HardDrive,
  Keyboard,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react'

import {
  Button,
  SearchInput,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  TapTarget,
} from '@ihui/ui-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@ihui/ui-react'
import {
  browseDirectory,
  openWorkspace,
  type BrowseEntry,
  type WorkspacePermission,
} from '@ihui/api-client/endpoints/workspace'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { isTauri, pickDirectory as pickTauriDirectory } from '@/lib/tauri-bridge'
import {
  workspaceAuthorizeRoot,
  workspaceFsInfo,
  workspaceFsList,
  workspacePickRoot,
} from '@/lib/tauri-bridge'
import {
  resolveBrowserWorkspaceKeyForHandle,
  saveBrowserWorkspaceHandle,
} from '@/lib/workspace-context-loader'
import { loadBrowserWorkspaceContextByName } from '@/hooks/use-chat/workspace'
import { createTauriWorkspaceHandle } from '@/lib/tauri-workspace-handle'
import { WorkspacePermissionDialog } from './workspace-permission-dialog'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

/** 层栈 id(见 @/lib/overlay-stack):PathNav 手输路径态(行内编辑即一层) */
const PATH_NAV_INPUT_OVERLAY_ID = 'local-folder-picker-path-input'

interface LocalFolderPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onWorkspaceOpened?: (path: string, name: string, perm: WorkspacePermission | null) => void
}

// =============================================================================
// 浏览器能力检测 & 原生选择器
// =============================================================================

/** 浏览器能力检测:识别 Tauri 桌面端(可拿真实绝对路径) + showDirectoryPicker(浏览器降级) */
function detectPickerCapability(): {
  showDirectoryPicker: boolean
  tauri: boolean
} {
  if (typeof window === 'undefined') {
    return { showDirectoryPicker: false, tauri: false }
  }
  const w = window as unknown as {
    showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>
  }
  return {
    showDirectoryPicker: typeof w.showDirectoryPicker === 'function',
    tauri: isTauri(),
  }
}

/**
 * 弹系统原生选择器,返回完整绝对路径 + 浏览器场景下的 FileSystemDirectoryHandle。
 *
 * 优先级:
 *   1. Tauri 桌面端 — openDialog({directory:true}) 返回真实绝对路径(如 G:\IHUI-AI),无 handle
 *   2. 浏览器降级 — showDirectoryPicker 受安全模型限制只返回 handle.name(文件夹名),
 *      同时返回 handle 供前端 loadWorkspaceContext 读取文件内容
 *
 * 桌面端用户能拿到完整路径直接打开工作区;
 * 浏览器用户拿到文件夹名后,通过 pathDraft 预填到输入框,补全完整路径后回车跳转。
 */
interface NativePickResult {
  path: string
  /** 浏览器场景下的 handle(Tauri 桌面端无) */
  handle?: FileSystemDirectoryHandle
}

async function pickDirectoryNative(): Promise<NativePickResult | null> {
  // 1. Tauri 桌面端:返回真实绝对路径
  if (isTauri()) {
    try {
      const tauriPath = await pickTauriDirectory()
      if (tauriPath) return { path: tauriPath }
    } catch {
      // Tauri 调用失败,降级到 showDirectoryPicker
    }
  }
  // 2. 浏览器降级:只返回 handle.name(文件夹名) + handle
  const w = window as unknown as {
    showDirectoryPicker?: (opts?: {
      mode?: 'read' | 'readwrite'
    }) => Promise<FileSystemDirectoryHandle>
  }
  if (typeof w.showDirectoryPicker !== 'function') return null
  try {
    // 2026-09-28(票㉑)改档:此前请求的是 `mode:'read'`,而这枚句柄随后会被 tool-delegate
    // 执行器拿去做 `getFileHandle(create:true)` / `createWritable()` / `removeEntry()`
    // (packages/shared/src/chat/workspace-tool-executor.ts)—— 读档句柄没有写权限,
    // 于是"浏览器端让 AI 改文件"这条路是**发得出去、执行必失败**的(失败前用户已经看到流中 diff)。
    // 实测依据:本 build 里 `mode:'readwrite'` 是被接受的枚举(与 'read' 同样报"需要用户手势",
    // 而 bogus 值报 TypeError),受信任点击后错误从 SecurityError 翻成 AbortError ⇒ 手势链是通的。
    // 如实登记**没有实测**的一格:只读档调 createWritable 的确切报错名(拖放通道取不到句柄);
    // 所以这里不写"读档会怎样失败",只把要的东西改成执行面真正需要的 readwrite。
    const handle = await w.showDirectoryPicker({ mode: 'readwrite' })
    return { path: handle.name, handle }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return null
    throw err
  }
}

// =============================================================================
// 路径工具
// =============================================================================

function isWindowsPath(p: string): boolean {
  return /^[A-Za-z]:[\\/]?/.test(p)
}

function isUnixPath(p: string): boolean {
  return p.startsWith('/')
}

function normalizeSep(p: string): string {
  return isWindowsPath(p) ? p.replace(/\//g, '\\') : p
}

function parentPath(path: string): string {
  if (!path) return ''
  const p = normalizeSep(path).replace(/[\\/]+$/, '')
  if (isWindowsPath(p)) {
    if (/^[A-Za-z]:$/.test(p)) return ''
    const idx = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'))
    if (idx < 0) return ''
    if (idx === 2) return p.slice(0, 3)
    return p.slice(0, idx)
  }
  if (isUnixPath(p)) {
    if (p === '/') return ''
    const idx = p.lastIndexOf('/')
    if (idx === 0) return '/'
    return p.slice(0, idx)
  }
  return ''
}

function buildBreadcrumbs(path: string): Array<{ label: string; path: string }> {
  if (!path) return []
  const p = normalizeSep(path)
  if (isWindowsPath(p)) {
    const m = p.match(/^([A-Za-z]:)([\\\/])(.*)$/)
    if (!m) return []
    const drive = m[1] ?? ''
    const rest = m[3] ?? ''
    const sep = '\\'
    const parts = rest.split(/[\\/]/).filter(Boolean)
    const items: Array<{ label: string; path: string }> = []
    items.push({ label: drive, path: `${drive}${sep}` })
    let acc = `${drive}${sep}`
    for (const part of parts) {
      acc = `${acc}${part}${sep}`
      items.push({ label: part, path: acc })
    }
    return items
  }
  if (isUnixPath(p)) {
    const parts = p.split('/').filter(Boolean)
    const items: Array<{ label: string; path: string }> = [{ label: '/', path: '/' }]
    let acc = ''
    for (const part of parts) {
      acc = `${acc}/${part}`
      items.push({ label: part, path: acc })
    }
    return items
  }
  return []
}

function basenameOf(p: string): string {
  if (!p) return ''
  const trimmed = normalizeSep(p).replace(/[\\/]+$/, '')
  const parts = trimmed.split(/[\\/]/).filter(Boolean)
  return parts[parts.length - 1] ?? trimmed
}

// =============================================================================
// 子组件:PathNav — 面包屑 / 路径输入 二合一
// =============================================================================

interface PathNavProps {
  currentPath: string
  onNavigate: (path: string) => void
  onRefresh: () => void
  isRefreshing: boolean
  t: ReturnType<typeof useTranslations<'workspace.folderPicker'>>
  /** 父组件传入的待编辑草稿(如系统选择器返回的 folder name);变化时自动切到 input 模式并预填 */
  pendingDraft?: string
  /** 用户 commit 路径后通知父组件(用于清空 pendingDraft) */
  onDraftCommit?: () => void
}

/**
 * 位置栏 — 两种模式:
 *   - breadcrumb: 可点击面包屑(默认)
 *   - input: 输入框(回车跳转,Esc 取消)
 * 通过右侧 ⌨ 按钮切换,或父组件通过 pendingDraft 触发(系统选择器场景)。
 */
function PathNav({
  currentPath,
  onNavigate,
  onRefresh,
  isRefreshing,
  t,
  pendingDraft,
  onDraftCommit,
}: PathNavProps) {
  const [mode, setMode] = React.useState<'breadcrumb' | 'input'>('breadcrumb')
  const [draft, setDraft] = React.useState(currentPath)
  const inputRef = React.useRef<HTMLInputElement>(null)

  // 跟随 currentPath 同步草稿
  React.useEffect(() => {
    setDraft(currentPath)
  }, [currentPath])

  // 父组件传入 pendingDraft 时,自动切到 input 模式 + 预填(系统选择器场景)
  React.useEffect(() => {
    if (pendingDraft) {
      setDraft(pendingDraft)
      setMode('input')
    }
  }, [pendingDraft])

  // 切到 input 模式自动聚焦
  React.useEffect(() => {
    if (mode === 'input') {
      pushOverlay(PATH_NAV_INPUT_OVERLAY_ID)
      const id = window.setTimeout(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      }, 0)
      return () => {
        popOverlay(PATH_NAV_INPUT_OVERLAY_ID)
        window.clearTimeout(id)
      }
    }
    return
  }, [mode])

  const crumbs = React.useMemo(() => buildBreadcrumbs(currentPath), [currentPath])
  const isAtRoot = !currentPath

  const commitInput = () => {
    const p = draft.trim()
    if (p && p !== currentPath) {
      onNavigate(normalizeSep(p))
    }
    setMode('breadcrumb')
    onDraftCommit?.()
  }

  const cancelInput = () => {
    setDraft(currentPath)
    setMode('breadcrumb')
    onDraftCommit?.()
  }

  if (mode === 'input') {
    return (
      <div className="flex items-center gap-1.5 ui-card rounded-lg border border-stroke-default bg-card px-2 py-1.5 ring-1 ring-stroke-focus/40">
        <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitInput()
            } else if (e.key === 'Escape') {
              if (!isTopOverlay(PATH_NAV_INPUT_OVERLAY_ID)) return
              e.preventDefault()
              cancelInput()
            }
          }}
          placeholder={t('manualPathPlaceholder')}
          spellCheck={false}
          autoComplete="off"
          className="font-[weight:inherit] h-6 min-w-0 flex-1 bg-transparent font-mono text-label text-foreground outline-none placeholder:text-muted-foreground/60"
        />
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                onMouseDown={(e) => e.preventDefault()}
                onClick={cancelInput}
                aria-label={t('cancel')}
                variant="icon-muted"
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Esc</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1.5 rounded-md border border-stroke-default bg-muted/30 px-2 py-1.5">
      {/* 此电脑 / 根 入口 */}
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              onClick={() => onNavigate('')}
              className={cn(
                isAtRoot
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
              aria-label={t('computer')}
              variant="icon-muted"
            >
              <HardDrive />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('computer')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {crumbs.length > 0 && (
        <>
          <span className="select-none text-muted-foreground/30">/</span>
          <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30">
            {crumbs.map((bc, idx) => {
              const isLast = idx === crumbs.length - 1
              return (
                <React.Fragment key={bc.path}>
                  {idx > 0 && <span className="select-none text-muted-foreground/30">/</span>}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="bare"
                        type="button"
                        onClick={() => onNavigate(bc.path)}
                        className={cn(
                          'h-auto',
                          'inline-flex h-6 max-w-[12rem] shrink-0 items-center truncate rounded-md px-1.5 text-label transition-colors',
                          isLast
                            ? 'font-medium text-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        {bc.label}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{bc.path}</TooltipContent>
                  </Tooltip>
                </React.Fragment>
              )
            })}
          </div>
        </>
      )}

      {isAtRoot && (
        <span className="font-[weight:inherit] min-w-0 flex-1 truncate text-label text-muted-foreground/80">
          {t('rootHint')}
        </span>
      )}

      {/* 切换到路径输入 */}
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              onClick={() => setMode('input')}
              aria-label={t('advancedPath')}
              variant="icon-muted"
            >
              <Keyboard />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('advancedPath')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {/* 刷新 */}
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            {/* disabled 的 IconButton 收不到 pointer 事件 → 由 span 承接 trigger */}
            <span className="inline-flex">
              <Button
                size="icon"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label={t('refresh')}
                variant="icon-muted"
              >
                <RefreshCw className={cn(isRefreshing && 'animate-spin')} />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>{t('refresh')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}

// =============================================================================
// 子组件:列表项
// =============================================================================

interface EntryRowProps {
  entry: BrowseEntry
  isSelected: boolean
  onSelect: (entry: BrowseEntry) => void
  onOpen: (entry: BrowseEntry) => void
}

function EntryRow({ entry, isSelected, onSelect, onOpen }: EntryRowProps) {
  const t = useTranslations('workspace.folderPicker')
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>
          <TapTarget
            type="button"
            onClick={() => onSelect(entry)}
            onDoubleClick={() => onOpen(entry)}
            data-selected={isSelected}
            className={cn(
              'font-[weight:inherit] group flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-body transition-colors',
              isSelected ? 'bg-amber-500/15 text-foreground' : 'text-foreground hover:bg-muted/60',
            )}
          >
            <Folder
              className={cn(
                'h-4 w-4 shrink-0 transition-colors',
                isSelected ? 'text-amber-500' : 'text-amber-500/70 group-hover:text-amber-500',
              )}
            />
            <span className="flex-1 truncate font-medium">{entry.name}</span>
            <span
              className={cn(
                'inline-flex h-5 shrink-0 items-center gap-0.5 rounded px-1.5 text-size-badge font-medium transition-colors',
                isSelected
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  : 'text-muted-foreground/50 group-hover:text-muted-foreground',
              )}
            >
              <CornerDownLeft className="h-2.5 w-2.5" />
              {t('rowOpenHint')}
            </span>
          </TapTarget>
        </TooltipTrigger>
        <TooltipContent>{entry.path}</TooltipContent>
      </Tooltip>
    </li>
  )
}

// =============================================================================
// 主组件
// =============================================================================

/**
 * 本地文件夹选择器 — Finder / Explorer 风格:
 *
 *   1. 位置栏(置顶) — 面包屑 / 路径输入 二合一,⌨ 切换
 *   2. 工具栏 — 筛选(实时过滤) + 父级(常驻,根时禁用) + 系统选择器
 *   3. 文件夹列表 — 单击选中(amber 高亮),双击进入,Enter 进入/打开,Backspace 上一级
 *   4. 错误条 — 统一展示(amber 警告 / destructive 错误)
 *   5. Footer(背景对比) — 左侧选中信息,右侧 取消 / 打开
 */
export function LocalFolderPicker({
  open,
  onOpenChange,
  onWorkspaceOpened,
}: LocalFolderPickerProps) {
  const t = useTranslations('workspace.folderPicker')
  const queryClient = useQueryClient()

  const [currentPath, setCurrentPath] = React.useState<string>('')
  const [selectedPath, setSelectedPath] = React.useState<string>('')
  const [filter, setFilter] = React.useState<string>('')
  const [permDialogPath, setPermDialogPath] = React.useState<{
    path: string
    name: string
    techStack: string[]
  } | null>(null)
  const [nativeHint, setNativeHint] = React.useState<string | null>(null)
  // 系统选择器返回的文件夹名(浏览器安全模型只暴露 handle.name,拿不到绝对路径)。
  // 设置后 PathNav 自动切到 input 模式预填该名字,用户补全完整路径(如 G:\IHUI-AI)后回车跳转。
  const [pathDraft, setPathDraft] = React.useState<string | null>(null)
  /**
   * 本机执行模式的已授权 root(2026-11-19)。
   *
   * 非空 ⇒ 桌面端走**本机文件通道**(`workspace_fs_*` IPC),列目录/打开工作区都不再
   * 经过服务端 `/api/workspace/fs/*` —— 这正是与 Qoder / Trae / WorkBuddy 同构的那条腿:
   * 工作区是本机目录,校验与读写都在本机进程里,不需要服务端登记白名单。
   */
  const [localRoot, setLocalRoot] = React.useState<string | null>(null)
  const [localError, setLocalError] = React.useState<string | null>(null)

  const listRef = React.useRef<HTMLUListElement>(null)

  const capability = React.useMemo(
    () => (open ? detectPickerCapability() : { showDirectoryPicker: false, tauri: false }),
    [open],
  )

  // 重置:每次打开从根开始;桌面端优先沿用已授权的本机 root(2026-11-19)
  React.useEffect(() => {
    if (!open) return
    setFilter('')
    setNativeHint(null)
    setLocalError(null)
    if (isTauri()) {
      let cancelled = false
      void workspaceFsInfo()
        .then((info) => {
          if (cancelled) return
          if (info.state === 'ok' && info.root) {
            setLocalRoot(info.root)
            setCurrentPath(info.root)
            setSelectedPath('')
            return
          }
          setLocalRoot(null)
          setCurrentPath('')
          setSelectedPath('')
        })
        .catch(() => {
          if (!cancelled) {
            setLocalRoot(null)
            setCurrentPath('')
            setSelectedPath('')
          }
        })
      return () => {
        cancelled = true
      }
    }
    setCurrentPath('')
    setSelectedPath('')
  }, [open])

  // 浏览当前目录
  //
  // 两条腿(2026-11-19):桌面端已授权本机 root ⇒ 走本机 IPC(工作区相对路径);
  // 其余(浏览器 / 未授权桌面) ⇒ 走服务端(需要 IHUI_WORKSPACE_ROOTS 白名单)。
  const toRel = React.useCallback(
    (abs: string): string => {
      if (!localRoot) return abs
      const norm = abs.replace(/[\\/]+/g, '/').replace(/\/+$/, '')
      const rootNorm = localRoot.replace(/[\\/]+/g, '/').replace(/\/+$/, '')
      if (norm.toLowerCase() === rootNorm.toLowerCase()) return ''
      if (norm.toLowerCase().startsWith(`${rootNorm.toLowerCase()}/`)) {
        return norm.slice(rootNorm.length + 1)
      }
      return abs
    },
    [localRoot],
  )

  const {
    data: browseData,
    isLoading: browsing,
    isFetching: fetching,
    refetch: refetchBrowse,
    error: browseError,
  } = useQuery({
    queryKey: ['workspace', 'fs-browse', localRoot ?? '(server)', currentPath],
    queryFn: async () => {
      if (isTauri() && localRoot) {
        const res = await workspaceFsList(toRel(currentPath))
        if (res.state !== 'ok') throw new Error(res.reason || `本机通道拒绝(${res.kind})`)
        const base = currentPath
        const entries: BrowseEntry[] = (res.entries ?? []).map((e) => ({
          name: e.name,
          path: `${base}${/[\\/]$/.test(base) ? '' : '\\'}${e.name}`,
          isDir: e.kind === 'dir',
          size: e.size,
          modified: e.modified * 1000,
        })) as unknown as BrowseEntry[]
        return { entries }
      }
      const res = await browseDirectory(currentPath || undefined)
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    enabled: open,
    staleTime: 5_000,
    retry: 1,
  })

  // 打开工作区
  const openMutation = useMutation({
    mutationFn: async (path: string) => {
      // 本机执行模式:root 已经由本机通道授权过,打开 = 直接绑定,不打服务端白名单
      if (isTauri() && localRoot) {
        return {
          path,
          name: basenameOf(path),
          techStack: [] as string[],
          needsPermissionSetup: false,
          permission: null,
        }
      }
      const res = await openWorkspace(path)
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: (data) => {
      // 本机执行模式:把 IPC 包装成的句柄登记进共享句柄表 ⇒ 对话侧工具执行器
      // (`executeWorkspaceTool`) 拿到的就是这枚句柄,读写直接落在本机文件上。
      // 这是"跟三家一样"的最后一根线:浏览器靠 showDirectoryPicker 句柄,
      // 桌面端靠 workspace_fs_* IPC 造出的等价句柄。
      if (isTauri() && localRoot) {
        const key = data.name || basenameOf(localRoot)
        const handle = createTauriWorkspaceHandle(localRoot, key)
        saveBrowserWorkspaceHandle(key, handle as unknown as FileSystemDirectoryHandle)
        void loadBrowserWorkspaceContextByName(key)
        onWorkspaceOpened?.(localRoot, key, null)
        onOpenChange(false)
        return
      }
      void queryClient.invalidateQueries({ queryKey: ['workspace', 'recent'] })
      if (data.needsPermissionSetup) {
        setPermDialogPath({
          path: data.path,
          name: data.name,
          techStack: data.techStack,
        })
      } else {
        onWorkspaceOpened?.(data.path, data.name, data.permission)
        onOpenChange(false)
      }
    },
  })

  const sortedDirs = React.useMemo(() => {
    const list = browseData?.entries ?? []
    return list.filter((e) => e.isDir).sort((a, b) => a.name.localeCompare(b.name))
  }, [browseData])
  const filteredDirs = React.useMemo(() => {
    if (!filter.trim()) return sortedDirs
    const f = filter.toLowerCase()
    return sortedDirs.filter((d) => d.name.toLowerCase().includes(f))
  }, [sortedDirs, filter])

  const parent = React.useMemo(() => parentPath(currentPath), [currentPath])
  const canGoParent = !!parent && parent !== currentPath

  const selectedEntry = React.useMemo(
    () => sortedDirs.find((d) => d.path === selectedPath) ?? null,
    [sortedDirs, selectedPath],
  )

  // 浏览路径变化时清空选中(旧选中的文件夹已不在视图)
  React.useEffect(() => {
    if (selectedPath && !sortedDirs.some((d) => d.path === selectedPath)) {
      setSelectedPath('')
    }
  }, [sortedDirs, selectedPath])

  // 滚动到顶部
  React.useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0
  }, [currentPath])

  // 当 selectedPath 变化时,确保可见
  React.useEffect(() => {
    if (!listRef.current || !selectedPath) return
    const btn = listRef.current.querySelector<HTMLElement>(`[data-selected="true"]`)
    btn?.scrollIntoView({ block: 'nearest' })
  }, [selectedPath])

  // 导航(面包屑 / 此电脑 / 路径输入回车)
  const navigateTo = React.useCallback((path: string) => {
    setCurrentPath(path)
    setSelectedPath('')
    setFilter('')
    setNativeHint(null)
  }, [])

  /**
   * 路径栏导航（2026-11-20）：桌面端未授权时，手输完整绝对路径也能授权 —— 但必须
   * 先经过一次宿主原生选择器（凭证制），否则如实提示"先去选一次目录"。
   */
  const navigateWithAuth = React.useCallback(
    async (path: string) => {
      const isAbs = /^[A-Za-z]:[\\/]/.test(path) || path.startsWith('/')
      if (isTauri() && !localRoot && isAbs) {
        const auth = await workspaceAuthorizeRoot(path)
        if (auth.state !== 'ok') {
          setLocalError(
            auth.kind === 'root_not_authorized'
              ? '本机尚未授权该目录：请先点硬盘图标或下方「选择本机文件夹」，在系统对话框里选中它。'
              : auth.reason || `本机授权失败(${auth.kind})`,
          )
          return
        }
        const root = auth.root || path
        setLocalError(null)
        setLocalRoot(root)
        navigateTo(root)
        setNativeHint(`已在**本机**授权工作区:${root}`)
        return
      }
      navigateTo(path)
    },
    [localRoot, navigateTo],
  )

  /**
   * 宿主原生选择器 → 直接授权（2026-11-20 立）。
   *
   * 这是桌面端"选本机文件夹"的**主入口**：对话框由 Rust 侧宿主自己弹，选中即授权
   * （凭证不经过页面），因此家目录之外的盘（如 `G:\IHUI-AI`）同样可用 —— 旧实现
   * 借 git bases 当闸，把这类工作区全拒成 `out_of_bounds`，界面表现就是"读取不到本地"。
   */
  const handlePickRoot = React.useCallback(async () => {
    setLocalError(null)
    setNativeHint(null)
    try {
      const res = await workspacePickRoot()
      if (res.state !== 'ok' || !res.root) {
        // 用户主动取消时 kind=suspicious_input，不当作错误红字
        if (res.kind && res.kind !== 'suspicious_input') {
          setLocalError(res.reason || `本机授权失败(${res.kind})`)
        }
        return
      }
      setLocalRoot(res.root)
      navigateTo(res.root)
      setNativeHint(`已在**本机**授权工作区:${res.root}`)
    } catch (err) {
      setLocalError((err as Error).message)
    }
  }, [navigateTo])

  // 进入文件夹(双击 / Enter on selected)
  const enterDirectory = React.useCallback((entry: BrowseEntry) => {
    setCurrentPath(entry.path)
    setSelectedPath('')
    setFilter('')
  }, [])

  // 选中文件夹(单击 / 键盘 ↑↓)
  const selectEntry = React.useCallback((entry: BrowseEntry) => {
    setSelectedPath(entry.path)
  }, [])

  // 上一级
  const goParent = React.useCallback(() => {
    if (canGoParent) navigateTo(parent)
  }, [canGoParent, parent, navigateTo])

  // 打开(底部按钮 / Enter on list when no selection)
  const openTarget = selectedPath || currentPath
  const openSelected = React.useCallback(() => {
    if (openTarget) openMutation.mutate(openTarget)
  }, [openTarget, openMutation])

  // 列表键盘导航
  const handleListKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLUListElement>) => {
      if (filteredDirs.length === 0) {
        if (e.key === 'Backspace') {
          e.preventDefault()
          goParent()
        }
        return
      }
      const currentIdx = filteredDirs.findIndex((d) => d.path === selectedPath)
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        const next = currentIdx < 0 ? 0 : Math.min(currentIdx + 1, filteredDirs.length - 1)
        const nextEntry = filteredDirs[next]
        if (nextEntry) setSelectedPath(nextEntry.path)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        const next = currentIdx < 0 ? filteredDirs.length - 1 : Math.max(currentIdx - 1, 0)
        const nextEntry = filteredDirs[next]
        if (nextEntry) setSelectedPath(nextEntry.path)
      } else if (e.key === 'Home') {
        e.preventDefault()
        const first = filteredDirs[0]
        if (first) setSelectedPath(first.path)
      } else if (e.key === 'End') {
        e.preventDefault()
        const last = filteredDirs[filteredDirs.length - 1]
        if (last) setSelectedPath(last.path)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (selectedEntry) {
          enterDirectory(selectedEntry)
        } else if (openTarget) {
          openSelected()
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        goParent()
      }
    },
    [filteredDirs, selectedPath, selectedEntry, enterDirectory, openSelected, goParent, openTarget],
  )

  // 系统原生选择器
  // 优先级:Tauri 桌面端(返回真实绝对路径) > 浏览器 showDirectoryPicker(只返回文件夹名)
  //
  // Tauri 环境:拿到完整路径(如 G:\IHUI-AI)→ 直接 navigateTo 跳转,列表加载该目录
  // 浏览器环境:只拿到文件夹名(如 IHUI-AI)→ setPathDraft 触发 PathNav 切到 input 模式预填,
  //           用户补全完整路径后回车跳转;同时保存 handle 供 loadWorkspaceContext 读取文件内容
  const handleNativePick = async () => {
    setNativeHint(null)
    // 桌面端还没授权时,统一走宿主原生选择器(凭证制):选中即授权,不受 git bases 限制
    if (isTauri() && !localRoot) {
      await handlePickRoot()
      return
    }
    try {
      const result = await pickDirectoryNative()
      if (!result) return
      const { path, handle } = result
      // 判断是完整路径(Tauri)还是仅文件夹名(浏览器)
      // 完整路径判定:Windows 含盘符(如 G:\) 或 Unix 以 / 开头
      const isFullPath = /^[A-Za-z]:[\\/]/.test(path) || path.startsWith('/')
      if (isFullPath && isTauri()) {
        // 2026-11-19:桌面端选到本机目录 ⇒ 交给**本机文件通道**授权,
        // 之后列目录/打开都走 IPC,不再请求服务端 IHUI_WORKSPACE_ROOTS。
        const auth = await workspaceAuthorizeRoot(path)
        if (auth.state !== 'ok') {
          setLocalError(auth.reason || `本机授权失败(${auth.kind})`)
          return
        }
        const root = auth.root || path
        setLocalError(null)
        setLocalRoot(root)
        navigateTo(root)
        setNativeHint(t('nativePickResolved', { path: root }))
      } else if (isFullPath) {
        // Tauri 桌面端:直接跳转到完整路径
        navigateTo(normalizeSep(path))
        setNativeHint(t('nativePickResolved', { path }))
      } else if (handle) {
        // 2026-11-16:浏览器 showDirectoryPicker 已拿到句柄 ⇒ 直接绑定为工作区。
        // 不再要求用户补全绝对路径 —— 服务端 /fs/open 需要的是服务器可见路径,
        // 而浏览器真正能读写的是这枚句柄;先补路径再打开会把用户卡死在白名单上。
        // 同名目录(不同父路径)用 isSameEntry 区分,避免互相覆盖句柄。
        const key = await resolveBrowserWorkspaceKeyForHandle(handle)
        saveBrowserWorkspaceHandle(key, handle)
        // 立即全量索引工作区(预热缓存,后续发消息/参考块直接命中)
        void loadBrowserWorkspaceContextByName(key)
        onWorkspaceOpened?.(key, key, null)
        onOpenChange(false)
      } else {
        // 浏览器降级(无 showDirectoryPicker):预填文件夹名,引导用户补全完整路径
        setPathDraft(path)
        setNativeHint(t('nativePickHint', { name: path }))
      }
    } catch (err) {
      setNativeHint((err as Error).message)
    }
  }

  const handlePermissionSaved = (perm: WorkspacePermission) => {
    onWorkspaceOpened?.(perm.workspacePath, perm.name, perm)
    setPermDialogPath(null)
    onOpenChange(false)
  }

  const canOpen = !!openTarget && !openMutation.isPending
  const selectedName = selectedEntry?.name ?? (currentPath ? basenameOf(currentPath) : '')

  // 错误信息(本机通道的拒因优先;桌面端未授权 root 时不再展示服务端白名单红字)
  const errorMessage =
    localError ??
    (isTauri() && !localRoot
      ? null
      : browseError
        ? (browseError as Error).message
        : openMutation.isError
          ? (openMutation.error as Error).message
          : null)
  const showLocalHint = isTauri() && !localRoot && !localError

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl gap-0 p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
          {/* Header */}
          <DialogHeader className="px-5 pb-4 pt-5">
            <DialogTitle className="flex items-center gap-2 text-base">
              <FolderOpen className="h-4 w-4 text-amber-500" />
              <span>{t('title')}</span>
            </DialogTitle>
            <DialogDescription className="font-[weight:inherit] text-label">
              {t('description')}
            </DialogDescription>
          </DialogHeader>

          {/* Body */}
          <div className="space-y-2.5 px-5 pb-4">
            {/* 位置栏 */}
            <PathNav
              currentPath={currentPath}
              onNavigate={(p) => void navigateWithAuth(p)}
              onRefresh={() => void refetchBrowse()}
              isRefreshing={fetching && !browsing}
              t={t}
              pendingDraft={pathDraft ?? undefined}
              onDraftCommit={() => setPathDraft(null)}
            />

            {/* 工具栏:筛选 + 父级 + 系统选择器 */}
            <div className="flex items-center gap-1.5">
              <SearchInput
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={t('filterPlaceholder')}
                autoComplete="off"
                spellCheck={false}
                clearable
                clearAriaLabel={t('clearFilter')}
                wrapperClassName="flex-1 min-w-0"
              />

              {/* 父级(常驻,根时禁用) */}
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={goParent}
                        disabled={!canGoParent || openMutation.isPending}
                        aria-label={t('parent')}
                        className="shrink-0"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{t('parent')}</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* 系统选择器:任一原生选择器能力可用即显示
                  - Tauri:用 @tauri-apps/plugin-dialog 拿完整路径(自动打开)
                  - 浏览器:用 showDirectoryPicker 拿 folder name(引导输入完整路径)
                  注:浏览器/Chromium 系有 showDirectoryPicker,Tauri 桌面端不会 polyfill,
                  所以按钮可用条件 = isTauri() || showDirectoryPicker */}
              {(isTauri() || capability.showDirectoryPicker) && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => void handleNativePick()}
                          disabled={openMutation.isPending}
                          aria-label={t('nativePick')}
                          className="shrink-0"
                        >
                          <HardDrive className="h-3.5 w-3.5" />
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{t('nativePick')}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>

            {/* 列表 */}
            <div className="overflow-hidden rounded-lg border border-stroke-default bg-card">
              <ul
                ref={listRef}
                tabIndex={0}
                role="listbox"
                aria-label={t('title')}
                onKeyDown={handleListKeyDown}
                className="max-h-72 space-y-0.5 overflow-y-auto p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30"
              >
                {browsing ? (
                  <li>
                    <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-12 text-body text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('loading')}
                    </div>
                  </li>
                ) : filteredDirs.length === 0 ? (
                  <li>
                    <div className="font-[weight:inherit] flex flex-col items-center justify-center gap-2 px-3 py-8 text-center text-body text-muted-foreground">
                      <Folder className="h-8 w-8 opacity-30" />
                      <span>{filter ? t('noMatch') : t('noDirectories')}</span>
                      {filter && (
                        <button
                          type="button"
                          onClick={() => setFilter('')}
                          className="font-[weight:inherit] text-label text-amber-700 transition-colors hover:underline dark:text-amber-400"
                        >
                          {t('clearFilter')}
                        </button>
                      )}
                      {/* 桌面端未授权:列表本来就无处可列 ⇒ 给一个明确的主入口 */}
                      {isTauri() && !localRoot && !filter && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handlePickRoot()}
                          disabled={openMutation.isPending}
                          className="mt-1 gap-1.5"
                        >
                          <HardDrive className="h-3.5 w-3.5" />
                          <span>选择本机文件夹（本机执行）</span>
                        </Button>
                      )}
                    </div>
                  </li>
                ) : (
                  filteredDirs.map((entry) => (
                    <EntryRow
                      key={entry.path}
                      entry={entry}
                      isSelected={selectedPath === entry.path}
                      onSelect={selectEntry}
                      onOpen={enterDirectory}
                    />
                  ))
                )}
              </ul>
            </div>

            {/* 错误条 */}
            {errorMessage && (
              <div className="font-[weight:inherit] flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="flex-1 min-w-0">{errorMessage}</span>
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => {
                    if (localError) {
                      setLocalError(null)
                      return
                    }
                    if (browseError) void refetchBrowse()
                    else openMutation.reset()
                  }}
                  className="h-auto inline-flex h-5 shrink-0 items-center gap-1 rounded-md border border-stroke-danger/30 bg-background px-1.5 text-size-badge font-medium text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  {t('retry')}
                </Button>
              </div>
            )}

            {showLocalHint && (
              <div className="font-[weight:inherit] flex items-start gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-label text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="flex-1 min-w-0">
                  桌面端本机执行：点右侧硬盘图标选择你电脑上的文件夹，选中即在**本机**授权，
                  列目录与读写都不经过服务器白名单。
                </span>
              </div>
            )}

            {nativeHint && !errorMessage && (
              <div className="font-[weight:inherit] flex items-start gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-label text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="flex-1 min-w-0">{nativeHint}</span>
                <TapTarget
                  type="button"
                  onClick={() => setNativeHint(null)}
                  className="inline-flex h-5 shrink-0 items-center justify-center rounded-md text-amber-700/70 transition-colors hover:bg-amber-500/15 hover:text-amber-700 dark:text-amber-400"
                  aria-label={t('cancel')}
                >
                  <X className="h-3 w-3" />
                </TapTarget>
              </div>
            )}
          </div>

          {/* Footer(背景对比,无 border) */}
          <div className="bg-muted/30 px-5 py-3">
            <div className="flex items-center gap-3">
              {/* 选中信息 */}
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Folder
                  className={cn(
                    'h-4 w-4 shrink-0',
                    selectedName ? 'text-amber-500' : 'text-muted-foreground/40',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      'truncate text-body font-medium',
                      selectedName ? 'text-foreground' : 'text-muted-foreground/60',
                    )}
                  >
                    {selectedName || t('noTarget')}
                  </div>
                  {openTarget && (
                    <TruncatedText
                      value={openTarget}
                      className="font-mono text-size-caption text-muted-foreground"
                    />
                  )}
                </div>
              </div>

              {/* 计数 */}
              <div className="shrink-0 text-size-caption text-muted-foreground/70">
                {filter
                  ? t('itemCountFiltered', {
                      filtered: filteredDirs.length,
                      total: sortedDirs.length,
                    })
                  : sortedDirs.length > 0
                    ? t('itemCount', { count: sortedDirs.length })
                    : null}
              </div>

              {/* 按钮 */}
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={openMutation.isPending}
                  className="font-[weight:inherit] px-4 text-body"
                >
                  {t('cancel')}
                </Button>
                <Button
                  size="sm"
                  type="button"
                  onClick={openSelected}
                  disabled={!canOpen}
                  className="font-[weight:inherit] min-w-[7rem] px-4 text-body"
                >
                  {openMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span className="truncate">
                    {openMutation.isPending
                      ? t('opening')
                      : selectedName
                        ? t('openSelected', { name: selectedName })
                        : t('openAction')}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {permDialogPath && (
        <WorkspacePermissionDialog
          open={true}
          onOpenChange={(next) => {
            if (!next) setPermDialogPath(null)
          }}
          workspacePath={permDialogPath.path}
          workspaceName={permDialogPath.name}
          techStack={permDialogPath.techStack}
          onSaved={handlePermissionSaved}
        />
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
