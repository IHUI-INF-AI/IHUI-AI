// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CornerDownLeft, Folder, HardDrive, Keyboard, RefreshCw, X } from 'lucide-react'
import {
  Input,
  Button,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  TapTarget,
} from '@ihui/ui-react'
import { type BrowseEntry, type WorkspacePermission } from '@ihui/api-client/endpoints/workspace'
import { cn } from '@/lib/utils'
import { isTauri, pickDirectory as pickTauriDirectory } from '@/lib/tauri-bridge'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const PATH_NAV_INPUT_OVERLAY_ID = 'local-folder-picker-path-input'

export interface LocalFolderPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onWorkspaceOpened?: (path: string, name: string, perm: WorkspacePermission | null) => void
}

// =============================================================================
// 浏览器能力检测 & 原生选择器
// =============================================================================

/** 浏览器能力检测:识别 Tauri 桌面端(可拿真实绝对路径) + showDirectoryPicker(浏览器降级) */
export function detectPickerCapability(): {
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

export async function pickDirectoryNative(): Promise<NativePickResult | null> {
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

export function normalizeSep(p: string): string {
  return isWindowsPath(p) ? p.replace(/\//g, '\\') : p
}

export function parentPath(path: string): string {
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

export function basenameOf(p: string): string {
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
export function PathNav({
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
      <div className="flex items-center gap-1.5 ui-card rounded-lg border border-line-container bg-card px-2 py-1.5 ring-1 ring-line-focus">
        <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
        <Input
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
          className="font-[weight:inherit] h-6 w-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 font-mono text-label text-foreground shadow-none outline-none placeholder:text-muted-foreground/60"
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
    <div className="flex items-center gap-1.5 rounded-md bg-muted/30 px-2 py-1.5">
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
                      <Button size="auto"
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

export function EntryRow({ entry, isSelected, onSelect, onOpen }: EntryRowProps) {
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
