// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { X, ChevronDown, XCircle, Search, Pin, PinOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MENU_ITEM_CLASS } from '@/lib/menu-item'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { useNavigateWithProgress } from '@/stores/navigation'
import { useIsoLayoutEffect } from '@/hooks/use-iso-layout-effect'
import { useTagsViewStore, type TagItem } from '@/stores/tags-view'
import { useWorkPanelStore } from '@/stores/work-panel'
import { destroyDockedBrowser, onDockedBrowserTabs } from '@/lib/tauri-bridge'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'

/** 层栈 id(见 @/lib/overlay-stack):TagsView 搜索弹层的 Esc 只在栈顶时被消费 */
const TAGS_VIEW_OVERLAY_ID = 'tags-view-search'
import { Dropdown } from '@/components/feedback'
// 2026-12-04 修(报告 P1-26):顶栏纯图标按钮补悬停文字,不再只能靠猜
import { Tooltip } from '@/components/feedback'
import { SearchBar } from '@/components/business'
import { resolvePathLabelSpec, resolvePathDynamicLabel } from '@/lib/path-labels'
import { TOPBAR_BTN_BASE, TOPBAR_BTN_W9 } from '@/lib/nav-styles'

/**
 * 兜底标题:取 URL 最后一段,处理 [id] 占位符 + kebab-case → Title Case。
 * 仅当 resolvePathLabelSpec 未命中(路由未在 path-labels.ts 注册)时使用。
 *
 * 2026-07-28 改进:原版本只 decode URL 段(返回 "questions" 这种无意义单词),
 * 现版本将 kebab-case 转 Title Case("user-agent-audio" → "User Agent Audio"),
 * 让直接 URL 访问的页面也显示有意义的英文标题。
 */
function toTitleCase(s: string): string {
  if (!s) return s
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function deriveTitle(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  // 取最后一段(忽略查询参数)
  const seg = pathname.split('/').filter(Boolean).pop() ?? pathname
  // 移除 Next.js 动态路由占位符 [id]/[slug] 等
  const clean = seg.replace(/^\[.+\]$/, 'Detail')
  const decoded = safeDecodeURIComponent(clean)
  // kebab-case → Title Case (user-agent-audio → User Agent Audio)
  return decoded.split('-').map(toTitleCase).join(' ')
}

function buildQuery(search: URLSearchParams | null): Record<string, string> | undefined {
  if (!search) return undefined
  const obj: Record<string, string> = {}
  search.forEach((v, k) => {
    obj[k] = v
  })
  return Object.keys(obj).length ? obj : undefined
}

function buildHref(tag: TagItem): string {
  if (!tag.query) return tag.path
  const sp = new URLSearchParams(tag.query)
  const qs = sp.toString()
  return qs ? `${tag.path}?${qs}` : tag.path
}

interface CtxMenuState {
  x: number
  y: number
  path: string
}

/**
 * 标签栏搜索按钮(2026-07-28 立,从侧边栏 SearchNavItem 迁移):
 * 作为标签栏第一个固定标签,只显示一个搜索图标。点击后通过 portal 将搜索弹层
 * 渲染到右侧工作区(#work-area-portal-root),居中于工作区顶部、向下滑出。
 * 提交后跳 /search?q=...。点击外部 / Esc 键 / 路由变化均会关闭弹层。
 */
export const TagsViewSearchButton = React.memo(function TagsViewSearchButton() {
  const navigate = useNavigateWithProgress()
  const tNav = useTranslations('nav')
  const tCommon = useTranslations('common')
  const tSearch = useTranslations('search')
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const dropdownRef = React.useRef<HTMLDivElement>(null)
  const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null)
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const searchParamsStr = searchParams?.toString()

  // 2026-07-28 修复(用户反馈"输入内容后没下拉 + Enter 没反应"):
  // 原 TagsViewSearchButton 调用 SearchBar 时只传 onSearch + placeholder,
  // suggestions 和 history 默认 [],导致 SearchBar 内部 showDropdown 永远 false,
  // 下拉永远不显示。补充:
  // - history:从 localStorage 读取历史搜索记录,提交时(onSearch)追加并写回
  // - suggestions:从 i18n 读 search.quickSuggestions,无 key 时降级硬编码 8 个常用项
  // - 提交时 history 去重 + 最多 10 条 + 持久化 localStorage
  const [history, setHistory] = React.useState<string[]>([])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const stored = window.localStorage.getItem('searchHistory')
      if (stored) setHistory(JSON.parse(stored))
    } catch {
      /* ignore */
    }
  }, [])

  const suggestions = React.useMemo<string[]>(() => {
    try {
      const arr = tSearch.raw('quickSuggestions') as unknown
      if (Array.isArray(arr)) {
        return (arr as unknown[]).filter((s): s is string => typeof s === 'string').slice(0, 8)
      }
    } catch {
      /* ignore */
    }
    return ['设置', '个人资料', '项目', '对话历史', '成员', '工作区', '快捷键', 'AI 模型']
  }, [tSearch])

  // 挂载后查询右侧工作区容器作为 portal 目标(只在客户端执行)
  React.useEffect(() => {
    if (typeof document === 'undefined') return
    setPortalTarget(document.getElementById('work-area-portal-root'))
  }, [])

  // 路由变化(同路径不同 query 也算)时关闭弹层
  React.useEffect(() => {
    setOpen(false)
  }, [pathname, searchParamsStr])

  // 层栈注册:open → 入栈(成为栈顶);close/unmount → 出栈。
  React.useEffect(() => {
    if (!open) return
    pushOverlay(TAGS_VIEW_OVERLAY_ID)
    return () => popOverlay(TAGS_VIEW_OVERLAY_ID)
  }, [open])

  // Esc 关闭弹层
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 只让栈顶那一层消费 Esc:多层同时打开时,一次 Esc 关最上层
        if (!isTopOverlay(TAGS_VIEW_OVERLAY_ID)) return
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // 点击外部关闭(需同时检查 trigger 与 dropdown 两个 ref,因为 dropdown 通过 portal 渲染在别处)
  React.useEffect(() => {
    if (!open) return
    const handler = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node
      if (triggerRef.current?.contains(target)) return
      if (dropdownRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('touchstart', handler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('touchstart', handler)
    }
  }, [open])

  const handleSearch = (kw: string) => {
    const trimmed = kw.trim()
    if (!trimmed) return
    // 写历史(去重 + 最多 10 条 + 持久化 localStorage)
    const next = [trimmed, ...history.filter((h) => h !== trimmed)].slice(0, 10)
    setHistory(next)
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('searchHistory', JSON.stringify(next))
      } catch {
        /* ignore */
      }
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`)
    setOpen(false)
  }

  const handleHistoryClick = (kw: string) => {
    handleSearch(kw)
  }

  const handleClearHistory = () => {
    setHistory([])
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem('searchHistory')
      } catch {
        /* ignore */
      }
    }
  }

  // 通过 portal 渲染到右侧工作区容器:绝对定位、水平居中(inset-x-0 + mx-auto,避免
  // 与 slide-in-from-top 动画的 transform 冲突)、顶部向下滑出。
  // 工作区容器 overflow-hidden 会裁剪初始 translateY(-100%) 状态,形成从顶部边缘"向下滑出"的视觉效果。
  // 2026-07-28 改动:
  // - 删除内层 p-3 内边距(SearchBar 已合并为单层 div,input 直接占满父容器,p-3 会留白)
  // - 弹窗滑出时叠加 fixed 半透明遮罩(对齐 CommandPalette modal 模式),让其他区域稍微暗下去
  //   突出搜索弹窗(用户规则:2026-07-28 立)
  const dropdown =
    open && portalTarget
      ? createPortal(
          <>
            {/* 遮罩层(2026-07-28 立):fixed inset-0 全屏覆盖,半透明 black/40,
                弹窗打开时其他区域稍微暗下去突出搜索弹窗。点击遮罩关闭弹窗。 */}
            <div
              aria-hidden="true"
              data-testid="tagsview-search-overlay"
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-popover bg-black/40 animate-in fade-in-0 duration-(--duration-unified) ease-unified"
            />
            <div
              ref={dropdownRef}
              role="dialog"
              aria-label={tCommon('searchPlaceholder')}
              className="absolute inset-x-0 top-2 z-popover mx-auto w-[min(640px,calc(100%-2rem))] animate-in fade-in-0 slide-in-from-top duration-(--duration-unified) ease-unified"
            >
              <div className="ui-popover rounded-md border border-stroke-strong bg-popover text-popover-foreground shadow-elevation-md">
                <SearchBar
                  onSearch={handleSearch}
                  onHistoryClick={handleHistoryClick}
                  onClearHistory={handleClearHistory}
                  history={history}
                  suggestions={suggestions}
                  placeholder={tCommon('searchPlaceholder')}
                  focusOnMount
                />
              </div>
            </div>
          </>,
          portalTarget,
        )
      : null

  return (
    <>
      <Tooltip content={tNav('search')} side="bottom">
        <button
          type="button"
          ref={triggerRef}
          // 2026-08-01 立:GlobalTopBar 用此标识 querySelector 定位搜索按钮,
          // 动态测量其 left 设置 --topbar-content-left,根治工作区卡片与搜索按钮对齐问题。
          data-topbar-search-btn
          aria-label={tNav('search')}
          aria-haspopup="dialog"
          aria-expanded={open}
          // 2026-09-02 治理:自写 popover(非 Radix)trigger 加 data-state,
          // 让 globals.css:1090 `button[data-state='closed']:focus-visible { box-shadow: none }`
          // 抑制关闭后焦点环常驻。详见 scripts/check-popover-trigger-data-state.mjs。
          data-state={open ? 'open' : 'closed'}
          onClick={() => setOpen((o) => !o)}
          // 2026-07-30 第九轮"做减法 v5 根治"(用户反馈"搜索按钮容器不是正方形,没贴最左侧"):
          // - 加 w-9(36px):搜索按钮 36x36 正方形(配合父 h-full=36px 形成完美正方形)
          //   跟 Plus / 窗口控制按钮 w-7(28x36) 视觉上区分:搜索按钮更大更突出,作为主要操作
          // - 顶栏内层 div 已删 pl-4 pr-4,搜索按钮真贴最左侧 x=0(不再被 pl-8=32 挤到中间)
          // - 仍用 TOPBAR_BTN_BASE(layout / 圆角 / transition / focus 行为)共享样式
          // 2026-07-30 用户规则:"应该有背景色设定啊 全局统一 hover时突出"
          //   - 默认 bg + hover 已提到 TOPBAR_BTN_BASE 统一,此处只保留 w-9 宽度差异项
          // 2026-08-01 用户规则:"暗色模式下背景色应该跟工作内容展示区底背景色一致"
          //   - 暗色用 bg-shell-panel(与 MainShell 工作区卡片同色),亮色保留 bg-card
          className={cn(TOPBAR_BTN_BASE, TOPBAR_BTN_W9, 'dark:bg-shell-panel')}
        >
          <Search className="h-4 w-4" />
        </button>
      </Tooltip>
      {dropdown}
    </>
  )
})

/**
 * 标签栏"更多Actions"按钮(2026-07-30 第十一轮"做减法 v7"用户反馈
 * "把 chevron/Plus 挪到搜索按钮后面 a 标签前面"后抽出独立组件)
 * - 内部独立订阅 tagsview store (tags.length / activePath / closeAll),
 *   tags.length === 0 时不渲染(无 tag 时不显示批量关闭)
 * - 跟 TagsViewSearchButton 平级,放在 GlobalTopBar 内层 flex 的 chevron 位置
 * - 渲染 chevron-down + Dropdown 弹层(复制路径 / 刷新 / closeAll)
 *
 * 2026-07-31 第十三轮做减法:删除 closeOther / closeRight(与 closeAll 语义重叠,
 * 用户规则:"做彻底然后收尾",pin + closeAll 已覆盖所有清理场景)
 */
export const TagsViewChevronButton = React.memo(function TagsViewChevronButton() {
  const tCommon = useTranslations('common')
  const router = useRouter()
  const tags = useTagsViewStore((s) => s.tags)
  const activePath = useTagsViewStore((s) => s.activePath)
  const closeAll = useTagsViewStore((s) => s.closeAll)

  if (tags.length === 0) return null

  return (
    <Dropdown
      align="end"
      items={[
        {
          key: 'copy',
          label: tCommon('copyPath'),
          onSelect: () => {
            // 复制当前 activePath 到剪贴板(SSR 安全:可选链 + catch 吞权限拒绝)
            if (activePath) {
              navigator.clipboard?.writeText(activePath).catch(() => {})
            }
          },
        },
        {
          key: 'refresh',
          label: tCommon('refresh'),
          onSelect: () => router.refresh(),
        },
        {
          key: 'all',
          label: tCommon('closeAll'),
          danger: true,
          onSelect: () => closeAll(),
        },
      ]}
      trigger={
        // 2026-07-30 第十轮"做减法 v6"(用户反馈"Plus/chevron-down/窗口控制 按钮应跟搜索按钮一致"):
        // - 改 w-7 → w-9(36px) 跟搜索按钮对齐,4 类按钮全部 36x36 正方形
        // 2026-07-30 用户规则:"应该有背景色设定啊 全局统一 hover时突出"
        //   - 默认 bg + hover 已提到 TOPBAR_BTN_BASE 统一,此处只保留 w-9 宽度
        // 2026-08-01 用户规则:"暗色模式下背景色应该跟工作内容展示区底背景色一致"
        //   - 暗色用 bg-shell-panel(与 MainShell 工作区卡片同色),亮色保留 bg-card
        <button
          type="button"
          className={cn(TOPBAR_BTN_BASE, TOPBAR_BTN_W9, 'dark:bg-shell-panel max-[639px]:hidden')}
          aria-label={tCommon('moreActions')}
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      }
    />
  )
})

export function TagsView() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const navigate = useNavigateWithProgress()
  // 性能修复(2026-07-25):原 TagsView 顶层声明 22 个 useTranslations 调用,
  // 每次路由切换 / Sidebar 拖拽 / AI 面板 toggle 触发 TagsView 重渲染时,
  // 22 个 translator 实例全部重新初始化。改为:
  // - 主体只保留 1 个 useTranslations('common')(右键菜单 / 关闭按钮文案)
  // - 每个 tag 的标题翻译下推到 <TagLabel> 子组件,内部只调 1 次 useTranslations
  // - 子组件用 React.memo 浅比较 path prop,避免父组件无关重渲染连锁
  const tCommon = useTranslations('common')
  // 2026-07-28 立:无 tag 时占位文本走 tagsview.empty 命名空间(用户反馈"标签栏卡片文本没做好 i18n")
  const tTagsView = useTranslations('tagsview')
  const tags = useTagsViewStore((s) => s.tags)
  const activePath = useTagsViewStore((s) => s.activePath)
  const addTag = useTagsViewStore((s) => s.addTag)
  const removeTag = useTagsViewStore((s) => s.removeTag)
  const closeAll = useTagsViewStore((s) => s.closeAll)
  const reorderTags = useTagsViewStore((s) => s.reorderTags)
  // 订阅 dirtyPaths(Set 引用变化时触发重渲染);各标签用 dirtyPaths.has(path) 判定 dirty
  const dirtyPaths = useTagsViewStore((s) => s.dirtyPaths)
  // 订阅 pinnedPaths(Chrome 风格 pin 功能,2026-07-31 立)
  const pinnedPaths = useTagsViewStore((s) => s.pinnedPaths)
  const togglePin = useTagsViewStore((s) => s.togglePin)

  // 2026-12-03:「浏览器」独立页签(用户定案:浏览器不能算在「首页」里,标签就叫「浏览器」)。
  // 三层事实源,按可用性降级:
  //   ① store 里的 docked Tab(state.mode === 'docked') —— 正常路径;
  //   ② 原生停靠层自己报的标签快照 —— 壳已开浏览器但前端 store 还没补上时的兜底;
  //   ③ 都没有 ⇒ 不渲染这个页签。
  // 对账也放在本组件(而不是根布局):顶部标签栏是唯一必然渲染的位置,实测根布局里的
  // effect 在 WebView2 中不触发(9 秒零次 invoke),而这里必然跑得起来。
  const panelOpen = useWorkPanelStore((s) => s.open)
  const panelTabs = useWorkPanelStore((s) => s.tabs)
  const panelActiveTabId = useWorkPanelStore((s) => s.activeTabId)
  const openPanel = useWorkPanelStore((s) => s.openPanel)
  const closePanel = useWorkPanelStore((s) => s.closePanel)
  const closePanelTab = useWorkPanelStore((s) => s.closeTab)
  const setPanelActiveTab = useWorkPanelStore((s) => s.setActiveTab)
  const openPanelDockedTab = useWorkPanelStore((s) => s.openDockedTab)
  const dockBrowserTab = panelTabs.find((t) => t.state.mode === 'docked') ?? null

  // 原生停靠层的标签快照(拿不到就是 null;非桌面端永远是 null)。
  const [nativeDock, setNativeDock] = React.useState<{ url: string; title?: string } | null>(null)
  // 「浏览器」页签的记忆(2026-12-03):路由一跳转,session 私有重置会清掉 store 里的 docked Tab;
  // 收起面板时原生层也会被销毁。两处一清,页签就自己消失,用户点回「首页」后再也点不开浏览器。
  // 因此页签一出现就记住 URL,直到用户点 × 主动关闭浏览器。
  const [browserSession, setBrowserSession] = React.useState<{
    url: string
    title?: string
  } | null>(null)
  React.useEffect(() => {
    const url = nativeDock?.url || dockBrowserTab?.url
    if (!url) return
    const title = nativeDock?.title ?? dockBrowserTab?.title
    setBrowserSession((prev) =>
      prev?.url === url && prev?.title === title ? prev : { url, title },
    )
  }, [nativeDock, dockBrowserTab])
  // 已见过的原生标签 id:用来区分「AI/外部新开了一个标签」与「用户手动收起了工作区」。
  // 只有新标签出现才自动展开,否则用户关掉面板后会被对账每秒弹回来。
  const dockKnownRef = React.useRef<Set<number>>(new Set())
  // 用户主动收起(点别的页签):在出现**新的原生标签**之前,对账不许把工作区再弹回来。
  // 少了这一条,收起后 2.5 秒轮询又 set open=true,表现为"点了首页,浏览器还赖在那"。
  const suppressAutoOpenRef = React.useRef(false)
  React.useEffect(() => {
    let stopped = false
    type NativeTab = { id?: number; url?: string; title?: string; active?: boolean }
    // 返回类型必须保留 filter 谓词窄化后的形态:注解成 NativeTab[] 会把 url 重新放宽成
    // string | undefined,调用侧两处 setNativeDock/openDockedTab 立刻 TS2322。
    const readNative = async (): Promise<(NativeTab & { url: string })[]> => {
      if (typeof window === 'undefined') return []
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__?: {
            invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>
          }
        }
      ).__TAURI_INTERNALS__
      if (typeof internals?.invoke !== 'function') return []
      const raw = (await internals.invoke(DESKTOP_COMMANDS.embeddedBrowserDockTabs, {})) as {
        tabs?: NativeTab[]
      } | null
      return (raw?.tabs ?? []).filter((t): t is NativeTab & { url: string } => {
        return typeof t?.url === 'string' && !!t.url
      })
    }
    const tick = async (prefetched?: NativeTab[]) => {
      if (stopped) return
      // 2026-12-17 对标 Chrome(后台零唤醒):最小化/进托盘(Tauri 报 hidden)时不跑对账 IPC,
      // 回到前台由 visibilitychange 立刻补一拍;原先 2.5s 一次的 invoke 在后台也照跑。
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      try {
        // 事件推送来的标签列表直接用（零 IPC）；轮询兜底才走 readNative。
        const tabs = prefetched
          ? prefetched.filter((t): t is NativeTab & { url: string } => {
              return typeof t?.url === 'string' && !!t.url
            })
          : await readNative()
        if (stopped) return
        if (!tabs.length) {
          // 原生一层已空了(用户关掉/销毁)→ 页签回落到 store 判定
          setNativeDock(null)
          return
        }
        const target = tabs.find((t) => t.active) ?? tabs[0]!
        // 值没变就返回旧引用,不让 React 每 2.5s 凭空重渲染一次页签栏。
        setNativeDock((prev) =>
          prev && prev.url === target.url && prev.title === target.title
            ? prev
            : { url: target.url, title: target.title },
        )
        const st = useWorkPanelStore.getState()
        const ids = tabs.map((t) => t.id).filter((id): id is number => typeof id === 'number')
        const hasNewTab = ids.some((id) => !dockKnownRef.current.has(id))
        dockKnownRef.current = new Set(ids)
        if (hasNewTab) suppressAutoOpenRef.current = false
        const dockedTab = st.tabs.find((t) => t.state.mode === 'docked')
        if (dockedTab) {
          // 已有停靠 Tab:落点变了就跟过去;只是新开了一个标签就把收起的工区再展开
          if (target.url && dockedTab.url !== target.url) {
            // 工作区已被用户收起时不要被 URL 变化拽开,只等用户点「浏览器」页签
            if (st.open) st.openDockedTab(target.url)
          } else if (hasNewTab && !st.open) st.openPanel()
          return
        }
        // 用户刚把工作区收起,原生层里那批老标签不构成"要展开"的理由
        if (suppressAutoOpenRef.current) return
        // 原生有标签、前端没有停靠 Tab ⇒ 建占位并展开工作区。
        // 每个 tick 都重试,不做"只接管一次"短路:一次 set 被加密 persist 抖动打断,
        // 不该让工作区永远不展开 —— seen 短路正是「页签出现但面板空着」的成因。
        // openDockedTab 内部 set({open:true}) ⇒ AI/原生打开浏览器时工作区自动展开。
        st.openDockedTab(target.url)
      } catch {
        /* 非桌面端 / 壳里没有这条命令时静默,页签回落到 store 判定 */
      }
    }
    void tick()
    // 2026-12-17 对标 Chrome（事件驱动取代轮询）：原生侧建/关/切标签、换地址、改标题都会
    // 推 `embedded-browser://dock-tabs`，收到直接用事件负载对账（零 IPC、即时生效），
    // 不再每 2.5s invoke 一次；轮询降频到 15s，只兜底事件丢失/监听尚未就绪的首帧。
    let offTabs: (() => void) | undefined
    void onDockedBrowserTabs((tabs) => void tick(tabs)).then((off) => {
      if (stopped) off()
      else offTabs = off
    })
    const timer = setInterval(() => void tick(), 15000)
    // 回到前台立刻补一拍：不然后台期间错过的原生标签变化要再等满一个兜底周期才被看见。
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      offTabs?.()
    }
  }, [])

  const hasBrowserTab = !!dockBrowserTab || !!nativeDock || !!browserSession
  const browserActive = !!dockBrowserTab && panelOpen && dockBrowserTab.id === panelActiveTabId

  const handleBrowserTagClick = (e: React.MouseEvent) => {
    e.preventDefault()
    if (dockBrowserTab) {
      setPanelActiveTab(dockBrowserTab.id)
      if (!panelOpen) openPanel()
      return
    }
    const url = nativeDock?.url || browserSession?.url
    if (url) openPanelDockedTab(url)
  }
  const handleCloseBrowserTag = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const wasLast = panelTabs.filter((t) => t.state.mode !== 'docked').length === 0
    if (dockBrowserTab) closePanelTab(dockBrowserTab.id)
    // 关闭 = 彻底销毁原生停靠层,否则它只是被隐藏、下一轮对账又把标签拉回来
    void destroyDockedBrowser()
    setNativeDock(null)
    setBrowserSession(null)
    if (wasLast) closePanel()
  }

  // 路由切换:把当前 path 加入标签栏(只存 path+query,标题由渲染时派生)
  //
  // 2026-10-16 CLS 修复(实测:@1280px /checkin 量到 value=0.10094@2502ms,
  // sources 含 `div.flex.h-full.min-w-0` 506x44@766,4 -> 466x44@806,4 —— 顶栏左边界右移 40px):
  // 根因是本 effect 让 tags 在 paint 之后才从 [] 变成 1,于是 GlobalTopBar 里的
  // TagsViewChevronButton(TagsView.tsx `if (tags.length === 0) return null`)在第二帧才插进来,
  // 36px 按钮 + 行内 gap-1 4px = 精确 40px,把 flex-1 的标签区整条推向右侧。
  // 改成 isomorphic layout effect:addTag 在 paint 前落到 store,chevron 与首帧同帧出现,偏移为 0。
  // GlobalTopBar 对该组件是直连导入(非 lazy),所以「pre-paint 就绪」成立,不存在 Suspense 兜底延后。
  useIsoLayoutEffect(() => {
    if (!pathname) return
    addTag({
      path: pathname,
      query: buildQuery(searchParams),
    })
  }, [pathname, searchParams, addTag])

  // Feature 6: Alt+W 关闭当前 active 标签(Ctrl+W 会被浏览器拦截关闭标签页,故用 Alt+W)
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if ((e.key ?? '').toLowerCase() !== 'w') return // WebView2 偶发 key 为 undefined(IME/合成事件)
      const current = useTagsViewStore.getState().activePath
      if (!current) return
      e.preventDefault()
      removeTag(current)
      const next = useTagsViewStore.getState().activePath
      navigate(next ?? '/')
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [navigate, removeTag])

  const handleClose = (e: React.MouseEvent, path: string) => {
    e.preventDefault()
    e.stopPropagation()
    const willNavigate = path === activePath
    removeTag(path)
    if (willNavigate) {
      const next = useTagsViewStore.getState().activePath
      navigate(next ?? '/')
    }
  }

  // Feature 3: 右键上下文菜单(自己渲染一个轻量菜单,不引新依赖;若位置溢出则贴 viewport 边缘)
  const [ctxMenu, setCtxMenu] = React.useState<CtxMenuState | null>(null)
  React.useEffect(() => {
    if (!ctxMenu) return
    const close = () => setCtxMenu(null)
    // 用 capture 阶段确保任何 click 都能关掉菜单
    document.addEventListener('click', close, true)
    document.addEventListener('contextmenu', close, true)
    document.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('click', close, true)
      document.removeEventListener('contextmenu', close, true)
      document.removeEventListener('scroll', close, true)
    }
  }, [ctxMenu])
  const handleContextMenu = (e: React.MouseEvent, path: string) => {
    e.preventDefault()
    e.stopPropagation()
    setCtxMenu({ x: e.clientX, y: e.clientY, path })
  }

  // Feature 4: HTML5 拖拽排序(active 标签不可拖,避免误移走当前页)
  const [dragIndex, setDragIndex] = React.useState<number | null>(null)
  const [overIndex, setOverIndex] = React.useState<number | null>(null)
  const onDragStart = (e: React.DragEvent, index: number) => {
    if (tags[index]?.path === activePath) {
      e.preventDefault()
      return
    }
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
    // 必须 setData 才能在 Firefox 触发 drag
    e.dataTransfer.setData('text/plain', String(index))
  }
  const onDragOver = (e: React.DragEvent, index: number) => {
    if (dragIndex === null) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (overIndex !== index) setOverIndex(index)
  }
  const onDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (dragIndex === null || dragIndex === index) {
      setDragIndex(null)
      setOverIndex(null)
      return
    }
    reorderTags(dragIndex, index)
    setDragIndex(null)
    setOverIndex(null)
  }
  const onDragEnd = () => {
    setDragIndex(null)
    setOverIndex(null)
  }

  // 2026-07-25 用户反馈:即使无 tag 也不返回 null,显示一行 placeholder 占位
  // 填满"右侧工作展示区最上面那块空白区域",不让裸背景露出来。
  // 容器始终存在,内部内容根据 tags.length 切换:
  //   - 有 tags:渲染标签栏 + Dropdown
  //   - 无 tags:渲染一行 "暂无打开的页面" 占位文本 + Dropdown(禁用)

  // ctxMenu 位置越界修正:贴 viewport 边缘(避免菜单出框)
  const menuStyle = ctxMenu
    ? {
        // 2026-10-17 根治:四边 clamp(原只防右/下溢出,左/上贴死屏幕边缘)
        left: Math.max(
          8,
          Math.min(ctxMenu.x, typeof window !== 'undefined' ? window.innerWidth - 160 : ctxMenu.x),
        ),
        top: Math.max(
          8,
          Math.min(ctxMenu.y, typeof window !== 'undefined' ? window.innerHeight - 140 : ctxMenu.y),
        ),
      }
    : null

  return (
    <div
      data-tagsview
      data-empty={tags.length === 0 ? 'true' : 'false'}
      className="flex h-full min-w-0 flex-1 items-center gap-1"
    >
      <div
        // data-tauri-drag-region 按"按下目标恰为该元素"生效:顶栏中间这块 flex-1 空白
        // 属于本容器而非 GlobalTopBar 外层 div,不标属性就只会走 JS 位移阈值兜底路径,
        // 窗口会恒定滞后约 40px(手感即"推着不动、停一下才跟上")。标签 a 自带 HTML5
        // 拖拽排序,不在此元素上,故不受影响。
        data-tauri-drag-region
        // 2026-10-12 修复「桌面端右上角窗口三按钮与标签行重叠」:
        // - 根因:本行是 flex-1 的 flex item,overflow:visible 时自动最小尺寸 = min-content
        //   (子标签 whitespace-nowrap + TOPBAR_BTN_BASE shrink-0 撑出 972px),于是行盒被
        //   内容顶开,越过外层 min-w-0 的 wrap(实测 1280 宽下 wrap 仅 310px、row 却 972px)
        //   直接伸到 Min/Max/Close 下方 —— 即用户看到的"标签行没有右侧宽度限制"。
        // - 修法三件套:① overflow-x-auto 让本行成为滚动容器 → 自动最小尺寸归 0(行盒不再
        //   被内容撑开)+ 越界标签被行盒裁掉(不再画到窗口按钮下面),onWheel 横向滚动随之
        //   复活(此前不是滚动容器,scrollLeft 恒 0,溢出标签物理上无法触达);
        // - ② -my-1 + h-[calc(100%_+_8px)] + 标签 h-9:滚动容器会连竖直方向一起裁,而
        //   active 态 outline-2 外描边上下各出 2px(GlobalTopBar 2026-08-12 定稿"必须真外露")。
        //   行盒向上下各扩 4px(落在顶栏 pt/pb 的 padding 里,不可见),标签锁定 h-9=36px 居中,
        //   描边恰好完整落在裁剪盒(padding box)内,视觉与修复前逐像素一致;
        // - ③ 左右 2px 描边预留必须放在本行 padding(pl-0.5 pr-0.5):
        //   裁剪边界 = 本行 padding box。2026-10-12 曾把预留放在外层 wrap(GlobalTopBar)
        //   的 pl-0.5,但裁剪发生在行盒自身,wrap 留白救不了 —— 首个标签的 outline 仍画在
        //   行盒内容起点之外,左描边恒被裁(2026-10-17 用户截图实证「首页标签左边描边缺失」)。
        //   预留移入行内 padding 后 outline 落进裁剪盒;pr-0.5 同理保右端(滚到最右不裁)。
        //   代价:行盒最小 border-box 4px,极限压缩时最多溢出 wrap 4px(有界),
        //   远小于本文件 2026-10-12 修复前 972px 的无界溢出,e2e 重叠守门各宽度档不受影响。
        className="hover-scroll -my-1 flex h-[calc(100%_+_8px)] min-w-0 flex-1 items-center gap-1 overflow-x-auto pl-0.5 pr-0.5 whitespace-nowrap"
        onWheel={(e) => {
          // 2026-08-13 立 / 2026-10-12 复活:把垂直滚轮转为横向滚动,滚动标签行。
          // 2026-08-12 曾为放开 outline 去掉 overflow-x:auto,副作用是行不再是滚动容器、
          // scrollLeft 恒 0(死代码);2026-10-12 重叠修复把滚动容器加回(见上方注释,
          // 行盒已上下扩容,outline 不再被裁),本 onWheel 恢复生效。
          if (e.deltaY !== 0) {
            e.currentTarget.scrollLeft += e.deltaY
          }
        }}
      >
        {/* 第十一轮"做减法 v7"(2026-07-30 用户反馈"把 chevron/Plus 挪到搜索按钮后面 a 标签前面"):
            搜索按钮和 chevron 按钮已抽出为 TagsViewSearchButton / TagsViewChevronButton 独立组件,
            移到 GlobalTopBar 内层 flex 直接渲染,本组件只保留 a 标签 + 关闭按钮 (a 标签本身)。
            顺序契约:GlobalTopBar 内部 flex 顺序 = 搜索 → chevron → Plus → 标签栏(TagsView) */}
        {tags.length === 0 && !hasBrowserTab ? (
          // 2026-07-25 用户反馈:无 tag 时不返回 null,显示一行 placeholder 占位文本
          // 2026-07-28 立:走 tagsview 命名空间(用户反馈"标签栏卡片文本没做好 i18n"),
          // 翻译 fallback 链:tTagsView('empty') → '暂无打开的页面'
          <span
            data-testid="tagsview-empty"
            className="select-none whitespace-nowrap px-1 text-label text-muted-foreground/70"
          >
            {tTagsView('empty')}
          </span>
        ) : (
          <>
            {tags.map((tag, index) => {
              // 浏览器页签激活时,路由页签一律不显示为激活态(同一时刻只有一个"当前")
              const active = tag.path === activePath && !browserActive
              const isPinned = pinnedPaths.has(tag.path)
              // pinned 标签不可拖拽(Chrome 风格,位置固定在 pinned 区)
              const draggable = !active && !isPinned
              const isOver = overIndex === index && dragIndex !== null
              const isDirty = dirtyPaths.has(tag.path)
              return (
                // 标签布局(2026-08-14 修正:加入路由图标,pl-8 → pl-2.5):
                // - [icon] [text] [X close] 三段式布局,图标在前(对齐 Chrome 标签页 favicon)
                // - pinned 标签:Pin 图标替代路由图标(图钉 = 固定状态指示)
                <Link
                  key={tag.path}
                  href={buildHref(tag)}
                  draggable={draggable}
                  onDragStart={(e) => onDragStart(e, index)}
                  onDragOver={(e) => onDragOver(e, index)}
                  onDrop={(e) => onDrop(e, index)}
                  onDragEnd={onDragEnd}
                  onContextMenu={(e) => handleContextMenu(e, tag.path)}
                  // 点任何路由页签都先把停靠浏览器收起(只收面板不销毁标签,点「浏览器」页签即恢复)。
                  // 同时打"用户主动收起"标记,否则 2.5 秒对账轮询会把面板重新弹开。
                  onClick={() => {
                    // 判据不能只看 browserActive:browserActive 还要求 store 里有 docked Tab,
                    // 而"原生已开标签、前端 store 还没补建 Tab"这段窗口里它恒为 false,
                    // 面板就成了点名关不掉。这里只问「面板开着且存在浏览器页签」。
                    if (panelOpen && hasBrowserTab) {
                      suppressAutoOpenRef.current = true
                      closePanel()
                    }
                  }}
                  className={cn(
                    // 2026-07-30 第七轮"做减法 v3 根治":
                    // - 改用共享 TOPBAR_BTN_BASE(layout / 圆角 / transition / focus 行为)
                    // - 真去掉所有 border(第六轮 v2 没做干净,残留 border-stroke-selected-soft /
                    //   border-stroke-subtle / border-dashed border-stroke-selected-soft / 主类 border)
                    // - active 态:2026-08-01 用户反馈"bg-primary/20 跟底色一样看不出容器"
                    //   → 改用 bg-accent text-accent-foreground(与 sidebar/GlobalTopBar 全局选中态一致,
                    //     对比度足够,浅深模式都清晰可辨)+ font-medium
                    // - 拖拽视觉简化:目标位 + 源项共用 opacity-50,无 border-dashed 残留
                    // - pl-2.5 (10px) + 图标 (14px) + gap-1 (4px) = 28px 文字到左边缘
                    //   pl-8 → pl-2.5:原 pl-8 为与关闭按钮对称的空白,现改为图标填充左侧空间
                    // 2026-10-12:行盒为容纳 outline 外描边扩容到 44px(见行首注释),TOPBAR_BTN_BASE
                    //   的 h-full 会把标签跟着拉成 44px(比窗口按钮/搜索/Plus 的 36px 高 8px),
                    //   故用 h-9 显式锁回 36px(twMerge 后写覆盖前写)。
                    TOPBAR_BTN_BASE,
                    'group relative h-9 min-w-0 max-w-[200px] cursor-pointer gap-1 pl-8 pr-1 text-label',
                    active
                      ? // active(当前显示页面):外描边突出当前页,不占元素内部空间。
                        //   2026-08-13 用户反馈:pure black/white 太突兀,定稿 outline-2 outline-stroke-default(主题灰)。
                        //   2026-08-17 重构误回退成 outline-black/white,现恢复定稿方案(见 85294855d5)。
                        'bg-card font-medium text-foreground hover:bg-card outline outline-2 outline-stroke-default'
                      : isPinned
                        ? // pinned 标签(2026-08-07 立):改用专用 token --color-pinned-tag-bg。
                          //   亮色 88% L 接近 muted(92% L)略深;暗色 24% L 与 tag-inactive-bg 同档,
                          //   清晰可辨但低调不抢 active 风头。
                          //   原 bg-muted/70 在暗色下实际显示 14.6% L,几乎与 background 14% L 重合,
                          //   pinned tab 在深色模式下完全看不出边界。
                          'bg-pinned-tag-bg font-medium text-foreground'
                        : // 未选中标签:2026-08-07 用户反馈"未激活状态背景色可以再稍微亮一些"。
                          //   改用专用 token --color-tag-inactive-bg(亮色 88% L 同 accent;
                          //   暗色 24% L 提 7% L,与 background 14% L 差 10% L 清晰可辨,
                          //   与 border 22% L 接近提供稳定轮廓,不抢 active(bg-card 10% L + border) 风头)。
                          //   hover 反馈仅靠文字色加深(hover:text-foreground);原 hover:bg-accent/80
                          //   在暗色基色提高后,会变成"hover 反而变暗 2% L"反人类反馈,故移除。
                          'bg-tag-inactive-bg text-muted-foreground hover:text-foreground',
                    // 拖拽中视觉简化:isOver 给 placeholder 半透明,源项半透明
                    dragIndex !== null && isOver && 'opacity-50',
                    dragIndex === index && 'opacity-40',
                    draggable && 'cursor-grab active:cursor-grabbing',
                  )}
                >
                  {/* 标签纯文字(2026-12-09 用户定案):不再显示 Pin 图钉或路由图标,只保留文字。 */}
                  {/* 性能修复:TagLabel 子组件内部根据 path 解析到的 ns 只调用 1 次 useTranslations,
                  而非顶层 22 个 translator 全量初始化。React.memo 浅比较 path 避免无关重渲染。 */}
                  <TagLabel path={tag.path} />
                  {/* Feature 5: 未保存指示点 - 文字左侧小圆点,使用 amber-500 与项目主色区分 */}
                  {isDirty && (
                    <span
                      aria-label={tCommon('unsaved')}
                      data-testid="tag-dirty-dot"
                      className="ml-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500 motion-reduce:animate-none"
                    />
                  )}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => handleClose(e, tag.path)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleClose(e as unknown as React.MouseEvent, tag.path)
                      }
                    }}
                    className={cn(
                      'inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/70 transition-all duration-200 will-change-transform ml-0.5',
                      'hover:bg-destructive/20 hover:text-destructive hover:rotate-90 active:scale-90',
                      'opacity-0 group-hover:opacity-100 touch-reveal motion-reduce:opacity-60 motion-reduce:hover:rotate-0 motion-reduce:active:scale-100',
                      'focus-visible:opacity-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
                    )}
                    aria-label={tCommon('close')}
                  >
                    <X className="h-4 w-4" />
                  </span>
                </Link>
              )
            })}
            {hasBrowserTab && (
              <div
                role="button"
                tabIndex={0}
                data-testid="tagsview-browser-tag"
                aria-current={browserActive ? 'page' : undefined}
                title={dockBrowserTab?.title || nativeDock?.title || tTagsView('browser')}
                onClick={handleBrowserTagClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleBrowserTagClick(e as unknown as React.MouseEvent)
                  }
                }}
                className={cn(
                  TOPBAR_BTN_BASE,
                  'group relative h-9 min-w-0 max-w-[200px] cursor-pointer gap-1 pl-8 pr-1 text-label',
                  browserActive
                    ? 'bg-card font-medium text-foreground hover:bg-card outline outline-2 outline-stroke-default'
                    : 'bg-tag-inactive-bg text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="truncate">{tTagsView('browser')}</span>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleCloseBrowserTag}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleCloseBrowserTag(e as unknown as React.MouseEvent)
                    }
                  }}
                  className={cn(
                    'inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/70 transition-all duration-200 will-change-transform ml-0.5',
                    'hover:bg-destructive/20 hover:text-destructive hover:rotate-90 active:scale-90',
                    'opacity-0 group-hover:opacity-100 touch-reveal motion-reduce:opacity-60 motion-reduce:hover:rotate-0 motion-reduce:active:scale-100',
                    'focus-visible:opacity-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
                  )}
                  aria-label={tCommon('close')}
                >
                  <X className="h-4 w-4" />
                </span>
              </div>
            )}
          </>
        )}
      </div>
      {/* Feature 3: 右键菜单本体(独立 fixed 定位,避免父容器 transform 影响) */}
      {ctxMenu && (
        <div
          role="menu"
          data-testid="tagsview-context-menu"
          className="fixed z-popover min-w-[10rem] overflow-hidden rounded-md border border-stroke-strong bg-popover p-1 text-popover-foreground shadow-elevation-md"
          style={menuStyle ?? undefined}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              handleClose(new MouseEvent('click') as unknown as React.MouseEvent, ctxMenu.path)
              setCtxMenu(null)
            }}
            className={MENU_ITEM_CLASS}
          >
            <X className="h-4 w-4" />
            {tCommon('close')}
          </button>
          {/* pin/unpin 项(2026-07-31 Chrome 风格,根据当前 pinned 状态切换文案 + 图标) */}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              togglePin(ctxMenu.path)
              setCtxMenu(null)
            }}
            className={MENU_ITEM_CLASS}
          >
            {pinnedPaths.has(ctxMenu.path) ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
            {pinnedPaths.has(ctxMenu.path) ? tCommon('unpin') : tCommon('pin')}
          </button>
          <div className="my-1" aria-hidden="true" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeAll()
              setCtxMenu(null)
            }}
            className={cn(
              MENU_ITEM_CLASS,
              'text-destructive hover:text-destructive focus:text-destructive',
            )}
          >
            <XCircle className="h-4 w-4" />
            {tCommon('closeAll')}
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * 单个标签标题渲染器(性能修复 2026-07-25)。
 *
 * 设计:每个 tag 只渲染自己的标题,内部根据 path 解析到的 ns 调用 1 次 useTranslations,
 * 而非旧实现中 TagsView 顶层 22 个 useTranslations 全量初始化。
 *
 * - useTranslations 必须在顶层调用(不能条件),所以 spec 为 null 时也调用 useTranslations('common'),
 *   但实际走 deriveTitle 分支不调用 t()
 * - React.memo 浅比较 path prop,TagsView 父组件无关重渲染时本组件不重渲染
 * - 语言切换时 NextIntlClientProvider context 变化,本组件自动重渲染重新翻译
 */
const TagLabel = React.memo(function TagLabel({ path }: { path: string }) {
  const spec = resolvePathLabelSpec(path)
  // 2026-10-19:与侧边栏同源的取名规则 `dynamicLabel ?? t(labelKey)`。
  // AdminNav 的 dynamicLabel 是已定稿中文名(如「操作日志」),侧边栏短路用它;
  // 标签栏若绕过它直接 t(labelKey),同一页面侧边栏中文 / 标签栏英文兜底或裸键名。
  const dynamicLabel = resolvePathDynamicLabel(path)
  // spec 为 null 时也必须无条件调用 useTranslations(React hook 规则)
  const t = useTranslations(spec?.ns ?? 'common')
  if (dynamicLabel)
    return <span className="min-w-0 flex-1 truncate text-body leading-none">{dynamicLabel}</span>
  if (!spec)
    return (
      <span className="min-w-0 flex-1 truncate text-body leading-none">{deriveTitle(path)}</span>
    )
  // 2026-07-29 根治"标签栏显示 i18n 键名"问题:
  // next-intl 的 t() 在 key 缺失时不会抛错,而是调用 onError 后返回 key 路径字符串
  // (如 "aiChat.title"),导致标签栏直接显示键名。原 try/catch 永远进不去 catch 分支。
  // 改用 t.has() 显式检查 key 是否存在,不存在则回退到 deriveTitle(英文 Title Case 兜底),
  // 至少不泄露键名;后续可由 path-labels.ts 补齐 key 让标签显示正确翻译。
  // 2026-10-19 补一层 typeof 判定:next-intl 的 t.has() 只判 null,**对象子树也返回 true**
  // (见 use-intl 内部 resolvePath 只判 next == null),而 t() 对非字符串抛 FORMATTING_ERROR
  // 后回退成裸键名 —— 那是比英文兜底更糟的形态,必须在这里挡住。
  if (!t.has(spec.key) || typeof t.raw(spec.key) !== 'string') {
    return (
      <span className="min-w-0 flex-1 truncate text-body leading-none">{deriveTitle(path)}</span>
    )
  }
  return <span className="min-w-0 flex-1 truncate text-body leading-none">{t(spec.key)}</span>
})

/**
 * 单个标签图标渲染器已移除(2026-12-09 用户定案):标签栏纯文字,不再渲染路由图标。
 */

export default TagsView
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
