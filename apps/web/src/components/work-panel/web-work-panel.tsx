// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useShallow } from 'zustand/react/shallow'
import {
  WorkPanel,
  WebViewFrame,
  TapTarget,
  Button,
  Input,
  InputShell,
  WorkspacePopperBoundaryScope,
} from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import type { WorkPanelLabels, WorkPanelTabItem } from '@ihui/ui-react'
import { useLocale, useTranslations } from 'next-intl'
import {
  PictureInPicture2,
  Plus,
  X,
  Download,
  Printer,
  ShieldCheck,
  FolderOpen,
  FileText,
  Pause,
  Play,
  Activity,
  Settings,
  BookOpen,
  Camera,
  FileImage,
  ImagePlus,
  MessageSquareText,
  Save,
  KeyRound,
  Upload,
  Volume2,
  VolumeX,
  Pin,
  PinOff,
  Copy,
  RotateCcw,
  RotateCw,
  Code2,
  Globe,
  Languages,
  Smartphone,
  Monitor,
  Search,
  QrCode,
  RefreshCw,
  Link2,
  ImageIcon,
  TextSelect,
  Layers,
  History,
  Puzzle,
} from 'lucide-react'
import {
  Maximize2,
  Minimize2,
  ExternalLink,
  ChevronUp,
  ChevronDown,
} from '@/components/icons/lucide-safe'
import { toast } from '@/components/common/Toaster'
import {
  collectDockOccluders,
  dockLayoutSignature,
  measureDockHostGeometry,
  type DockRect,
} from '@/lib/dock-browser-layout'
import {
  useWorkPanelStore,
  normalizeUrl,
  SEARCH_ENGINE_OPTIONS,
  searchEngineUrl,
} from '@/stores/work-panel'
import { useAiPanelStore } from '@/stores/ai-panel'
import { readStoredSidebarCollapsed, requestSidebarCollapsed } from '@/lib/sidebar-preference'
import { useMounted } from '@/hooks/use-mounted'
import { Empty } from '@/components/common/Empty'
import { useWebViewFrameLabels } from '@/hooks/use-web-view-frame-labels'
import {
  onEmbeddedBrowserElementPicked,
  openExternalUrl,
  closeDockedBrowser,
  destroyDockedBrowser,
  openDockedBrowser,
  setDockedBrowserBounds,
  dockedBrowserBack,
  dockedBrowserCloseTab,
  dockedBrowserDevtools,
  dockedBrowserFind,
  dockedBrowserForward,
  dockedBrowserZoom,
  dockedBrowserHome,
  dockedBrowserNavigate,
  dockedBrowserNewTab,
  getDockedBrowserState,
  getDockedBrowserContainers,
  dockedBrowserContainerSelect,
  dockedBrowserDuplicateTab,
  dockedBrowserReopenClosedTab,
  dockedBrowserPick,
  dockedBrowserReload,
  dockedBrowserHardReload,
  dockedBrowserRepair,
  dockedBrowserStop,
  dockedBrowserSwitchTab,
  getDockedBrowserTabs,
  getDockedBrowserUrl,
  getDockedBrowserBookmarks,
  addDockedBrowserBookmark,
  updateDockedBrowserBookmark,
  deleteDockedBrowserBookmark,
  deleteDockedBrowserHistory,
  clearDockedBrowserBookmarksHistory,
  importDockedBrowserSystemBookmarks,
  importDockedBrowserHtmlBookmarks,
  exportDockedBrowserHtmlBookmarks,
  onDockedBrowserPoppedOut,
  onDockedBrowserTabs,
  getDockedBrowserDownloads,
  clearDockedBrowserDownloads,
  controlDockedBrowserDownload,
  saveDockedBrowserDownloadAs,
  onDockedBrowserDownloads,
  onDockedBrowserContextMenu,
  onDockedBrowserPermission,
  onDockedBrowserPermissionRequest,
  decideDockedBrowserPermission,
  openDockedBrowserDownload,
  revealDockedBrowserDownload,
  dockedBrowserPrint,
  getDockedBrowserPermissions,
  setDockedBrowserPermission,
  clearDockedBrowserPermissions,
  clearDockedBrowserSiteData,
  clearDockedBrowserAutofill,
  getDockedBrowserExtensions,
  openDockedBrowserExtensionPage,
  dockedBrowserReorderTabs,
  setDockedBrowserPageVisible,
  getBrowserSettings,
  setBrowserSettings,
  DEFAULT_BROWSER_SETTINGS,
  saveDockedBrowserBase64,
  getDockedBrowserPageSource,
  getDockedBrowserPageContext,
  captureDockedBrowserScreenshot,
  captureDockedBrowserFullScreenshot,
  dockedBrowserSelectAll,
  saveDockedBrowserPage,
  saveDockedBrowserMarkdown,
  saveDockedBrowserSession,
  importDockedBrowserSession,
  dockedBrowserReaderMode,
  getDockedBrowserSiteMode,
  setDockedBrowserSiteMode,
  dockedBrowserTranslatePage,
  dockedBrowserTabAction,
  pickFile,
  pickSavePath,
  pickDirectory,
  isTauri,
} from '@/lib/tauri-bridge'
import type {
  DockedBrowserTab,
  DockedBrowserContainer,
  DockedBrowserContainersState,
  DockDownload,
  DockExtensionInfo,
  DockContextMenuRequest,
  DockedBrowserPermissions,
  DockPermissionRequest,
  DockBrowserData,
  BrowserSettings,
} from '@/lib/tauri-bridge'
import { DockPermissionPrompt, DockSourceModal } from './dock-browser-overlays'
import { DockContainersMenu, DockTabSearchMenu } from './dock-browser-menus'
import { DOCK_EXTENSIONS_CHANGED_EVENT } from './dock-extension-events'
import { DockSettingsModal } from './dock-settings-modal'
import { DockAiTimelineModal } from './dock-ai-timeline-modal'
import { DockQrDialog } from './dock-qr-dialog'
import { DockLibraryModal } from './dock-library-modal'
import { DockSyncPanel } from './dock-sync-panel'
import { useDockBrowserSync } from '@/hooks/use-dock-browser-sync'
import { useDockDialogFocus } from './use-dock-dialog-focus'
import { useDockMenuFocus } from './use-dock-menu-focus'
import { captureDockOverlaySnapshot, setDockPageVisibleWithRetry } from './dock-overlay-snapshot'
import { WorkPanelAddressField } from './dock-address-field'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { formatBytes, formatDurationShort as formatDuration } from '@/lib/format'
import {
  buildDockedPageReference,
  buildDockedSelectionReference,
  deliverDockedReferenceToChat,
  deliverDockedScreenshotToChat,
} from './dock-chat-bridge'
import { parseEmbedMessage } from '@/lib/embed-message-trust'
import { computeDockContextMenuPosition } from './dock-page-menu'
import { Tooltip } from '@/components/feedback'
import { useTauriIpcReady } from '@/hooks/use-desktop'

import { CdpBrowserView } from './cdp-browser-view'
import { PipWall } from './pip-wall'
import { AiPipMonitor } from '@/components/browser-pip/ai-pip-monitor'
import { cn } from '@/lib/utils'

/** 停靠浏览器浮层在全局 Esc 层栈里的身份（设置/书签历史/源码/下载/权限/菜单同属一组）。 */
const DOCK_OVERLAY_STACK_ID = 'work-panel-dock-overlay'

/** 两组停靠标签是否等价(字段级逐项比对,避免无意义的状态替换)。 */
function dockTabsEqual(a: DockedBrowserTab[], b: DockedBrowserTab[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]
    const y = b[i]
    // noUncheckedIndexedAccess:长度已比对过,这里只是让类型收窄
    if (!x || !y) return false
    if (
      x.id !== y.id ||
      x.url !== y.url ||
      x.title !== y.title ||
      x.active !== y.active ||
      x.favicon !== y.favicon ||
      x.muted !== y.muted ||
      x.pinned !== y.pinned
    ) {
      return false
    }
  }
  return true
}

/**
 * Web 端工作展示区(2026-08-01 架构改动:从右列独立面板改为嵌入工作区覆盖 children)。
 * - 渲染 @ihui/ui-react 的 WorkPanel 容器 + WebViewFrame(iframe + 降级)
 * - P0:iframe 失败降级到 external(显示"在外部打开"按钮)
 * - P1:接入后端 Playwright 截图 API,screenshot 模式
 * - P3:多 Tab + 收藏夹 + 历史记录
 *
 * 布局(2026-08-01 改动):
 * - 旧:GlobalShell 右列独立 flex item(mt-[50px] mr-2 固定宽度 480px + resize handle)
 * - 新:absolute inset-0 覆盖 GlobalShell work-area 的 children 区域(替换展示,非独立窗口)
 *   用户规则:"不允许额外出来一个窗口,所有内容必须在工作内容展示区内展示"
 */

/**
 * 停靠标签的显示名(2026-12-03):原生层还没上报网页标题时,t.title 为空或干脆等于 url,
 * 直接把 `https://www.baidu.com/` 摆在标签条上又长又糙。退化顺序:
 * 真标题 → 域名(去掉 www.) → 原始 url。
 */
function dockTabLabel(t: { title?: string; url: string }): string {
  const title = t.title?.trim()
  if (title && title !== t.url && !title.startsWith('http')) return title
  try {
    return new URL(t.url).hostname.replace(/^www\./, '') || t.url
  } catch {
    return t.url
  }
}

function DockMenuItem({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Button
      variant="bare"
      size="auto"
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      onClick={onClick}
      className="font-[weight:inherit] flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label text-foreground transition-colors hover:bg-muted focus-visible:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-line-focus disabled:pointer-events-none disabled:opacity-40"
    >
      <span aria-hidden="true" className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Button>
  )
}

import {
  persistDockSessionEntries,
  pickMissingSessionEntries,
  prioritizeActiveSessionEntry,
  readDockSessionEntries,
  restoredTabReady,
} from './dock-session'
import type { DockSessionEntry } from './dock-session'
const PERMISSION_KINDS = [
  'camera',
  'microphone',
  'geolocation',
  'notifications',
  'clipboard',
  'files',
  'other',
] as const
export function WebWorkPanel() {
  const mounted = useMounted()
  const tw = useTranslations('workPanel')
  const locale = useLocale()
  const translateTarget = React.useMemo(() => {
    const l = locale.toLowerCase()
    if (l.startsWith('zh-tw') || l.startsWith('zh-hk')) return 'zh-TW'
    if (l.startsWith('en')) return 'en'
    if (l.startsWith('ja')) return 'ja'
    if (l.startsWith('ko')) return 'ko'
    return 'zh-CN'
  }, [locale])
  const twRef = React.useRef(tw)
  twRef.current = tw
  const tr = React.useCallback(
    (key: string, values?: Record<string, string | number>) =>
      (twRef.current as unknown as (k: string, v?: Record<string, string | number>) => string)(
        key,
        values,
      ),
    [],
  )
  const panelRef = React.useRef<HTMLDivElement>(null)
  // popper 边界跟随工作面板根节点:停靠/悬浮/全屏三态各自的矩形都成为内部提示/菜单的约束边界。
  const [popperBoundary, setPopperBoundary] = React.useState<HTMLElement | null>(null)
  const setPanelNode = React.useCallback((node: HTMLDivElement | null) => {
    panelRef.current = node
    setPopperBoundary(node)
  }, [])
  // 通知原生侧：停靠几何由本组件单源接管（宿主可视矩形 + 遮挡区），页内兜底实测环让位。
  // 标记挂在 WebWorkPanel 生命周期上而不是同步 effect 上，切布局档/切 Tab 重跑 effect 时
  // 不会短暂让位给兜底环造成两套矩形互相拉。
  React.useEffect(() => {
    const owner = window as Window & { __ihuiDockLayoutOwnedByFrontend?: boolean }
    owner.__ihuiDockLayoutOwnedByFrontend = true
    return () => {
      owner.__ihuiDockLayoutOwnedByFrontend = false
    }
  }, [])
  const permissionLabel = React.useCallback((kind: string) => {
    switch (kind) {
      case 'camera':
        return twRef.current('permissionName.camera')
      case 'microphone':
        return twRef.current('permissionName.microphone')
      case 'geolocation':
        return twRef.current('permissionName.geolocation')
      case 'notifications':
        return twRef.current('permissionName.notifications')
      case 'clipboard':
        return twRef.current('permissionName.clipboard')
      case 'files':
        return twRef.current('permissionName.files')
      case 'other':
        return twRef.current('permissionName.other')
      default:
        return kind
    }
  }, [])
  // 桌面端判据(IPC 异步注入 ⇒ 必须用就绪钩子,否则首帧误判成 web 端)
  const desktop = useTauriIpcReady()
  // 不注入 labels 时 @ihui/ui-react 回退 DEFAULT_LABELS(简体)⇒ 英/日/韩界面整条内置浏览器
  // 工具条、地址栏占位符与空态都是中文。20 键全量注入,新增键须同步 5 语言包。
  const workPanelLabels = React.useMemo<WorkPanelLabels>(
    () => ({
      back: tw('back'),
      forward: tw('forward'),
      reload: tw('reload'),
      stop: tw('stop'),
      addressPlaceholder: tw('addressPlaceholder'),
      favorite: tw('favorite'),
      unfavorite: tw('unfavorite'),
      favoritesAndHistory: tw('favoritesAndHistory'),
      openExternal: tw('openExternal'),
      closePanel: tw('closePanel'),
      newTab: tw('newTab'),
      removeFavorite: tw('removeFavorite'),
      tabFavorites: tw('tabFavorites'),
      tabHistory: tw('tabHistory'),
      emptyFavorites: tw('emptyFavorites'),
      emptyHistory: tw('emptyHistory'),
      clearHistory: tw('clearHistory'),
      dragInsertBefore: tw('dragInsertBefore'),
      dragInsertAfter: tw('dragInsertAfter'),
      closeTab: tw('closeTab'),
      home: tw('home'),
      pickElement: tw('pickElement'),
      picking: tw('picking'),
      devtools: tw('devtools'),
      popout: tw('popout'),
      findInPage: tw('findAria'),
      searchLibrary: tw('searchLibrary'),
      manageLibrary: tw('manageLibrary'),
      removeHistory: tw('removeHistory'),
    }),
    [tw],
  )
  // WebViewFrame 同理:不注入 labels 时回退包内中文兜底(20 键 WorkPanel 之外独立命名空间)
  const webViewFrameLabels = useWebViewFrameLabels()
  // 性能修复(2026-07-25):原 25+ 字段全解构 `useWorkPanelStore()` 等价于订阅整个 state,
  // 任何字段(tabs 切换 / addressInput 输入 / recentUrls 追加)变化都会触发 WebWorkPanel 重渲染,
  // 内含 iframe/WebViewFrame 重建开销极大。改用 useShallow 浅比较,只对返回对象做浅层 diff,
  // 大部分字段引用稳定(尤其 actions),可显著降低无关重渲染。
  const {
    open,
    tabs,
    activeTabId,
    favorites,
    recentUrls,
    closePanel,
    navigate,
    back,
    forward,
    reload,
    stop,
    newTab,
    closeTab,
    setActiveTab,
    reorderTabs,
    addFavorite,
    removeFavorite,
    clearHistory,
    onLoaded,
    onFailed,
    onCdpNavigation,
    onEmbedNavigation,
  } = useWorkPanelStore(
    useShallow((s) => ({
      open: s.open,
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      favorites: s.favorites,
      recentUrls: s.recentUrls,
      closePanel: s.closePanel,
      navigate: s.navigate,
      back: s.back,
      forward: s.forward,
      reload: s.reload,
      stop: s.stop,
      newTab: s.newTab,
      closeTab: s.closeTab,
      setActiveTab: s.setActiveTab,
      reorderTabs: s.reorderTabs,
      addFavorite: s.addFavorite,
      removeFavorite: s.removeFavorite,
      clearHistory: s.clearHistory,
      onLoaded: s.onLoaded,
      onFailed: s.onFailed,
      onCdpNavigation: s.onCdpNavigation,
      onEmbedNavigation: s.onEmbedNavigation,
    })),
  )
  // 2026-12-17 对标 Chrome：addressInput/setAddressInput 已从大 selector 摘出，
  // 输入态由 WorkPanelAddressField 独立订阅，敲字不再重渲染整块工作面板。

  /**
   * 桌面 AI 画中画「一键接管」的主窗落点 —— 2026-11-25。
   *
   * 监听器必须挂在 WebWorkPanel 自身,而不是 CdpBrowserView:
   * 用户可能已经把工作面板关掉,此时 CdpBrowserView 已卸载,监听器随之消失,
   * 接管事件就只剩「主窗聚焦」而没有「切回 CDP tab」。这里只依赖 store,
   * 与面板开关状态无关;收到 sessionId 后优先找回原 tab,tab 被关掉则用
   * 同一 Browser Hub 会话重建一个 CDP tab,最后把焦点落到 canvas。
   */
  React.useEffect(() => {
    if (!isTauri()) return
    let disposed = false
    let unlisten: (() => void) | undefined
    type HandoverPayload = {
      sessionId?: string
      session_id?: string
      url?: string
      title?: string
    }
    void import('@tauri-apps/api/event')
      .then(({ listen }) =>
        listen<HandoverPayload>('browser-pip://handover', (event) => {
          if (disposed) return
          const payload = event.payload
          // Rust 结构体已加 camelCase;这里再兜一层 snake_case,旧包/灰度回滚
          // 时不会因为一个字段名把「接管后切回 CDP tab」整条链路丢掉。
          const sid = payload?.sessionId ?? payload?.session_id
          if (!sid) return
          const store = useWorkPanelStore.getState()
          const existing = store.tabs.find((tab) => tab.state.sessionId === sid)
          if (existing) {
            store.openPanel()
            store.setActiveTab(existing.id)
          } else {
            store.openCdpSession(payload?.url || 'about:blank', sid, payload?.title || undefined)
          }
          // 等新 tab 的 CdpBrowserView 挂载/切换完成后再聚焦画布;
          // 120ms 是观察到的动态分包 + 首帧渲染上界,不改变任何业务状态。
          window.setTimeout(() => {
            document.querySelector<HTMLCanvasElement>('[data-testid="cdp-canvas"]')?.focus()
          }, 120)
        }),
      )
      .then((off) => {
        if (disposed) off()
        else unlisten = off
      })
      .catch(() => {
        /* 非 Tauri 或事件插件未就绪:不影响面板本身 */
      })

    // 开窗失败不再静默:后端会发 browser-pip://failed,用户至少知道
    // 「点了但没开」的原因(权限/旧窗未销毁/WebView2 创建失败)。
    let unlistenFailed: (() => void) | undefined
    void import('@tauri-apps/api/event')
      .then(({ listen }) =>
        listen<string>('browser-pip://failed', (event) => {
          if (disposed) return
          toast.error(event.payload || tr('pipOpenFailed'))
        }),
      )
      .then((off) => {
        if (disposed) off()
        else unlistenFailed = off
      })
      .catch(() => {})
    return () => {
      disposed = true
      unlisten?.()
      unlistenFailed?.()
    }
  }, [])

  // 当前激活 Tab(从 tabs 数组查找)
  const activeTab = React.useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId],
  )

  // 从 active tab 派生展示字段
  const url = activeTab?.url ?? ''
  const status = activeTab?.state.status ?? 'idle'
  // WebViewFrame 只支持 iframe/screenshot/external,native/cdp 映射为 external
  // cdp 模式由 CdpBrowserView 渲染(canvas + WebSocket),不走 WebViewFrame
  // proxy 模式(2026-09-02):同源嵌入代理 iframe(后端剥 XFO/CSP),走 WebViewFrame 定制 sandbox
  const rawMode = activeTab?.state.mode ?? 'iframe'
  const sessionId = activeTab?.state.sessionId
  const proxyUrl = activeTab?.state.proxyUrl
  const isCdpMode = rawMode === 'cdp' && !!sessionId
  const isPipMode = rawMode === 'pip' && !!sessionId
  const isPipWallMode = rawMode === 'pip-wall' && !!activeTab?.state.pipSessions?.length
  const isReadOnlyPip = isPipMode || isPipWallMode
  const isDockedMode = rawMode === 'docked'
  const isProxyMode = rawMode === 'proxy' && !!proxyUrl
  const mode: 'iframe' | 'screenshot' | 'external' =
    rawMode === 'native' || rawMode === 'cdp' || rawMode === 'pip'
      ? 'external'
      : (rawMode as 'iframe' | 'screenshot' | 'external')
  const screenshot = activeTab?.state.screenshot
  const title = activeTab?.state.title
  const error = activeTab?.state.error
  const isLoading = status === 'loading'
  const canBack = isReadOnlyPip ? false : activeTab ? activeTab.historyIndex > 0 : false
  const canForward = isReadOnlyPip
    ? false
    : activeTab
      ? activeTab.historyIndex < activeTab.history.length - 1
      : false

  // 停靠档工具条直连原生命令(2026-10-24 用户反馈「独立窗口有的功能这里没有」):
  // 停靠浏览器是 OS 级子 webview,store 的 iframe/代理导航对它无效 —— 不接就是死按钮。
  // 失败只打日志,不走 onFailed:那条路会把 Tab 降级到 CDP/截图,停靠占位反而消失。
  const runDockAction = React.useCallback(async (action: () => Promise<string | null>) => {
    const err = await action()
    if (err) console.warn('[work-panel] docked action failed:', err)
  }, [])

  const handleBack = React.useCallback(() => {
    if (isReadOnlyPip) return
    if (isDockedMode) void runDockAction(dockedBrowserBack)
    else back()
  }, [back, isDockedMode, isReadOnlyPip, runDockAction])

  const handleForward = React.useCallback(() => {
    if (isReadOnlyPip) return
    if (isDockedMode) void runDockAction(dockedBrowserForward)
    else forward()
  }, [forward, isDockedMode, isReadOnlyPip, runDockAction])

  const handleReload = React.useCallback(() => {
    if (isReadOnlyPip) return
    if (isDockedMode) void runDockAction(dockedBrowserReload)
    else reload()
  }, [isDockedMode, isReadOnlyPip, reload, runDockAction])

  const handleHardReload = React.useCallback(() => {
    if (isReadOnlyPip) return
    if (isDockedMode) void runDockAction(dockedBrowserHardReload)
    else reload()
  }, [isDockedMode, isReadOnlyPip, reload, runDockAction])

  const focusAddressBar = React.useCallback(() => {
    const input = panelRef.current?.querySelector<HTMLInputElement>('[data-ihui-address-input]')
    input?.focus()
    input?.select()
  }, [])

  // 元素点选(2026-10-24):独立窗口有的能力,停靠档不能少 —— 复用同一份 PICK_JS,
  // Rust 端把它 eval 进停靠 webview,点选结果仍走 embedded-browser://element-picked
  // (下面已有的监听会汇入文本引用)。点完自动退出点选态。
  const [picking, setPicking] = React.useState(false)
  const handlePickToggle = React.useCallback(() => {
    if (!isDockedMode) return
    const next = !picking
    setPicking(next)
    void dockedBrowserPick(next).then((err) => {
      if (!err) return
      setPicking(!next)
      toast.error(tr('pickStartFailed', { error: err }))
    })
  }, [isDockedMode, picking])
  // 换页/切 Tab 后点选态要归零(原生脚本在页面导航后本就失效)
  // 2026-12-17 对标 Chrome：依赖从 addressInput 换成 url —— 地址栏敲字不再触发本 effect，
  // 页面真的换地址/切 Tab 时才收起点选。
  React.useEffect(() => {
    setPicking(false)
  }, [activeTab?.id, url])

  const handleHome = React.useCallback(() => {
    if (isReadOnlyPip) return
    if (isDockedMode) void runDockAction(dockedBrowserHome)
    else navigate('https://www.aizhs.top/', 'user')
  }, [isDockedMode, isReadOnlyPip, navigate, runDockAction])

  // 修复页面(2026-12-10):白屏/永远 loading 且刷新无效时的确定出口 ——
  // 原生侧只清磁盘缓存(不动 Cookie),再重载;12 秒自动自愈走同一条底层能力。
  const handleRepair = React.useCallback(() => {
    if (!isDockedMode) return
    void runDockAction(dockedBrowserRepair)
  }, [isDockedMode, runDockAction])

  // 停靠浏览器**内部**标签栏(2026-10-24 用户要求「多标签栏都应该有」):
  // 标签状态归 Rust 会话(每个标签一个子 webview,hide/show 切换),这里只做渲染 +
  // 动作转发。工作区上方那个**页面**标签仍固定叫「浏览器」—— 这是它内部的标签。
  const [dockTabs, setDockTabs] = React.useState<DockedBrowserTab[]>([])
  const [dockContainers, setDockContainers] = React.useState<DockedBrowserContainer[]>([])
  const [dockActiveContainer, setDockActiveContainer] = React.useState('default')
  const [dockExtensions, setDockExtensions] = React.useState<DockExtensionInfo[]>([])
  const [dockExtensionBusy, setDockExtensionBusy] = React.useState<string | null>(null)
  const [containerMenu, setContainerMenu] = React.useState<{ x: number; y: number } | null>(null)
  const [tabSearchMenu, setTabSearchMenu] = React.useState<{ x: number; y: number } | null>(null)
  const [dragTabId, setDragTabId] = React.useState<number | null>(null)
  React.useEffect(() => {
    if (!desktop) return
    let alive = true
    const offs: Array<() => void> = []
    void (async () => {
      offs.push(
        await onDockedBrowserTabs((next, nextContainers, nextActive) => {
          if (!alive) return
          if (Array.isArray(nextContainers) && nextContainers.length > 0) {
            setDockContainers((prev) =>
              prev.length === nextContainers.length &&
              prev.every((c, i) => {
                const incoming = nextContainers[i]
                return !!incoming && c.id === incoming.id && c.name === incoming.name
              })
                ? prev
                : nextContainers,
            )
          }
          if (typeof nextActive === 'string' && nextActive) setDockActiveContainer(nextActive)
          // 内容一致就复用旧数组:原生侧已去抖,这里再挡一道,
          // 避免每次标题/地址微变都把整块工作面板重渲染一遍。
          setDockTabs((prev) => (dockTabsEqual(prev, next) ? prev : next))
          // 地址栏跟随**当前标签**的落点(切换标签/重定向都以原生侧为准)。
          // 值没变就不 set:zustand 每次 set 都会通知订阅者(面板选择器虽浅比较,
          // 但没必要白跑一轮)。
          const active = next.find((t) => t.active)
          if (active?.url) {
            const store = useWorkPanelStore.getState()
            store.syncDockedTab(active.url, dockTabLabel(active))
            // 用户正在地址栏输入时不要把页面跳转/标题更新回填进输入框，否则会冲掉正在输入的查询词。
            const addressEditing =
              typeof document !== 'undefined' &&
              document.activeElement?.hasAttribute?.('data-ihui-address-input')
            if (!addressEditing && active.url !== store.addressInput) {
              store.setAddressInput(active.url)
            }
          }
        }),
      )
      offs.push(
        await onDockedBrowserPoppedOut((payload) => {
          if (!alive) return
          const remaining = typeof payload?.remaining === 'number' ? payload.remaining : 0
          // 只把当前标签移交给独立窗口：还有别的停靠标签时保留面板与标签栏。
          if (remaining > 0) {
            void getDockedBrowserTabs().then((next) => {
              if (alive) setDockTabs(next)
            })
            return
          }
          setDockTabs([])
          for (const t of useWorkPanelStore.getState().tabs) {
            if (t.state.mode === 'docked') closeTab(t.id)
          }
          // 停靠标签没了还留着面板 = 工作区被一块空的「浏览器」Tab 占着,
          // 独立窗口才是此刻的浏览位置。收面板(closeTab 不会动 open)。
          closePanel()
        }),
      )
    })()
    return () => {
      alive = false
      for (const off of offs) off()
    }
  }, [desktop, closeTab, closePanel])

  // 进入停靠档时补一次拉取(事件只在变化时推,首帧可能是空)
  React.useEffect(() => {
    if (!desktop || !isDockedMode) return
    let alive = true
    void getDockedBrowserState().then((state) => {
      if (!alive) return
      if (state.tabs.length) setDockTabs(state.tabs)
      if (state.containers.length) setDockContainers(state.containers)
      if (state.activeContainer) setDockActiveContainer(state.activeContainer)
    })
    return () => {
      alive = false
    }
  }, [desktop, isDockedMode])

  const handleContainersChanged = React.useCallback((state: DockedBrowserContainersState) => {
    setDockContainers(state.containers)
    setDockActiveContainer(state.active || 'default')
    void getDockedBrowserTabs().then((next) => setDockTabs(next))
  }, [])

  // 已启用且声明了弹窗页的扩展直接出现在工具栏，点击即可打开扩展弹窗页。
  React.useEffect(() => {
    if (!desktop || !isDockedMode) return
    let alive = true
    const loadExtensions = () => {
      void getDockedBrowserExtensions().then((res) => {
        if (!alive) return
        setDockExtensions(res.items.filter((item) => item.enabled && Boolean(item.popupPath)))
      })
    }
    loadExtensions()
    window.addEventListener(DOCK_EXTENSIONS_CHANGED_EVENT, loadExtensions)
    return () => {
      alive = false
      window.removeEventListener(DOCK_EXTENSIONS_CHANGED_EVENT, loadExtensions)
    }
  }, [desktop, isDockedMode])

  const handleOpenExtensionPopup = React.useCallback(
    async (ext: DockExtensionInfo) => {
      if (dockExtensionBusy) return
      setDockExtensionBusy(ext.id)
      const err = await openDockedBrowserExtensionPage(ext.id, 'popup')
      setDockExtensionBusy(null)
      if (err) toast.error(tr('extensionsOpenPageFailed', { error: err }))
    },
    [dockExtensionBusy, tr],
  )
  const handleOpenTabInContainer = React.useCallback(
    (containerId: string) => {
      void (async () => {
        if (containerId !== dockActiveContainer) {
          const selErr = await dockedBrowserContainerSelect(containerId)
          if (selErr) {
            toast.error(selErr)
            return
          }
          const state = await getDockedBrowserContainers()
          handleContainersChanged(state)
        }
        await runDockAction(() => dockedBrowserNewTab(undefined, containerId))
      })()
    },
    [dockActiveContainer, handleContainersChanged, runDockAction],
  )
  const handleDuplicateDockTab = React.useCallback(
    (id: number) => {
      void runDockAction(() => dockedBrowserDuplicateTab(id))
    },
    [runDockAction],
  )
  const handleReopenClosedDockTab = React.useCallback(() => {
    void runDockAction(() => dockedBrowserReopenClosedTab())
  }, [runDockAction])

  // 停靠档完整书签 / 历史(与 Chrome/Edge 导入共用同一份 Rust 存储):
  // 裸 webview 里的第三方页面拿不到本站 localStorage,所以这一档必须走原生命令。
  // 浏览过程中历史在变,所以每次标签列表推送(页面落点变化)都重拉一次快照。
  const [dockLibrary, setDockLibrary] = React.useState<DockBrowserData>({
    bookmarks: [],
    history: [],
  })
  const [dockLibraryLoaded, setDockLibraryLoaded] = React.useState(false)
  const refreshDockLibrary = React.useCallback(async () => {
    const data = await getDockedBrowserBookmarks()
    setDockLibrary(data)
    setDockLibraryLoaded(true)
  }, [])
  // 依赖只取"落点集合"而不是整个 dockTabs:标题变化(未读数之类)不该触发拉取,
  // 且重定向链会连续改 URL —— 300ms 去抖把它们合成一次请求。
  const dockUrlKey = React.useMemo(
    () => dockTabs.map((t) => `${t.id}:${t.url}`).join('|'),
    [dockTabs],
  )
  React.useEffect(() => {
    if (!desktop || !isDockedMode) return
    let alive = true
    setDockLibraryLoaded(false)
    const timer = setTimeout(() => {
      void getDockedBrowserBookmarks().then((data) => {
        if (alive) {
          setDockLibrary(data)
          setDockLibraryLoaded(true)
        }
      })
    }, 300)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [desktop, isDockedMode, dockUrlKey])

  const [browserSettings, setBrowserSettingsState] =
    React.useState<BrowserSettings>(DEFAULT_BROWSER_SETTINGS)
  const [dockSettingsLoaded, setDockSettingsLoaded] = React.useState(false)
  React.useEffect(() => {
    if (!desktop || !isDockedMode) return
    let alive = true
    setDockSettingsLoaded(false)
    void getBrowserSettings().then((s) => {
      if (!alive) return
      setBrowserSettingsState(s)
      setDockSettingsLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [desktop, isDockedMode])

  const handleDockSyncApplied = React.useCallback(
    (data: DockBrowserData, preferences: Partial<BrowserSettings>) => {
      setDockLibrary(data)
      setBrowserSettingsState((prev) => ({ ...prev, ...preferences }))
    },
    [],
  )
  const dockSync = useDockBrowserSync({
    library: dockLibrary,
    libraryLoaded: desktop && isDockedMode && dockLibraryLoaded,
    settings: browserSettings,
    settingsLoaded: desktop && isDockedMode && dockSettingsLoaded,
    onApplied: handleDockSyncApplied,
  })

  const closedDockUrlsRef = React.useRef<string[]>([])
  const handleDockTabSelect = React.useCallback(
    (id: number) => {
      void runDockAction(() => dockedBrowserSwitchTab(id))
    },
    [runDockAction],
  )
  const handleDockTabClose = React.useCallback(
    (id: number) => {
      const closing = dockTabs.find((t) => t.id === id)
      if (closing?.url && closing.url !== 'about:blank') {
        const stack = closedDockUrlsRef.current
        stack.push(closing.url)
        if (stack.length > 20) stack.splice(0, stack.length - 20)
      }
      void runDockAction(() => dockedBrowserCloseTab(id))
    },
    [dockTabs, runDockAction],
  )
  const handleDockTabNew = React.useCallback(() => {
    const maxTabs = browserSettings.maxDockTabs
    const realTabs = dockTabs.filter((t) => /^https?:/i.test(t.url || '')).length
    if (realTabs >= maxTabs) {
      toast.warning(twRef.current('tabLimitReached', { max: maxTabs }))
      return
    }
    void dockedBrowserNewTab().then((err) => {
      if (err) toast.error(err)
    })
  }, [browserSettings.maxDockTabs, dockTabs])

  // 真实浏览器能力（2026-12-11）：页内查找、用户缩放、标签快捷键。
  // 停靠页是 OS 级子 webview，父文档拿不到它的 DOM，查找/缩放必须走原生命令；
  // 普通 iframe 档只提示，不假装能查（跨源沙箱内本来就无法访问）。
  const [findOpen, setFindOpen] = React.useState(false)
  const [findText, setFindText] = React.useState('')
  const [findMatchCase, setFindMatchCase] = React.useState(false)
  const [findResult, setFindResult] = React.useState<{ count: number; index: number }>({
    count: 0,
    index: 0,
  })
  const [zoomPct, setZoomPct] = React.useState(100)
  const findInputRef = React.useRef<HTMLInputElement>(null)
  const findSeqRef = React.useRef(0)
  const openFind = React.useCallback(() => {
    if (!isDockedMode) {
      toast.info(twRef.current('findDockedOnly'))
      return
    }
    setFindOpen(true)
    window.requestAnimationFrame(() => {
      findInputRef.current?.focus()
      findInputRef.current?.select()
    })
  }, [isDockedMode])
  const runFind = React.useCallback(
    (backwards = false, matchCase = findMatchCase) => {
      if (!isDockedMode) return
      const needle = findText.trim()
      if (!needle) {
        setFindResult({ count: 0, index: 0 })
        return
      }
      const seq = ++findSeqRef.current
      void dockedBrowserFind(needle, !backwards, matchCase).then((r) => {
        if (r && seq === findSeqRef.current) {
          setFindResult({ count: r.count || 0, index: r.index || 0 })
        }
      })
    },
    [findMatchCase, findText, isDockedMode],
  )
  // 输入即查（防抖 180ms）：查找条打开时敲字就自动高亮并更新计数，
  // 与浏览器习惯一致；Enter / 上下按钮仍可手动跳到下一个。
  React.useEffect(() => {
    if (!isDockedMode || !findOpen) return
    const needle = findText.trim()
    if (!needle) {
      findSeqRef.current += 1
      setFindResult({ count: 0, index: 0 })
      void dockedBrowserFind('', true, findMatchCase)
      return
    }
    const seq = ++findSeqRef.current
    const timer = window.setTimeout(() => {
      void dockedBrowserFind(needle, true, findMatchCase).then((r) => {
        if (r && seq === findSeqRef.current) {
          setFindResult({ count: r.count || 0, index: r.index || 0 })
        }
      })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [findOpen, findText, findMatchCase, isDockedMode])
  const toggleFindMatchCase = React.useCallback(() => {
    setFindMatchCase((v) => !v)
  }, [])
  const closeFind = React.useCallback(() => {
    findSeqRef.current += 1
    setFindOpen(false)
    setFindResult({ count: 0, index: 0 })
    if (isDockedMode) void dockedBrowserFind('', true, findMatchCase)
  }, [findMatchCase, isDockedMode])
  const applyZoom = React.useCallback(async (action: 'in' | 'out' | 'reset') => {
    const factor = await dockedBrowserZoom(action)
    if (factor !== null && factor !== undefined) {
      const percent = Math.round(factor * 100)
      setZoomPct(percent)
      toast.success(twRef.current('zoomed', { percent }))
    }
  }, [])
  const activeDockUrlForKey = dockTabs.find((t) => t.active)?.url ?? ''
  React.useEffect(() => {
    if (!isDockedMode) return
    void dockedBrowserZoom('get').then((factor) => {
      if (factor !== null && factor !== undefined) setZoomPct(Math.round(factor * 100))
    })
  }, [isDockedMode, activeDockUrlForKey])

  // 会话恢复：上次关掉桌面端时还开着的页面，下次进入浏览器自动补回标签。
  // 存 URL/标题/固定/静音/激活状态，不存任何页面内容或凭据；Cookie 仍在 WebView2 profile 里。
  // 必须先等浏览器设置读完：恢复数量受“停靠标签数量上限”约束，不能先建满再被拒。
  const restoredSessionRef = React.useRef(false)
  const sessionRestoringRef = React.useRef(false)
  React.useEffect(() => {
    if (!isDockedMode || dockTabs.length === 0 || !dockSettingsLoaded) return
    if (!restoredSessionRef.current) {
      restoredSessionRef.current = true
      const saved = readDockSessionEntries()
      const current = dockTabs.map((t) => t.url)
      const missing = pickMissingSessionEntries(saved, current, browserSettings.maxDockTabs)
      const placeholderIds = dockTabs
        .filter((t) => !t.url || t.url === 'about:blank')
        .map((t) => t.id)
      if (missing.length === 0) {
        // 首次打开工作区浏览器，原生侧先建 about:blank 占位标签；没有可恢复的会话时
        // 不能把用户晾在黑屏空白页，直接落到设置里的主页（默认 aizhs.top）。
        const active = dockTabs.find((t) => t.active)
        if (active && (!active.url || active.url === 'about:blank')) {
          void runDockAction(dockedBrowserHome)
        }
        return
      }
      sessionRestoringRef.current = true
      void (async () => {
        try {
          const created: Array<{ entry: DockSessionEntry; id: number }> = []
          // 原生“新建标签”会立刻激活并显示新页；先建上次激活页并留出一帧首绘，
          // 再恢复后台标签，每建一个都切回目标页，避免冷启动首屏等到全部标签建完才可见。
          const waitForAnchorReady = async (tabId: number) => {
            // 不能只等固定毫秒：资源慢/机器忙时激活页还没首绘，后台标签一建就会把它盖住。
            // 等到标题从 URL 变成真实页面标题（页面已加载）后再留一帧渲染时间，既稳又不拖慢正常启动。
            const deadline = Date.now() + 5000
            while (Date.now() < deadline) {
              const latest = await getDockedBrowserTabs()
              const tab = latest.find((t) => t.id === tabId)
              if (!tab || restoredTabReady(tab)) break
              await new Promise<void>((resolve) => setTimeout(resolve, 100))
            }
            await new Promise<void>((resolve) => setTimeout(resolve, 180))
          }
          const restoreOrder = prioritizeActiveSessionEntry(missing)
          const savedActiveUrl = saved.find((e) => e.active)?.url
          let anchorId = dockTabs.find((t) => t.active && /^https?:/i.test(t.url || ''))?.id
          // 启动参数/外部链接已打开目标页时，整套恢复都围绕它进行，结束时也必须回到它。
          const startupAnchorId = anchorId
          // 启动参数已打开真实页面时，同样先等它完成加载与首绘再开始补回后台标签。
          if (anchorId) await waitForAnchorReady(anchorId)
          for (const entry of restoreOrder) {
            const err = await dockedBrowserNewTab(entry.url)
            if (err) break
            const latest = await getDockedBrowserTabs()
            const tab = latest.find(
              (t) => t.url === entry.url && !created.some((c) => c.id === t.id),
            )
            if (!tab) continue
            created.push({ entry, id: tab.id })
            if (entry.pinned) await dockedBrowserTabAction(tab.id, 'pin')
            if (entry.muted) await dockedBrowserTabAction(tab.id, 'mute')
            if (!anchorId && entry.url === savedActiveUrl) {
              anchorId = tab.id
              // 先让目标页真正显示并完成首绘，再创建其余后台标签。
              await waitForAnchorReady(anchorId)
            } else if (anchorId && tab.id !== anchorId) {
              await dockedBrowserSwitchTab(anchorId)
            }
          }
          if (created.length > 1) {
            // 固定标签会被后端移到最前；按上次保存的顺序重排回来。
            const nowTabs = await getDockedBrowserTabs()
            const used = new Set<number>()
            const orderedIds: number[] = []
            for (const entry of saved) {
              const hit = nowTabs.find((t) => t.url === entry.url && !used.has(t.id))
              if (hit) {
                orderedIds.push(hit.id)
                used.add(hit.id)
              }
            }
            for (const t of nowTabs) {
              if (!used.has(t.id)) orderedIds.push(t.id)
            }
            if (orderedIds.length === nowTabs.length) await dockedBrowserReorderTabs(orderedIds)
          }
          // 启动参数/外部链接指定了页面时，恢复完后台标签仍保持该页面在前台；否则优先切回上次激活页。
          const target = startupAnchorId
            ? undefined
            : (() => {
                const activeEntry = saved.find((e) => e.active)
                const hit = activeEntry
                  ? created.find((c) => c.entry.url === activeEntry.url)
                  : undefined
                return hit ?? created[created.length - 1]
              })()
          if (startupAnchorId) await dockedBrowserSwitchTab(startupAnchorId)
          else if (target) await dockedBrowserSwitchTab(target.id)
          const latest = await getDockedBrowserTabs()
          const currentActive = latest.find((t) => t.active)
          if (!currentActive || !/^https?:/i.test(currentActive.url || '')) {
            const fallback = [...latest].reverse().find((t) => /^https?:/i.test(t.url || ''))
            if (fallback) await dockedBrowserSwitchTab(fallback.id)
            else void runDockAction(dockedBrowserHome)
          }
          // 会话恢复成功后把占位空标签收掉，避免标签栏里永远多出一个 about:blank。
          const after = await getDockedBrowserTabs()
          const activeAfter = after.find((t) => t.active)
          if (activeAfter && /^https?:/i.test(activeAfter.url || '')) {
            for (const id of placeholderIds) {
              if (after.some((t) => t.id === id)) await dockedBrowserCloseTab(id)
            }
          }
          const finalTabs = await getDockedBrowserTabs()
          if (finalTabs.length) setDockTabs(finalTabs)
          persistDockSessionEntries(finalTabs.length ? finalTabs : after)
        } finally {
          sessionRestoringRef.current = false
        }
      })()
      return
    }
    if (sessionRestoringRef.current) return
    persistDockSessionEntries(dockTabs)
  }, [isDockedMode, dockTabs, runDockAction, dockSettingsLoaded, browserSettings.maxDockTabs])

  // 下载管理 / 站点权限面板（2026-12-11）。原生页是 OS 子 WebView，永远盖在
  // HTML 上面，所以打开面板时先把原生页临时隐藏，关闭后恢复，不销毁会话。
  const [downloads, setDownloads] = React.useState<DockDownload[]>([])
  const [downloadsOpen, setDownloadsOpen] = React.useState(false)
  const [permissionsOpen, setPermissionsOpen] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [aiTimelineOpen, setAiTimelineOpen] = React.useState(false)
  const [libraryOpen, setLibraryOpen] = React.useState(false)
  const [libraryInitialTab, setLibraryInitialTab] = React.useState<'bookmarks' | 'history'>(
    'bookmarks',
  )
  const [sourceOpen, setSourceOpen] = React.useState(false)
  const [sourceText, setSourceText] = React.useState('')
  const [qrOpen, setQrOpen] = React.useState(false)
  const [pageToolsMenu, setPageToolsMenu] = React.useState<{ x: number; y: number } | null>(null)
  const [pageContextMenu, setPageContextMenu] = React.useState<{
    x: number
    y: number
    selection: string
    link: string
    image: string
    editable: boolean
  } | null>(null)
  const [translatingPage, setTranslatingPage] = React.useState(false)
  const [siteModeMobile, setSiteModeMobile] = React.useState(false)
  const [switchingSiteMode, setSwitchingSiteMode] = React.useState(false)
  const [tabMenu, setTabMenu] = React.useState<{ id: number; x: number; y: number } | null>(null)
  const [favoritesDropdownOpen, setFavoritesDropdownOpen] = React.useState(false)
  const [addressSuggestOpen, setAddressSuggestOpen] = React.useState(false)
  const [siteInfoOpen, setSiteInfoOpen] = React.useState(false)
  const [permissionRequests, setPermissionRequests] = React.useState<DockPermissionRequest[]>([])
  const [permissionPromptBusy, setPermissionPromptBusy] = React.useState(false)
  const [downloadRates, setDownloadRates] = React.useState<
    Record<string, { speed: number; eta: number | null }>
  >({})
  const downloadSamplesRef = React.useRef(new Map<string, { received: number; at: number }>())
  const downloadRatesRef = React.useRef<Record<string, { speed: number; eta: number | null }>>({})
  downloadRatesRef.current = downloadRates
  const [permissionData, setPermissionData] = React.useState<DockedBrowserPermissions | null>(null)
  const downloadsPanelRef = React.useRef<HTMLDivElement>(null)
  const permissionsPanelRef = React.useRef<HTMLDivElement>(null)
  const pageToolsMenuRef = React.useRef<HTMLDivElement>(null)
  const containerMenuRef = React.useRef<HTMLDivElement>(null)
  const tabSearchMenuRef = React.useRef<HTMLDivElement>(null)
  const pageContextMenuRef = React.useRef<HTMLDivElement>(null)
  const tabMenuRef = React.useRef<HTMLDivElement>(null)
  useDockDialogFocus(downloadsPanelRef, downloadsOpen)
  useDockDialogFocus(permissionsPanelRef, permissionsOpen)
  useDockMenuFocus(pageToolsMenuRef, isDockedMode && pageToolsMenu !== null, () =>
    setPageToolsMenu(null),
  )
  useDockMenuFocus(containerMenuRef, isDockedMode && containerMenu !== null, () =>
    setContainerMenu(null),
  )
  useDockMenuFocus(tabSearchMenuRef, isDockedMode && tabSearchMenu !== null, () =>
    setTabSearchMenu(null),
  )
  useDockMenuFocus(pageContextMenuRef, isDockedMode && pageContextMenu !== null, () =>
    setPageContextMenu(null),
  )
  useDockMenuFocus(tabMenuRef, tabMenu !== null, () => setTabMenu(null))
  const permissionPromptOpen = permissionRequests.length > 0
  const modalOpen =
    downloadsOpen ||
    permissionsOpen ||
    settingsOpen ||
    aiTimelineOpen ||
    libraryOpen ||
    sourceOpen ||
    qrOpen ||
    pageToolsMenu !== null ||
    containerMenu !== null ||
    tabSearchMenu !== null ||
    pageContextMenu !== null ||
    tabMenu !== null ||
    favoritesDropdownOpen ||
    addressSuggestOpen ||
    siteInfoOpen ||
    permissionPromptOpen
  const [permissionHint, setPermissionHint] = React.useState('')
  const lastPermissionHintRef = React.useRef('')

  // 下载实时速度 / 剩余时间:轮询快照每 500ms 推一次,用两次字节差算瞬时速率并做平滑。
  React.useEffect(() => {
    const now = performance.now()
    const samples = downloadSamplesRef.current
    const prevRates = downloadRatesRef.current
    const next: Record<string, { speed: number; eta: number | null }> = {}
    const aliveIds = new Set<string>()
    for (const d of downloads) {
      if (d.state !== 'progress') continue
      aliveIds.add(d.id)
      const prev = samples.get(d.id)
      samples.set(d.id, { received: d.received, at: now })
      if (d.paused || !prev) {
        const kept = prevRates[d.id]
        if (kept) next[d.id] = kept
        continue
      }
      const dt = (now - prev.at) / 1000
      if (dt <= 0) continue
      const instant = Math.max(0, (d.received - prev.received) / dt)
      const old = prevRates[d.id]?.speed ?? instant
      const speed = old > 0 ? old * 0.6 + instant * 0.4 : instant
      const eta = speed > 0 && d.total > d.received ? (d.total - d.received) / speed : null
      next[d.id] = { speed, eta }
    }
    for (const id of Array.from(samples.keys())) {
      if (!aliveIds.has(id)) samples.delete(id)
    }
    setDownloadRates((prev) => {
      const keys = Object.keys(next)
      const prevKeys = Object.keys(prev)
      if (keys.length === prevKeys.length) {
        let same = true
        for (const k of keys) {
          const a = next[k]
          const b = prev[k]
          if (!a || !b) {
            same = false
            break
          }
          if (
            Math.abs(a.speed - b.speed) > Math.max(1, a.speed * 0.02) ||
            Math.abs((a.eta ?? -1) - (b.eta ?? -1)) > 1
          ) {
            same = false
            break
          }
        }
        if (same) return prev
      }
      return next
    })
  }, [downloads])

  React.useEffect(() => {
    if (!isDockedMode) return
    let alive = true
    let off: (() => void) | undefined
    void getDockedBrowserDownloads().then((list) => {
      if (alive) setDownloads(list)
    })
    void onDockedBrowserDownloads((list) => {
      if (alive) setDownloads(list)
    }).then((un) => {
      if (alive) off = un
      else un()
    })
    return () => {
      alive = false
      off?.()
    }
  }, [isDockedMode])

  // 停靠网页右键：页面注入脚本拦截默认菜单并上报上下文，这里换算到面板坐标后弹统一菜单。
  React.useEffect(() => {
    if (!isDockedMode || !desktop) return
    let alive = true
    let off: (() => void) | undefined
    void onDockedBrowserContextMenu((req: DockContextMenuRequest) => {
      if (!alive) return
      const panel = panelRef.current
      const host = panel?.querySelector<HTMLElement>('[data-ihui-dock-host]')
      if (!panel || !host) return
      const pr = panel.getBoundingClientRect()
      const hr = host.getBoundingClientRect()
      const pos = computeDockContextMenuPosition({
        pageX: req.x,
        pageY: req.y,
        pageWidth: req.vw,
        pageHeight: req.vh,
        hostLeft: hr.left - pr.left,
        hostTop: hr.top - pr.top,
        hostWidth: hr.width,
        hostHeight: hr.height,
        panelWidth: pr.width,
        panelHeight: pr.height,
      })
      setPageContextMenu({
        x: pos.x,
        y: pos.y,
        selection: (req.selection || '').trim(),
        link: req.link || '',
        image: req.image || '',
        editable: Boolean(req.editable),
      })
    }).then((un) => {
      if (alive) off = un
      else un()
    })
    return () => {
      alive = false
      off?.()
    }
  }, [desktop, isDockedMode])

  // WebView2 的下载进度事件只在状态切换时触发，传输过程中不会持续推送；
  // 面板打开或有任务进行中时轮询现读字节数，暂停/继续后的进度条才会实时走动。
  const hasActiveDownload = downloads.some((d) => d.state === 'progress')
  React.useEffect(() => {
    if (!isDockedMode) return
    if (!downloadsOpen && !hasActiveDownload) return
    let alive = true
    const timer = window.setInterval(() => {
      void getDockedBrowserDownloads().then((list) => {
        if (alive) setDownloads(list)
      })
    }, 500)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [isDockedMode, downloadsOpen, hasActiveDownload])

  React.useEffect(() => {
    if (!isDockedMode) return
    let alive = true
    let off: (() => void) | undefined
    void onDockedBrowserPermission((p) => {
      if (!alive || p.allowed) return
      const key = `${p.origin}|${p.kind}`
      if (lastPermissionHintRef.current === key) return
      lastPermissionHintRef.current = key
      const label = permissionLabel(p.kind)
      setPermissionHint(
        twRef.current('permissionDefaultBlocked', { origin: p.origin, permission: label }),
      )
      toast.warning(
        twRef.current('permissionBlockedToast', { origin: p.origin, permission: label }),
      )
    }).then((un) => {
      if (alive) off = un
      else un()
    })
    return () => {
      alive = false
      off?.()
    }
  }, [isDockedMode, permissionLabel])

  // 页面请求尚未记忆的站点权限 → 原生侧挂起请求并发事件,这里弹授权条让用户显式选择。
  React.useEffect(() => {
    if (!isDockedMode) return
    let alive = true
    let off: (() => void) | undefined
    void onDockedBrowserPermissionRequest((req) => {
      if (!alive || !req?.id) return
      setPermissionRequests((prev) =>
        prev.some((item) => item.id === req.id) ? prev : [...prev, req],
      )
    }).then((un) => {
      if (alive) off = un
      else un()
    })
    return () => {
      alive = false
      off?.()
    }
  }, [isDockedMode])

  const handlePermissionDecide = React.useCallback(
    async (decision: 'allow-once' | 'always' | 'deny') => {
      const req = permissionRequests[0]
      if (!req || permissionPromptBusy) return
      setPermissionPromptBusy(true)
      try {
        const err = await decideDockedBrowserPermission(req.id, decision)
        if (err) {
          toast.error(err)
        } else {
          const label = permissionLabel(req.kind)
          if (decision === 'allow-once') {
            toast.success(twRef.current('permissionAllowedOnce', { permission: label }))
          } else if (decision === 'always') {
            toast.success(
              twRef.current('permissionAllowedAlways', {
                origin: req.origin,
                permission: label,
              }),
            )
          } else {
            toast.info(twRef.current('permissionDeniedDone', { permission: label }))
          }
        }
        // 后端无论成功还是报错都已经消费掉该挂起请求，前端同步移除，避免残留死提示条。
        setPermissionRequests((prev) => prev.filter((item) => item.id !== req.id))
      } finally {
        setPermissionPromptBusy(false)
      }
    },
    [permissionLabel, permissionPromptBusy, permissionRequests],
  )

  const [dockOverlaySnapshot, setDockOverlaySnapshot] = React.useState<string | null>(null)
  const dockOverlaySeqRef = React.useRef(0)

  React.useEffect(() => {
    if (!isDockedMode) return
    const seq = ++dockOverlaySeqRef.current
    if (!modalOpen) {
      void setDockPageVisibleWithRetry(setDockedBrowserPageVisible, true, {
        fallbackMessage: tr('toggleDockPageFailed'),
      }).then((error) => {
        // 只有确认原生页已恢复才撤掉垫底快照；失败时保留快照，避免停在空白宿位。
        if (!error && seq === dockOverlaySeqRef.current) setDockOverlaySnapshot(null)
      })
      return
    }
    let cancelled = false
    const hidePageWithSnapshot = async () => {
      // 原生停靠页是独立的子 WebView，盖在主界面之上；打开菜单/弹层时必须先隐藏它，
      // 否则浮层会被原生页挡住。直接隐藏会露出空白底：先抓一帧页面画面垫在宿位里，
      // 等快照绘到主界面后再隐藏原生页，菜单出现时背后仍是刚看到的页面。
      const dataUrl = await captureDockOverlaySnapshot({
        capture: captureDockedBrowserScreenshot,
      })
      if (cancelled || seq !== dockOverlaySeqRef.current) return
      if (dataUrl) {
        setDockOverlaySnapshot(dataUrl)
        await new Promise<void>((resolve) => {
          let frames = 0
          const step = () => {
            frames += 1
            if (frames >= 2) resolve()
            else window.requestAnimationFrame(step)
          }
          window.requestAnimationFrame(step)
        })
        if (cancelled || seq !== dockOverlaySeqRef.current) return
      }
      void setDockPageVisibleWithRetry(setDockedBrowserPageVisible, false, {
        fallbackMessage: tr('toggleDockPageFailed'),
      })
    }
    void hidePageWithSnapshot()
    return () => {
      cancelled = true
      // 离开/切换浮层前恢复原生页；快照由下一次 effect 在确认恢复后再撤，避免闪白。
      void setDockPageVisibleWithRetry(setDockedBrowserPageVisible, true, {
        fallbackMessage: tr('toggleDockPageFailed'),
      })
    }
  }, [isDockedMode, modalOpen])

  // 停靠浏览器自己的浮层统一占全局层栈一层：只有它处于栈顶时才响应 Esc，
  // 不会在别的弹层（命令面板/确认框等）开着时被一次 Esc 连带关掉。
  React.useEffect(() => {
    if (!isDockedMode || !modalOpen) return
    pushOverlay(DOCK_OVERLAY_STACK_ID)
    return () => popOverlay(DOCK_OVERLAY_STACK_ID)
  }, [isDockedMode, modalOpen])

  // Esc 逐层关闭停靠浏览器自己的弹层/面板（查找条、地址建议、库内搜索等已在各自输入框里
  // preventDefault，这里只看未消费的 Esc）。
  React.useEffect(() => {
    if (!isDockedMode) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest('[data-dock-escape-local]'))
        return
      if (!modalOpen || !isTopOverlay(DOCK_OVERLAY_STACK_ID)) return
      if (qrOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setQrOpen(false)
      } else if (sourceOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setSourceOpen(false)
      } else if (aiTimelineOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setAiTimelineOpen(false)
      } else if (settingsOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setSettingsOpen(false)
      } else if (libraryOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setLibraryOpen(false)
      } else if (permissionsOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setPermissionsOpen(false)
      } else if (downloadsOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setDownloadsOpen(false)
      } else if (pageContextMenu) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setPageContextMenu(null)
      } else if (containerMenu) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setContainerMenu(null)
      } else if (tabSearchMenu) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setTabSearchMenu(null)
      } else if (pageToolsMenu) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setPageToolsMenu(null)
      } else if (tabMenu) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setTabMenu(null)
      } else if (favoritesDropdownOpen) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setFavoritesDropdownOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [
    aiTimelineOpen,
    containerMenu,
    downloadsOpen,
    favoritesDropdownOpen,
    isDockedMode,
    libraryOpen,
    modalOpen,
    pageContextMenu,
    pageToolsMenu,
    permissionsOpen,
    qrOpen,
    settingsOpen,
    sourceOpen,
    tabMenu,
    tabSearchMenu,
  ])

  const openDownloads = React.useCallback(() => {
    setPermissionsOpen(false)
    setAiTimelineOpen(false)
    setDownloadsOpen(true)
    void getDockedBrowserDownloads().then(setDownloads)
  }, [])
  const openPermissions = React.useCallback(() => {
    setDownloadsOpen(false)
    setAiTimelineOpen(false)
    setPermissionsOpen(true)
    setPermissionHint('')
    void getDockedBrowserPermissions().then((p) => {
      if (p) setPermissionData(p)
    })
  }, [])
  const downloadingCount = downloads.filter((d) => d.state === 'progress').length

  const downloadCountLabel = tw('downloadsInProgressShort', { count: downloadingCount })
  const hasFinishedDownloads = downloads.some((d) => d.state !== 'progress')

  const controlDownload = React.useCallback(
    async (id: string, action: 'pause' | 'resume' | 'cancel') => {
      const err = await controlDockedBrowserDownload(id, action)
      if (err) {
        toast.error(err)
        return
      }
      const list = await getDockedBrowserDownloads()
      setDownloads(list)
    },
    [],
  )
  const handleClearDownloads = React.useCallback(async () => {
    const err = await clearDockedBrowserDownloads()
    if (err) {
      toast.error(err)
      return
    }
    const list = await getDockedBrowserDownloads()
    setDownloads(list)
  }, [])
  const handleSetPermission = React.useCallback(
    async (origin: string, kind: string, allowed: boolean) => {
      const err = await setDockedBrowserPermission(origin, kind, allowed)
      if (err) {
        toast.error(err)
        return
      }
      const data = await getDockedBrowserPermissions()
      if (data) setPermissionData(data)
    },
    [],
  )
  const handleClearPermissions = React.useCallback(async (origin?: string) => {
    const err = await clearDockedBrowserPermissions(origin)
    if (err) {
      toast.error(err)
      return
    }
    const data = await getDockedBrowserPermissions()
    if (data) setPermissionData(data)
    // 清除站点权限时同步撤掉对应站点尚未作答的授权条，避免对已清空的挂起请求继续作答。
    setPermissionRequests((prev) => (origin ? prev.filter((req) => req.origin !== origin) : []))
    toast.success(twRef.current('permissionCleared'))
  }, [])

  const handleClearSiteData = React.useCallback(async () => {
    const err = await clearDockedBrowserSiteData()
    if (err) {
      toast.error(twRef.current('settingsClearDataFailed', { error: err }))
      return
    }
    toast.success(twRef.current('settingsSiteDataCleared'))
  }, [])

  const handleClearAutofill = React.useCallback(async () => {
    const err = await clearDockedBrowserAutofill()
    if (err) {
      toast.error(twRef.current('settingsClearDataFailed', { error: err }))
      return
    }
    toast.success(twRef.current('settingsAutofillCleared'))
  }, [])

  const openSettings = React.useCallback(() => {
    setDownloadsOpen(false)
    setPermissionsOpen(false)
    setLibraryOpen(false)
    setAiTimelineOpen(false)
    setSettingsOpen(true)
    void getBrowserSettings().then(setBrowserSettingsState)
  }, [])

  const openAiTimeline = React.useCallback(() => {
    setDownloadsOpen(false)
    setPermissionsOpen(false)
    setSettingsOpen(false)
    setLibraryOpen(false)
    setAiTimelineOpen(true)
  }, [])

  // 桌面协作条 HUD 的「操作记录」按钮:复用现有 AI 操作记录弹层,不另建审计界面。
  // HUD 未命中本地口令时投递 desktop-hud-ask,这里只转成站内事件,由全局壳决定跳转/填入。
  React.useEffect(() => {
    if (!desktop) return
    let alive = true
    let offs: Array<() => void> = []
    void import('@tauri-apps/api/event')
      .then(({ listen }) =>
        Promise.all([
          listen('desktop-ai-timeline-open', () => {
            if (alive) openAiTimeline()
          }),
          listen<{ text?: string; autoSend?: boolean }>('desktop-hud-ask', (event) => {
            const text = event.payload?.text?.trim()
            if (text) {
              window.dispatchEvent(
                new CustomEvent('ihui:hud-ask', {
                  detail: { text, autoSend: event.payload?.autoSend === true },
                }),
              )
            }
          }),
        ]),
      )
      .then((unlistens) => {
        if (alive) offs = unlistens
        else unlistens.forEach((off) => off())
      })
      .catch(() => {
        /* 非 Tauri 或事件插件未就绪:不影响面板 */
      })
    return () => {
      alive = false
      offs.forEach((off) => off())
    }
  }, [desktop, openAiTimeline])

  const openLibrary = React.useCallback(
    (tab: 'bookmarks' | 'history' = 'bookmarks') => {
      setDownloadsOpen(false)
      setPermissionsOpen(false)
      setSettingsOpen(false)
      setAiTimelineOpen(false)
      setLibraryInitialTab(tab)
      setLibraryOpen(true)
      void refreshDockLibrary()
    },
    [refreshDockLibrary],
  )

  const handleSaveSettings = React.useCallback(
    async (patch: Partial<BrowserSettings>): Promise<boolean> => {
      const res = await setBrowserSettings(patch)
      if (res.error) {
        toast.error(twRef.current('settingsSaveFailed', { error: res.error }))
        return false
      }
      setBrowserSettingsState((prev) => res.settings ?? { ...prev, ...patch })
      toast.success(twRef.current('settingsSaved'))
      return true
    },
    [],
  )

  const handleCycleSearchEngine = React.useCallback(async () => {
    const list = SEARCH_ENGINE_OPTIONS
    const index = list.findIndex((opt) => opt.id === browserSettings.searchEngine)
    const next = list[(index + 1) % list.length]
    if (!next) return
    const res = await setBrowserSettings({ searchEngine: next.id })
    if (res.error) {
      toast.error(twRef.current('settingsSaveFailed', { error: res.error }))
      return
    }
    setBrowserSettingsState((prev) => res.settings ?? { ...prev, searchEngine: next.id })
  }, [browserSettings.searchEngine])

  const handlePickDownloadDir = React.useCallback(() => pickDirectory(), [])

  const handleSaveAsDownload = React.useCallback(async (d: DockDownload) => {
    const picked = await pickSavePath(d.fileName)
    if (!picked) return
    const err = await saveDockedBrowserDownloadAs(d.path, picked)
    if (err) {
      toast.error(twRef.current('downloadSaveAsFailed', { error: err }))
    } else {
      toast.success(twRef.current('downloadSavedAs', { path: picked }))
    }
  }, [])

  const handleRetryDownload = React.useCallback(
    async (d: DockDownload) => {
      if (!isDockedMode || !d.url) return
      // 原标签还在就切回该标签重新导航，不再每次重试都多开一个空白标签页。
      const sameTabExists = dockTabs.some((tab) => tab.id === d.tabId)
      let err: string | null
      if (sameTabExists) {
        await dockedBrowserSwitchTab(d.tabId)
        err = await dockedBrowserNavigate(d.url)
      } else {
        err = await dockedBrowserNewTab(d.url)
      }
      if (err) toast.error(err)
      else toast.success(twRef.current('downloadRetryStarted'))
    },
    [dockTabs, isDockedMode],
  )

  const handleOpenLibraryUrl = React.useCallback(
    (target: string) => {
      if (isDockedMode) void runDockAction(() => dockedBrowserNavigate(target))
      else navigate(target, 'user')
    },
    [isDockedMode, navigate, runDockAction],
  )

  const handleAddBookmark = React.useCallback(
    async (rawUrl: string, rawTitle: string): Promise<boolean> => {
      const target = normalizeUrl(rawUrl, browserSettings.searchEngine)
      if (!/^https?:/i.test(target)) {
        toast.error(twRef.current('bookmarkAddFailed', { error: rawUrl }))
        return false
      }
      const res = await addDockedBrowserBookmark(target, rawTitle.trim() || target)
      if (res.error) {
        toast.error(twRef.current('bookmarkAddFailed', { error: res.error }))
        return false
      }
      toast.success(twRef.current('bookmarkAdded'))
      await refreshDockLibrary()
      return true
    },
    [browserSettings.searchEngine, refreshDockLibrary],
  )

  const handleUpdateBookmark = React.useCallback(
    async (id: string, nextTitle: string, nextUrl?: string): Promise<boolean> => {
      const trimmedUrl = nextUrl?.trim()
      if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
        toast.error(twRef.current('bookmarkUpdateFailed', { error: trimmedUrl }))
        return false
      }
      const res = await updateDockedBrowserBookmark(id, nextTitle.trim(), trimmedUrl || undefined)
      if (res.error) {
        toast.error(twRef.current('bookmarkUpdateFailed', { error: res.error }))
        return false
      }
      toast.success(twRef.current('bookmarkUpdated'))
      await refreshDockLibrary()
      return true
    },
    [refreshDockLibrary],
  )

  const handleDeleteBookmark = React.useCallback(
    async (id: string) => {
      const err = await deleteDockedBrowserBookmark(id)
      if (err) toast.error(err)
      await refreshDockLibrary()
    },
    [refreshDockLibrary],
  )

  const handleDeleteHistory = React.useCallback(
    async (target: string) => {
      const err = await deleteDockedBrowserHistory(target)
      if (err) toast.error(err)
      await refreshDockLibrary()
    },
    [refreshDockLibrary],
  )

  const handleClearHistory = React.useCallback(() => {
    if (isDockedMode) {
      void clearDockedBrowserBookmarksHistory().then((err) => {
        if (err) toast.error(err)
        void refreshDockLibrary()
      })
      return
    }
    clearHistory()
  }, [isDockedMode, clearHistory, refreshDockLibrary])

  const handleImportBookmarks = React.useCallback(async () => {
    const res = await importDockedBrowserSystemBookmarks()
    if (res.error) {
      toast.error(twRef.current('libraryImportFailed', { error: res.error }))
    } else if (res.summary) {
      toast.success(
        twRef.current('libraryImportDone', {
          imported: res.summary.imported,
          skipped: res.summary.skipped,
        }),
      )
    }
    await refreshDockLibrary()
  }, [refreshDockLibrary])

  const handleImportBookmarksHtml = React.useCallback(async () => {
    const path = await pickFile([{ name: 'HTML', extensions: ['html', 'htm'] }])
    if (!path) return
    const res = await importDockedBrowserHtmlBookmarks(path)
    if (res.error) {
      toast.error(twRef.current('libraryImportFailed', { error: res.error }))
    } else if (res.summary) {
      toast.success(
        twRef.current('libraryImportDone', {
          imported: res.summary.imported,
          skipped: res.summary.skipped,
        }),
      )
    }
    await refreshDockLibrary()
  }, [refreshDockLibrary])

  const handleExportBookmarksHtml = React.useCallback(async () => {
    const path = await pickSavePath('ihui-bookmarks.html', [{ name: 'HTML', extensions: ['html'] }])
    if (!path) return
    const res = await exportDockedBrowserHtmlBookmarks(path)
    if (res.error) {
      toast.error(twRef.current('libraryExportFailed', { error: res.error }))
      return
    }
    toast.success(twRef.current('libraryExportDone', { count: res.count ?? 0 }))
  }, [])

  const handleScreenshot = React.useCallback(async () => {
    setPageToolsMenu(null)
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const path = await pickSavePath(`page-${stamp}.png`, [{ name: 'PNG', extensions: ['png'] }])
    if (!path) {
      toast.info(twRef.current('pageScreenshotPickFailed'))
      return
    }
    try {
      const res = await captureDockedBrowserScreenshot()
      const b64 = res.ok && res.screenshot ? res.screenshot : ''
      if (!b64) throw new Error(res.error || 'empty screenshot')
      const err = await saveDockedBrowserBase64(path, b64)
      if (err) throw new Error(err)
      toast.success(twRef.current('pageScreenshotSaved', { path }))
    } catch (e) {
      toast.error(
        twRef.current('pageScreenshotFailed', {
          error: toFriendlyOr(e, twRef.current('unknownError')),
        }),
      )
    }
  }, [])

  const handleFullPageScreenshot = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    try {
      const res = await captureDockedBrowserFullScreenshot()
      if (!res.ok || !res.path) throw new Error(res.error || 'empty full screenshot')
      const key = res.truncated ? 'pageFullScreenshotTruncated' : 'pageFullScreenshotSaved'
      toast.success(twRef.current(key, { path: res.path }))
    } catch (e) {
      toast.error(
        twRef.current('pageFullScreenshotFailed', {
          error: toFriendlyOr(e, twRef.current('unknownError')),
        }),
      )
    }
  }, [isDockedMode])

  const handleSendScreenshotToChat = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    try {
      const res = await captureDockedBrowserScreenshot()
      const b64 = res.ok && res.screenshot ? res.screenshot : ''
      if (!b64) throw new Error(res.error || 'empty screenshot')
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      const safeTitle = (title || twRef.current('pageFallback'))
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40)
      const delivered = await deliverDockedScreenshotToChat(
        b64,
        twRef.current('screenshotFilename', {
          title: safeTitle || twRef.current('pageFallback'),
          stamp,
        }),
      )
      if (!delivered) {
        toast.error(twRef.current('chatUnavailable'))
        return
      }
      toast.success(twRef.current('sendScreenshotDone'))
    } catch (e) {
      toast.error(
        twRef.current('sendScreenshotFailed', {
          error: toFriendlyOr(e, twRef.current('unknownError')),
        }),
      )
    }
  }, [isDockedMode, title])

  const handleSendPageToChat = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const res = await getDockedBrowserPageContext()
    if (!res.ok) {
      toast.error(twRef.current('sendPageFailed', { error: res.error ?? '' }))
      return
    }
    const text = buildDockedPageReference(
      res.context,
      { title, url },
      {
        pageHeader: tr('refPageHeader'),
        title: tr('refTitle', { value: '{value}' }),
        url: tr('refUrl', { value: '{value}' }),
        description: tr('refDescription', { value: '{value}' }),
        selectionHeader: tr('refSelectionHeader'),
        bodyHeader: tr('refBodyHeader'),
      },
    )
    if (!text) {
      toast.info(twRef.current('sendPageEmpty'))
      return
    }
    const delivered = await deliverDockedReferenceToChat(text)
    if (!delivered) {
      toast.error(twRef.current('chatUnavailable'))
      return
    }
    toast.success(twRef.current('sendPageDone'))
  }, [isDockedMode, title, url])

  const handleSavePage = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const safeName =
      (title || '')
        .replace(/[\\/:*?"<>|]/g, '_')
        .trim()
        .slice(0, 60) || 'page'
    const path = await pickSavePath(`${safeName}.mhtml`, [
      { name: twRef.current('archiveMhtmlName'), extensions: ['mhtml', 'mht'] },
      { name: twRef.current('htmlName'), extensions: ['html', 'htm'] },
    ])
    if (!path) {
      toast.info(twRef.current('pageSavePickFailed'))
      return
    }
    const err = await saveDockedBrowserPage(path)
    if (err) toast.error(twRef.current('pageSaveFailed', { error: err }))
    else toast.success(twRef.current('pageSaveSuccess', { path }))
  }, [isDockedMode, title])

  const handleExportMarkdown = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const safeName =
      (title || '')
        .replace(/[\\/:*?"<>|]/g, '_')
        .trim()
        .slice(0, 60) || 'page'
    const path = await pickSavePath(`${safeName}.md`, [{ name: 'Markdown', extensions: ['md'] }])
    if (!path) {
      toast.info(twRef.current('pageSavePickFailed'))
      return
    }
    const res = await saveDockedBrowserMarkdown(path)
    if (!res.ok) {
      toast.error(twRef.current('pageMarkdownFailed', { error: res.error ?? '' }))
    } else {
      toast.success(twRef.current('pageMarkdownSaved', { path, chars: res.chars }))
    }
  }, [isDockedMode, title])

  const handleExportSession = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const safeName =
      (title || '')
        .replace(/[\\/:*?"<>|]/g, '_')
        .trim()
        .slice(0, 60) || 'site'
    const path = await pickSavePath(`${safeName}.ihui-session.json`, [
      { name: twRef.current('sessionSnapshotName'), extensions: ['json'] },
    ])
    if (!path) {
      toast.info(twRef.current('pageSavePickFailed'))
      return
    }
    const res = await saveDockedBrowserSession(path)
    if (!res.ok) {
      toast.error(twRef.current('sessionExportFailed', { error: res.error ?? '' }))
    } else {
      toast.success(
        twRef.current('sessionExportSaved', {
          path,
          cookies: res.cookieCount ?? 0,
          local: res.localStorageCount ?? 0,
          session: res.sessionStorageCount ?? 0,
        }),
      )
    }
  }, [isDockedMode, title])

  const handleImportSession = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const path = await pickFile([
      { name: twRef.current('sessionSnapshotName'), extensions: ['json'] },
    ])
    if (!path) {
      toast.info(twRef.current('sessionImportPickCancelled'))
      return
    }
    const res = await importDockedBrowserSession(path)
    if (!res.ok) {
      toast.error(twRef.current('sessionImportFailed', { error: res.error ?? '' }))
      return
    }
    toast.success(
      twRef.current('sessionImportSaved', {
        cookies: res.cookieCount ?? 0,
        local: res.localStorageCount ?? 0,
        session: res.sessionStorageCount ?? 0,
      }),
    )
    await dockedBrowserReload()
  }, [isDockedMode])

  const handleViewSource = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const src = await getDockedBrowserPageSource()
    if (src === null) {
      toast.error(twRef.current('pageSourceFailed'))
      return
    }
    setSourceText(src)
    setSourceOpen(true)
  }, [isDockedMode])

  const handleReaderToggle = React.useCallback(async () => {
    if (!isDockedMode) return
    setPageToolsMenu(null)
    const res = await dockedBrowserReaderMode({
      labels: {
        title: twRef.current('pageToolsReader'),
        exit: twRef.current('readerExit'),
        empty: twRef.current('readerEmpty'),
        fontSmaller: twRef.current('readerFontSmaller'),
        fontLarger: twRef.current('readerFontLarger'),
      },
      dark: typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    })
    if (!res.ok) {
      toast.error(twRef.current('readerFailed', { error: res.error ?? '' }))
      return
    }
    toast.success(twRef.current(res.on ? 'readerOn' : 'readerOff'))
  }, [isDockedMode])

  const handleTranslateToggle = React.useCallback(async () => {
    if (!isDockedMode || translatingPage) return
    setPageToolsMenu(null)
    setTranslatingPage(true)
    const toastId = toast.loading(twRef.current('pageToolsTranslating'))
    try {
      const res = await dockedBrowserTranslatePage(translateTarget)
      if (res.error) {
        toast.error(twRef.current('pageToolsTranslateFailed', { error: res.error }), {
          id: toastId,
        })
        return
      }
      if (res.state === 'restored') {
        toast.success(twRef.current('pageToolsTranslateRestored'), { id: toastId })
        return
      }
      if (res.state === 'noop' || res.count === 0) {
        toast.info(twRef.current('pageToolsTranslateNoop'), { id: toastId })
        return
      }
      if (res.truncated) {
        toast.success(twRef.current('pageToolsTranslatedPartial', { count: res.count }), {
          id: toastId,
        })
        return
      }
      toast.success(twRef.current('pageToolsTranslated', { count: res.count }), { id: toastId })
    } finally {
      setTranslatingPage(false)
    }
  }, [isDockedMode, translatingPage, translateTarget])

  const handleSiteModeToggle = React.useCallback(async () => {
    if (!isDockedMode || switchingSiteMode) return
    setPageToolsMenu(null)
    setSwitchingSiteMode(true)
    try {
      const res = await setDockedBrowserSiteMode(!siteModeMobile)
      if (res.error) {
        toast.error(res.error.includes('不支持') ? twRef.current('siteModeUnavailable') : res.error)
        return
      }
      setSiteModeMobile(res.mobile)
      toast.success(
        twRef.current(res.mobile ? 'siteModeSwitchedMobile' : 'siteModeSwitchedDesktop'),
      )
    } finally {
      setSwitchingSiteMode(false)
    }
  }, [isDockedMode, siteModeMobile, switchingSiteMode])

  const toggleDockTabMute = React.useCallback(
    async (id: number) => {
      const target = dockTabs.find((t) => t.id === id)
      const nextMuted = !target?.muted
      const err = await dockedBrowserTabAction(id, nextMuted ? 'mute' : 'unmute')
      if (err) {
        toast.error(twRef.current('tabActionFailed', { error: err }))
        return
      }
      toast.success(twRef.current(nextMuted ? 'tabMuted' : 'tabUnmuted'))
      setDockTabs(await getDockedBrowserTabs())
    },
    [dockTabs],
  )

  const toggleDockTabPin = React.useCallback(
    async (id: number) => {
      const target = dockTabs.find((t) => t.id === id)
      const nextPinned = !target?.pinned
      const err = await dockedBrowserTabAction(id, nextPinned ? 'pin' : 'unpin')
      if (err) {
        toast.error(twRef.current('tabActionFailed', { error: err }))
        return
      }
      toast.success(twRef.current(nextPinned ? 'tabPinned' : 'tabUnpinned'))
      setDockTabs(await getDockedBrowserTabs())
    },
    [dockTabs],
  )

  const closeDockTabsByIds = React.useCallback(
    async (ids: number[]) => {
      for (const id of ids) {
        const closing = dockTabs.find((t) => t.id === id)
        if (closing?.url && closing.url !== 'about:blank') {
          closedDockUrlsRef.current.push(closing.url)
        }
        await dockedBrowserCloseTab(id)
      }
    },
    [dockTabs],
  )

  const handleDockTabContextMenu = React.useCallback(
    (e: React.MouseEvent, tab: DockedBrowserTab) => {
      e.preventDefault()
      e.stopPropagation()
      const pr = panelRef.current?.getBoundingClientRect()
      const x = e.clientX - (pr?.left ?? 0)
      const y = e.clientY - (pr?.top ?? 0)
      setTabMenu({
        id: tab.id,
        x: Math.max(4, Math.min(x, (pr?.width ?? 800) - 208)),
        y: Math.max(4, Math.min(y, (pr?.height ?? 600) - 320)),
      })
    },
    [],
  )

  const handleCopyText = React.useCallback(
    async (text: string, successText: string): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(text)
        toast.success(successText)
        return true
      } catch {
        try {
          const ta = document.createElement('textarea')
          ta.value = text
          ta.style.position = 'fixed'
          ta.style.opacity = '0'
          document.body.appendChild(ta)
          ta.select()
          const ok = document.execCommand('copy')
          ta.remove()
          if (!ok) throw new Error('copy-failed')
          toast.success(successText)
          return true
        } catch {
          toast.error(twRef.current('copyFailed'))
          return false
        }
      }
    },
    [],
  )

  const handleContextCopy = React.useCallback(
    (text: string, successText: string) => {
      setPageContextMenu(null)
      if (!text) return
      void handleCopyText(text, successText)
    },
    [handleCopyText],
  )

  const handleContextSearchSelection = React.useCallback(async () => {
    const selection = pageContextMenu?.selection ?? ''
    setPageContextMenu(null)
    if (!selection) return
    const err = await dockedBrowserNewTab(searchEngineUrl(selection, browserSettings.searchEngine))
    if (err) toast.error(err)
  }, [browserSettings.searchEngine, pageContextMenu])

  const handleContextSendSelection = React.useCallback(async () => {
    const selection = pageContextMenu?.selection ?? ''
    setPageContextMenu(null)
    if (!selection) {
      toast.info(twRef.current('sendPageEmpty'))
      return
    }
    const text = buildDockedSelectionReference(
      selection,
      { title, url },
      {
        pageHeader: tr('refPageHeader'),
        title: tr('refTitle', { value: '{value}' }),
        url: tr('refUrl', { value: '{value}' }),
        description: tr('refDescription', { value: '{value}' }),
        selectionHeader: tr('refSelectionHeader'),
        bodyHeader: tr('refBodyHeader'),
      },
    )
    if (!text) {
      toast.info(twRef.current('sendPageEmpty'))
      return
    }
    const delivered = await deliverDockedReferenceToChat(text)
    if (!delivered) {
      toast.error(twRef.current('chatUnavailable'))
      return
    }
    toast.success(twRef.current('contextSelectionSent'))
  }, [pageContextMenu, title, url])

  const handleContextOpenInNewTab = React.useCallback(async (target: string) => {
    setPageContextMenu(null)
    if (!target) return
    const err = await dockedBrowserNewTab(target)
    if (err) toast.error(err)
  }, [])

  const handleContextSelectAll = React.useCallback(async () => {
    setPageContextMenu(null)
    const err = await dockedBrowserSelectAll()
    if (err) toast.error(err)
  }, [])

  const handleContextRefresh = React.useCallback(() => {
    setPageContextMenu(null)
    handleReload()
  }, [handleReload])

  const handleSaveQrImage = React.useCallback(
    async (dataUrl: string) => {
      const comma = dataUrl.indexOf(',')
      const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : ''
      if (!base64) {
        toast.error(twRef.current('qrDialogSaveFailed', { error: '' }))
        return
      }
      const safeName =
        (title || '')
          .replace(/[\\/:*?"<>|]/g, '_')
          .trim()
          .slice(0, 60) || 'page'
      const path = await pickSavePath(`${safeName}-qr.png`, [{ name: 'PNG', extensions: ['png'] }])
      if (!path) {
        toast.info(twRef.current('qrDialogSaveCancelled'))
        return
      }
      const err = await saveDockedBrowserBase64(path, base64)
      if (err) toast.error(twRef.current('qrDialogSaveFailed', { error: err }))
      else toast.success(twRef.current('qrDialogSaved'))
    },
    [title],
  )

  // 收藏 / 历史:停靠档读完整书签存储(与 Chrome/Edge 导入共用),Web 档仍走本站 store。
  const effectiveFavorites = React.useMemo(
    () =>
      isDockedMode
        ? dockLibrary.bookmarks.map((b) => ({ url: b.url, title: b.title, addedAt: b.createdAt }))
        : favorites,
    [isDockedMode, dockLibrary.bookmarks, favorites],
  )
  const effectiveRecentUrls = React.useMemo(
    () =>
      isDockedMode
        ? dockLibrary.history.map((h) => ({ url: h.url, title: h.title, visitedAt: h.visitedAt }))
        : recentUrls,
    [isDockedMode, dockLibrary.history, recentUrls],
  )
  const activeDock = isDockedMode ? (dockTabs.find((t) => t.active) ?? null) : null
  const currentUrl = activeDock?.url || url
  const currentTitle = activeDock ? dockTabLabel(activeDock) : title
  const isFavorite = effectiveFavorites.some((f) => f.url === currentUrl)
  const handleToggleFavorite = React.useCallback(() => {
    if (isDockedMode) {
      if (!currentUrl) return
      void (async () => {
        const existing = dockLibrary.bookmarks.find((b) => b.url === currentUrl)
        if (existing) {
          const err = await deleteDockedBrowserBookmark(existing.id)
          if (err) toast.error(err)
        } else {
          const res = await addDockedBrowserBookmark(currentUrl, currentTitle || currentUrl)
          if (res.error) {
            toast.error(twRef.current('bookmarkAddFailed', { error: res.error }))
          } else {
            toast.success(twRef.current('bookmarkAdded'))
          }
        }
        await refreshDockLibrary()
      })()
      return
    }
    if (!url) return
    if (isFavorite) removeFavorite(url)
    else addFavorite(url, title ?? url)
  }, [
    isDockedMode,
    dockLibrary.bookmarks,
    currentUrl,
    currentTitle,
    isFavorite,
    addFavorite,
    removeFavorite,
    refreshDockLibrary,
  ])
  const handleRemoveFavorite = React.useCallback(
    (target: string) => {
      if (isDockedMode) {
        void (async () => {
          const existing = dockLibrary.bookmarks.find((b) => b.url === target)
          if (existing) {
            const err = await deleteDockedBrowserBookmark(existing.id)
            if (err) toast.error(err)
          }
          await refreshDockLibrary()
        })()
        return
      }
      removeFavorite(target)
    },
    [isDockedMode, dockLibrary.bookmarks, removeFavorite, refreshDockLibrary],
  )

  const renderPermissionRows = (origin: string, perms: Record<string, boolean>) => (
    <div className="space-y-1">
      {PERMISSION_KINDS.map((kind) => {
        const allowed = !!perms[kind]
        return (
          <div
            key={kind}
            className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-muted/50"
          >
            <span className="text-label text-foreground">{permissionLabel(kind)}</span>
            <Button
              type="button"
              size="2xs"
              variant={allowed ? 'default' : 'tertiary'}
              aria-pressed={allowed}
              aria-label={`${permissionLabel(kind)} · ${origin}：${allowed ? tw('permissionAllow') : tw('permissionBlock')}`}
              onClick={() => void handleSetPermission(origin, kind, !allowed)}
              className="min-w-16"
            >
              {allowed ? tw('permissionAllow') : tw('permissionBlock')}
            </Button>
          </div>
        )
      })}
    </div>
  )

  const cycleDockTab = React.useCallback(
    (direction: 1 | -1) => {
      if (isDockedMode) {
        if (dockTabs.length < 2) return
        const index = dockTabs.findIndex((t) => t.active)
        const next = dockTabs[(index + direction + dockTabs.length) % dockTabs.length]
        if (next) handleDockTabSelect(next.id)
        return
      }
      if (tabs.length < 2) return
      const index = tabs.findIndex((t) => t.id === activeTabId)
      const next = tabs[(index + direction + tabs.length) % tabs.length]
      if (next) setActiveTab(next.id)
    },
    [activeTabId, dockTabs, handleDockTabSelect, isDockedMode, setActiveTab, tabs],
  )
  const handleNewTabShortcut = React.useCallback(() => {
    if (isDockedMode) handleDockTabNew()
    else newTab()
  }, [handleDockTabNew, isDockedMode, newTab])
  const handleCloseTabShortcut = React.useCallback(() => {
    if (isDockedMode) {
      const activeDock = dockTabs.find((t) => t.active)
      if (activeDock) handleDockTabClose(activeDock.id)
      return
    }
    if (activeTabId) closeTab(activeTabId)
  }, [activeTabId, closeTab, dockTabs, handleDockTabClose, isDockedMode])
  const handleReopenTabShortcut = React.useCallback(() => {
    if (isDockedMode) {
      const url = closedDockUrlsRef.current.pop()
      if (!url) {
        toast.info(twRef.current('reopenNone'))
        return
      }
      void runDockAction(() => dockedBrowserNewTab(url))
      return
    }
    newTab()
  }, [isDockedMode, newTab, runDockAction])

  // 页面有焦点时（焦点在原生子 webview 里）父 React 收不到按键：
  // Rust 侧 AcceleratorKeyPressed 把浏览器快捷键转成这个事件，这里执行同一套动作。
  React.useEffect(() => {
    if (!desktop) return
    let alive = true
    let off: (() => void) | undefined
    void import('@tauri-apps/api/event')
      .then(({ listen }) =>
        listen<{ action?: string }>('embedded-browser://dock-shortcut', (event) => {
          if (!alive) return
          switch (event.payload?.action) {
            case 'find':
              openFind()
              break
            case 'focus-address':
              focusAddressBar()
              break
            case 'reload':
              handleReload()
              break
            case 'hard-reload':
              handleHardReload()
              break
            case 'back':
              handleBack()
              break
            case 'forward':
              handleForward()
              break
            case 'devtools':
              if (isDockedMode) void runDockAction(dockedBrowserDevtools)
              break
            case 'zoom-in':
              void applyZoom('in')
              break
            case 'zoom-out':
              void applyZoom('out')
              break
            case 'zoom-reset':
              void applyZoom('reset')
              break
            case 'new-tab':
              handleNewTabShortcut()
              break
            case 'reopen-tab':
              handleReopenTabShortcut()
              break
            case 'close-tab':
              handleCloseTabShortcut()
              break
            case 'next-tab':
              cycleDockTab(1)
              break
            case 'prev-tab':
              cycleDockTab(-1)
              break
            case 'favorite':
              handleToggleFavorite()
              break
            case 'history':
              openLibrary('history')
              break
            case 'downloads':
              openDownloads()
              break
            case 'print':
              void dockedBrowserPrint().then((err) => err && toast.error(err))
              break
            case 'save-page':
              void handleSavePage()
              break
            case 'view-source':
              void handleViewSource()
              break
            case 'clear-data':
              openSettings()
              break
            case 'tab-1':
            case 'tab-2':
            case 'tab-3':
            case 'tab-4':
            case 'tab-5':
            case 'tab-6':
            case 'tab-7':
            case 'tab-8': {
              const idx = Number(event.payload?.action.slice(4)) - 1
              const target = dockTabs[idx]
              if (target) handleDockTabSelect(target.id)
              break
            }
            case 'tab-last': {
              const target = dockTabs[dockTabs.length - 1]
              if (target) handleDockTabSelect(target.id)
              break
            }
            default:
              break
          }
        }),
      )
      .then((unlisten) => {
        if (alive) off = unlisten
        else unlisten()
      })
      .catch(() => {
        /* 非 Tauri 或事件插件未就绪：不影响面板 */
      })
    return () => {
      alive = false
      off?.()
    }
  }, [
    applyZoom,
    cycleDockTab,
    desktop,
    dockTabs,
    focusAddressBar,
    handleBack,
    handleCloseTabShortcut,
    handleDockTabSelect,
    handleForward,
    handleHardReload,
    handleNewTabShortcut,
    handleReopenTabShortcut,
    handleReload,
    handleSavePage,
    handleToggleFavorite,
    handleViewSource,
    isDockedMode,
    openDownloads,
    openFind,
    openLibrary,
    openSettings,
    runDockAction,
  ])

  // 页面里的 target=_blank / window.open 已由 Rust 侧 on_navigation / NewWindowRequested
  // 直接开成内部标签并绑定 opener，不再经过前端事件（旧的 dock-new-window 监听已清理）。
  // 2026-12-17 规则:独立窗只能由用户主动点「弹出窗口」打开;
  // 程序自动打开(打开方式/账号后台/SSO/签到)一律走工作区标签。
  // 工作区三态(2026-12-03 用户要求「全屏」「悬浮」可用):
  // dock = 停在主界面工作区内 / full = 铺满工作区可用区 / float = 浮在工作区右下。
  // 三态共用同一棵 DOM,只换外层定位 —— 原生子窗按 dockHost 的矩形跟随,不需要第二条通道。
  // 2026-12-29:外层 .work-panel-scope(container-type:inline-size)是工作区可用区的边界容器,
  // 三态的 fixed/absolute 与 cqw 都以「工作区可用区」为包含块量:悬浮 72cqw=72% 工作区宽(不再等于 72vw
  // 伸出去盖住 AI 面板),全屏 inset-0 落在工作区可用区内(不盖顶栏/侧栏/ AI 面板);三态都要
  // pointer-events-auto(外层 scope 设 pointer-events:none,悬浮态下方卡片仍可点)。
  const [panelLayout, setPanelLayout] = React.useState<'dock' | 'full' | 'float'>('dock')
  const panelLayoutClass = React.useMemo(() => {
    if (panelLayout === 'full')
      return 'fixed inset-0 z-[1000] pointer-events-auto rounded-none bg-shell-panel'
    if (panelLayout === 'float')
      return 'fixed right-4 top-16 bottom-16 z-[1000] pointer-events-auto w-[min(920px,72cqw)] rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg'
    // 停靠档必须与 MainShell 工作区卡片共用同一套几何：全断点 wrapper 是
    // pb-2 pr-2 pl-[var(--topbar-content-left)]（左侧口径全断点只吃这一条变量），卡片 rounded-xl。
    // 旧写法 absolute inset-0 直接铺满 work-area-content，比工作区卡片多出左/下 8px，
    // 原生停靠页再沿用宿主矩形就会压出工作区、看起来像没有绑在工作区上。
    // 左侧内缩必须与卡片同吃 --topbar-content-left：不得再写 ml-2 或 min-[640px]: 断点覆盖，
    // 否则窄视口(<640px)下卡片贴左缘 0px、停靠面板却缩进 8px → 左右错位。
    return 'absolute inset-0 z-[1000] pointer-events-auto mr-2 mb-2 ml-[var(--topbar-content-left)] rounded-xl bg-shell-panel'
  }, [panelLayout])

  // 2026-08-01 架构改动:删除 maxAvailableWidth / effectiveWidth / handleResize / 空间不足自动关闭逻辑
  // 原因:WebWorkPanel 从右列独立面板改为 absolute inset-0 覆盖 work-area children,
  // 不再需要固定宽度 + resize handle + 空间不足自动关闭(由父容器 work-area 控制宽度)
  const effectiveOpen = mounted && open

  // 2026-12-28 李总定规：浏览器页面打开时自动给网页让位 ——
  // 左侧 AI 面板自动最小化（停靠态 open=false = 只留拖拽手柄条）、左侧侧边栏自动收回（折叠成图标条）；
  // 浏览器页关掉/切走时，只恢复「被这次自动收起」的那两样（用户自己原本就收着的不动）。
  const isBrowserPageOpen = effectiveOpen && activeTab?.type === 'browser'
  React.useEffect(() => {
    if (!isBrowserPageOpen) return
    let restoreAi = false
    let restoreSidebar = false
    try {
      const ai = useAiPanelStore.getState()
      // 仅停靠档（open 是唯一可见开关）才自动最小化；浮窗档/窄屏档不动（那里 open 是整块隐藏语义）。
      if (ai.open && !ai.floatMode) {
        restoreAi = true
        useAiPanelStore.setState({ open: false })
      }
      // 侧边栏：只有「原本没折叠」才发收回信号并记下待恢复；原本折叠着的不抢用户偏好。
      if (readStoredSidebarCollapsed() !== true) {
        restoreSidebar = true
        requestSidebarCollapsed(true)
      }
    } catch {
      /* SSR/非浏览器环境：忽略 */
    }
    return () => {
      if (restoreAi) useAiPanelStore.setState({ open: true })
      if (restoreSidebar) requestSidebarCollapsed(false)
    }
  }, [isBrowserPageOpen])

  // SSO 兜底登录成功 → 外部桥接发事件收起停靠浏览器(原生层已由桥接销毁,
  // 这里负责把面板里的 docked Tab 一并关掉,否则面板会把它重新铺回来)。
  React.useEffect(() => {
    const onClose = () => {
      for (const t of useWorkPanelStore.getState().tabs) {
        if (t.state.mode === 'docked') closeTab(t.id)
      }
      closePanel()
    }
    window.addEventListener('ihui:close-docked-browser', onClose)
    return () => window.removeEventListener('ihui:close-docked-browser', onClose)
  }, [closeTab, closePanel])

  // 停靠 webview 的**唯一**生命周期所有者(2026-10-24 二次收口):以前只有签到页
  // 自己在量矩形/开窗,导致「+ 菜单/对话链接」开的 docked Tab 没人把原生层铺上去。
  // 现在统一到面板:激活 Tab 是 docked 且面板可见 ⇒ 量宿位矩形并开窗(之后只校正);
  // 切走 Tab / 关面板 / 卸载 ⇒ 收窗。宿位 `[data-ihui-dock-host]` 就是下面渲染的 div。
  //
  // 状态存 ref 而不是 effect 局部变量(2026-10-24 修):Tabs 每次 store 更新都是新对象,
  // 旧实现以 dockedTab 对象为依赖,任何更新都会 cleanup(收窗)+ 重开(重新导航到 Tab 里
  // 记的 URL),表现为"刚点过的页面自己跳回初始 URL"与幽灵窗。依赖只留 id/url 标量。
  const dockedTab = activeTab?.state.mode === 'docked' ? activeTab : null
  const dockedTabId = dockedTab?.id
  const dockedTabUrl = dockedTab?.url
  const dockTabsRef = React.useRef<DockedBrowserTab[]>([])
  dockTabsRef.current = dockTabs
  // 停靠浏览器唯一的几何来源是 `[data-ihui-dock-host]` 自身的可视矩形：
  // ResizeObserver / MutationObserver 触发按帧合帧测量，矩形 + 遮挡区没变就不再发 IPC。
  const dockedRef = React.useRef<{
    open: boolean
    url: string
    rect?: DockRect
    sig?: string
    /** 上次是被「切到别的页面标签」收起的:重开时只恢复,不把页面导回 Tab 记的 URL。 */
    paused?: boolean
  }>({ open: false, url: '' })
  // 面板随路由卸载时 React 不会执行依赖 effect 的“收窗唯一出口”(那只在组件存活期内
  // 监听 dockedVisible/effectiveOpen 变化)。若此时不停掉原生子窗，它会作为幽灵窗继续
  // 压在工作区/首页上，遮住其他容器——离开路由必须在卸载清理里关闭原生停靠层。
  const dockUnmountedRef = React.useRef(false)
  React.useEffect(() => {
    dockUnmountedRef.current = false
    return () => {
      dockUnmountedRef.current = true
      if (dockedRef.current.open) {
        dockedRef.current = { open: false, url: '' }
        void closeDockedBrowser()
      }
    }
  }, [])
  React.useEffect(() => {
    if (!dockedTabId || !effectiveOpen || !desktop) return
    const targetUrl = dockedTabUrl || 'about:blank'
    let stopped = false
    let busy = false
    let lastHidden = false
    const sync = async () => {
      if (stopped || busy) return
      // 窗口隐藏(最小化/托盘)时不量不落位；回到前台后 visibilitychange / 兜底轮询立刻补上。
      if (document.visibilityState === 'hidden') return
      const panel = panelRef.current
      const host = panel?.querySelector<HTMLElement>('[data-ihui-dock-host]') ?? null
      const rect = host && panel ? measureDockHostGeometry(host, panel) : null
      if (!rect) {
        if (lastHidden || !dockedRef.current.open) return
        lastHidden = true
        busy = true
        try {
          const st = dockedRef.current
          dockedRef.current = { ...st, rect: undefined, sig: undefined }
          await setDockedBrowserBounds({
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            radius: 0,
            occluders: [],
          })
        } catch (e) {
          console.warn('[work-panel] docked hide failed:', e)
        } finally {
          busy = false
        }
        return
      }
      lastHidden = false
      if (!host || !panel) return
      const occluders = collectDockOccluders(host, panel, rect)
      const sig = dockLayoutSignature(rect, occluders)
      const st = dockedRef.current
      if (st.open) {
        const urlChanged = st.url !== targetUrl
        const geomChanged = st.sig !== sig || !st.rect
        if (!urlChanged && !geomChanged) return
        busy = true
        try {
          let nextUrl = st.url
          if (urlChanged) {
            const nativeUrl = dockTabsRef.current.find((t) => t.active)?.url
            nextUrl = targetUrl
            if (nativeUrl !== targetUrl) {
              await runDockAction(() => dockedBrowserNavigate(targetUrl))
            }
          }
          if (geomChanged) {
            await setDockedBrowserBounds({ ...rect, occluders })
          }
          dockedRef.current = {
            ...st,
            url: nextUrl,
            rect: geomChanged ? rect : st.rect,
            sig: geomChanged ? sig : st.sig,
          }
        } catch (e) {
          console.warn('[work-panel] docked sync failed:', e)
        } finally {
          busy = false
        }
        return
      }
      // 从「切走再切回」恢复时不要导航:会话里那个页面就是用户离开时的样子
      busy = true
      try {
        const err = await openDockedBrowser(targetUrl, { ...rect, occluders }, !st.paused)
        if (err) {
          console.warn('[work-panel] docked open failed:', err)
          return
        }
        // 打开命令跨越了卸载：原生窗已建好但面板已经离开路由，立刻收回避免幽灵遮挡。
        if (dockUnmountedRef.current) {
          void closeDockedBrowser()
          return
        }
        let appliedSig = dockLayoutSignature(rect, [])
        if (occluders.length > 0) {
          await setDockedBrowserBounds({ ...rect, occluders })
          appliedSig = sig
        }
        dockedRef.current = { open: true, url: targetUrl, rect, sig: appliedSig }
      } catch (e) {
        console.warn('[work-panel] docked sync failed:', e)
      } finally {
        busy = false
      }
    }
    let syncRaf: number | null = null
    const scheduleSync = () => {
      if (stopped || syncRaf !== null) return
      syncRaf = window.requestAnimationFrame(() => {
        syncRaf = null
        if (!stopped) void sync()
      })
    }
    void sync()
    window.addEventListener('resize', scheduleSync)
    const panel = panelRef.current
    const host = panel?.querySelector<HTMLElement>('[data-ihui-dock-host]') ?? null
    const workArea = document.getElementById('work-area-portal-root')
    const ro = new ResizeObserver(scheduleSync)
    if (host) ro.observe(host)
    if (panel) ro.observe(panel)
    if (workArea) ro.observe(workArea)
    const mo = new MutationObserver(scheduleSync)
    if (document.body) {
      mo.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'open', 'data-state', 'aria-hidden'],
      })
    }
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') scheduleSync()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    // 兜底轮询：RO/MO 覆盖不到的情况（父级 transform 动画等）也把原生层拉回宿主矩形。
    const timer = setInterval(() => void sync(), 1200)
    return () => {
      stopped = true
      if (syncRaf !== null) window.cancelAnimationFrame(syncRaf)
      window.removeEventListener('resize', scheduleSync)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      ro.disconnect()
      mo.disconnect()
      clearInterval(timer)
      // 这里**不**收窗:依赖变化(切 Tab 再切回)不该销毁原生层,
      // 收窗只由下面唯一出口决定。
    }
  }, [dockedTabId, dockedTabUrl, effectiveOpen, desktop, runDockAction, panelLayout])

  // 收窗唯一出口(2026-10-25 分两种):
  // - 切到工作区别的页面标签 ⇒ 只隐藏冻结,**保留多标签与页面状态**,切回来原样恢复;
  // - 整个面板收起 / 「浏览器」页面标签被关 ⇒ 彻底销毁(否则会留下盖在工作区上的幽灵窗)。
  const dockedVisible = !!dockedTab && effectiveOpen
  React.useEffect(() => {
    if (dockedVisible || !dockedRef.current.open) return
    dockedRef.current = { open: false, url: '', paused: effectiveOpen }
    void (effectiveOpen ? closeDockedBrowser() : destroyDockedBrowser())
  }, [dockedVisible, effectiveOpen])

  // 停靠档地址栏跟随真实落点(登录跳转会换 URL);用户正在输入时不覆盖。
  // 2026-12-17 对标 Chrome（事件驱动取代轮询）：上面的 `embedded-browser://dock-tabs`
  // 订阅在切换标签/换地址时会直接推 addressInput；这里只做 8s 兜底（事件丢失/监听就绪前），
  // 不再每 1.5s 打一次 IPC。
  React.useEffect(() => {
    if (!effectiveOpen || !isDockedMode) return
    let stopped = false
    const timer = setInterval(() => {
      // 后台(隐藏)不轮询地址栏:回到前台下一拍自然会追上。
      if (document.visibilityState === 'hidden') return
      void (async () => {
        const live = await getDockedBrowserUrl()
        if (stopped || !live) return
        if (document.activeElement?.tagName === 'INPUT') return
        if (live !== useWorkPanelStore.getState().addressInput) {
          useWorkPanelStore.getState().setAddressInput(live)
        }
      })()
    }, 8000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [effectiveOpen, isDockedMode])

  // Tab 栏数据(映射为 UI 组件需要的格式)
  const uiTabs: WorkPanelTabItem[] = React.useMemo(
    () =>
      // 停靠档固定显示「浏览器」(2026-10-24 用户要求):全 App 只有这一个浏览器
      // 标签窗口,标题跟着页面走会让人以为"又开了一个浏览器"。
      tabs.map((t) => ({
        id: t.id,
        title: t.state.mode === 'docked' ? tw('browserTab') : t.title || t.url || tw('untitledTab'),
        type: t.type,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next-intl 4.13.4 的 t 每次渲染换新引用(实测 same=false),补进依赖会让本 effect 每渲染重跑
    [tabs],
  )

  const handleDockTabListKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      const tabButtons = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'),
      )
      if (tabButtons.length === 0) return
      const currentIndex = tabButtons.indexOf(document.activeElement as HTMLElement)
      let nextIndex = -1
      if (event.key === 'ArrowRight') {
        nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % tabButtons.length
      } else if (event.key === 'ArrowLeft') {
        nextIndex =
          currentIndex < 0
            ? tabButtons.length - 1
            : (currentIndex - 1 + tabButtons.length) % tabButtons.length
      } else if (event.key === 'Home') {
        nextIndex = 0
      } else if (event.key === 'End') {
        nextIndex = tabButtons.length - 1
      }
      if (nextIndex < 0) return
      event.preventDefault()
      event.stopPropagation()
      const nextTab = dockTabs[nextIndex]
      if (!nextTab) return
      if (!nextTab.active) handleDockTabSelect(nextTab.id)
      tabButtons[nextIndex]?.focus({ preventScroll: true })
    },
    [dockTabs, handleDockTabSelect],
  )

  // 停靠档的原生标签条(单独一排,经 WorkPanel 的 topSlot 渲染在工具条之上):
  // 内置 tab 行此时置空(tabs 传 []),所以整个面板只有这一排标签 —— 2026-12-03 用户「不能两排」。
  const dockActiveContainerName =
    dockContainers.find((c) => c.id === dockActiveContainer)?.name ||
    (dockActiveContainer === 'default' ? tr('dockContainerDefault') : dockActiveContainer)
  const dockTabStrip = isDockedMode ? (
    <div data-ihui-dock-strip className="flex shrink-0 items-center gap-2 bg-muted/30 px-2 py-1">
      <div
        role="tablist"
        aria-label={tw('browserTabsAria')}
        aria-orientation="horizontal"
        tabIndex={-1}
        onKeyDown={handleDockTabListKeyDown}
        className="hover-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {dockTabs.map((t) => (
          <div
            key={t.id}
            draggable
            onDragStart={(e) => {
              setDragTabId(t.id)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', String(t.id))
            }}
            onDragOver={(e) => {
              if (dragTabId !== null && dragTabId !== undefined && dragTabId !== t.id) {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
              }
            }}
            onDrop={(e) => {
              e.preventDefault()
              const from = dragTabId ?? Number(e.dataTransfer.getData('text/plain'))
              setDragTabId(null)
              if (!from || from === t.id) return
              const ids = dockTabs.map((x) => x.id).filter((id) => id !== from)
              const at = ids.indexOf(t.id)
              if (at < 0) return
              ids.splice(at, 0, from)
              const byId = new Map(dockTabs.map((x) => [x.id, x]))
              setDockTabs(ids.map((id) => byId.get(id)).filter(Boolean) as DockedBrowserTab[])
              void runDockAction(() => dockedBrowserReorderTabs(ids))
            }}
            onDragEnd={() => setDragTabId(null)}
            onContextMenu={(e) => handleDockTabContextMenu(e, t)}
            onAuxClick={(e) => {
              // 中键关闭标签：真实浏览器的基础操作，避免只能精准点小叉。
              if (e.button !== 1) return
              e.preventDefault()
              e.stopPropagation()
              handleDockTabClose(t.id)
            }}
            className={cn(
              'group font-[weight:inherit] flex h-7 min-w-0 max-w-[200px] cursor-grab items-center gap-1 rounded-md pl-2.5 pr-1 text-label active:cursor-grabbing',
              t.active
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground',
              t.pinned && 'max-w-[150px]',
            )}
          >
            <Tooltip content={t.title || t.url}>
              <TapTarget
                type="button"
                role="tab"
                aria-selected={t.active}
                tabIndex={t.active ? 0 : -1}
                onClick={() => handleDockTabSelect(t.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              >
                {t.pinned ? <Pin aria-hidden className="h-3 w-3 shrink-0" /> : null}
                {t.container && t.container !== 'default' ? (
                  <Layers
                    aria-hidden
                    className="h-3 w-3 shrink-0 text-brand"
                    data-dock-container-icon={t.container}
                  />
                ) : null}
                {t.favicon ? (
                  <img
                    src={t.favicon}
                    alt=""
                    className="h-3.5 w-3.5 shrink-0 rounded-xs object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : (
                  <Globe aria-hidden className="h-3.5 w-3.5 shrink-0 opacity-60" />
                )}
                <span className="min-w-0 flex-1 truncate">{dockTabLabel(t)}</span>
                {t.muted ? <VolumeX aria-hidden className="h-3 w-3 shrink-0 opacity-70" /> : null}
              </TapTarget>
            </Tooltip>
            <Button
              variant="bare"
              size="icon-3xs"
              type="button"
              aria-label={`${workPanelLabels.closeTab}: ${dockTabLabel(t)}`}
              tabIndex={t.active ? 0 : -1}
              onClick={() => handleDockTabClose(t.id)}
              className={cn(
                'shrink-0 hover:bg-muted',
                !t.active && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
              )}
            >
              <X aria-hidden className="h-3 w-3" />
            </Button>
          </div>
        ))}
        <Tooltip content={workPanelLabels.newTab}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={workPanelLabels.newTab}
            onClick={handleDockTabNew}
          >
            <Plus />
          </Button>
        </Tooltip>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 pl-1">
        <Tooltip content={`${tr('dockContainersTitle')} · ${dockActiveContainerName}`}>
          <Button
            type="button"
            size="xs"
            variant="icon-muted"
            aria-label={`${tr('dockContainersTitle')}: ${dockActiveContainerName}`}
            aria-haspopup="dialog"
            aria-expanded={containerMenu !== null}
            data-testid="dock-containers-trigger"
            className={cn(
              'max-w-28 gap-1 px-1.5 text-label',
              containerMenu && 'bg-accent text-foreground hover:bg-accent',
              dockActiveContainer !== 'default' && 'text-brand',
            )}
            onClick={(e) => {
              if (containerMenu) {
                setContainerMenu(null)
                return
              }
              setTabSearchMenu(null)
              const pr = panelRef.current?.getBoundingClientRect()
              const br = e.currentTarget.getBoundingClientRect()
              setContainerMenu({
                x: Math.max(
                  4,
                  Math.min(br.right - (pr?.left ?? 0) - 288, (pr?.width ?? 800) - 296),
                ),
                y: br.bottom - (pr?.top ?? 0) + 4,
              })
              void getDockedBrowserContainers().then((state) => {
                if (state.containers.length) {
                  setDockContainers(state.containers)
                  setDockActiveContainer(state.active || 'default')
                }
              })
            }}
          >
            <Layers aria-hidden className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{dockActiveContainerName}</span>
          </Button>
        </Tooltip>
        <Tooltip content={tr('dockTabSearchTitle')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tr('dockTabSearchTitle')}
            aria-haspopup="dialog"
            aria-expanded={tabSearchMenu !== null}
            data-testid="dock-tab-search-trigger"
            className={tabSearchMenu ? 'bg-accent text-foreground hover:bg-accent' : undefined}
            onClick={(e) => {
              if (tabSearchMenu) {
                setTabSearchMenu(null)
                return
              }
              setContainerMenu(null)
              const pr = panelRef.current?.getBoundingClientRect()
              const br = e.currentTarget.getBoundingClientRect()
              setTabSearchMenu({
                x: Math.max(
                  4,
                  Math.min(br.right - (pr?.left ?? 0) - 320, (pr?.width ?? 800) - 328),
                ),
                y: br.bottom - (pr?.top ?? 0) + 4,
              })
            }}
          >
            <Search />
          </Button>
        </Tooltip>
        {dockExtensions.map((ext) => (
          <Tooltip key={ext.id} content={`${ext.name} · ${tr('extensionsOpenPopup')}`}>
            <span className="inline-flex">
              <Button
                type="button"
                size="icon-2xs"
                variant="icon-muted"
                aria-label={`${tr('extensionsOpenPopup')}: ${ext.name}`}
                data-testid={`dock-extension-action-${ext.id}`}
                disabled={dockExtensionBusy === ext.id}
                onClick={() => void handleOpenExtensionPopup(ext)}
              >
                {ext.iconDataUrl ? (
                  <img
                    src={ext.iconDataUrl}
                    alt=""
                    className="h-3.5 w-3.5 rounded-xs object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : (
                  <Puzzle aria-hidden="true" className="h-3.5 w-3.5" />
                )}
              </Button>
            </span>
          </Tooltip>
        ))}
        <Tooltip content={tw('sitePermissions')}>
          <Button
            type="button"
            size="icon-2xs"
            aria-label={tw('sitePermissions')}
            onClick={openPermissions}
            className={cn(
              'relative',
              permissionHint &&
                'bg-amber-500/15 text-amber-600 hover:bg-amber-500/25 hover:text-amber-600',
            )}
            variant="icon-muted"
          >
            <ShieldCheck />
            {permissionHint ? (
              <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500" />
            ) : null}
          </Button>
        </Tooltip>
        <Tooltip
          content={
            downloadingCount
              ? tw('downloadsInProgress', { count: downloadingCount })
              : tw('download')
          }
        >
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('download')}
            onClick={openDownloads}
            className="relative"
          >
            <Download />
            {downloadingCount ? (
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-md bg-brand px-0.5 text-size-badge leading-none text-white">
                {downloadingCount > 9 ? '9+' : downloadingCount}
              </span>
            ) : null}
          </Button>
        </Tooltip>
        <Tooltip content={tw('printSavePdf')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('printOrSavePdfAria')}
            onClick={() => void dockedBrowserPrint().then((err) => err && toast.error(err))}
          >
            <Printer />
          </Button>
        </Tooltip>
        <Tooltip content={tw('pageTools')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('pageTools')}
            aria-haspopup="menu"
            aria-expanded={pageToolsMenu !== null}
            className={pageToolsMenu ? 'bg-accent text-foreground hover:bg-accent' : undefined}
            onClick={(e) => {
              if (pageToolsMenu) {
                setPageToolsMenu(null)
                return
              }
              const pr = panelRef.current?.getBoundingClientRect()
              const br = e.currentTarget.getBoundingClientRect()
              setPageToolsMenu({
                x: Math.max(
                  4,
                  Math.min(br.right - (pr?.left ?? 0) - 216, (pr?.width ?? 800) - 224),
                ),
                y: br.bottom - (pr?.top ?? 0) + 4,
              })
              void getDockedBrowserSiteMode().then((mode) => setSiteModeMobile(mode.mobile))
            }}
          >
            <BookOpen />
          </Button>
        </Tooltip>
        <Tooltip content={tw('aiTimelineOpen')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('aiTimelineOpen')}
            onClick={openAiTimeline}
          >
            <Activity />
          </Button>
        </Tooltip>
        <Tooltip content={tw('browserSettingsTitle')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('browserSettingsTitle')}
            onClick={openSettings}
          >
            <Settings />
          </Button>
        </Tooltip>
        <span aria-hidden className="mx-1 h-4 shrink-0" />
        <Tooltip content={tw('zoomOutTip')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('zoomOutAria')}
            onClick={() => void applyZoom('out')}
          >
            −
          </Button>
        </Tooltip>
        <Tooltip content={tw('zoomResetTip')}>
          <Button
            type="button"
            size="xs"
            variant="icon-muted"
            aria-label={tw('zoomResetAria', { percent: zoomPct })}
            onClick={() => void applyZoom('reset')}
            className="min-w-12 px-2 text-label tabular-nums"
          >
            {zoomPct}%
          </Button>
        </Tooltip>
        <Tooltip content={tw('zoomInTip')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('zoomInAria')}
            onClick={() => void applyZoom('in')}
          >
            +
          </Button>
        </Tooltip>
        <span aria-hidden className="mx-1 h-4 shrink-0" />
        <Tooltip content={panelLayout === 'float' ? tw('unfloat') : tw('float')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={panelLayout === 'float' ? tw('unfloat') : tw('float')}
            aria-pressed={panelLayout === 'float'}
            onClick={() => setPanelLayout(panelLayout === 'float' ? 'dock' : 'float')}
            className={
              panelLayout === 'float' ? 'bg-accent text-foreground hover:bg-accent' : undefined
            }
          >
            <PictureInPicture2 />
          </Button>
        </Tooltip>
        <Tooltip content={panelLayout === 'full' ? tw('exitFullscreen') : tw('fullscreen')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={panelLayout === 'full' ? tw('exitFullscreen') : tw('fullscreen')}
            aria-pressed={panelLayout === 'full'}
            onClick={() => setPanelLayout(panelLayout === 'full' ? 'dock' : 'full')}
            className={
              panelLayout === 'full' ? 'bg-accent text-foreground hover:bg-accent' : undefined
            }
          >
            {panelLayout === 'full' ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </Tooltip>
      </div>
    </div>
  ) : null

  const handleOpenExternal = React.useCallback(() => {
    // 2026-10-24 用户规则:独立窗口只能由停靠浏览器工具条上的「切换为独立窗口」
    // 按钮打开 —— 这里的「在外部浏览器打开」按字面交给系统默认浏览器,
    // 不再另开项目内嵌独立窗(否则等于绕过规则留了第二个入口)。
    if (!url) return
    void openExternalUrl(url)
  }, [url])

  // 内嵌浏览器「元素点选」→ 汇入既有文本引用通道(D22 `ihui:add-text-reference`)。
  // 点选发生在内嵌窗(第三方站点无 IPC),Rust 侧经哨兵导航收到后 emit 到 main;
  // 这里把元素信息(选择器 / 文本 / 页面地址等)整理成引用文本交给对话框,
  // 并确保 AI 面板已打开、输入框已挂载后再派发,避免面板收起时事件落空。
  React.useEffect(() => {
    let disposed = false
    let unlisten: (() => void) | undefined
    void onEmbeddedBrowserElementPicked((payload) => {
      try {
        setPicking(false) // 点完即退出点选态(原生脚本已自停并移除高亮框)
        const info = JSON.parse(payload) as {
          selector?: string
          tag?: string
          id?: string
          cls?: string
          text?: string
          url?: string
          title?: string
          rect?: { x?: number; y?: number; w?: number; h?: number }
        }
        const clean = (value?: string) => (value || '').replace(/\s+/g, ' ').trim()
        const selector =
          clean(info.selector) ||
          (info.id ? `#${clean(info.id)}` : '') ||
          clean(info.tag) ||
          tr('elementFallback')
        const lines = [tr('pickedHeader'), tr('pickedSelector', { selector })]
        if (info.tag) lines.push(tr('pickedTag', { tag: `<${clean(info.tag)}>` }))
        const pickedText = clean(info.text).slice(0, 200)
        if (pickedText) lines.push(tr('pickedText', { text: pickedText }))
        const cls = clean(info.cls).slice(0, 120)
        if (cls) lines.push(tr('pickedClass', { value: cls }))
        if (info.url) {
          const page = [clean(info.title), clean(info.url)].filter(Boolean).join(' · ')
          if (page) lines.push(tr('pickedPage', { page }))
        }
        if (info.rect) {
          lines.push(
            tr('pickedPosition', {
              position: tr('pickedRect', {
                x: info.rect.x ?? 0,
                y: info.rect.y ?? 0,
                w: info.rect.w ?? 0,
                h: info.rect.h ?? 0,
              }),
            }),
          )
        }
        const text = lines.join('\n')
        void deliverDockedReferenceToChat(text).then((delivered) => {
          if (!delivered) {
            toast.error(tr('pickedDialogClosed'))
          }
        })
      } catch {
        /* 负载非 JSON:忽略 */
      }
    }).then((un) => {
      if (disposed) un()
      else unlisten = un
    })
    return () => {
      disposed = true
      unlisten?.()
    }
  }, [])

  // 代理 iframe 宿主容器(仅用于来源闸比对 iframe.contentWindow;WebViewFrame 的 ref 指向外层 div)
  const proxyFrameHostRef = React.useRef<HTMLDivElement | null>(null)

  // 代理 iframe 桥接(2026-09-02):监听代理页 postMessage
  // - ihui-embed-nav:页内导航 → 同步 tab url + 地址栏
  // - ihui-embed-loaded:文档就绪/重定向落点 → 只修正当前历史条目
  // - ihui-embed-newtab:Ctrl/Cmd+点击 → 应用内新开 WorkPanel 标签页
  // - ihui-embed-proxy-error:代理取回失败 → 降级链(onFailed → CDP → 截图)
  //
  // 来源闸(2026-11-08):代理页是 opaque origin(sandbox 无 allow-same-origin),
  // e.origin 恒为 'null' 不能用于同源校验;改以 e.source === 本面板 iframe.contentWindow
  // 精确比对。来源不匹配的消息一律丢弃 —— 不导航、不开新标签、不触发降级(零副作用)。
  React.useEffect(() => {
    if (!isProxyMode) return
    const onMessage = (e: MessageEvent) => {
      const frameWindow = proxyFrameHostRef.current?.querySelector('iframe')?.contentWindow ?? null
      const action = parseEmbedMessage(e.data, e.source, frameWindow)
      if (!action) return
      if (action.kind === 'nav') {
        // 用户发起导航(链接点击 / pushState,桥接在跳转前广播)→ 压入历史栈
        onEmbedNavigation(action.url, action.title, 'nav')
      } else if (action.kind === 'loaded') {
        // 每次代理文档加载都会发,url=最终落点
        // → 只修正当前历史条目,绝不压栈(否则 302 落点二次压栈 + 后退弹回)
        onEmbedNavigation(action.url, action.title, 'loaded')
      } else if (action.kind === 'newtab') {
        // Ctrl/Cmd+点击代理链接 → 应用内新开 WorkPanel 标签页(对齐 主流 AI IDE 浏览器)
        newTab(action.url)
      } else {
        onFailed(action.message || tw('embedProxyFailed'))
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next-intl 4.13.4 的 t 每次渲染换新引用(实测 same=false),补进依赖会让本 effect 每渲染重跑
  }, [isProxyMode, onEmbedNavigation, onFailed, newTab])

  // 代理 iframe 加载超时兜底:20s 未 onLoad(强反爬挑战页/网络挂起)→ 降级 CDP
  React.useEffect(() => {
    if (!isProxyMode || status !== 'loading') return
    const timer = window.setTimeout(() => onFailed(tw('embedProxyTimeout')), 20000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next-intl 4.13.4 的 t 每次渲染换新引用(实测 same=false),补进依赖会让本 effect 每渲染重跑
  }, [isProxyMode, status, onFailed, proxyUrl])

  // 键盘快捷键(2026-09-02,对齐 主流 AI IDE 内嵌浏览器):
  // 仅在焦点位于面板 chrome(工具栏/地址栏)时生效——代理 iframe 为跨源 sandbox(opaque origin),
  // 其键盘事件被隔离不会冒泡到父文档,这是沙箱固有限制(与 主流 AI IDE 一致)。
  // 组合:Alt+←/→ 后退/前进、Ctrl/Cmd+R 或 F5 重载、Ctrl/Cmd+L 聚焦地址栏。
  const handlePanelKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape' && findOpen) {
        e.preventDefault()
        e.stopPropagation()
        closeFind()
        return
      }
      // 查找条内部 Enter/Shift+Enter：焦点在输入框时优先走查找，不触发地址栏提交。
      if (findOpen && e.key === 'Enter' && document.activeElement === findInputRef.current) {
        e.preventDefault()
        e.stopPropagation()
        runFind(e.shiftKey)
        return
      }
      if (mod && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault()
        e.stopPropagation()
        openFind()
        return
      }
      if (mod && (e.key === '=' || e.key === '+' || e.key === '-')) {
        e.preventDefault()
        e.stopPropagation()
        void applyZoom(e.key === '-' ? 'out' : 'in')
        return
      }
      if (mod && e.key === '0') {
        e.preventDefault()
        e.stopPropagation()
        void applyZoom('reset')
        return
      }
      if (mod && e.key === 'Tab') {
        e.preventDefault()
        e.stopPropagation()
        cycleDockTab(e.shiftKey ? -1 : 1)
        return
      }
      if (mod && (e.key === 't' || e.key === 'T')) {
        e.preventDefault()
        e.stopPropagation()
        if (e.shiftKey) handleReopenTabShortcut()
        else handleNewTabShortcut()
        return
      }
      if (mod && (e.key === 'w' || e.key === 'W')) {
        e.preventDefault()
        e.stopPropagation()
        handleCloseTabShortcut()
        return
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        // 停靠档走原生命令(前端历史栈是空的)
        e.preventDefault()
        handleBack()
        return
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        handleForward()
        return
      }
      if (mod && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault()
        // 必须 stopPropagation:window 层还有 use-native-shortcuts 的 Ctrl+R → menu-actions
        // 的 'view.reload'(web 端实现是 location.reload()),只 preventDefault 挡不住它,
        // 结果"刷新内嵌页面"会把整个 SPA 一起重载掉。
        e.stopPropagation()
        if (e.shiftKey) handleHardReload()
        else handleReload()
        return
      }
      if (e.key === 'F5') {
        e.preventDefault()
        e.stopPropagation()
        if (e.shiftKey) handleHardReload()
        else handleReload()
        return
      }
      if (isDockedMode && e.key === 'F12') {
        // 停靠档没有独立窗口的工具条按钮,DevTools 用 F12 直连原生 webview
        e.preventDefault()
        e.stopPropagation()
        void runDockAction(dockedBrowserDevtools)
        return
      }
      if (isDockedMode && mod && e.shiftKey && e.key === 'Delete') {
        e.preventDefault()
        e.stopPropagation()
        openSettings()
        return
      }
      if (isDockedMode && mod && !e.altKey && !e.shiftKey) {
        const lower = e.key.toLowerCase()
        if (lower === 'd') {
          e.preventDefault()
          e.stopPropagation()
          handleToggleFavorite()
          return
        }
        if (lower === 'h') {
          e.preventDefault()
          e.stopPropagation()
          openLibrary('history')
          return
        }
        if (lower === 'j') {
          e.preventDefault()
          e.stopPropagation()
          openDownloads()
          return
        }
        if (lower === 'p') {
          e.preventDefault()
          e.stopPropagation()
          void dockedBrowserPrint().then((err) => err && toast.error(err))
          return
        }
        if (lower === 's') {
          e.preventDefault()
          e.stopPropagation()
          void handleSavePage()
          return
        }
        if (lower === 'u') {
          e.preventDefault()
          e.stopPropagation()
          void handleViewSource()
          return
        }
        if (/^[1-9]$/.test(e.key)) {
          e.preventDefault()
          e.stopPropagation()
          const idx = e.key === '9' ? dockTabs.length - 1 : Number(e.key) - 1
          const target = dockTabs[idx]
          if (target) handleDockTabSelect(target.id)
          return
        }
      }
      if (mod && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault()
        e.stopPropagation()
        focusAddressBar()
      }
    },
    [
      applyZoom,
      closeFind,
      cycleDockTab,
      dockTabs,
      findOpen,
      focusAddressBar,
      handleBack,
      handleCloseTabShortcut,
      handleDockTabSelect,
      handleForward,
      handleHardReload,
      handleNewTabShortcut,
      handleReopenTabShortcut,
      handleReload,
      handleSavePage,
      handleToggleFavorite,
      handleViewSource,
      isDockedMode,
      openDownloads,
      openFind,
      openLibrary,
      openSettings,
      runDockAction,
      runFind,
    ],
  )

  const pendingPermission = permissionRequests[0] ?? null
  const activeDockTab = dockTabs.find((t) => t.active) ?? null
  const contextDockTab = tabMenu ? (dockTabs.find((t) => t.id === tabMenu.id) ?? null) : null

  if (!effectiveOpen) return null

  return (
    // 2026-08-01 架构改动:absolute inset-0 覆盖 GlobalShell work-area 的 children 区域
    // (用户规则:"不允许额外出来一个窗口,所有内容必须在工作内容展示区内展示")
    // - 旧:右列独立 flex item(mt-[50px] mr-2 固定宽度 + resize handle)
    // - 新:absolute inset-0 覆盖父容器(GlobalShell 的 relative div),替换展示工作区内容
    // - 父容器(GlobalShell L239)是 relative,WebWorkPanel absolute inset-0 刚好覆盖 children
    // - z-30 确保覆盖 children(MainShell 可能有 z-index)
    // - bg-shell-panel 对齐 AI 对话框背景色(2026-08-01 用户反馈"背景色应该跟 ai 对话框背景色一致")
    // - rounded-xl 对齐 AI 对话框圆角度(2026-08-01 用户反馈"圆角度也是应该一致")
    // - 不传 width/onResize 给 WorkPanel → WorkPanel w-full + 无 resize handle
    // - WorkPanel 的 border-l(左边框)在嵌入场景不需要,用 className='border-l-0' 覆盖
    // - bottom-2(8px):底部留间距对齐 AISidePanel 底部(AISidePanel 上下各 8px 间距,
    //   WebWorkPanel 外层 absolute 默认 bottom:0 贴 viewport 边缘,比 AISidePanel 低 8px)
    <WorkspacePopperBoundaryScope container={popperBoundary}>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 容器级快捷键捕获层(Alt+←/→ 前进后退、mod+r/F5 刷新、mod+l 聚焦地址栏);快捷键需焦点在面板内任意原生控件时生效,容器本身刻意不可聚焦,键盘用户经 Tab 到按钮 Enter/Space 等价可达 */}
      <div
        ref={setPanelNode}
        onKeyDown={handlePanelKeyDown}
        className={panelLayoutClass}
        data-testid="web-work-panel"
        data-ihui-dock-browser={isDockedMode ? '' : undefined}
      >
        {findOpen ? (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 查找条容器承接内部输入框/按钮冒泡的 Escape 关闭；输入框本身可聚焦、按钮键盘可达
          <div
            data-testid="dock-find-bar"
            className="absolute right-3 top-1 z-[1100] flex items-center gap-1 rounded-xl border border-line-container bg-shell-panel px-2 py-1.5 shadow-elevation-lg"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                closeFind()
              }
            }}
          >
            <InputShell className="h-7 w-44 shrink-0 rounded-md bg-background px-0">
              <Input
                ref={findInputRef}
                type="text"
                value={findText}
                onChange={(e) => {
                  setFindText(e.target.value)
                  setFindResult({ count: 0, index: 0 })
                }}
                placeholder={tw('findPlaceholder')}
                aria-label={tw('findAria')}
                className="h-full px-3 py-0 text-label"
              />
            </InputShell>
            <Tooltip content={tw('findMatchCase')}>
              <Button
                type="button"
                size="2xs"
                variant={findMatchCase ? 'secondary' : 'ghost'}
                aria-label={tw('findMatchCase')}
                aria-pressed={findMatchCase}
                onClick={toggleFindMatchCase}
                className="px-1.5 text-size-badge font-semibold"
              >
                Aa
              </Button>
            </Tooltip>
            <span
              role="status"
              className="min-w-10 shrink-0 text-center text-size-badge tabular-nums text-muted-foreground"
            >
              {findText.trim() ? `${findResult.index}/${findResult.count}` : ''}
            </span>
            <Tooltip content={tw('findPrevious')}>
              <Button
                type="button"
                size="icon-2xs"
                variant="icon-muted"
                aria-label={tw('findPrevious')}
                onClick={() => runFind(true)}
              >
                <ChevronUp />
              </Button>
            </Tooltip>
            <Tooltip content={tw('findNext')}>
              <Button
                type="button"
                size="icon-2xs"
                variant="icon-muted"
                aria-label={tw('findNext')}
                onClick={() => runFind(false)}
              >
                <ChevronDown />
              </Button>
            </Tooltip>
            <Tooltip content={tw('findClose')}>
              <Button
                type="button"
                size="icon-2xs"
                variant="icon-muted"
                aria-label={tw('findClose')}
                onClick={closeFind}
              >
                <X />
              </Button>
            </Tooltip>
          </div>
        ) : null}
        {downloadsOpen ? (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
          <div
            className="absolute inset-0 z-[1200] flex items-start justify-center bg-black/25 p-4 pt-10"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDownloadsOpen(false)
            }}
          >
            <div
              ref={downloadsPanelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={tw('downloadsTitle')}
              data-testid="dock-downloads-modal"
              className="flex max-h-[min(68vh,100%)] w-[min(720px,94%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
            >
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2 text-label font-medium text-foreground">
                  <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tw('downloadsTitle')}</span>
                  {downloadingCount ? (
                    <span className="shrink-0 rounded-md bg-brand/10 px-1.5 py-0.5 text-size-badge text-brand">
                      {downloadCountLabel}
                    </span>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {hasFinishedDownloads ? (
                    <Tooltip content={tw('clearDownloads')}>
                      <RowDeleteButton
                        type="button"
                        size="2xs"
                        variant="ghost"
                        tone="default"
                        iconClassName="h-3.5 w-3.5"
                        iconProps={{ 'aria-hidden': true }}
                        aria-label={tw('clearDownloads')}
                        onClick={() => void handleClearDownloads()}
                        className="gap-1"
                      >
                        {tw('clearDownloads')}
                      </RowDeleteButton>
                    </Tooltip>
                  ) : null}
                  <Tooltip content={tw('downloadsClose')}>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      aria-label={tw('downloadsClose')}
                      data-dock-autofocus=""
                      onClick={() => setDownloadsOpen(false)}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </Tooltip>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {downloads.length === 0 ? (
                  <Empty
                    variant="dense"
                    icon={Download}
                    title={tw('downloadsEmpty')}
                    className="px-4 py-6"
                  />
                ) : (
                  downloads.map((d) => {
                    const percent =
                      d.total > 0
                        ? Math.min(100, Math.round((d.received / d.total) * 100))
                        : d.state === 'completed'
                          ? 100
                          : 0
                    const size =
                      d.total > 0
                        ? `${formatBytes(d.received)} / ${formatBytes(d.total)}`
                        : d.received > 0
                          ? formatBytes(d.received)
                          : ''
                    const rate = downloadRates[d.id]
                    return (
                      <div
                        key={d.id}
                        className="mb-1 flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/50"
                      >
                        <FileText
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                        />
                        <div className="min-w-0 flex-1">
                          <Tooltip content={d.fileName}>
                            <div className="truncate text-label text-foreground">{d.fileName}</div>
                          </Tooltip>
                          <Tooltip content={d.path}>
                            <div className="mt-0.5 truncate text-size-badge text-muted-foreground">
                              {d.path}
                            </div>
                          </Tooltip>
                          {d.state === 'progress' ? (
                            <div className="mt-1.5 space-y-1">
                              <div className="flex items-center gap-2">
                                <div
                                  role="progressbar"
                                  aria-label={d.fileName}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={percent}
                                  className="h-1 flex-1 overflow-hidden rounded-xs bg-muted"
                                >
                                  <div
                                    aria-hidden
                                    className="h-full rounded-xs bg-brand transition-all"
                                    style={{ width: `${percent}%` }}
                                  />
                                </div>
                                <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                                  {percent}%
                                </span>
                                {size ? (
                                  <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                                    {size}
                                  </span>
                                ) : null}
                              </div>
                              {!d.paused && rate && rate.speed > 0 ? (
                                <div className="flex items-center gap-2 text-size-badge tabular-nums text-muted-foreground">
                                  <span>
                                    {tw('downloadSpeed', { speed: formatBytes(rate.speed) })}
                                  </span>
                                  {rate.eta !== null ? (
                                    <span>
                                      {tw('downloadEta', { eta: formatDuration(rate.eta) })}
                                    </span>
                                  ) : null}
                                  {d.total > 0 ? (
                                    <span>
                                      {tw('downloadRemaining', {
                                        size: formatBytes(Math.max(0, d.total - d.received)),
                                      })}
                                    </span>
                                  ) : null}
                                </div>
                              ) : null}
                              {d.paused ? (
                                <div className="text-size-badge text-amber-600">
                                  {tw('downloadPaused')}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <div
                              className={
                                d.state === 'completed'
                                  ? 'mt-1 text-size-badge text-emerald-600'
                                  : 'mt-1 text-size-badge text-red-500'
                              }
                            >
                              {d.state === 'completed'
                                ? tw('downloadCompleted')
                                : tw('downloadInterrupted')}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {d.state === 'progress' ? (
                            <>
                              {d.paused ? (
                                <Tooltip content={tw('downloadResume')}>
                                  <Button
                                    type="button"
                                    size="icon-2xs"
                                    variant="icon-muted"
                                    aria-label={tw('downloadResume')}
                                    onClick={() => void controlDownload(d.id, 'resume')}
                                  >
                                    <Play aria-hidden="true" className="h-3.5 w-3.5" />
                                  </Button>
                                </Tooltip>
                              ) : (
                                <Tooltip content={tw('downloadPause')}>
                                  <Button
                                    type="button"
                                    size="icon-2xs"
                                    variant="icon-muted"
                                    aria-label={tw('downloadPause')}
                                    onClick={() => void controlDownload(d.id, 'pause')}
                                  >
                                    <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                                  </Button>
                                </Tooltip>
                              )}
                              <Tooltip content={tw('downloadCancel')}>
                                <Button
                                  type="button"
                                  size="icon-2xs"
                                  variant="icon-muted"
                                  aria-label={tw('downloadCancel')}
                                  onClick={() => void controlDownload(d.id, 'cancel')}
                                >
                                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                                </Button>
                              </Tooltip>
                            </>
                          ) : d.state === 'completed' ? (
                            <>
                              <Tooltip content={tw('openFile')}>
                                <Button
                                  type="button"
                                  size="icon-2xs"
                                  variant="icon-muted"
                                  aria-label={tw('openDownloadedFileAria')}
                                  onClick={() =>
                                    void openDockedBrowserDownload(d.path).then(
                                      (err) => err && toast.error(err),
                                    )
                                  }
                                >
                                  <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                                </Button>
                              </Tooltip>
                              <Tooltip content={tw('openFolder')}>
                                <Button
                                  type="button"
                                  size="icon-2xs"
                                  variant="icon-muted"
                                  aria-label={tw('openDownloadedFolderAria')}
                                  onClick={() =>
                                    void revealDockedBrowserDownload(d.path).then(
                                      (err) => err && toast.error(err),
                                    )
                                  }
                                >
                                  <FolderOpen aria-hidden="true" className="h-3.5 w-3.5" />
                                </Button>
                              </Tooltip>
                              <Tooltip content={tw('downloadSaveAs')}>
                                <Button
                                  type="button"
                                  size="icon-2xs"
                                  variant="icon-muted"
                                  aria-label={tw('downloadSaveAs')}
                                  onClick={() => void handleSaveAsDownload(d)}
                                >
                                  <Save aria-hidden="true" className="h-3.5 w-3.5" />
                                </Button>
                              </Tooltip>
                            </>
                          ) : (
                            <Tooltip content={tw('downloadRetry')}>
                              <Button
                                type="button"
                                size="icon-2xs"
                                variant="icon-muted"
                                aria-label={tw('downloadRetry')}
                                onClick={() => void handleRetryDownload(d)}
                              >
                                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                              </Button>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        ) : null}
        {permissionsOpen ? (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
          <div
            className="absolute inset-0 z-[1200] flex items-start justify-center bg-black/25 p-4 pt-10"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setPermissionsOpen(false)
            }}
          >
            <div
              ref={permissionsPanelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={tw('sitePermissions')}
              data-testid="dock-permissions-modal"
              className="flex max-h-[min(68vh,100%)] w-[min(620px,94%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
            >
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="flex items-center gap-2 text-label font-medium text-foreground">
                  <ShieldCheck className="h-4 w-4" />
                  {tw('sitePermissions')}
                </div>
                <Tooltip content={tw('permissionsClose')}>
                  <Button
                    type="button"
                    size="icon-2xs"
                    variant="icon-muted"
                    aria-label={tw('permissionsClose')}
                    onClick={() => setPermissionsOpen(false)}
                  >
                    <X />
                  </Button>
                </Tooltip>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {permissionData ? (
                  <>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-size-badge text-muted-foreground">
                          {tw('currentPage')}
                        </div>
                        <Tooltip content={permissionData.origin}>
                          <div className="truncate text-label text-foreground">
                            {permissionData.origin || tw('currentPage')}
                          </div>
                        </Tooltip>
                      </div>
                      <Button
                        type="button"
                        size="2xs"
                        variant="tertiary"
                        disabled={!permissionData.origin}
                        onClick={() => void handleClearPermissions(permissionData.origin)}
                      >
                        {tw('clearSitePermissions')}
                      </Button>
                    </div>
                    {permissionData.origin ? (
                      renderPermissionRows(permissionData.origin, permissionData.permissions)
                    ) : (
                      <div className="py-4 text-center text-label text-muted-foreground">
                        {tw('permissionsNoSites')}
                      </div>
                    )}
                    <div className="mt-5 pt-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-label font-medium text-foreground">
                          {tw('rememberedSites')}
                        </span>
                        <Button
                          type="button"
                          size="2xs"
                          variant="ghost"
                          disabled={!permissionData.sites?.length}
                          onClick={() => void handleClearPermissions()}
                        >
                          {tw('clearAllPermissions')}
                        </Button>
                      </div>
                      {permissionData.sites?.length ? (
                        <div className="space-y-1">
                          {permissionData.sites.map((site) => {
                            const allowedCount = PERMISSION_KINDS.filter(
                              (kind) => site.permissions[kind],
                            ).length
                            return (
                              <details
                                key={site.origin}
                                className="rounded-lg bg-muted/30 px-2 py-1.5"
                              >
                                <summary className="flex cursor-pointer items-center justify-between gap-2 text-label text-foreground">
                                  <Tooltip content={site.origin}>
                                    <span className="min-w-0 truncate">{site.origin}</span>
                                  </Tooltip>
                                  <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
                                    {allowedCount}/{PERMISSION_KINDS.length}
                                  </span>
                                </summary>
                                <div className="mt-2">
                                  {renderPermissionRows(site.origin, site.permissions)}
                                  <div className="mt-2 flex justify-end">
                                    <Button
                                      type="button"
                                      size="2xs"
                                      variant="tertiary"
                                      onClick={() => void handleClearPermissions(site.origin)}
                                    >
                                      {tw('clearSitePermissions')}
                                    </Button>
                                  </div>
                                </div>
                              </details>
                            )
                          })}
                        </div>
                      ) : (
                        <div className="py-4 text-center text-label text-muted-foreground">
                          {tw('permissionsNoSites')}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-8 text-center text-label text-muted-foreground">
                    {tw('permissionsLoading')}
                  </div>
                )}
                <p className="mt-3 text-size-badge leading-relaxed text-muted-foreground">
                  {tw('permissionsTip')}
                </p>
              </div>
            </div>
          </div>
        ) : null}
        {isDockedMode && pendingPermission ? (
          <DockPermissionPrompt
            key={pendingPermission.id}
            request={pendingPermission}
            permissionLabel={permissionLabel(pendingPermission.kind)}
            t={tr}
            busy={permissionPromptBusy}
            onDecide={(decision) => void handlePermissionDecide(decision)}
          />
        ) : null}
        {pageContextMenu && isDockedMode ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 透明点击遮罩用于关闭网页右键菜单 */}
            <div
              className="absolute inset-0 z-[1390]"
              onMouseDown={() => setPageContextMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault()
                setPageContextMenu(null)
              }}
            />
            <div
              ref={pageContextMenuRef}
              role="menu"
              aria-label={tr('contextMenuAria')}
              data-testid="dock-page-context-menu"
              className="absolute z-[1400] w-56 max-w-[calc(100cqw-1rem)] rounded-md border border-line-container-strong bg-popover p-1 shadow-elevation-lg"
              style={{ left: pageContextMenu.x, top: pageContextMenu.y }}
            >
              {pageContextMenu.selection ? (
                <>
                  <DockMenuItem
                    icon={<Copy aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('contextCopySelection')}
                    onClick={() =>
                      handleContextCopy(pageContextMenu.selection, tr('contextSelectionCopied'))
                    }
                  />
                  <DockMenuItem
                    icon={<Search aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('contextSearchSelection', {
                      engine:
                        SEARCH_ENGINE_OPTIONS.find((opt) => opt.id === browserSettings.searchEngine)
                          ?.label ?? 'Bing',
                    })}
                    onClick={() => void handleContextSearchSelection()}
                  />
                  <DockMenuItem
                    icon={<MessageSquareText aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('contextSendSelection')}
                    onClick={() => void handleContextSendSelection()}
                  />
                  <div className="my-1" />
                </>
              ) : null}
              {pageContextMenu.link ? (
                <>
                  <DockMenuItem
                    icon={<ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('contextOpenLinkNewTab')}
                    onClick={() => void handleContextOpenInNewTab(pageContextMenu.link)}
                  />
                  <DockMenuItem
                    icon={<Link2 aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('copyLink')}
                    onClick={() => handleContextCopy(pageContextMenu.link, tr('contextLinkCopied'))}
                  />
                  <div className="my-1" />
                </>
              ) : null}
              {pageContextMenu.image ? (
                <>
                  <DockMenuItem
                    icon={<ImageIcon aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('contextOpenImageNewTab')}
                    onClick={() => void handleContextOpenInNewTab(pageContextMenu.image)}
                  />
                  <DockMenuItem
                    icon={<Link2 aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('contextCopyImage')}
                    onClick={() =>
                      handleContextCopy(pageContextMenu.image, tr('contextImageCopied'))
                    }
                  />
                  <div className="my-1" />
                </>
              ) : null}
              <DockMenuItem
                icon={<TextSelect aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('contextSelectAll')}
                onClick={() => void handleContextSelectAll()}
              />
              <DockMenuItem
                icon={<Copy aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('ctxCopyUrl')}
                disabled={!url}
                onClick={() => handleContextCopy(url, tr('ctxCopied'))}
              />
              <DockMenuItem
                icon={<RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('ctxReload')}
                onClick={handleContextRefresh}
              />
            </div>
          </>
        ) : null}
        {pageToolsMenu && isDockedMode ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 透明点击遮罩用于关闭页面工具菜单 */}
            <div className="absolute inset-0 z-[1390]" onMouseDown={() => setPageToolsMenu(null)} />
            <div
              ref={pageToolsMenuRef}
              role="menu"
              aria-label={tr('pageTools')}
              data-testid="dock-page-tools-menu"
              className="absolute z-[1400] w-56 max-w-[calc(100cqw-1rem)] rounded-md border border-line-container-strong bg-popover p-1 shadow-elevation-lg"
              style={{ left: pageToolsMenu.x, top: pageToolsMenu.y }}
            >
              <DockMenuItem
                icon={<Search aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsFindInPage')}
                onClick={() => {
                  setPageToolsMenu(null)
                  openFind()
                }}
              />
              <DockMenuItem
                icon={<Camera className="h-3.5 w-3.5" />}
                label={tr('pageToolsScreenshot')}
                onClick={() => {
                  setPageToolsMenu(null)
                  void handleScreenshot()
                }}
              />
              <DockMenuItem
                icon={<FileImage aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsFullScreenshot')}
                onClick={() => void handleFullPageScreenshot()}
              />
              <DockMenuItem
                icon={<ImagePlus className="h-3.5 w-3.5" />}
                label={tr('pageToolsSendScreenshot')}
                onClick={() => void handleSendScreenshotToChat()}
              />
              <DockMenuItem
                icon={<MessageSquareText className="h-3.5 w-3.5" />}
                label={tr('pageToolsSendPage')}
                onClick={() => void handleSendPageToChat()}
              />
              <DockMenuItem
                icon={<Save aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsSavePage')}
                onClick={() => {
                  setPageToolsMenu(null)
                  void handleSavePage()
                }}
              />
              <DockMenuItem
                icon={<FileText aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsExportMarkdown')}
                onClick={() => void handleExportMarkdown()}
              />
              <DockMenuItem
                icon={<KeyRound aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsExportSession')}
                onClick={() => void handleExportSession()}
              />
              <DockMenuItem
                icon={<Upload aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsImportSession')}
                onClick={() => void handleImportSession()}
              />
              <DockMenuItem
                icon={<Code2 className="h-3.5 w-3.5" />}
                label={tr('pageToolsViewSource')}
                onClick={() => void handleViewSource()}
              />
              <DockMenuItem
                icon={<BookOpen className="h-3.5 w-3.5" />}
                label={tr('pageToolsReader')}
                onClick={() => void handleReaderToggle()}
              />
              <DockMenuItem
                icon={<Languages className="h-3.5 w-3.5" />}
                label={tr('pageToolsTranslate')}
                disabled={translatingPage}
                onClick={() => void handleTranslateToggle()}
              />
              <DockMenuItem
                icon={
                  siteModeMobile ? (
                    <Monitor aria-hidden="true" className="h-3.5 w-3.5" />
                  ) : (
                    <Smartphone aria-hidden="true" className="h-3.5 w-3.5" />
                  )
                }
                label={siteModeMobile ? tr('pageToolsDesktopSite') : tr('pageToolsMobileSite')}
                disabled={switchingSiteMode}
                onClick={() => void handleSiteModeToggle()}
              />
              <DockMenuItem
                icon={<QrCode aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsShareQr')}
                disabled={!activeDockTab || !/^https?:\/\//i.test(activeDockTab.url)}
                onClick={() => {
                  setPageToolsMenu(null)
                  setQrOpen(true)
                }}
              />
              <DockMenuItem
                icon={<Printer className="h-3.5 w-3.5" />}
                label={tr('pageToolsPrint')}
                onClick={() => {
                  setPageToolsMenu(null)
                  void dockedBrowserPrint().then((err) => err && toast.error(err))
                }}
              />
              <DockMenuItem
                icon={<RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('pageToolsHardReload')}
                onClick={() => {
                  setPageToolsMenu(null)
                  handleHardReload()
                }}
              />
              <div className="my-1" />
              <DockMenuItem
                icon={
                  activeDockTab?.muted ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )
                }
                label={activeDockTab?.muted ? tr('pageToolsUnmute') : tr('pageToolsMute')}
                disabled={!activeDockTab}
                onClick={() => {
                  setPageToolsMenu(null)
                  if (activeDockTab) void toggleDockTabMute(activeDockTab.id)
                }}
              />
            </div>
          </>
        ) : null}
        {containerMenu && isDockedMode ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 透明点击遮罩用于关闭身份容器菜单 */}
            <div className="absolute inset-0 z-[1390]" onMouseDown={() => setContainerMenu(null)} />
            <DockContainersMenu
              t={tr}
              x={containerMenu.x}
              y={containerMenu.y}
              menuRef={containerMenuRef}
              containers={dockContainers}
              active={dockActiveContainer}
              onClose={() => setContainerMenu(null)}
              onChanged={handleContainersChanged}
              onOpenTabIn={handleOpenTabInContainer}
            />
          </>
        ) : null}
        {tabSearchMenu && isDockedMode ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 透明点击遮罩用于关闭标签搜索菜单 */}
            <div className="absolute inset-0 z-[1390]" onMouseDown={() => setTabSearchMenu(null)} />
            <DockTabSearchMenu
              t={tr}
              x={tabSearchMenu.x}
              y={tabSearchMenu.y}
              menuRef={tabSearchMenuRef}
              tabs={dockTabs}
              containers={dockContainers}
              onClose={() => setTabSearchMenu(null)}
              onSelectTab={handleDockTabSelect}
              onDuplicateTab={handleDuplicateDockTab}
              onReopenClosedTab={handleReopenClosedDockTab}
            />
          </>
        ) : null}
        {tabMenu && contextDockTab ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 透明点击遮罩用于关闭标签右键菜单 */}
            <div
              className="absolute inset-0 z-[1390]"
              onMouseDown={() => setTabMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault()
                setTabMenu(null)
              }}
            />
            <div
              ref={tabMenuRef}
              role="menu"
              aria-label={tr('browserTab')}
              data-testid="dock-tab-context-menu"
              className="absolute z-[1400] w-52 rounded-md border border-line-container-strong bg-popover p-1 shadow-elevation-lg"
              style={{ left: tabMenu.x, top: tabMenu.y }}
            >
              <DockMenuItem
                icon={<RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('ctxReopenClosed')}
                disabled={closedDockUrlsRef.current.length === 0}
                onClick={() => {
                  setTabMenu(null)
                  handleReopenTabShortcut()
                }}
              />
              <DockMenuItem
                icon={<Copy className="h-3.5 w-3.5" />}
                label={tr('ctxDuplicate')}
                onClick={() => {
                  setTabMenu(null)
                  void runDockAction(() => dockedBrowserNewTab(contextDockTab.url))
                }}
              />
              <DockMenuItem
                icon={<RotateCw className="h-3.5 w-3.5" />}
                label={tr('ctxReload')}
                onClick={() => {
                  setTabMenu(null)
                  if (contextDockTab.active) {
                    handleReload()
                  } else {
                    void (async () => {
                      await dockedBrowserSwitchTab(contextDockTab.id)
                      await dockedBrowserReload()
                    })()
                  }
                }}
              />
              <DockMenuItem
                icon={
                  contextDockTab.muted ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )
                }
                label={contextDockTab.muted ? tr('ctxUnmute') : tr('ctxMute')}
                onClick={() => {
                  setTabMenu(null)
                  void toggleDockTabMute(contextDockTab.id)
                }}
              />
              <DockMenuItem
                icon={
                  contextDockTab.pinned ? (
                    <PinOff className="h-3.5 w-3.5" />
                  ) : (
                    <Pin className="h-3.5 w-3.5" />
                  )
                }
                label={contextDockTab.pinned ? tr('ctxUnpin') : tr('ctxPin')}
                onClick={() => {
                  setTabMenu(null)
                  void toggleDockTabPin(contextDockTab.id)
                }}
              />
              <DockMenuItem
                icon={<Copy className="h-3.5 w-3.5" />}
                label={tr('ctxCopyUrl')}
                onClick={() => {
                  setTabMenu(null)
                  void handleCopyText(contextDockTab.url, tr('ctxCopied'))
                }}
              />
              <DockMenuItem
                icon={<Copy className="h-3.5 w-3.5" />}
                label={tr('dockDuplicateTab')}
                onClick={() => {
                  setTabMenu(null)
                  handleDuplicateDockTab(contextDockTab.id)
                }}
              />
              <DockMenuItem
                icon={<History aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('dockReopenClosedTab')}
                onClick={() => {
                  setTabMenu(null)
                  handleReopenClosedDockTab()
                }}
              />
              <div className="my-1" />
              <DockMenuItem
                icon={<X aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('ctxCloseTab')}
                onClick={() => {
                  setTabMenu(null)
                  handleDockTabClose(contextDockTab.id)
                }}
              />
              <DockMenuItem
                icon={<X aria-hidden="true" className="h-3.5 w-3.5" />}
                label={tr('ctxCloseOthers')}
                disabled={dockTabs.length <= 1}
                onClick={() => {
                  setTabMenu(null)
                  void closeDockTabsByIds(
                    dockTabs.filter((t) => t.id !== contextDockTab.id).map((t) => t.id),
                  )
                }}
              />
              {(() => {
                const idx = dockTabs.findIndex((t) => t.id === contextDockTab.id)
                const rightIds = idx >= 0 ? dockTabs.slice(idx + 1).map((t) => t.id) : []
                return (
                  <DockMenuItem
                    icon={<X aria-hidden="true" className="h-3.5 w-3.5" />}
                    label={tr('ctxCloseRight')}
                    disabled={rightIds.length === 0}
                    onClick={() => {
                      setTabMenu(null)
                      void closeDockTabsByIds(rightIds)
                    }}
                  />
                )
              })()}
            </div>
          </>
        ) : null}
        {aiTimelineOpen ? (
          <DockAiTimelineModal t={tr} onClose={() => setAiTimelineOpen(false)} />
        ) : null}
        {settingsOpen ? (
          <DockSettingsModal
            settings={browserSettings}
            t={tr}
            onSave={handleSaveSettings}
            onPickDownloadDir={handlePickDownloadDir}
            onRepair={() => {
              setSettingsOpen(false)
              handleRepair()
            }}
            onClearSiteData={() => void handleClearSiteData()}
            onClearAutofill={handleClearAutofill}
            onClearHistory={() => void handleClearHistory()}
            onClearSitePermissions={() => void handleClearPermissions()}
            onClose={() => setSettingsOpen(false)}
            syncSlot={<DockSyncPanel t={tr} controller={dockSync} />}
          />
        ) : null}
        {libraryOpen ? (
          <DockLibraryModal
            key={libraryInitialTab}
            initialTab={libraryInitialTab}
            data={dockLibrary}
            currentUrl={url}
            currentTitle={title ?? ''}
            t={tr}
            onClose={() => setLibraryOpen(false)}
            onOpen={handleOpenLibraryUrl}
            onAddBookmark={handleAddBookmark}
            onUpdateBookmark={handleUpdateBookmark}
            onDeleteBookmark={(id) => void handleDeleteBookmark(id)}
            onDeleteHistory={(target) => void handleDeleteHistory(target)}
            onClearHistory={() => void handleClearHistory()}
            onImport={handleImportBookmarks}
            onImportHtml={handleImportBookmarksHtml}
            onExportHtml={handleExportBookmarksHtml}
          />
        ) : null}
        {sourceOpen ? (
          <DockSourceModal
            source={sourceText}
            url={url}
            t={tr}
            onCopy={() => handleCopyText(sourceText, tr('pageSourceCopied'))}
            onClose={() => setSourceOpen(false)}
          />
        ) : null}
        {qrOpen ? (
          <DockQrDialog
            url={activeDockTab?.url || url}
            title={activeDockTab?.title || title || ''}
            t={tr}
            onCopy={() => handleCopyText(activeDockTab?.url || url, tr('qrDialogCopySuccess'))}
            onSaveImage={handleSaveQrImage}
            onClose={() => setQrOpen(false)}
          />
        ) : null}
        <WorkPanel
          open={effectiveOpen}
          onClose={closePanel}
          contentClassName={isDockedMode ? 'p-0' : undefined}
          addressSlot={
            <WorkPanelAddressField
              isReadOnlyPip={isReadOnlyPip}
              isDockedMode={isDockedMode}
              isSecure={/^https:/i.test(url) ? true : /^http:/i.test(url) ? false : null}
              currentUrl={url}
              isLoading={isLoading}
              placeholder={workPanelLabels.addressPlaceholder}
              bookmarks={dockLibrary.bookmarks}
              history={dockLibrary.history}
              searchEngine={browserSettings.searchEngine}
              onCycleSearchEngine={() => void handleCycleSearchEngine()}
              onSuggestOpenChange={setAddressSuggestOpen}
              onSiteInfoOpenChange={setSiteInfoOpen}
              onOpenSitePermissions={openPermissions}
              runDockAction={runDockAction}
            />
          }
          onBack={handleBack}
          onForward={handleForward}
          onReload={handleReload}
          onStop={isDockedMode ? () => void runDockAction(dockedBrowserStop) : stop}
          onOpenExternal={handleOpenExternal}
          onHome={isDockedMode ? handleHome : undefined}
          onRepair={isDockedMode ? handleRepair : undefined}
          onPickToggle={isDockedMode ? handlePickToggle : undefined}
          onFind={isDockedMode ? openFind : undefined}
          isPicking={picking}
          // 停靠档:开发者工具/停止按钮对齐独立窗口工具条(Web 端保持原样)
          onDevtools={isDockedMode ? () => void runDockAction(dockedBrowserDevtools) : undefined}
          showStop={isDockedMode}
          isFavorite={isFavorite}
          onToggleFavorite={handleToggleFavorite}
          favorites={effectiveFavorites}
          recentUrls={effectiveRecentUrls}
          onSelectFromList={(target) => {
            if (isDockedMode) void runDockAction(() => dockedBrowserNavigate(target))
            else navigate(target, 'user')
          }}
          onRemoveFavorite={handleRemoveFavorite}
          onRemoveHistory={(target) => void handleDeleteHistory(target)}
          onManageLibrary={() => openLibrary('bookmarks')}
          onClearHistory={handleClearHistory}
          favoritesDropdownOpen={favoritesDropdownOpen}
          onFavoritesDropdownOpenChange={setFavoritesDropdownOpen}
          // 停靠档的历史栈在前端是空的(导航发生在原生 webview 里),按钮不能按栈禁用
          canBack={isDockedMode ? true : canBack}
          canForward={isDockedMode ? true : canForward}
          isLoading={isLoading}
          isSecure={url.startsWith('https://')}
          topSlot={dockTabStrip}
          tabs={isDockedMode ? [] : uiTabs}
          activeTabId={activeTabId}
          onTabChange={setActiveTab}
          onTabClose={closeTab}
          onTabReorder={reorderTabs}
          onNewTab={() => newTab()}
          labels={workPanelLabels}
          className="border-l-0"
        >
          {isProxyMode && proxyUrl ? (
            <WebViewFrame
              ref={proxyFrameHostRef}
              url={proxyUrl}
              mode="iframe"
              status={status}
              title={title}
              error={error}
              /* 无 allow-same-origin:代理页外部 JS 为 opaque origin,无法触碰本站 DOM/存储。
               放宽必须带理由(2026-09-27 沙箱严档缺省票):这一档此前是裸字符串,新 API 下
               裸串不生效 ⇒ 必须显式声明,否则内嵌浏览器会退回"脚本全禁"而整页不渲染。 */
              sandbox={{
                tokens: ['allow-scripts', 'allow-forms', 'allow-popups'],
                reason:
                  '代理模式 iframe 加载的是任意第三方站点(后端同源代理 + 剥 XFO/CSP),' +
                  '不给 allow-scripts 站点脚本不执行、整页空白,该功能即失效;' +
                  'allow-forms 供登录/搜索表单,allow-popups 供站点开窗下载。' +
                  '刻意不含 allow-same-origin ⇒ 帧内是 opaque origin,读不到本站 Cookie/存储。',
              }}
              onLoad={onLoaded}
              onError={onFailed}
              onOpenExternal={handleOpenExternal}
              onRetry={reload}
              labels={webViewFrameLabels}
            />
          ) : isDockedMode ? (
            /* 停靠浏览器:真正的页面由桌面端把原生 webview 按 `[data-ihui-dock-host]`
             的屏幕矩形铺在上面,这里只留宿位。标签条已上移到 topSlot(全面板只有一排)。 */
            <div data-ihui-dock-host className="relative h-full w-full overflow-hidden">
              {dockOverlaySnapshot ? (
                <div
                  role="presentation"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
                  style={{ backgroundImage: `url(${dockOverlaySnapshot})` }}
                />
              ) : null}
            </div>
          ) : isPipWallMode && activeTab?.state.pipSessions ? (
            <PipWall
              sessions={activeTab.state.pipSessions}
              onHandover={(target) => {
                const latest = useWorkPanelStore.getState()
                const wallTab = latest.tabs.find(
                  (tab) => tab.id === activeTab.id && tab.state.mode === 'pip-wall',
                )
                // 接管某一格=结束整张墙的只读监看,把该会话切成可操作 CDP tab。
                if (wallTab) latest.closeTab(wallTab.id)
                const cdpTab = latest.tabs.find(
                  (tab) => tab.state.mode === 'cdp' && tab.state.sessionId === target.sessionId,
                )
                if (cdpTab) latest.setActiveTab(cdpTab.id)
                else
                  latest.openCdpSession(
                    target.url || 'about:blank',
                    target.sessionId,
                    target.title || target.url || '',
                  )
                latest.openPanel()
              }}
            />
          ) : isPipMode && sessionId ? (
            <div className="h-full w-full overflow-hidden">
              <AiPipMonitor
                sessionId={sessionId}
                embedded
                onHandover={() => {
                  const latest = useWorkPanelStore.getState()
                  const pipTab = latest.tabs.find(
                    (tab) => tab.state.mode === 'pip' && tab.state.sessionId === sessionId,
                  )
                  const cdpTab = latest.tabs.find(
                    (tab) => tab.state.mode === 'cdp' && tab.state.sessionId === sessionId,
                  )
                  // 接管=结束只读监看,释放 MJPEG/state 轮询;与独立窗接管关闭浮窗同语义。
                  if (pipTab) latest.closeTab(pipTab.id)
                  if (cdpTab) latest.setActiveTab(cdpTab.id)
                  else latest.openCdpSession(url || 'about:blank', sessionId, title || url || '')
                  latest.openPanel()
                }}
              />
            </div>
          ) : isCdpMode && sessionId ? (
            <CdpBrowserView
              sessionId={sessionId}
              onNavigation={onCdpNavigation}
              onLoaded={onLoaded}
              onFailed={onFailed}
              onBack={canBack ? back : undefined}
              onForward={canForward ? forward : undefined}
              onReload={reload}
              onOpenExternal={handleOpenExternal}
              currentUrl={url}
            />
          ) : (
            <WebViewFrame
              url={url}
              mode={mode}
              status={status}
              screenshot={screenshot}
              title={title}
              error={error}
              /* 这一处此前**没有**传 sandbox,吃的是组件缺省档 —— 而旧缺省是全仓最宽的
               `allow-same-origin allow-scripts allow-forms allow-popups`。缺省已改严档,
               这里显式声明三档继续能浏览,并**去掉 allow-same-origin**(与上面代理分支同档):
               第三方站点在帧内失去自己的 Cookie/存储 ⇒ 面板内"已登录"状态不再保持,
               这属用户可感知变化,已登记在交付报告。 */
              sandbox={{
                tokens: ['allow-scripts', 'allow-forms', 'allow-popups'],
                reason:
                  '直接 iframe 嵌入模式加载用户指定的任意第三方 URL,不给 allow-scripts 则站点脚本不执行、' +
                  '整页不可交互,内嵌浏览器功能即失效;allow-forms/allow-popups 为浏览必需(表单提交、站点开窗)。' +
                  '刻意不含 allow-same-origin ⇒ 帧内为 opaque origin,与本站 DOM/存储隔离。',
              }}
              onLoad={onLoaded}
              onError={onFailed}
              onOpenExternal={handleOpenExternal}
              onRetry={reload}
              labels={webViewFrameLabels}
            />
          )}
        </WorkPanel>
      </div>
    </WorkspacePopperBoundaryScope>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
