// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { X, XCircle, Search, Pin, PinOff, RotateCcw } from 'lucide-react'
import {
  TapTarget, Button } from '@ihui/ui-react'
import { ICON_BUTTON_SIZES } from '@ihui/design-tokens'
import { cn } from '@/lib/utils'
import { makeDragEndHandler } from '@/lib/ui-handlers'
import { copyTextToClipboard } from '@/lib/clipboard'
import { MENU_ITEM_BASE_CLASS } from '@/lib/menu-item'

import { useNavigateWithProgress } from '@/stores/navigation'
import { useIsoLayoutEffect } from '@/hooks/use-iso-layout-effect'
import { hydrateTagsViewStore, useTagsViewStore, type TagItem } from '@/stores/tags-view'
import { useWorkPanelStore } from '@/stores/work-panel'
import { destroyDockedBrowser, onDockedBrowserTabs } from '@/lib/tauri-bridge'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'

import { Dropdown, type DropdownItem } from '@/components/feedback'
// 2026-12-04 修(报告 P1-26):顶栏纯图标按钮补悬停文字,不再只能靠猜
import { Tooltip } from '@/components/feedback'
import { canonicalTagPath, queryIdentityValuesOf, resolvePathLabelSpec } from '@/lib/path-labels'
import { PAGE_TAB_STRIP_MARKER } from '@/lib/workspace-tag-bar'
import { TOPBAR_BTN_BASE } from '@/lib/nav-styles'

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

/**
 * 页面标签外壳类(2027-01-01 李总多轮反馈定稿:「文字左右间距不一样」→「左右的距离咋都没了」→
 * 「文字是不是有点小啊 而且当前激活的文字是否加粗好一点」):
 * - 最早旧形态 = pl-2.5(10px) + 文字 + 常驻占位的关闭按钮(28px) + pr-1(4px)。
 *   关闭按钮平时 opacity-0 看不见却照常占宽,右侧实际空出 38px、左侧只有 10px,整排文字视觉偏左。
 * - 第一版修法把两侧都收到 10px(px-2.5),生产截图被指出「左右的距离咋都没了」——10px 贴着圆角显得发挤。
 * - 留白定稿 = 左右各 38px 等宽,由两枚档位令牌组合而成:外壳 px-8(32px) + 文字区 mx-1.5(6px × 2),
 *   数值正好等于关闭按钮让位区(= 右缘 4px + 按钮 28px + 图标内空 6px),不写任意像素类;
 *   文字始终居中;关闭按钮绝对定位浮在右侧留白区内(right-1);
 *   悬停 / 键盘聚焦 / 触屏常显 / 减弱动效只负责让 X 显隐,不再改 padding、不撑宽标签、文字零位移。
 * - 字号定稿 = text-title(16px/24px,原 text-body 14px 被指偏小);字重按状态分档:激活 font-semibold(600)、
 *   固定 font-medium(500)、未激活 font-normal(400)。字重必须写在 Link 上,TagLabel 内层不得再挂带
 *   font-weight 的 text-body 工具类(它会把子元素字重锁回 400,吞掉激活加粗)。
 * - 标签最大宽度 200 → 228 → 252px:扣掉左右留白后,长标题可显示字数不因字号放大而缩水。
 */
const TAG_BASE_CLASS =
  'group relative h-9 min-w-0 max-w-[252px] cursor-pointer gap-1 px-8 text-title transition-colors duration-150 ease-out'
/**
 * 标签关闭按钮:绝对定位贴右(right-1),落在 TAG_BASE_CLASS(px-8)+文字区(mx-1.5)预留的右侧 38px 留白正中;
 * 透明度仍走 group-hover:opacity-100 / touch-reveal / focus-visible:opacity-100(与原设计一致)。
 */
const TAG_CLOSE_BUTTON_CLASS =
  'absolute right-1 top-1/2 inline-flex -translate-y-1/2 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/70 transition-all duration-200 will-change-transform'
/** 顶栏「重新打开最近关闭的页面」事件：由 TagsView 统一执行，确保同时收起挡在前面的浏览器面板。 */
const TAGS_REOPEN_EVENT = 'ihui:tags-request-reopen-closed'

function buildQuery(search: URLSearchParams | null): Record<string, string> | undefined {
  if (!search) return undefined
  const obj: Record<string, string> = {}
  search.forEach((v, k) => {
    obj[k] = v
  })
  return Object.keys(obj).length ? obj : undefined
}

function buildHref(tag: TagItem): string {
  const raw = tag.routePath ?? tag.path
  const queryIndex = raw.indexOf('?')
  const path = queryIndex >= 0 ? raw.slice(0, queryIndex) : raw
  const sp = new URLSearchParams(queryIndex >= 0 ? raw.slice(queryIndex + 1) : '')
  // 规范 key 自身可能带查询参数(如详情页 /subagents/detail?id=42)；
  // 即使调用方只存了 path 没带 query，也要把身份参数保留下来，防止点标签回到无 id 的空壳页。
  const canonicalQueryIndex = tag.path.indexOf('?')
  if (canonicalQueryIndex >= 0) {
    new URLSearchParams(tag.path.slice(canonicalQueryIndex + 1)).forEach((value, key) => {
      if (!sp.has(key)) sp.set(key, value)
    })
  }
  if (tag.query) {
    for (const [key, value] of Object.entries(tag.query)) sp.set(key, value)
  }
  const qs = sp.toString()
  return qs ? `${path}?${qs}` : path
}

/**
 * 同名标签消歧:同一动态路由模板(如 /docs/[slug])打开多个实例时,基础标题完全相同,
 * 顶栏会出现多个“文档详情”分不清各自是哪一页。当多个已打开标签命中同一标签规格时,
 * 给它们追加该页路径末段的短标识(如 quickstart / 42);只有一个实例时保持原标题不变。
 */
function duplicateTagSuffixes(tags: readonly TagItem[]): Map<string, string> {
  const identityOf = (tag: TagItem) => {
    const spec = resolvePathLabelSpec(tag.path, tag.query)
    return spec ? `${spec.ns}.${spec.key}` : `path:${tag.path}`
  }
  const groups = new Map<string, TagItem[]>()
  for (const tag of tags) {
    const id = identityOf(tag)
    const list = groups.get(id)
    if (list) list.push(tag)
    else groups.set(id, [tag])
  }
  const shorten = (value: string) =>
    value.length > 18 ? `${value.slice(0, 7)}…${value.slice(-8)}` : value
  const suffixes = new Map<string, string>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const items = group.map((tag) => ({
      tag,
      // 详情/编辑页的查询参数就是实例身份（如 ?id=42）：把实例值作为最短消歧候选放在末尾，
      // 两个「子智能体详情」会显示为 · 42 / · 43，而不是退化成同一段路径加序号。
      segments: [
        ...tag.path
          .split('?')[0]!
          .split('/')
          .filter(Boolean)
          .map(safeDecodeURIComponent)
          .filter(Boolean),
        ...queryIdentityValuesOf(tag.path, tag.query),
      ],
    }))
    const maxSegments = Math.max(0, ...items.map((item) => item.segments.length))
    // 从末段往前逐级加长，直到同组路径两两可区分：
    // 例如 /docs/guide 与 /en/docs/guide 末段同为 guide，就看 docs/guide 与 en/docs/guide；
    // 根路径本身无末段则不追加后缀，其余别名仍可借完整路径区分。
    let chosen: string[] | null = null
    for (let take = 1; take <= maxSegments; take += 1) {
      const candidates = items.map((item) => item.segments.slice(-take).join('/'))
      if (candidates.every(Boolean) && new Set(candidates).size === items.length) {
        chosen = candidates
        break
      }
    }
    if (!chosen) chosen = items.map((item) => item.segments.join('/'))
    const displays = chosen.map(shorten)
    const seen = new Set<string>()
    items.forEach((item, index) => {
      const raw = displays[index]
      if (!raw) return
      // 极长路径截断后若仍撞名，补确定性序号兜底，保证同组标签始终可区分。
      const display = seen.has(raw) ? `${raw}#${index + 1}` : raw
      seen.add(display)
      suffixes.set(item.tag.path, display)
    })
  }
  return suffixes
}

interface CtxMenuState {
  x: number
  y: number
  path: string
}

type ConfirmCloseState = { kind: 'single'; path: string } | { kind: 'all'; paths: string[] }

/**
 * 标签栏搜索按钮(2026-07-28 立;2026-12-19 统一入口):
 * 顶栏只有这一个搜索/命令入口 —— 点击派发与 Ctrl+K / Ctrl+Shift+P 相同的事件,打开同一个
 * 统一命令面板(CommandPalette:命令 + 功能直达 + 智能体 + 「搜索全部」落 /search)。
 * 原先这里自己开一套下滑搜索面板(只有历史/热门/联想),与 Ctrl+K 面板各搜各的;
 * 合并后全站只剩一个入口、一套面板(SearchBar 仅保留在 /search 搜索页内)。
 */
export const TagsViewSearchButton = React.memo(function TagsViewSearchButton() {
  const tNav = useTranslations('nav')
  return (
    <Tooltip content={tNav('search')} side="bottom">
      <Button
        variant="icon-muted"
        size="icon-lg"
        type="button"
        // 2026-08-01 立:GlobalTopBar 用此标识 querySelector 定位搜索按钮(勿改名)。
        // 2026-12-27 起它是全断点顶栏内**首个可见首控件**(顶栏汉堡已移回侧栏头部):
        // data-topbar-lead 参与 --topbar-content-left 测量,MainShell 卡片按该值左对齐。
        data-topbar-search-btn
        data-topbar-lead=""
        aria-label={tNav('search')}
        aria-haspopup="dialog"
        // 2026-09-02 治理:自写 trigger 加 data-state,让 globals.css 的 focus 环抑制规则命中
        // (见 scripts/check-popover-trigger-data-state.mjs)。面板由 CommandPalette 自管开合,
        // 本按钮不持有展开态。
        data-state="closed"
        onClick={() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('global-shortcut:open-plus'))
          }
        }}
        // 2026-07-30 用户规则:背景色设 hover 突出;暗色下与服务端工作区卡片同底色。
        className={cn(TOPBAR_BTN_BASE)}
      >
        <Search className="h-4 w-4" />
      </Button>
    </Tooltip>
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
  const recentClosed = useTagsViewStore((s) => s.recentClosed)
  const reopenLastClosed = useTagsViewStore((s) => s.reopenLastClosed)
  const navigate = useNavigateWithProgress()

  if (tags.length === 0 && recentClosed.length === 0) return null

  const items: DropdownItem[] = [
    ...(recentClosed.length > 0
      ? [
          {
            key: 'reopen',
            label: tCommon('reopenClosed'),
            icon: RotateCcw,
            trailing: <span className="text-label text-muted-foreground">Alt+Shift+T</span>,
            onSelect: () => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event(TAGS_REOPEN_EVENT))
                return
              }
              const reopened = reopenLastClosed()
              if (reopened) navigate(buildHref(reopened))
            },
          },
        ]
      : []),
    {
      key: 'copy',
      label: tCommon('copyPath'),
      onSelect: () => {
        // 复制当前 activePath 完整地址(含 query);SSR 安全:可选链 + catch 吞权限拒绝
        if (activePath) {
          const activeTag = tags.find((t) => t.path === activePath)
          void copyTextToClipboard(activeTag ? buildHref(activeTag) : activePath)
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
      onSelect: () => {
        // 有未保存页面时由 TagsView 的确认弹窗接管；无未保存时立即关闭全部。
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('ihui:tags-request-close-all'))
        } else {
          closeAll()
        }
      },
    },
  ]

  return (
    <Dropdown
      align="end"
      items={items}
      trigger={
        // 2026-07-30 第十轮"做减法 v6"(用户反馈"Plus/chevron-down/窗口控制 按钮应跟搜索按钮一致"):
        // - 改 w-7 → w-9(36px) 跟搜索按钮对齐,4 类按钮全部 36x36 正方形
        // 2026-07-30 用户规则:"应该有背景色设定啊 全局统一 hover时突出"
        //   - 默认 bg + hover 已提到 TOPBAR_BTN_BASE 统一,此处只保留 w-9 宽度
        // 2026-08-01 用户规则:"暗色模式下背景色应该跟工作内容展示区底背景色一致"
        //   - 暗色用 bg-shell-panel(与 MainShell 工作区卡片同色),亮色保留 bg-card
        <Button
          variant="icon-muted"
          size="icon-lg"
          type="button"
          className={cn(TOPBAR_BTN_BASE)}
          aria-label={tCommon('moreActions')}
        >
          <ChevronDown className="h-4 w-4" />
        </Button>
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
  const [confirmClose, setConfirmClose] = React.useState<ConfirmCloseState | null>(null)
  const duplicateSuffixes = React.useMemo(() => duplicateTagSuffixes(tags), [tags])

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
          // 已有停靠 Tab:透传落点与标题,不改面板开合/激活页签;落点变化且面板已开时再展开。
          if (target.url && dockedTab.url !== target.url && st.open) {
            st.openDockedTab(target.url, target.title || undefined)
          } else if (target.url) {
            st.syncDockedTab(target.url, target.title || undefined)
            if (hasNewTab && !st.open) st.openPanel()
          } else if (hasNewTab && !st.open) st.openPanel()
          return
        }
        // 用户刚把工作区收起,原生层里那批老标签不构成"要展开"的理由
        if (suppressAutoOpenRef.current) return
        // 原生有标签、前端没有停靠 Tab ⇒ 建占位并展开工作区。
        // 每个 tick 都重试,不做"只接管一次"短路:一次 set 被加密 persist 抖动打断,
        // 不该让工作区永远不展开 —— seen 短路正是「页签出现但面板空着」的成因。
        // openDockedTab 内部 set({open:true}) ⇒ AI/原生打开浏览器时工作区自动展开。
        st.openDockedTab(target.url, target.title || undefined)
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
  const closeBrowserTag = () => {
    const wasLast = panelTabs.filter((t) => t.state.mode !== 'docked').length === 0
    if (dockBrowserTab) closePanelTab(dockBrowserTab.id)
    // 关闭 = 彻底销毁原生停靠层,否则它只是被隐藏、下一轮对账又把标签拉回来
    void destroyDockedBrowser()
    setNativeDock(null)
    setBrowserSession(null)
    if (wasLast) closePanel()
  }
  // Alt+W 快捷键在 effect 里只依赖 browserActive,通过 ref 取到最新面板状态,
  // 避免闭包过期或每个渲染重挂监听。
  const closeBrowserTagRef = React.useRef<() => void>(() => {})
  closeBrowserTagRef.current = closeBrowserTag
  const handleCloseBrowserTag = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    closeBrowserTagRef.current()
  }

  // 标签页在刷新/整页跳转/语言切换后保留：客户端挂载先恢复同会话标签，再补入当前路由。
  // 声明在路由 addTag 之前，保证 layout effect 执行顺序为“恢复 → 增补当前页”，首帧不跳。
  useIsoLayoutEffect(() => {
    hydrateTagsViewStore(undefined, canonicalTagPath)
  }, [])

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
    const query = buildQuery(searchParams)
    // canonicalTagPath 同时处理入口别名与导航清单声明的查询态独立页
    // （如「粉丝」/following?tab=followers 与「关注」/following 各自保留一枚标签）。
    const canonicalPath = canonicalTagPath(pathname, query)
    addTag({
      path: canonicalPath,
      routePath: canonicalPath !== pathname ? pathname : undefined,
      query,
    })
  }, [pathname, searchParams, addTag])

  // 关闭标签后的路由落点:当落点就是当前页面(典型:在首页 / 关闭全部或最后一个首页标签,
  // navigate('/') 对当前路径是 no-op,不会触发上面的 addTag),必须主动把当前页标签补回,
  // 否则页面还开着、标签栏却空了,当前页从此没有标签。
  const goAfterClose = React.useCallback(
    (nextPath: string | null) => {
      const target = nextPath ?? '/'
      const query = buildQuery(searchParams)
      const currentCanonical = pathname ? canonicalTagPath(pathname, query) : null
      if (pathname && currentCanonical === target) {
        addTag({
          path: currentCanonical,
          routePath: currentCanonical !== pathname ? pathname : undefined,
          query,
        })
        return
      }
      // 相邻标签可能带查询参数(如 /chat?conversationId=...、/assets?tab=...);
      // 直接 navigate(path) 会把该标签的查询串丢掉并触发 addTag 把标签 query 覆盖成空。
      // 这里复用标签自身 href 构建逻辑,关闭当前页后完整回到相邻标签的原地址。
      const nextTag = useTagsViewStore.getState().tags.find((t) => t.path === target)
      // 关闭当前标签只是切换工作区页签，不是用户主动打开新页：用 replace 避免把已关闭页面压进历史，
      // 否则浏览器后退会回到关闭前的地址并被 addTag 重新把已关闭标签加回来。
      navigate(nextTag ? buildHref(nextTag) : target, { replace: true })
    },
    [addTag, navigate, pathname, searchParams],
  )

  // 重新打开最近关闭的页面：恢复标签后必须回到该页面本身。
  // 浏览器页签激活时停靠面板会盖住工作区，若不先收起面板并打「用户主动收起」标记，
  // 页面虽已切换但用户看到的仍是浏览器，且 15 秒对账/自动展开可能再次弹回面板。
  const reopenClosedTag = React.useCallback(() => {
    const reopened = useTagsViewStore.getState().reopenLastClosed()
    if (!reopened) return
    if (panelOpen && hasBrowserTab) {
      suppressAutoOpenRef.current = true
      closePanel()
    }
    navigate(buildHref(reopened))
  }, [panelOpen, hasBrowserTab, closePanel, navigate])

  // 标签一多横向溢出时,新打开/切换到的当前标签必须自动滚入可视区;
  // 旧实现只支持手动滚轮横滑,页签滚到右侧后新增标签被裁在视口外,看起来像“标签缺失”。
  const tagStripRef = React.useRef<HTMLDivElement | null>(null)
  const ensureActiveTagVisible = React.useCallback(() => {
    const row = tagStripRef.current
    if (!row) return
    const active = row.querySelector<HTMLElement>('[aria-current="page"]')
    if (!active) return
    const rowRect = row.getBoundingClientRect()
    const tagRect = active.getBoundingClientRect()
    if (!rowRect.width || !tagRect.width) return
    const gutter = 8
    if (tagRect.left < rowRect.left + gutter) {
      row.scrollLeft = Math.max(0, row.scrollLeft - (rowRect.left + gutter - tagRect.left))
    } else if (tagRect.right > rowRect.right - gutter) {
      row.scrollLeft += tagRect.right - (rowRect.right - gutter)
    }
  }, [])
  useIsoLayoutEffect(() => {
    ensureActiveTagVisible()
  }, [activePath, tags, hasBrowserTab, browserActive, ensureActiveTagVisible])
  React.useEffect(() => {
    const row = tagStripRef.current
    if (!row || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => ensureActiveTagVisible())
    observer.observe(row)
    // 语言切换/同名标签追加短标识/字体加载都会改变单个标签宽度(而容器宽度不变),
    // 只观察容器会漏掉这些变化导致当前标签再次被挤出可视区;这里把每个标签子项也纳入
    // ResizeObserver,并在子项增删/文案变更时由 MutationObserver 补齐观察并立即复算
    // (文案变化走微任务,MutationObserver 不依赖渲染帧,后台标签页或节流环境也能生效)。
    const observed = new Set<Element>()
    const syncChildren = () => {
      for (const child of Array.from(observed)) {
        if (!row.contains(child)) {
          observer.unobserve(child)
          observed.delete(child)
        }
      }
      for (const child of Array.from(row.children)) {
        if (observed.has(child)) continue
        observed.add(child)
        observer.observe(child)
      }
    }
    syncChildren()
    let mutationObserver: MutationObserver | undefined
    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => {
        syncChildren()
        ensureActiveTagVisible()
      })
      mutationObserver.observe(row, {
        childList: true,
        subtree: true,
        characterData: true,
      })
    }
    return () => {
      mutationObserver?.disconnect()
      observer.disconnect()
    }
  }, [ensureActiveTagVisible])

  // 标签快捷键（Chrome 风格）：
  // - Alt+W：关闭当前标签；有未保存修改时先弹确认，不再直接丢修改
  // - Alt+Shift+T：重新打开最近关闭的页面（带原查询参数）
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      // macOS Option 组合键会把 e.key 改成特殊符号（Alt+W 得到 ∑、Alt+Shift+T 得到 ˇ），
      // 物理键位 e.code 才是跨平台稳定判据；e.key 只作为老环境/合成事件的兜底。
      const key = (e.key ?? '').toLowerCase() // WebView2 偶发 key 为 undefined(IME/合成事件)
      const isT = key === 't' || e.code === 'KeyT'
      const isW = key === 'w' || e.code === 'KeyW'
      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && isT) {
        e.preventDefault()
        reopenClosedTag()
        return
      }
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (!isW) return
      // 「浏览器」页签激活时,当前高亮的是它而不是背后的路由标签;Alt+W 必须关浏览器页签,
      // 否则用户看到的是浏览器却把背后的路由标签关掉/跳走。
      if (browserActive) {
        e.preventDefault()
        closeBrowserTagRef.current()
        return
      }
      const state = useTagsViewStore.getState()
      const current = state.activePath
      if (!current) return
      e.preventDefault()
      if (state.dirtyPaths.has(current)) {
        setConfirmClose({ kind: 'single', path: current })
        return
      }
      state.removeTag(current)
      goAfterClose(useTagsViewStore.getState().activePath)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [browserActive, goAfterClose, reopenClosedTag])

  // 顶栏「更多操作 → 重新打开最近关闭的页面」与 Alt+Shift+T 共用同一套恢复+显景逻辑。
  React.useEffect(() => {
    window.addEventListener(TAGS_REOPEN_EVENT, reopenClosedTag)
    return () => window.removeEventListener(TAGS_REOPEN_EVENT, reopenClosedTag)
  }, [reopenClosedTag])

  // 关闭全部入口：有未保存的普通标签时先确认，确认后再统一关闭并跳到剩余标签。
  React.useEffect(() => {
    const handler = () => {
      const state = useTagsViewStore.getState()
      const dirty = state.tags
        .filter((tag) => !state.pinnedPaths.has(tag.path) && state.dirtyPaths.has(tag.path))
        .map((tag) => tag.path)
      if (dirty.length > 0) {
        setConfirmClose({ kind: 'all', paths: dirty })
        return
      }
      const before = state.activePath
      state.closeAll()
      const after = useTagsViewStore.getState().activePath
      if (after !== before) goAfterClose(after)
    }
    window.addEventListener('ihui:tags-request-close-all', handler)
    return () => window.removeEventListener('ihui:tags-request-close-all', handler)
  }, [goAfterClose])

  const performClose = (path: string) => {
    const wasActive = useTagsViewStore.getState().activePath === path
    removeTag(path)
    if (wasActive) {
      goAfterClose(useTagsViewStore.getState().activePath)
    }
  }

  const requestClose = (path: string) => {
    if (useTagsViewStore.getState().dirtyPaths.has(path)) {
      setConfirmClose({ kind: 'single', path })
      return
    }
    performClose(path)
  }

  const performCloseAll = () => {
    const before = useTagsViewStore.getState().activePath
    closeAll()
    const after = useTagsViewStore.getState().activePath
    setConfirmClose(null)
    if (after !== before) goAfterClose(after)
  }

  const requestCloseAll = () => {
    const state = useTagsViewStore.getState()
    const dirty = state.tags
      .filter((tag) => !state.pinnedPaths.has(tag.path) && state.dirtyPaths.has(tag.path))
      .map((tag) => tag.path)
    if (dirty.length > 0) {
      setConfirmClose({ kind: 'all', paths: dirty })
      return
    }
    performCloseAll()
  }

  const handleClose = (e: React.MouseEvent, path: string) => {
    e.preventDefault()
    e.stopPropagation()
    requestClose(path)
  }

  // Feature 3: 右键上下文菜单(自己渲染一个轻量菜单,不引新依赖;若位置溢出则贴 viewport 边缘)
  const [ctxMenu, setCtxMenu] = React.useState<CtxMenuState | null>(null)
  const ctxMenuRef = React.useRef<HTMLDivElement>(null)
  const ctxReturnFocusRef = React.useRef<HTMLElement | null>(null)
  React.useEffect(() => {
    if (!ctxMenu) return
    const menu = ctxMenuRef.current
    const items = () => Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    items()[0]?.focus()
    const close = () => setCtxMenu(null)
    const onDocumentClick = (e: MouseEvent) => {
      // 点击菜单项本身时不能提前卸载菜单，否则 capture 监听会吞掉按钮的 onClick。
      if (menu?.contains(e.target as Node)) return
      close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setCtxMenu(null)
        ctxReturnFocusRef.current?.focus()
        return
      }
      if (e.key === 'Tab') {
        // Tab 不允许焦点留在菜单外而菜单还开着：关闭菜单并把焦点还回触发标签，
        // 随后浏览器默认 Tab 导航从标签继续向后走。
        setCtxMenu(null)
        ctxReturnFocusRef.current?.focus()
        return
      }
      if (!menu || !menu.contains(document.activeElement)) return
      const list = items()
      if (list.length === 0) return
      const index = list.indexOf(document.activeElement as HTMLElement)
      let nextIndex = index
      if (e.key === 'ArrowDown') nextIndex = (index + 1) % list.length
      else if (e.key === 'ArrowUp') nextIndex = (index - 1 + list.length) % list.length
      else if (e.key === 'Home') nextIndex = 0
      else if (e.key === 'End') nextIndex = list.length - 1
      else return
      e.preventDefault()
      list[nextIndex]?.focus()
    }
    // 用 capture 阶段确保任何 click 都能关掉菜单
    document.addEventListener('click', onDocumentClick, true)
    document.addEventListener('contextmenu', close, true)
    document.addEventListener('scroll', close, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('click', onDocumentClick, true)
      document.removeEventListener('contextmenu', close, true)
      document.removeEventListener('scroll', close, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [ctxMenu])
  const handleContextMenu = (e: React.MouseEvent, path: string) => {
    e.preventDefault()
    e.stopPropagation()
    ctxReturnFocusRef.current = e.currentTarget as HTMLElement
    setCtxMenu({ x: e.clientX, y: e.clientY, path })
  }
  // 被右键的标签若通过快捷键/其他入口先被关闭，菜单随标签一起卸载，避免对幽灵标签操作。
  React.useEffect(() => {
    if (ctxMenu && !tags.some((tag) => tag.path === ctxMenu.path)) setCtxMenu(null)
  }, [ctxMenu, tags])

  const confirmDialogRef = React.useRef<HTMLDivElement>(null)
  const confirmReturnFocusRef = React.useRef<HTMLElement | null>(null)
  React.useEffect(() => {
    if (!confirmClose) return
    confirmReturnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = confirmDialogRef.current
    dialog?.querySelector<HTMLElement>('[data-testid="tagsview-close-confirm-cancel"]')?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setConfirmClose(null)
        return
      }
      if (e.key !== 'Tab' || !dialog) return
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focusables.length === 0) {
        e.preventDefault()
        return
      }
      const first = focusables[0]!
      const last = focusables[focusables.length - 1]!
      const active = document.activeElement as HTMLElement | null
      if (e.shiftKey && (active === first || !dialog.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      const target = confirmReturnFocusRef.current
      if (target?.isConnected) target.focus()
    }
  }, [confirmClose])

  // Feature 4: HTML5 拖拽排序（所有路由标签都可拖动：含当前页与固定页；
  // 固定标签只能在固定区内排序，普通标签不能拖进固定区，避免当前页/固定区出现“拖不动”的假功能）
  const [dragIndex, setDragIndex] = React.useState<number | null>(null)
  // 同步记录拖拽源：dragover/drop 可能早于本次 state 渲染提交到达，
  // 只读 state 会把合法拖放误判成“拖拽尚未开始”而拒绝。
  const dragIndexRef = React.useRef<number | null>(null)
  const [overIndex, setOverIndex] = React.useState<number | null>(null)
  const onDragStart = (e: React.DragEvent, index: number) => {
    const tag = tags[index]
    if (!tag) {
      e.preventDefault()
      return
    }
    dragIndexRef.current = index
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
    // 必须 setData 才能在 Firefox 触发 drag
    e.dataTransfer.setData('text/plain', String(index))
  }
  const onDragOver = (e: React.DragEvent, index: number) => {
    const from = dragIndexRef.current
    if (from === null) return
    const dragged = tags[from]
    const target = tags[index]
    // pinned 区与普通区不能交叉拖放,否则固定标签会散落在普通标签中间。
    if (!dragged || !target || pinnedPaths.has(dragged.path) !== pinnedPaths.has(target.path)) {
      if (overIndex !== null) setOverIndex(null)
      return
    }
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (overIndex !== index) setOverIndex(index)
  }
  const onDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    const from = dragIndexRef.current
    const dragged = from !== null ? tags[from] : undefined
    const target = tags[index]
    const compatible =
      dragged && target && pinnedPaths.has(dragged.path) === pinnedPaths.has(target.path)
    if (from === null || from === index || !compatible) {
      dragIndexRef.current = null
      setDragIndex(null)
      setOverIndex(null)
      return
    }
    reorderTags(from, index)
    dragIndexRef.current = null
    setDragIndex(null)
    setOverIndex(null)
  }
  const resetDragOnEnd = makeDragEndHandler(setDragIndex, setOverIndex)
  const onDragEnd = () => {
    dragIndexRef.current = null
    resetDragOnEnd()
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
    // 页面标签条（标签栏内部右侧的页签列表区，边界标记来自 @/lib/workspace-tag-bar）。
    // 整行「工作区标签栏」的唯一边界在 GlobalTopBar 内层 flex 的 data-workspace-tag-bar。
    <div
      {...PAGE_TAB_STRIP_MARKER}
      data-empty={tags.length === 0 ? 'true' : 'false'}
      className="flex h-full min-w-0 flex-1 items-center gap-1"
    >
      <TapTarget asChild><div
        // 2026-12-30:不再挂 data-tauri-drag-region。Tauri drag.js 的第一次真实 mousedown
        // 会同步 invoke start_dragging 进原生模态移动循环,堵住主线程 IPC,导致顶栏
        // 第二次点击的最大化命令无法执行/被 tao 隐藏主窗。拖拽由 GlobalTopBar 根元素
        // 的 makeWindowDragHandler(首次位移 >3px 才启动)统一接管,双击由 document
        // 捕获阶段统一 toggleMaximizeWindow;本容器只保留滚动与裁剪布局职责。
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
        ref={tagStripRef}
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
              const isOver = overIndex === index && dragIndex !== null
              const isDirty = dirtyPaths.has(tag.path)
              return (
                // 标签布局(纯文字,2026-12-09 起不再显示图标):
                // - [text] [X close],左侧 pl-2.5 与关闭按钮右侧占位对齐
                <Link
                  key={tag.path}
                  href={buildHref(tag)}
                  aria-current={active ? 'page' : undefined}
                  draggable
                  onDragStart={(e) => onDragStart(e, index)}
                  onDragOver={(e) => onDragOver(e, index)}
                  onDrop={(e) => onDrop(e, index)}
                  onDragEnd={onDragEnd}
                  onContextMenu={(e) => handleContextMenu(e, tag.path)}
                  onMouseDown={(e) => {
                    // 中键按下禁止浏览器自动滚动/默认新标签行为；中键抬起(auxclick)关闭该标签
                    if (e.button === 1) e.preventDefault()
                  }}
                  onAuxClick={(e) => {
                    if (e.button !== 1) return
                    e.preventDefault()
                    e.stopPropagation()
                    requestClose(tag.path)
                  }}
                  // 点任何路由页签都先把停靠浏览器收起(只收面板不销毁标签,点「浏览器」页签即恢复)。
                  // 同时打"用户主动收起"标记,否则 2.5 秒对账轮询会把面板重新弹开。
                  onClick={(e) => {
                    // 修饰键点击(Ctrl/Cmd/Shift/Alt)是浏览器级新标签/新窗口语义，
                    // 不改当前工作区面板，避免“后台开新标签”却把当前右侧浏览器收起。
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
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
                    // - 真去掉所有 border(第六轮 v2 没做干净,残留描边色类 / dashed / 主类 border)
                    // - active 态:2026-08-01 用户反馈"bg-primary/20 跟底色一样看不出容器"
                    //   → 改用 bg-accent text-accent-foreground(与 sidebar/GlobalTopBar 全局选中态一致,
                    //     对比度足够,浅深模式都清晰可辨);激活态字重 2027-01-01 按李总要求升到 font-semibold
                    // - 拖拽视觉简化:目标位 + 源项共用 opacity-50,无 border-dashed 残留
                    // - 标签纯文字(2026-12-09 移除图标)后不再保留 32px 图标槽的 pl-8:
                    //   原 pl-8 白占 22px 会把「标题 · 实例后缀」提前挤成省略号。
                    // - 2027-01-01 左右间距对称根治:见 TAG_BASE_CLASS 注释(px-8 + mx-1.5 对称 + 关闭按钮绝对定位)。
                    // 2026-10-12:行盒为容纳 outline 外描边扩容到 44px(见行首注释),TOPBAR_BTN_BASE
                    //   的 h-full 会把标签跟着拉成 44px(比窗口按钮/搜索/Plus 的 36px 高 8px),
                    //   故用 h-9 显式锁回 36px(twMerge 后写覆盖前写)。
                    TOPBAR_BTN_BASE,
                    TAG_BASE_CLASS,
                    active
                      ? // active(当前显示页面):外描边突出当前页,不占元素内部空间。
                        //   2026-08-13 用户反馈:pure black/white 太突兀,定稿 outline-2 outline-line-container(主题灰)。
                        //   2026-08-17 重构误回退成 outline-black/white,现恢复定稿方案(见 85294855d5)。
                        'bg-card font-semibold text-foreground hover:bg-card outline outline-2 outline-line-container'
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
                          'bg-tag-inactive-bg font-normal text-muted-foreground hover:text-foreground',
                    // 拖拽中视觉简化:isOver 给 placeholder 半透明,源项半透明
                    dragIndex !== null && isOver && 'opacity-50',
                    dragIndex === index && 'opacity-40',
                    'cursor-grab active:cursor-grabbing',
                  )}
                >
                  {/* 标签纯文字(2026-12-09 用户定案):不再显示 Pin 图钉或路由图标,只保留文字。 */}
                  {/* 性能修复:TagLabel 子组件内部根据 path 解析到的 ns 只调用 1 次 useTranslations,
                  而非顶层 22 个 translator 全量初始化。React.memo 浅比较 path 避免无关重渲染。 */}
                  <TagLabel
                    path={tag.path}
                    query={tag.query}
                    suffix={duplicateSuffixes.get(tag.path)}
                  />
                  {/* Feature 5: 未保存指示点 - 文字左侧小圆点,使用 amber-500 与项目主色区分 */}
                  {isDirty && (
                    <span
                      aria-label={tCommon('unsaved')}
                      data-testid="tag-dirty-dot"
                      className="ml-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500 motion-reduce:animate-none"
                    />
                  )}
                  <TapTarget
                    asChild
                    className={cn(
                      TAG_CLOSE_BUTTON_CLASS,
                      ICON_BUTTON_SIZES.xs.box,
                      'hover:bg-destructive/20 hover:text-destructive hover:rotate-90 active:scale-90',
                      'opacity-0 group-hover:opacity-100 touch-reveal motion-reduce:opacity-60 motion-reduce:hover:rotate-0 motion-reduce:active:scale-100',
                      'focus-visible:opacity-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                    )}
                  ><span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => handleClose(e, tag.path)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleClose(e as unknown as React.MouseEvent, tag.path)
                      }
                    }}
                    aria-label={tCommon('close')}
                  >
                    <X className={ICON_BUTTON_SIZES.xs.icon} />
                  </span></TapTarget>
                </Link>
              )
            })}
            {hasBrowserTab && (
              <Tooltip content={dockBrowserTab?.title || nativeDock?.title || tTagsView('browser')}>
                <TapTarget asChild><div
                  role="button"
                  tabIndex={0}
                  data-testid="tagsview-browser-tag"
                  aria-current={browserActive ? 'page' : undefined}
                  onClick={handleBrowserTagClick}
                  onMouseDown={(e) => {
                    if (e.button === 1) e.preventDefault()
                  }}
                  onAuxClick={(e) => {
                    if (e.button !== 1) return
                    e.preventDefault()
                    e.stopPropagation()
                    closeBrowserTagRef.current()
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleBrowserTagClick(e as unknown as React.MouseEvent)
                    }
                  }}
                  className={cn(
                    TOPBAR_BTN_BASE,
                    TAG_BASE_CLASS,
                    browserActive
                      ? 'bg-card font-semibold text-foreground hover:bg-card outline outline-2 outline-line-container'
                      : 'bg-tag-inactive-bg font-normal text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span className="mx-1.5 truncate">{tTagsView('browser')}</span>
                  <TapTarget
                    asChild
                    className={cn(
                      TAG_CLOSE_BUTTON_CLASS,
                      ICON_BUTTON_SIZES.xs.box,
                      'hover:bg-destructive/20 hover:text-destructive hover:rotate-90 active:scale-90',
                      'opacity-0 group-hover:opacity-100 touch-reveal motion-reduce:opacity-60 motion-reduce:hover:rotate-0 motion-reduce:active:scale-100',
                      'focus-visible:opacity-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                    )}
                  ><span
                    role="button"
                    tabIndex={0}
                    onClick={handleCloseBrowserTag}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleCloseBrowserTag(e as unknown as React.MouseEvent)
                      }
                    }}
                    aria-label={tCommon('close')}
                  >
                    <X className={ICON_BUTTON_SIZES.xs.icon} />
                  </span></TapTarget>
                </div></TapTarget>
              </Tooltip>
            )}
          </>
        )}
      </div></TapTarget>
      {/* Feature 3: 右键菜单本体(独立 fixed 定位,避免父容器 transform 影响) */}
      {ctxMenu && (
        <div
          ref={ctxMenuRef}
          role="menu"
          data-testid="tagsview-context-menu"
          className="fixed z-popover min-w-[10rem] overflow-hidden rounded-md border border-line-container-strong bg-popover p-1 text-popover-foreground shadow-elevation-md"
          style={menuStyle ?? undefined}
        >
          <Button
            variant="ghost"
            size="sm"
            type="button"
            role="menuitem"
            onClick={() => {
              handleClose(new MouseEvent('click') as unknown as React.MouseEvent, ctxMenu.path)
              setCtxMenu(null)
            }}
            className="w-full justify-start gap-2 text-left"
          >
            <X className="h-4 w-4" />
            {tCommon('close')}
          </Button>
          {/* pin/unpin 项(2026-07-31 Chrome 风格,根据当前 pinned 状态切换文案 + 图标) */}
          <Button
            variant="ghost"
            size="sm"
            type="button"
            role="menuitem"
            onClick={() => {
              togglePin(ctxMenu.path)
              setCtxMenu(null)
            }}
            className="w-full justify-start gap-2 text-left"
          >
            {pinnedPaths.has(ctxMenu.path) ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
            {pinnedPaths.has(ctxMenu.path) ? tCommon('unpin') : tCommon('pin')}
          </Button>
          <div className="my-1" aria-hidden="true" />
          <Button
            variant="outline"
            size="xs"
            type="button"
            role="menuitem"
            onClick={() => {
              requestCloseAll()
              setCtxMenu(null)
            }}
            padX="2.5"
            padY="1.5"
            className={cn('text-destructive hover:text-destructive', MENU_ITEM_BASE_CLASS)}
          >
            <XCircle className="h-4 w-4" />
            {tCommon('closeAll')}
          </Button>
        </div>
      )}
      {confirmClose && (
        <TapTarget asChild><div
          role="presentation"
          className="fixed inset-0 z-popover flex items-center justify-center bg-background/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmClose(null)
          }}
        >
          <div
            ref={confirmDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tagsview-close-confirm-title"
            aria-describedby="tagsview-close-confirm-desc"
            data-testid="tagsview-close-confirm"
            className="w-full max-w-sm rounded-md border border-line-container bg-popover p-4 text-popover-foreground shadow-elevation-md"
          >
            <h2 id="tagsview-close-confirm-title" className="section-title-sm">
              {confirmClose.kind === 'single'
                ? tCommon('unsavedCloseTitle')
                : tCommon('unsavedCloseAllTitle')}
            </h2>
            <p id="tagsview-close-confirm-desc" className="mt-1 text-label text-muted-foreground">
              {confirmClose.kind === 'single'
                ? tCommon('unsavedCloseDesc')
                : tCommon('unsavedCloseAllDesc')}
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                data-testid="tagsview-close-confirm-cancel"
                onClick={() => setConfirmClose(null)}
              >
                {tCommon('unsavedCloseCancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                data-testid="tagsview-close-confirm-ok"
                onClick={() => {
                  if (confirmClose.kind === 'single') {
                    const path = confirmClose.path
                    setConfirmClose(null)
                    performClose(path)
                  } else {
                    performCloseAll()
                  }
                }}
              >
                {confirmClose.kind === 'single'
                  ? tCommon('unsavedCloseConfirm')
                  : tCommon('unsavedCloseAllConfirm')}
              </Button>
            </div>
          </div>
        </div></TapTarget>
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
const TagLabel = React.memo(function TagLabel({
  path,
  query,
  suffix,
}: {
  path: string
  query?: Record<string, string>
  suffix?: string
}) {
  const spec = resolvePathLabelSpec(path, query)
  // 标签名唯一走 i18n spec:任何语言下都按词条翻译,不再有中文硬编码旁路。
  // spec 为 null 时也必须无条件调用 useTranslations(React hook 规则)
  const t = useTranslations(spec?.ns ?? 'common')
  // 2026-07-29 根治"标签栏显示 i18n 键名"问题:
  // next-intl 的 t() 在 key 缺失时不会抛错,而是调用 onError 后返回 key 路径字符串
  // (如 "aiChat.title"),导致标签栏直接显示键名。原 try/catch 永远进不去 catch 分支。
  // 改用 t.has() 显式检查 key 是否存在,不存在则回退到 deriveTitle(英文 Title Case 兜底),
  // 至少不泄露键名;后续可由 path-labels.ts 补齐 key 让标签显示正确翻译。
  // 2026-10-19 补一层 typeof 判定:next-intl 的 t.has() 只判 null,**对象子树也返回 true**
  // (见 use-intl 内部 resolvePath 只判 next == null),而 t() 对非字符串抛 FORMATTING_ERROR
  // 后回退成裸键名 —— 那是比英文兜底更糟的形态,必须在这里挡住。
  let label: string
  if (!spec) {
    label = deriveTitle(path)
  } else if (!t.has(spec.key) || typeof t.raw(spec.key) !== 'string') {
    // 2026-12-27 纵深防御:路由首屏切片已由 gen-route-i18n-map 纳入标签命名空间;
    // 万一未来新路由或接口返回对不上,这里主动调一次 t() 触发 next-intl 的 MISSING_MESSAGE
    // 回调,由 I18nProvider 按命名空间定向补词,补丁落地后本组件随 context 重渲染自动恢复中文,
    // 不再像旧实现只检查 t.has() 静默回退英文 slug 且永不补词。
    if (typeof window !== 'undefined') {
      try {
        void t(spec.key)
      } catch {
        /* 缺词由 provider onError 接管,这里只做触发 */
      }
    }
    label = deriveTitle(path)
  } else {
    label = t(spec.key)
  }
  // 字号/字重统一从标签外壳(TAG_BASE_CLASS)继承:内层若再挂 text-body 会把 font-weight 锁死成 400,
  // 导致父级激活态 font-semibold 无法生效;这里只负责布局与截断,不写字体工具类。
  return (
    <Tooltip content={suffix ? `${label} · ${suffix}` : label}>
      <span className="mx-1.5 flex min-w-0 flex-1 items-center gap-0.5">
        <span className="min-w-0 flex-1 truncate" data-testid="tag-label-base">
          {label}
        </span>
        {suffix ? (
          // 消歧后缀必须是独立不收缩的 flex 子项：标签总宽上限 252px 时，
          // 若把后缀跟在标题文本末尾一起截断，`demo-a`/`demo-b` 会一起变成 `dem…`，
          // 两枚同名详情标签在视觉上仍无法区分。标题可让位省略，后缀优先完整显示。
          <span
            className="max-w-[60%] shrink-0 truncate text-muted-foreground/70"
            data-testid="tag-label-suffix"
          >
            · {suffix}
          </span>
        ) : null}
      </span>
    </Tooltip>
  )
})

/**
 * 单个标签图标渲染器已移除(2026-12-09 用户定案):标签栏纯文字,不再渲染路由图标。
 */

export default TagsView
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
