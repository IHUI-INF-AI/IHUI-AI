// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
// 2026-11-16 立:浮层与视口边缘的统一安全间距(单一源)
import { FLOATING_VIEWPORT_PADDING_PX } from '@ihui/shared/ui/floating-layer-spec'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Check, ChevronDown, Folder, FolderPlus, X } from 'lucide-react'
import {
  browseDirectory,
  getRecentWorkspaces,
  type RecentWorkspace,
  type WorkspacePermission,
} from '@ihui/api-client/endpoints/workspace'

import { cn } from '@/lib/utils'
import { Loading, Button } from '@ihui/ui-react'
import { useAiPanelStore } from '@/stores/ai-panel'
import { toast } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { isTauri, workspaceAuthorizeRoot, workspacePickRoot } from '@/lib/tauri-bridge'
import { createTauriWorkspaceHandle } from '@/lib/tauri-workspace-handle'
import {
  clearBrowserWorkspaceHandle,
  getBrowserWorkspaceHandle,
  getBrowserWorkspacePermission,
  hydrateBrowserWorkspaceHandles,
  isBrowserHandleWorkspaceKey,
  requestBrowserWorkspacePermission,
  resolveBrowserWorkspaceKeyForHandle,
  saveBrowserWorkspaceHandle,
} from '@/lib/workspace-context-loader'
import { getGlobalEngineMode, resolveEffectiveEngineLeg } from '@ihui/shared/stores'
import { isRemoteWindow } from '@/lib/api-base-url'
import {
  invalidateBrowserWorkspaceContext,
  loadBrowserWorkspaceContextByName,
} from '@/hooks/use-chat/workspace'
import { LocalFolderPicker } from '@/components/workspace/local-folder-picker'
import {
  basenameOf,
  detectPickerCapability,
  pickDirectoryNative,
} from '@/components/workspace/local-folder-picker-parts'

/**
 * 浏览器端 handle 丢失警告(2026-09-04 立,每次页面加载最多提示一次)。
 * FileSystemDirectoryHandle 是会话级存储:刷新页面后 handle 丢失但 activeWorkspace
 * 仍从 localStorage 恢复 → AI 读不到工作区文件内容(此前静默失败,用户无感知)。
 */
let handleLossWarned = false
let browserPermissionWarned = false
let remoteShellCloudWarned = false

/**
 * 最近使用的目录(2027-01-02 对标 Qoder「最近使用的目录」/ Trae「打开最近的项目」):
 * 桌面端本机模式与浏览器句柄模式绑定工作区都不经过服务端 `/fs/open`,服务端
 * `/fs/recent` 永远收不到它们 —— 所以在本地再记一份,最多 8 条,按路径去重。
 */
const LOCAL_RECENT_KEY = 'ihui-workspace-recent-v1'
const LOCAL_RECENT_MAX = 8

interface LocalRecentWorkspace {
  path: string
  name: string
  lastOpened: number
}

function readLocalRecents(): LocalRecentWorkspace[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(LOCAL_RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (it): it is LocalRecentWorkspace =>
        !!it &&
        typeof it === 'object' &&
        typeof (it as LocalRecentWorkspace).path === 'string' &&
        typeof (it as LocalRecentWorkspace).name === 'string',
    )
  } catch {
    return []
  }
}

function writeLocalRecents(list: LocalRecentWorkspace[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCAL_RECENT_KEY, JSON.stringify(list.slice(0, LOCAL_RECENT_MAX)))
  } catch {
    // 存不进(隐私模式/配额满)不影响当次绑定
  }
}

/** AI 面板顶部"项目文件夹选择器"(2027-01-02 对标 Qoder / Trae 重做)
 *
 * - trigger 是带文字的按钮(不再是只有图标):
 *   - 未绑定:FolderPlus + 「选择项目文件夹」
 *   - 已绑定:Folder + 「项目文件夹」
 * - 下拉菜单:
 *   - 「最近使用的目录」(本地记录 + 服务端最近 + 浏览器句柄名,按最近使用合并去重)
 *   - 「选择项目文件夹」→ 直接唤系统目录选择器,选中即绑定(桌面 Tauri 走宿主原生选择器;
 *     浏览器走 showDirectoryPicker;都没有或失败才回退 LocalFolderPicker 兜底对话框)
 *   - 「清空当前工作目录」(仅已绑定时显示)
 * - 状态通过 useAiPanelStore.activeWorkspace 管理,持久化到 localStorage
 */
export function WorkspaceSelector() {
  const t = useTranslations('aiChat')
  const tw = useTranslations('workspace')

  /** 浏览器句柄型工作区:句柄已持久化但需要用户手势重新授权时的提示(每次页面加载最多一次) */
  const warnBrowserPermissionOnce = React.useCallback(
    (name: string) => {
      if (isTauri() || browserPermissionWarned) return
      browserPermissionWarned = true
      toast.warning(tw('workspacePermissionTitle'), {
        description: tw('workspacePermissionDescription', { name }),
        duration: 8000,
      })
    },
    [tw],
  )

  const warnHandleLossOnce = React.useCallback(
    (name: string) => {
      if (isTauri() || handleLossWarned) return
      // handle 仍存在(同一会话内重新授权过)则不提示
      if (getBrowserWorkspaceHandle(name)) return
      handleLossWarned = true
      toast.warning(tw('workspaceHandleLostTitle'), {
        description: tw('workspaceHandleLostDescription', { name }),
        duration: 8000,
      })
    },
    [tw],
  )

  /**
   * 点击工作区按钮时在用户手势内恢复目录授权。
   * 刷新后 queryPermission 常为 'prompt',而 requestPermission 只在手势窗口内可用;
   * 触发器点击/菜单选择正是这个窗口,因此不要求用户重新走一遍选目录。
   */
  const ensureHandlePermission = React.useCallback(
    (name: string) => {
      if (isTauri() || !isBrowserHandleWorkspaceKey(name)) return
      void (async () => {
        const perm = await requestBrowserWorkspacePermission(name)
        if (perm === 'granted') {
          browserPermissionWarned = false
          return
        }
        warnBrowserPermissionOnce(name)
      })()
    },
    [warnBrowserPermissionOnce],
  )

  /** 桌面薄壳加载线上站点 + 云端引擎:本地文件工具必然不可用,绑定后明确提示一次 */
  const warnRemoteShellCloudOnce = React.useCallback(() => {
    if (remoteShellCloudWarned || !isTauri() || !isRemoteWindow()) return
    const leg = resolveEffectiveEngineLeg(getGlobalEngineMode(), {
      isTauri: true,
      isRemoteWindow: true,
    })
    if (leg !== 'cloud') return
    remoteShellCloudWarned = true
    toast.warning(tw('workspaceRemoteTitle'), {
      description: tw('workspaceRemoteDescription'),
      duration: 10000,
    })
  }, [tw])

  const activeWorkspace = useAiPanelStore((s) => s.activeWorkspace)
  const setActiveWorkspace = useAiPanelStore((s) => s.setActiveWorkspace)
  const setPendingPermissionSetup = useAiPanelStore((s) => s.setPendingPermissionSetup)

  const [pickerOpen, setPickerOpen] = React.useState(false)
  const [menuOpen, setMenuOpen] = React.useState(false)
  // 浏览器端持久化(IndexedDB)的工作区名:刷新后仍可列出并一键切回(2026-11-16)
  const [persistedNames, setPersistedNames] = React.useState<string[]>([])
  // 本机最近使用的目录(2027-01-02):localStorage 里读回,绑定/切换时写回
  const [localRecents, setLocalRecents] = React.useState<LocalRecentWorkspace[]>([])

  React.useEffect(() => {
    setLocalRecents(readLocalRecents())
  }, [])

  /** 兜底对话框打开(延后到下一事件循环:Radix DropdownMenu 关闭时 portal 卸载是异步的,
   *  同步 setPickerOpen(true) 会导致 Dialog 与 Menu 卸载冲突、Dialog 渲染为 display:none) */
  const openFallbackPicker = React.useCallback(() => {
    window.setTimeout(() => setPickerOpen(true), 0)
  }, [])

  /** 记一条最近使用的目录(去重置顶,最多 LOCAL_RECENT_MAX 条) */
  const rememberRecent = React.useCallback((path: string, name: string) => {
    if (!path) return
    setLocalRecents((prev) => {
      const next = [
        { path, name: name || basenameOf(path), lastOpened: Date.now() },
        ...prev.filter((it) => it.path !== path),
      ].slice(0, LOCAL_RECENT_MAX)
      writeLocalRecents(next)
      return next
    })
  }, [])

  /** 解绑当前工作区:清 store + 清浏览器 handle + 清 context 缓存(2026-08-29) */
  const unbindActiveWorkspace = React.useCallback(() => {
    const name = useAiPanelStore.getState().activeWorkspace?.name
    if (name) {
      clearBrowserWorkspaceHandle(name)
      invalidateBrowserWorkspaceContext(name)
      setPersistedNames((prev) => prev.filter((n) => n !== name))
    }
    // 同步清掉暂存模式,避免下次绑定误套用解绑前的暂存值(2026-08-31)
    useAiPanelStore.getState().setPendingPermissionMode(null)
    setActiveWorkspace(null)
  }, [setActiveWorkspace])

  // 持久化的 activeWorkspace 在挂载时校验路径是否仍存在(跨机器/移动硬盘等场景)。
  // 不存在则自动解绑,避免后续 AI 调用 fs 工具时因路径无效报错。
  React.useEffect(() => {
    // dev 自验模式(2026-07-25):自动化测试通过 window.__IHUI_SKIP_WS_VALIDATE__=true 跳过路径校验
    // - 自验脚本注入 mock 工作区(macOS/Linux 风格的虚构路径),避免被自动解绑
    // - 仅 dev 模式生效(production 不挂 window flag,逻辑不变)
    if (
      process.env.NODE_ENV !== 'production' &&
      typeof window !== 'undefined' &&
      (window as unknown as { __IHUI_SKIP_WS_VALIDATE__?: boolean }).__IHUI_SKIP_WS_VALIDATE__
    ) {
      return
    }
    const ws = useAiPanelStore.getState().activeWorkspace
    if (!ws?.path) return
    // 2026-11-16:浏览器句柄型工作区的 path 只是文件夹名,服务端不可见,
    // 不能拿它调 /fs/browse 做存在性校验(否则每次刷新都会被自动解绑)。
    if (!isTauri() && isBrowserHandleWorkspaceKey(ws.path)) return
    let cancelled = false
    void (async () => {
      try {
        const res = await browseDirectory(ws.path)
        if (cancelled) return
        if (!res.success) {
          // 路径不存在或无权限 → 自动解绑
          unbindActiveWorkspace()
        }
      } catch {
        // 网络错误不解绑(避免离线时误清空用户选择)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [unbindActiveWorkspace])

  // 2026-11-16:刷新后把 IndexedDB 里的浏览器目录句柄回填内存,并检查当前工作区授权。
  // 之前句柄只存模块级 Map,刷新必丢 → AI 读不到文件且用户无感知。
  React.useEffect(() => {
    if (isTauri()) return
    let cancelled = false
    void (async () => {
      const names = await hydrateBrowserWorkspaceHandles()
      if (cancelled) return
      setPersistedNames(names)
      const ws = useAiPanelStore.getState().activeWorkspace
      if (!ws || !isBrowserHandleWorkspaceKey(ws.path)) return
      const perm = await getBrowserWorkspacePermission(ws.name)
      if (cancelled || perm === 'granted') return
      warnBrowserPermissionOnce(ws.name)
    })()
    return () => {
      cancelled = true
    }
  }, [warnBrowserPermissionOnce])

  // 拉取最近打开的工作区列表(menuOpen 时启用,避免面板打开就请求)
  const { data: recentData, isLoading: recentLoading } = useQuery({
    queryKey: ['workspace', 'recent'],
    queryFn: async () => {
      const res = await getRecentWorkspaces()
      if (!res.success) throw new Error(res.error)
      return res.data.workspaces
    },
    enabled: menuOpen,
    staleTime: 10_000,
  })

  // 三路合并去重(2027-01-02 对标 Qoder「最近使用的目录」):
  // ① 本机最近使用的目录(桌面端本机模式不经过服务端 /fs/open,服务端表收不到)
  // ② 服务端 /fs/recent(网页端/服务端工作区)
  // ③ 浏览器 IndexedDB 句柄名(showDirectoryPicker 只给文件夹名,服务端也没有)
  const recentList: RecentWorkspace[] = React.useMemo(() => {
    const merged: RecentWorkspace[] = []
    const seen = new Set<string>()
    const push = (w: RecentWorkspace) => {
      if (!w.path || seen.has(w.path)) return
      seen.add(w.path)
      merged.push(w)
    }
    localRecents.forEach((w) => push({ path: w.path, name: w.name, lastOpened: w.lastOpened }))
    ;(recentData ?? []).forEach((w) => push(w))
    if (!isTauri()) {
      persistedNames.forEach((name) => push({ path: name, name, lastOpened: 0 }))
    }
    return merged
  }, [localRecents, recentData, persistedNames])
  const hasActive = !!activeWorkspace

  /** 绑定一条工作区(自建选择器兜底、浏览器句柄、桌面本机 root 三条路都汇到这里) */
  const handlePickerOpened = React.useCallback(
    (path: string, name: string, perm: WorkspacePermission | null) => {
      // 读取未绑定工作区时暂存的权限模式(2026-08-31 改:store 响应式,替代 sessionStorage)
      const pendingMode = useAiPanelStore.getState().pendingPermissionMode ?? undefined
      // 浏览器句柄型工作区:服务端不持有该路径,无法落 workspace_permissions
      // ⇒ 权限档只记在本地(默认 accept-edits,与权限弹窗默认档一致)。
      const handleOnly = !isTauri() && isBrowserHandleWorkspaceKey(path)
      if (handleOnly) {
        // 立即进入最近工作区列表(刷新后由 IndexedDB 句柄回填继续列出)
        setPersistedNames((prev) => (prev.includes(name) ? prev : [...prev, name]))
      }
      rememberRecent(path, name)
      setActiveWorkspace({
        path,
        name,
        mode: pendingMode ?? perm?.mode ?? (handleOnly ? 'accept-edits' : undefined),
        techStack: perm?.techStack
          ? perm.techStack
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      })
      if (pendingMode) {
        // 已应用暂存模式,清掉避免下次绑定时重复应用
        useAiPanelStore.getState().setPendingPermissionMode(null)
      }
      // 桌面薄壳加载线上站点 + 云端引擎:本地文件工具必然不可用,绑定后明确提示一次
      if (!handleOnly) warnRemoteShellCloudOnce()
      // 2026-07-25 深度遵循统一工程规范
      // 立即弹权限确认 Dialog,让用户主动选择是否完全访问(避免 AI 静默拿到完全访问权限)。
      if (!handleOnly && !perm && !pendingMode) {
        setPendingPermissionSetup({ path, name })
      } else {
        setPendingPermissionSetup(null)
      }
    },
    [rememberRecent, setActiveWorkspace, setPendingPermissionSetup, warnRemoteShellCloudOnce],
  )

  /** 把本机 root 装成工作区(2027-01-02):建本机句柄 + 预热上下文 + 记最近目录。
   *  新选目录走 handlePickerOpened(同自建选择器那条绑定/权限确认流程);
   *  切换最近目录只换绑定,不重复弹权限确认。 */
  const adoptTauriRoot = React.useCallback(
    (root: string, opts?: { withPermissionSetup?: boolean }) => {
      const key = basenameOf(root)
      const handle = createTauriWorkspaceHandle(root, key)
      saveBrowserWorkspaceHandle(key, handle as unknown as FileSystemDirectoryHandle)
      void loadBrowserWorkspaceContextByName(key)
      if (opts?.withPermissionSetup) {
        handlePickerOpened(root, key, null)
      } else {
        rememberRecent(root, key)
        setActiveWorkspace({ path: root, name: key })
      }
    },
    [handlePickerOpened, rememberRecent, setActiveWorkspace],
  )

  /** 「选择项目文件夹」主入口(对标 Qoder「添加文件夹」/ Trae「打开文件夹」):
   *  一步唤系统目录选择器,选中即绑定;没有原生能力或原生失败才回退自建选择器对话框。 */
  const handleAddFolder = React.useCallback(async () => {
    setMenuOpen(false)
    if (isTauri()) {
      try {
        const res = await workspacePickRoot()
        if (res.state === 'ok' && res.root) {
          adoptTauriRoot(res.root, { withPermissionSetup: true })
          return
        }
        // 用户主动取消 / 等待超时不算错误,也不弹兜底对话框
        if (res.kind === 'suspicious_input') return
      } catch {
        // 宿主通道异常 → 落到下面的兜底对话框
      }
      openFallbackPicker()
      return
    }
    if (!detectPickerCapability().showDirectoryPicker) {
      openFallbackPicker()
      return
    }
    try {
      const picked = await pickDirectoryNative()
      if (!picked) return
      if (picked.handle) {
        const key = await resolveBrowserWorkspaceKeyForHandle(picked.handle)
        saveBrowserWorkspaceHandle(key, picked.handle)
        void loadBrowserWorkspaceContextByName(key)
        handlePickerOpened(key, key, null)
        return
      }
      openFallbackPicker()
    } catch {
      openFallbackPicker()
    }
  }, [adoptTauriRoot, handlePickerOpened, openFallbackPicker])

  const handleSelect = (ws: RecentWorkspace) => {
    setMenuOpen(false)
    rememberRecent(ws.path, ws.name)
    if (isTauri()) {
      // 桌面端宿主同一时刻只授权一个 root:先用本机凭证切过去,被拒再唤系统选择器重选
      void (async () => {
        try {
          const auth = await workspaceAuthorizeRoot(ws.path)
          if (auth.state === 'ok' && auth.root) {
            adoptTauriRoot(auth.root)
            return
          }
        } catch {
          // 落到下面的系统选择器重选
        }
        openFallbackPicker()
      })()
      return
    }
    setActiveWorkspace({ path: ws.path, name: ws.name })
    if (isBrowserHandleWorkspaceKey(ws.path)) {
      // 句柄型工作区:菜单项点击本身是用户手势,直接尝试恢复授权(不必重选目录)
      ensureHandlePermission(ws.name)
    } else {
      // 最近列表切换拿不到 FileSystemDirectoryHandle(需用户手势重新授权):
      // 非 Tauri 且无 handle 时提示,否则 AI 读不到文件内容(2026-09-04)
      warnHandleLossOnce(ws.name)
    }
  }

  const triggerLabel = hasActive ? t('projectFolder') : t('addWorkspace')

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        {/* 2027-01-02 对标 Qoder / Trae:入口从「无文字图标钮」改为带文字的 ghost 按钮
            (与底栏模型选择器同一套 Button variant="ghost" size="sm" 形态):
            未绑定 FolderPlus +「选择项目文件夹」,已绑定 Folder +「项目文件夹」+ 下箭头 */}
        {/* 2026-12-30:悬停提示走全站统一 Tooltip 气泡(此前没有统一气泡,靠全局自动提示层兜底) */}
        <Tooltip content={triggerLabel}>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              padX="2"
              variant="ghost"
              aria-label={triggerLabel}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={cn(
                'inline-flex min-w-0 shrink-0 items-center gap-1 rounded-md text-label font-medium',
                'data-[state=open]:bg-accent data-[state=open]:text-accent-foreground',
              )}
              onClick={() => {
                // 点击触发器 = 用户手势:顺手恢复句柄授权,避免刷新后必须重选目录
                const ws = useAiPanelStore.getState().activeWorkspace
                if (ws) ensureHandlePermission(ws.path)
              }}
            >
              {hasActive ? (
                <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              ) : (
                <FolderPlus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="max-w-28 truncate">
                {hasActive ? t('projectFolder') : t('addWorkspace')}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent
          align="center"
          sideOffset={6}
          // 2026-11-16 立:与视口边缘留统一安全间距,避免菜单贴屏幕边缘
          collisionPadding={FLOATING_VIEWPORT_PADDING_PX}
          className="z-popover min-w-[16rem] max-w-[20rem] overflow-hidden rounded-lg border border-line-container bg-card p-1 text-card-foreground shadow-elevation-md"
        >
          <DropdownMenuLabel className="px-2 py-1.5 text-label font-semibold uppercase tracking-wide text-muted-foreground">
            {tw('recentWorkspaces')}
          </DropdownMenuLabel>

          {/* 最近工作区列表 */}
          <div className="max-h-72 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30">
            {recentLoading && recentList.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-2 py-4 text-label text-muted-foreground">
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                {tw('loading')}
              </div>
            ) : recentList.length === 0 ? (
              <div className="px-2 py-4 text-center text-label text-muted-foreground">
                {t('noRecentWorkspaces')}
              </div>
            ) : (
              recentList.map((ws) => {
                const isActive = activeWorkspace?.path === ws.path
                return (
                  <DropdownMenuItem
                    key={ws.path}
                    onSelect={() => handleSelect(ws)}
                    className={cn(
                      'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                      'focus:bg-accent focus:text-accent-foreground',
                    )}
                  >
                    <Check
                      className={cn('h-3.5 w-3.5 shrink-0', isActive ? 'opacity-100' : 'opacity-0')}
                    />
                    <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{ws.name}</span>
                      <span className="truncate font-mono text-size-badge text-muted-foreground">
                        {ws.path}
                      </span>
                    </div>
                  </DropdownMenuItem>
                )
              })
            )}
          </div>

          <div className="mt-1 flex flex-col gap-0.5">
            {/* 选择项目文件夹:一步唤系统目录选择器,选中即绑定(对标 Qoder「添加文件夹」/ Trae「打开文件夹」) */}
            <DropdownMenuItem
              onSelect={() => {
                void handleAddFolder()
              }}
              className={cn(
                'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                'focus:bg-accent focus:text-accent-foreground',
              )}
            >
              <FolderPlus className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="font-medium">{t('addWorkspace')}</span>
            </DropdownMenuItem>

            {/* 清空当前工作目录(仅已绑定时显示) */}
            {hasActive && (
              <DropdownMenuItem
                onSelect={() => {
                  unbindActiveWorkspace()
                  setMenuOpen(false)
                }}
                className={cn(
                  'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                  'text-destructive focus:bg-destructive/10 focus:text-destructive',
                )}
              >
                <X className="h-3.5 w-3.5 shrink-0" />
                <span className="font-medium">{t('clearWorkspace')}</span>
              </DropdownMenuItem>
            )}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <LocalFolderPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onWorkspaceOpened={handlePickerOpened}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
