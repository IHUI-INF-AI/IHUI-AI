// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useShallow } from 'zustand/react/shallow'
import {
  WorkPanel,
  WebViewFrame,
  TapTarget,
  Button,
  Input,
  InputShellProvider,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { WorkPanelLabels, WorkPanelTabItem } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import {
  Lock,
  Loader2,
  PictureInPicture2,
  Plus,
  X,
  ChevronUp,
  ChevronDown,
  Download,
  Printer,
  ShieldCheck,
  FolderOpen,
  FileText,
  ExternalLink,
  Pause,
  Play,
  Trash2,
} from 'lucide-react'
import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import { toast } from 'sonner'
import { useWorkPanelStore, normalizeUrl } from '@/stores/work-panel'
import { useAiPanelStore } from '@/stores/ai-panel'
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
  dockedBrowserPick,
  dockedBrowserPopout,
  dockedBrowserReload,
  dockedBrowserRepair,
  dockedBrowserStop,
  dockedBrowserSwitchTab,
  getDockedBrowserTabs,
  getDockedBrowserStore,
  getDockedBrowserUrl,
  dockedBrowserFavoriteRemove,
  dockedBrowserFavoriteToggle,
  dockedBrowserHistoryClear,
  onDockedBrowserPoppedOut,
  onDockedBrowserTabs,
  getDockedBrowserDownloads,
  clearDockedBrowserDownloads,
  controlDockedBrowserDownload,
  onDockedBrowserDownloads,
  onDockedBrowserPermission,
  openDockedBrowserDownload,
  revealDockedBrowserDownload,
  dockedBrowserPrint,
  getDockedBrowserPermissions,
  setDockedBrowserPermission,
  clearDockedBrowserPermissions,
  dockedBrowserReorderTabs,
  setDockedBrowserPageVisible,
  isTauri,
} from '@/lib/tauri-bridge'
import type {
  DockedBrowserStore,
  DockedBrowserTab,
  DockDownload,
  DockedBrowserPermissions,
} from '@/lib/tauri-bridge'
import { ADD_TEXT_REFERENCE_EVENT } from '@/components/chat/annotation-anchor'
import { parseEmbedMessage } from '@/lib/embed-message-trust'
import { Tooltip } from '@/components/feedback'
import { useTauriIpcReady } from '@/hooks/use-desktop'

import { CdpBrowserView } from './cdp-browser-view'
import { PipWall } from './pip-wall'
import { AiPipMonitor } from '@/components/browser-pip/ai-pip-monitor'
import { cn } from '@/lib/utils'

/** 两组停靠标签是否等价(字段级逐项比对,避免无意义的状态替换)。 */
function dockTabsEqual(a: DockedBrowserTab[], b: DockedBrowserTab[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]
    const y = b[i]
    // noUncheckedIndexedAccess:长度已比对过,这里只是让类型收窄
    if (!x || !y) return false
    if (x.id !== y.id || x.url !== y.url || x.title !== y.title || x.active !== y.active) {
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

const DOCK_SESSION_KEY = 'ihui.dock.session.v1'
const PERMISSION_KINDS = [
  'camera',
  'microphone',
  'geolocation',
  'notifications',
  'clipboard',
  'files',
  'other',
] as const
const PERMISSION_LABELS: Record<string, string> = {
  camera: '摄像头',
  microphone: '麦克风',
  geolocation: '位置',
  notifications: '通知',
  clipboard: '剪贴板',
  files: '文件读写',
  other: '其他权限',
}

/**
 * 2026-12-17 对标 Chrome（输入不再拖累整块工作面板）：
 * 原来 addressInput 挂在 WebWorkPanel 的大 selector 里，地址栏每敲一个字都会让
 * 整块工作面板(标签条/收藏夹/子视图)重渲染一轮；现在输入态只由这个小表单订阅，
 * 敲键只重渲染地址栏自己，提交时再从 store 现取最新值。
 */
const WorkPanelAddressField = React.memo(function WorkPanelAddressField({
  isReadOnlyPip,
  isDockedMode,
  isSecure,
  isLoading,
  placeholder,
  runDockAction,
}: {
  isReadOnlyPip: boolean
  isDockedMode: boolean
  isSecure: boolean
  isLoading: boolean
  placeholder: string
  runDockAction: (action: () => Promise<string | null>) => Promise<void>
}) {
  const addressInput = useWorkPanelStore((s) => s.addressInput)
  const onChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    useWorkPanelStore.getState().setAddressInput(e.target.value)
  }, [])
  const handleSubmit = React.useCallback(() => {
    // 停靠/画中画监看都是"跟随已有 Browser Hub 会话",地址栏不是导航入口。
    if (isReadOnlyPip) return
    const store = useWorkPanelStore.getState()
    if (!isDockedMode) {
      store.navigate(store.addressInput, 'user')
      return
    }
    const raw = store.addressInput.trim()
    if (!raw) return
    // 与 iframe/外部浏览器共用同一套判定：有域名补 https，没域名按搜索词处理。
    const normalized = normalizeUrl(raw)
    if (!normalized) return
    let target = normalized
    if (target.startsWith('/')) {
      try {
        target = new URL(target, window.location.origin).toString()
      } catch {
        return
      }
    }
    void runDockAction(() => dockedBrowserNavigate(target))
  }, [isDockedMode, isReadOnlyPip, runDockAction])
  return (
    <form
      className="flex min-w-0 flex-1 items-center"
      onSubmit={(e) => {
        e.preventDefault()
        handleSubmit()
      }}
    >
      <InputShellProvider>
        <div className="flex h-7 w-full items-center gap-1.5 rounded-md bg-background px-2.5 transition-colors focus-within:ring-1 focus-within:ring-line-focus">
          {isSecure === false ? null : isSecure ? (
            <Lock className="h-3 w-3 shrink-0 text-emerald-500" />
          ) : null}
          <Input
            data-ihui-address-input=""
            type="text"
            value={addressInput}
            onChange={onChange}
            placeholder={placeholder}
            className="font-[weight:inherit] h-5 min-w-0 flex-1 px-0 text-label"
          />
          {isLoading && <Loader2 className="h-3 w-3 shrink-0 animate-spin text-muted-foreground" />}
        </div>
      </InputShellProvider>
    </form>
  )
})

export function WebWorkPanel() {
  const mounted = useMounted()
  const tw = useTranslations('workPanel')
  const twRef = React.useRef(tw)
  twRef.current = tw
  const panelRef = React.useRef<HTMLDivElement>(null)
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
        return PERMISSION_LABELS[kind] || kind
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
          toast.error(event.payload || '画中画窗口打开失败')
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
      toast.error(`元素选择启动失败：${err}`)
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
  const [dragTabId, setDragTabId] = React.useState<number | null>(null)
  React.useEffect(() => {
    if (!desktop) return
    let alive = true
    const offs: Array<() => void> = []
    void (async () => {
      offs.push(
        await onDockedBrowserTabs((next) => {
          if (!alive) return
          // 内容一致就复用旧数组:原生侧已去抖,这里再挡一道,
          // 避免每次标题/地址微变都把整块工作面板重渲染一遍。
          setDockTabs((prev) => (dockTabsEqual(prev, next) ? prev : next))
          // 地址栏跟随**当前标签**的落点(切换标签/重定向都以原生侧为准)。
          // 值没变就不 set:zustand 每次 set 都会通知订阅者(面板选择器虽浅比较,
          // 但没必要白跑一轮)。
          const active = next.find((t) => t.active)
          if (active?.url && active.url !== useWorkPanelStore.getState().addressInput) {
            useWorkPanelStore.getState().setAddressInput(active.url)
          }
        }),
      )
      offs.push(
        await onDockedBrowserPoppedOut(() => {
          if (!alive) return
          // 已切到独立窗口:停靠层已被 Rust 销毁,前端把停靠标签清掉、面板收起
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
    void getDockedBrowserTabs().then((tabs) => {
      if (alive && tabs.length) setDockTabs(tabs)
    })
    return () => {
      alive = false
    }
  }, [desktop, isDockedMode])

  // 停靠档收藏 / 历史来自宿主进程的 browser_store(与独立窗口共用同一份文件):
  // 裸 webview 里的第三方页面拿不到本站 localStorage,所以这一档必须走原生命令。
  // 浏览过程中历史在变,所以每次标签列表推送(页面落点变化)都重拉一次快照。
  const [dockStore, setDockStore] = React.useState<DockedBrowserStore>({
    favorites: [],
    history: [],
  })
  // 依赖只取"落点集合"而不是整个 dockTabs:标题变化(未读数之类)不该触发拉取,
  // 且重定向链会连续改 URL —— 300ms 去抖把它们合成一次请求。
  const dockUrlKey = React.useMemo(
    () => dockTabs.map((t) => `${t.id}:${t.url}`).join('|'),
    [dockTabs],
  )
  React.useEffect(() => {
    if (!desktop || !isDockedMode) return
    let alive = true
    const timer = setTimeout(() => {
      void getDockedBrowserStore().then((s) => {
        if (alive) setDockStore(s)
      })
    }, 300)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [desktop, isDockedMode, dockUrlKey])

  const lastClosedDockUrlRef = React.useRef<string | null>(null)
  const handleDockTabSelect = React.useCallback(
    (id: number) => {
      void runDockAction(() => dockedBrowserSwitchTab(id))
    },
    [runDockAction],
  )
  const handleDockTabClose = React.useCallback(
    (id: number) => {
      const closing = dockTabs.find((t) => t.id === id)
      if (closing?.url) lastClosedDockUrlRef.current = closing.url
      void runDockAction(() => dockedBrowserCloseTab(id))
    },
    [dockTabs, runDockAction],
  )
  const handleDockTabNew = React.useCallback(() => {
    void runDockAction(() => dockedBrowserNewTab())
  }, [runDockAction])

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
      void dockedBrowserFind(needle, !backwards, matchCase).then((r) => {
        if (r) setFindResult({ count: r.count || 0, index: r.index || 0 })
      })
    },
    [findMatchCase, findText, isDockedMode],
  )
  const toggleFindMatchCase = React.useCallback(() => {
    const next = !findMatchCase
    setFindMatchCase(next)
    if (findText.trim()) {
      void dockedBrowserFind(findText.trim(), true, next).then((r) => {
        if (r) setFindResult({ count: r.count || 0, index: r.index || 0 })
      })
    }
  }, [findMatchCase, findText])
  const closeFind = React.useCallback(() => {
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
  React.useEffect(() => {
    if (!isDockedMode) return
    void dockedBrowserZoom('get').then((factor) => {
      if (factor !== null && factor !== undefined) setZoomPct(Math.round(factor * 100))
    })
  }, [isDockedMode])

  // 会话恢复：上次关掉桌面端时还开着的页面，下次进入浏览器自动补回标签。
  // 只存 URL，不存任何页面内容或凭据；Cookie 仍在 WebView2 profile 里。
  const restoredSessionRef = React.useRef(false)
  React.useEffect(() => {
    if (!isDockedMode || dockTabs.length === 0) return
    if (!restoredSessionRef.current) {
      restoredSessionRef.current = true
      let saved: string[] = []
      try {
        const raw = window.localStorage.getItem(DOCK_SESSION_KEY)
        const parsed = raw ? JSON.parse(raw) : []
        if (Array.isArray(parsed)) {
          saved = parsed.filter((u): u is string => typeof u === 'string' && /^https?:/i.test(u))
        }
      } catch {
        saved = []
      }
      const current = dockTabs.map((t) => t.url)
      const missing = saved.filter((u) => !current.includes(u)).slice(0, 8)
      if (missing.length > 0) {
        void (async () => {
          for (const u of missing) {
            const err = await dockedBrowserNewTab(u)
            if (err) break
          }
          // 用户点开工作区「浏览器」时先建的是 about:blank 占位标签；
          // 补回上次会话后应把焦点给最后恢复的真实页面，而不是把用户晾在空白页。
          // 新建标签本身已经是 active（非空白）时不做切换，避免把用户刚切到的
          // 其他标签又抢回去。
          const latest = await getDockedBrowserTabs()
          const current = latest.find((t) => t.active)
          if (!current || current.url === 'about:blank') {
            const fallback = [...latest].reverse().find((t) => t.url && t.url !== 'about:blank')
            if (fallback) await dockedBrowserSwitchTab(fallback.id)
          }
        })()
      }
      return
    }
    try {
      const urls = dockTabs.map((t) => t.url).filter((u) => /^https?:/i.test(u))
      window.localStorage.setItem(DOCK_SESSION_KEY, JSON.stringify(urls.slice(0, 12)))
    } catch {
      // 配额/隐私模式失败不影响浏览。
    }
  }, [isDockedMode, dockTabs])

  // 下载管理 / 站点权限面板（2026-12-11）。原生页是 OS 子 WebView，永远盖在
  // HTML 上面，所以打开面板时先把原生页临时隐藏，关闭后恢复，不销毁会话。
  const [downloads, setDownloads] = React.useState<DockDownload[]>([])
  const [downloadsOpen, setDownloadsOpen] = React.useState(false)
  const [permissionsOpen, setPermissionsOpen] = React.useState(false)
  const [permissionData, setPermissionData] = React.useState<DockedBrowserPermissions | null>(null)
  const modalOpen = downloadsOpen || permissionsOpen
  const [permissionHint, setPermissionHint] = React.useState('')
  const lastPermissionHintRef = React.useRef('')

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

  React.useEffect(() => {
    if (!isDockedMode) return
    void setDockedBrowserPageVisible(!modalOpen)
    return () => {
      void setDockedBrowserPageVisible(true)
    }
  }, [isDockedMode, modalOpen])

  const openDownloads = React.useCallback(() => {
    setPermissionsOpen(false)
    setDownloadsOpen(true)
    void getDockedBrowserDownloads().then(setDownloads)
  }, [])
  const openPermissions = React.useCallback(() => {
    setDownloadsOpen(false)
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
    toast.success(twRef.current('permissionCleared'))
  }, [])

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
    if (isDockedMode && lastClosedDockUrlRef.current) {
      const url = lastClosedDockUrlRef.current
      lastClosedDockUrlRef.current = null
      void runDockAction(() => dockedBrowserNewTab(url))
      return
    }
    if (!isDockedMode) newTab()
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
    focusAddressBar,
    handleBack,
    handleCloseTabShortcut,
    handleForward,
    handleNewTabShortcut,
    handleReopenTabShortcut,
    handleReload,
    isDockedMode,
    openFind,
    runDockAction,
  ])

  // 页面里的 target=_blank / window.open 已由 Rust 侧 on_navigation / NewWindowRequested
  // 直接开成内部标签并绑定 opener，不再经过前端事件（旧的 dock-new-window 监听已清理）。
  // 2026-12-17 规则:独立窗只能由用户主动点「弹出窗口」打开;
  // 程序自动打开(打开方式/账号后台/SSO/签到)一律走工作区标签。
  const handlePopout = React.useCallback(() => {
    if (!isDockedMode) return
    void runDockAction(dockedBrowserPopout)
  }, [isDockedMode, runDockAction])

  // 工作区三态(2026-12-03 用户要求「全屏」「悬浮」可用):
  // dock = 停在主界面工作区内 / full = 铺满整窗 / float = 浮在右下。
  // 三态共用同一棵 DOM,只换外层定位 —— 原生子窗按 dockHost 的矩形跟随,不需要第二条通道。
  const [panelLayout, setPanelLayout] = React.useState<'dock' | 'full' | 'float'>('dock')
  const panelLayoutClass = React.useMemo(() => {
    if (panelLayout === 'full') return 'fixed inset-0 z-[1000] rounded-none bg-shell-panel'
    if (panelLayout === 'float')
      return 'fixed right-4 top-16 bottom-16 z-[1000] w-[min(920px,72vw)] rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg'
    // 停靠档与全屏/悬浮统一用主题实底,不再套一层半透明灰承托容器
    // (旧写法 bg-neutral-200/60 p-2 会让整个面板透出底层内容并蒙灰)。
    return 'absolute inset-0 z-[1000] rounded-xl bg-shell-panel'
  }, [panelLayout])

  // 2026-08-01 架构改动:删除 maxAvailableWidth / effectiveWidth / handleResize / 空间不足自动关闭逻辑
  // 原因:WebWorkPanel 从右列独立面板改为 absolute inset-0 覆盖 work-area children,
  // 不再需要固定宽度 + resize handle + 空间不足自动关闭(由父容器 work-area 控制宽度)
  const effectiveOpen = mounted && open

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
  // rect 一并记在 ref 里:800ms 轮询只用来兜底布局变化,矩形没变就不再调原生命令
  // (原生侧每摆一次 = 一次主线程 set_position/set_size,空转纯浪费)。
  /** 原生页要覆盖的区域 = 工作区内容区的边框盒（含它自己的内边距），底部圆角跟随
   *  内容区自身；上缘绝不越过工具条下沿去盖地址栏。口径与原生侧旧版注入 JS 一致，
   *  但改由前端自己量：ResizeObserver 一触发就走 IPC，原生页才会真的跟着重排。 */
  const measureDockContentRect = (
    host: HTMLElement,
  ): { x: number; y: number; width: number; height: number; radius: number } | null => {
    const hostRect = host.getBoundingClientRect()
    if (hostRect.width < 80 || hostRect.height < 80) return null
    const content = host.parentElement
    if (!content) return null
    const panel = host.closest('[data-testid="web-work-panel"]') as HTMLElement | null
    if (!panel) return null
    const cs = getComputedStyle(content)
    // 宿位就是内容区 p-2 内边距之内的最终可视框：直接以它四边为准，
    // 网页与对话面板四周才会保持同一圈 8px 留白；此前量内容区边框盒，
    // 会把右侧和底部各多铺 8px，真机上表现为页面贴死窗口右缘/下缘。
    let left = hostRect.left
    let top = hostRect.top
    let right = hostRect.right
    let bottom = hostRect.bottom
    // 面板自身可能被外层容器裁剪（左侧边栏、右侧留白都算边界），与面板及全部
    // 祖先的可见矩形求交，只保留用户真正看得见的那块。
    const pr = panel.getBoundingClientRect()
    let clipLeft = pr.left
    let clipRight = pr.right
    let clipTop = pr.top
    let clipBottom = pr.bottom
    let clip: HTMLElement | null = panel.parentElement
    while (clip && clip !== document.documentElement) {
      const cr = clip.getBoundingClientRect()
      if (cr.width > 0 && cr.height > 0) {
        if (cr.left > clipLeft) clipLeft = cr.left
        if (cr.right < clipRight) clipRight = cr.right
        if (cr.top > clipTop) clipTop = cr.top
        if (cr.bottom < clipBottom) clipBottom = cr.bottom
      }
      clip = clip.parentElement
    }
    if (left < clipLeft) left = clipLeft
    if (right > clipRight) right = clipRight
    if (top < clipTop) top = clipTop
    if (bottom > clipBottom) bottom = clipBottom
    // 2026-12-11 真机漂移根治：工作区面板是覆盖层，DOM 左边可能伸到左侧对话区
    // 下面（用户看到网页从对话区右缘开始，原生窗却从更左边铺起，左半被盖住）。
    // 浮窗态对话面板是 fixed 覆盖层，不在 flex 流里，宿位会算到它下面；
    // 面板在 DOM 里可能同时存在多份（隐藏占位/浮窗/停靠），必须取真正可见、
    // 且与停靠列相交的最右一份，不能 querySelector 抓到第一份隐藏节点。
    let visibleAiRight = 0
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="ai-panel-root"]'),
    )) {
      const ar = el.getBoundingClientRect()
      const acs = getComputedStyle(el)
      if (
        ar.width > 80 &&
        acs.display !== 'none' &&
        acs.visibility !== 'hidden' &&
        ar.left < right &&
        ar.right > visibleAiRight
      ) {
        visibleAiRight = ar.right
      }
    }
    if (visibleAiRight > left && visibleAiRight < right) {
      left = Math.min(visibleAiRight + 6, right - 80)
    }
    // 标签条是浏览器列自己的首行，用它的左右缘把原生页夹到真正可见的列内，
    // 窗口左侧栏宽度怎么变都不会再漂。
    const strip = document.querySelector<HTMLElement>('[data-ihui-dock-strip]')
    if (strip) {
      const sr = strip.getBoundingClientRect()
      if (sr.width > 80) {
        if (left < sr.left) left = sr.left
        if (right > sr.right) right = sr.right
      }
    }
    if (right - left < 80 || bottom - top < 80) return null
    let radius = parseFloat(cs.borderBottomLeftRadius)
    if (!Number.isFinite(radius) || cs.borderBottomLeftRadius.includes('%')) radius = 8
    if (radius < 0 || radius > 24) radius = 8
    return {
      x: Math.round(left),
      y: Math.round(top),
      width: Math.round(right - left),
      height: Math.round(bottom - top),
      radius,
    }
  }

  const dockTabsRef = React.useRef<DockedBrowserTab[]>([])
  dockTabsRef.current = dockTabs
  const dockedRef = React.useRef<{
    open: boolean
    url: string
    rect?: { x: number; y: number; width: number; height: number; radius: number }
    /** 上次是被「切到别的页面标签」收起的:重开时只恢复,不把页面导回 Tab 记的 URL。 */
    paused?: boolean
  }>({ open: false, url: '' })
  React.useEffect(() => {
    if (!dockedTabId || !effectiveOpen || !desktop) return
    const targetUrl = dockedTabUrl || 'about:blank'
    let stopped = false
    let busy = false
    const sync = async () => {
      if (stopped || busy) return
      // 2026-12-17 对标 Chrome(后台零唤醒):窗口隐藏(最小化/托盘)时不量不落位;
      // 回到前台后 ResizeObserver / 2s 兜底轮询会立刻补上。
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      const host = document.querySelector<HTMLElement>('[data-ihui-dock-host]')
      if (!host) return
      // 量的是「内容区边框盒」，不是宿位本身（宿位被 p-2 内缩，按它铺会小一圈，
      // 地址栏下和页面底各露一条深色带）。这里直接量最终可视区域。
      const rect = measureDockContentRect(host)
      if (!rect) return
      busy = true
      try {
        const st = dockedRef.current
        if (st.open) {
          if (st.url !== targetUrl) {
            // 用户地址栏/原生侧已经完成导航时，标签事件会先把新 URL 同步回来；
            // 此时原生页就在目标地址，不能再发一次 navigate（否则每次导航都会加载两遍，
            // SSO 一次性回调更会被二次加载烧掉票）。
            const nativeUrl = dockTabsRef.current.find((t) => t.active)?.url
            dockedRef.current = { open: true, url: targetUrl, rect: st.rect }
            if (nativeUrl !== targetUrl) {
              await runDockAction(() => dockedBrowserNavigate(targetUrl))
            }
          } else if (
            !st.rect ||
            Math.abs(st.rect.x - rect.x) > 1 ||
            Math.abs(st.rect.y - rect.y) > 1 ||
            Math.abs(st.rect.width - rect.width) > 1 ||
            Math.abs(st.rect.height - rect.height) > 1 ||
            st.rect.radius !== rect.radius
          ) {
            dockedRef.current = { ...st, rect }
            await setDockedBrowserBounds(rect)
          }
          return
        }
        // 从「切走再切回」恢复时不要导航:会话里那个页面就是用户离开时的样子
        const err = await openDockedBrowser(targetUrl, rect, !st.paused)
        if (!err) dockedRef.current = { open: true, url: targetUrl, rect }
        else console.warn('[work-panel] docked open failed:', err)
      } catch (e) {
        // void sync() / ResizeObserver / setInterval 都会丢弃该 promise:
        // 任一 await 拒绝必须在此收口,否则成为 unhandled rejection。
        console.warn('[work-panel] docked sync failed:', e)
      } finally {
        busy = false
      }
    }
    // 2026-12-17 对标 Chrome（测量合帧）：窗口拖边时 resize 与多个 ResizeObserver 会在
    // 同一帧连发多次，原来每次回调都立刻跑一遍 getBoundingClientRect×N + 祖先链测量 + IPC。
    // 改为 rAF 合帧，每帧最多量一次；卸载后取消挂起帧。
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
    const host = document.querySelector('[data-ihui-dock-host]')
    const strip = document.querySelector('[data-ihui-dock-strip]')
    const panel = document.querySelector('[data-testid="web-work-panel"]')
    const ro = host ? new ResizeObserver(scheduleSync) : null
    if (ro) {
      if (host) ro.observe(host)
      if (strip) ro.observe(strip)
      if (panel) ro.observe(panel)
    }
    // 兜底轮询:resize 与 ResizeObserver 已覆盖真实的布局变化,这里只是万一有
    // 量不到的情况(如父级 transform 动画)不把原生层留在错位置。
    // 2026-12-17 对标 Chrome：注脚实测脚本已改 ResizeObserver 按帧驱动（Rust 侧权威测量
    // 即时跟手），这条前端兜底从 2s 放宽到 5s，少做一次白跑的测量 + IPC。
    const timer = setInterval(() => void sync(), 5000)
    return () => {
      stopped = true
      if (syncRaf !== null) window.cancelAnimationFrame(syncRaf)
      window.removeEventListener('resize', scheduleSync)
      ro?.disconnect()
      clearInterval(timer)
      // 这里**不**收窗:依赖变化(切 Tab 再切回)不该销毁原生层,
      // 收窗只由下面唯一出口决定。
    }
  }, [dockedTabId, dockedTabUrl, effectiveOpen, desktop, runDockAction])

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

  // 停靠档的原生标签条(单独一排,经 WorkPanel 的 topSlot 渲染在工具条之上):
  // 内置 tab 行此时置空(tabs 传 []),所以整个面板只有这一排标签 —— 2026-12-03 用户「不能两排」。
  const dockTabStrip = isDockedMode ? (
    <div data-ihui-dock-strip className="flex shrink-0 items-center gap-2 bg-muted/30 px-2 py-1">
      <div className="hover-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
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
            )}
          >
            <Tooltip content={t.title || t.url}>
              <TapTarget
                type="button"
                onClick={() => handleDockTabSelect(t.id)}
                className="min-w-0 flex-1 truncate text-left"
              >
                {dockTabLabel(t)}
              </TapTarget>
            </Tooltip>
            <TapTarget
              type="button"
              aria-label={workPanelLabels.closeTab}
              onClick={() => handleDockTabClose(t.id)}
              className={cn(
                'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-muted',
                !t.active && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
              )}
            >
              <X className="h-3 w-3" />
            </TapTarget>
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
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-md bg-brand px-0.5 text-[9px] leading-none text-white">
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
        <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line-divider" />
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
        <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line-divider" />
        <Tooltip content={tw('popoutTip')}>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={tw('popoutAria')}
            onClick={handlePopout}
          >
            <ExternalLink />
          </Button>
        </Tooltip>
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
          clean(info.selector) || (info.id ? `#${clean(info.id)}` : '') || clean(info.tag) || '元素'
        const lines = ['[浏览器元素]', `元素：${selector}`]
        if (info.tag) lines.push(`标签：<${clean(info.tag)}>`)
        const pickedText = clean(info.text).slice(0, 200)
        if (pickedText) lines.push(`文本：${pickedText}`)
        const cls = clean(info.cls).slice(0, 120)
        if (cls) lines.push(`类名：${cls}`)
        if (info.url) {
          const page = [clean(info.title), clean(info.url)].filter(Boolean).join(' · ')
          if (page) lines.push(`页面：${page}`)
        }
        if (info.rect) {
          lines.push(
            `位置：x=${info.rect.x ?? 0}, y=${info.rect.y ?? 0}, ${info.rect.w ?? 0}×${info.rect.h ?? 0}`,
          )
        }
        const text = lines.join('\n')
        const ai = useAiPanelStore.getState()
        if (ai.workAreaFullscreen) ai.setWorkAreaFullscreen(false)
        const wasOpen = ai.open
        if (!wasOpen) ai.openPanel()
        const composerReady = () =>
          Boolean(
            document.querySelector('[data-testid="ai-input-toolbar"], [data-testid="send-button"]'),
          )
        let tries = 0
        const deliver = () => {
          if (!composerReady()) {
            if (tries < 20) {
              tries += 1
              window.setTimeout(deliver, 50)
              return
            }
            toast.error('已选中页面元素，但对话框未打开，请打开 AI 对话后重试')
            return
          }
          window.dispatchEvent(new CustomEvent(ADD_TEXT_REFERENCE_EVENT, { detail: { text } }))
        }
        if (wasOpen || composerReady()) deliver()
        else window.setTimeout(deliver, 0)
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

  // 收藏 / 历史(2026-10-24 用户要求「两种形态都该有」):
  // web 端(iframe/代理)用本站 store;停靠档换成宿主进程的 browser_store ——
  // 与独立窗口同一份数据,收藏在停靠档点过,弹出后仍然在。
  const effectiveFavorites = isDockedMode ? dockStore.favorites : favorites
  const effectiveRecentUrls = isDockedMode ? dockStore.history : recentUrls
  const isFavorite = effectiveFavorites.some((f) => f.url === url)
  const handleToggleFavorite = React.useCallback(() => {
    if (isDockedMode) {
      void dockedBrowserFavoriteToggle().then((s) => {
        if (s) setDockStore(s)
      })
      return
    }
    if (!url) return
    if (isFavorite) {
      removeFavorite(url)
    } else {
      addFavorite(url, title ?? url)
    }
  }, [isDockedMode, url, title, isFavorite, addFavorite, removeFavorite])
  const handleRemoveFavorite = React.useCallback(
    (target: string) => {
      if (isDockedMode) {
        void dockedBrowserFavoriteRemove(target).then((s) => {
          if (s) setDockStore(s)
        })
        return
      }
      removeFavorite(target)
    },
    [isDockedMode, removeFavorite],
  )
  const handleClearHistory = React.useCallback(() => {
    if (isDockedMode) {
      void dockedBrowserHistoryClear().then((s) => {
        if (s) setDockStore(s)
      })
      return
    }
    clearHistory()
  }, [isDockedMode, clearHistory])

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
        handleReload()
        return
      }
      if (e.key === 'F5') {
        e.preventDefault()
        e.stopPropagation()
        handleReload()
        return
      }
      if (isDockedMode && e.key === 'F12') {
        // 停靠档没有独立窗口的工具条按钮,DevTools 用 F12 直连原生 webview
        e.preventDefault()
        e.stopPropagation()
        void runDockAction(dockedBrowserDevtools)
        return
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
      findOpen,
      focusAddressBar,
      handleBack,
      handleCloseTabShortcut,
      handleForward,
      handleNewTabShortcut,
      handleReopenTabShortcut,
      handleReload,
      isDockedMode,
      openFind,
      runDockAction,
      runFind,
    ],
  )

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
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 容器级快捷键捕获层(Alt+←/→ 前进后退、mod+r/F5 刷新、mod+l 聚焦地址栏);快捷键需焦点在面板内任意原生控件时生效,容器本身刻意不可聚焦,键盘用户经 Tab 到按钮 Enter/Space 等价可达
    <div
      ref={panelRef}
      onKeyDown={handlePanelKeyDown}
      className={panelLayoutClass}
      data-testid="web-work-panel"
    >
      {findOpen ? (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 查找条容器承接内部输入框/按钮冒泡的 Escape 关闭；输入框本身可聚焦、按钮键盘可达
        <div
          data-testid="dock-find-bar"
          className="absolute right-3 top-1 z-[1100] flex items-center gap-1 rounded-lg border border-line-container bg-shell-panel px-2 py-1.5 shadow-elevation-lg"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              closeFind()
            }
          }}
        >
          <SearchInput
            ref={findInputRef}
            value={findText}
            onChange={(e) => {
              setFindText(e.target.value)
              setFindResult({ count: 0, index: 0 })
            }}
            placeholder={tw('findPlaceholder')}
            aria-label={tw('findAria')}
            wrapperClassName="w-44 shrink-0"
          />
          <Tooltip content={tw('findMatchCase')}>
            <Button
              type="button"
              size="2xs"
              variant={findMatchCase ? 'secondary' : 'ghost'}
              aria-label={tw('findMatchCase')}
              aria-pressed={findMatchCase}
              onClick={toggleFindMatchCase}
              className="px-1.5 text-[10px] font-semibold"
            >
              Aa
            </Button>
          </Tooltip>
          <span className="min-w-10 shrink-0 text-center text-[10px] tabular-nums text-muted-foreground">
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
          <div className="flex max-h-[68vh] w-[min(720px,94%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg">
            <div className="flex items-center justify-between gap-2 border-b border-line-container px-4 py-3">
              <div className="flex min-w-0 items-center gap-2 text-label font-medium text-foreground">
                <Download className="h-4 w-4 shrink-0" />
                <span className="truncate">{tw('downloadsTitle')}</span>
                {downloadingCount ? (
                  <span className="shrink-0 rounded-md bg-brand/10 px-1.5 py-0.5 text-[10px] text-brand">
                    {downloadCountLabel}
                  </span>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {hasFinishedDownloads ? (
                  <Tooltip content={tw('clearDownloads')}>
                    <Button
                      type="button"
                      size="2xs"
                      variant="ghost"
                      aria-label={tw('clearDownloads')}
                      onClick={() => void handleClearDownloads()}
                      className="gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {tw('clearDownloads')}
                    </Button>
                  </Tooltip>
                ) : null}
                <Tooltip content={tw('downloadsClose')}>
                  <Button
                    type="button"
                    size="icon-2xs"
                    variant="icon-muted"
                    aria-label={tw('downloadsClose')}
                    onClick={() => setDownloadsOpen(false)}
                  >
                    <X />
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
                      ? `${Math.round(d.received / 1024 / 1024)} / ${Math.round(d.total / 1024 / 1024)} MB`
                      : ''
                  return (
                    <div
                      key={d.id}
                      className="mb-1 flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/50"
                    >
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <Tooltip content={d.fileName}>
                          <div className="truncate text-label text-foreground">{d.fileName}</div>
                        </Tooltip>
                        <Tooltip content={d.path}>
                          <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                            {d.path}
                          </div>
                        </Tooltip>
                        {d.state === 'progress' ? (
                          <div className="mt-1.5 space-y-1">
                            <div className="flex items-center gap-2">
                              <div className="h-1 flex-1 overflow-hidden rounded-xs bg-muted">
                                <div
                                  className="h-full rounded-xs bg-brand transition-all"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                                {percent}%
                              </span>
                              {size ? (
                                <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                                  {size}
                                </span>
                              ) : null}
                            </div>
                            {d.paused ? (
                              <div className="text-[10px] text-amber-600">
                                {tw('downloadPaused')}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <div
                            className={
                              d.state === 'completed'
                                ? 'mt-1 text-[10px] text-emerald-600'
                                : 'mt-1 text-[10px] text-red-500'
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
                                  <Play className="h-3.5 w-3.5" />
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
                                  <Pause className="h-3.5 w-3.5" />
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
                                <X className="h-3.5 w-3.5" />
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
                                <FileText className="h-3.5 w-3.5" />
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
                                <FolderOpen className="h-3.5 w-3.5" />
                              </Button>
                            </Tooltip>
                          </>
                        ) : null}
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
          <div className="flex max-h-[68vh] w-[min(620px,94%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg">
            <div className="flex items-center justify-between gap-2 border-b border-line-container px-4 py-3">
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
                      <div className="text-[10px] text-muted-foreground">{tw('currentPage')}</div>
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
                  <div className="mt-5 border-t border-line-divider pt-3">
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
                                <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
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
              <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
                {tw('permissionsTip')}
              </p>
            </div>
          </div>
        </div>
      ) : null}
      <WorkPanel
        open={effectiveOpen}
        onClose={closePanel}
        addressSlot={
          <WorkPanelAddressField
            isReadOnlyPip={isReadOnlyPip}
            isDockedMode={isDockedMode}
            isSecure={url.startsWith('https://')}
            isLoading={isLoading}
            placeholder={workPanelLabels.addressPlaceholder}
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
        onPopout={isDockedMode ? handlePopout : undefined}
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
        onClearHistory={handleClearHistory}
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
          <div data-ihui-dock-host className="h-full w-full" />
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
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
