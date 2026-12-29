// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { cn } from '@/lib/utils'

import { NavLink } from './NavLink'
import { ExpandableNavItem } from './ExpandableNavItem'
import type { NavItem, RegisterRef } from './types'
import { TapTarget } from '@ihui/ui-react'

/**
 * 折叠动画时长(G-815942 立):档位与卸载延时是同一件事的两个投影,所以只许这一份定义 ——
 * className 里的 `duration-200` 与 setTimeout 的毫秒数必须同值,改档位只改这两行。
 * 为什么卸载要等满时长:`grid-rows-[0fr]` + 内层 `overflow-hidden` **只裁高度**,内容始终挂载,
 * 于是键盘 Tab 会走进视觉上已经收起的链接(用户看不见焦点在哪)。上游同款技法
 * (`packages/ui/src/workspace-grouped-tasks/group-item.tsx`)的口径是"收起动画跑完之后才卸载组内内容" ——
 * 立刻卸载会把动画做没(内容瞬间消失),一直挂载就是本票的病灶,所以两条都不许。
 */
const COLLAPSE_DURATION_CLASS = 'duration-200'
const COLLAPSE_UNMOUNT_DELAY_MS = 200

/**
 * 顶级分组渲染器(2026-07-20 立):支持分组级别的展开/折叠。
 *
 * 业务诉求(2026-11-15 分类收口):对外只保留「自定义」「热门」「管理」分类标题;
 * 「热门」是高频入口默认展开,「管理」admin 专属且条目多默认折叠,点击标题切换;
 * 其余分组(AI/教育/内容/交易/个人/开发者)不渲染标题,域入口直接平铺。
 *
 * 行为细则:
 *  - 折叠态(collapsed=true):沿用旧行为(不显示 label,所有 items 直接铺开),
 *    因为折叠态下分组标题本就不渲染,无法承载点击切换。
 *  - 无 label 分组(首页):不参与折叠,沿用旧行为(items 直接铺开)。
 *  - 有 label 且可折叠的分组(仅「热门」「管理」,展开态):
 *      · 默认值:热门 → true,管理 → false
 *      · hydration 后真实状态优先级:命中当前路由 > localStorage > 默认值
 *      · localStorage 持久化用户切换结果,跨会话保留偏好
 *  - SSR 安全:初始 open 固定 defaultOpen(hydration 一致),真实状态由 useEffect 注入;
 *    展开态的内容首帧即挂载(见 contentMounted 初值),避免第二帧长高造成 CLS。
 *  - 折叠的可访问性(G-815942):收起动画跑完(COLLAPSE_UNMOUNT_DELAY_MS)后组内 items 整体卸载,
 *    键盘 Tab 因此不会走进已收起、看不见的链接;header 的 aria-controls 与内容容器的 id
 *    由同一个 useId() 配对。展开时立刻渲染,不等动画。
 */
interface NavGroupSectionProps {
  group: { label: string; labelText?: string; items: NavItem[] }
  collapsed: boolean
  /** 当前活跃路由 href，由父级 Sidebar 通过 useMemo 预计算。
   *  替换 pathname 传递，避免每次路由变化时全部 NavGroupSection 重渲染。
   *  NavGroupSection 只在其 activeHref 匹配本组某项时才重渲染。 */
  activeHref: string | undefined
  onCloseMobile: () => void
  registerRef: RegisterRef
  t: (key: string) => string
  scope: 'desktop' | 'mobile'
  isFirst: boolean
  /** 点击导航时立即更新 active 状态不等导航完成 */
  onBeforeNav?: (href: string) => void
}

const NavGroupSection = React.memo(function NavGroupSection({
  group,
  collapsed,
  activeHref,
  onCloseMobile,
  registerRef,
  t,
  scope,
  isFirst,
  onBeforeNav,
}: NavGroupSectionProps) {
  // 分组是否参与折叠(2026-11-15 用户要求;2026-11-16 管理域收敛后补充):
  // 对外分类标题只保留「热门」(「自定义」在 CustomNavSection 内独立实现)。
  // 其余分组(AI/教育/内容/交易/个人/开发者)的收敛域入口直接平铺。
  // 「管理」在 2026-11-16 收敛为单入口 /admin 后与普通分类同形态,
  // 不再保留可折叠标题 —— 单项分组再套一层折叠开关属于多余层级,点击应直达域页。
  const isCollapsible = !collapsed && group.label === 'hotGroupLabel'
  // 分组标题:labelText(业务板块一次性中文名)优先,否则按 nav namespace 的 key 解析。
  const groupLabel = group.labelText ?? (group.label ? t(group.label) : group.label)
  // 默认展开的分组(2026-11-15 调整):仅「热门」首帧展开。
  // 「管理」收敛为单入口后不再走折叠分支,此默认值只对「热门」生效。
  const defaultOpen = group.label === 'hotGroupLabel'
  // v3 后缀:版本化 key。重要:旧实现用 useEffect 在 open 变化时写 localStorage,
  // 导致首次挂载 setOpen(defaultOpen) 触发写入,污染了测试环境的 localStorage。
  // 新实现只在用户主动 toggle 时写,首次挂载只读不写,因此 localStorage 在用户切换前保持空,
  // 默认值才能可靠生效。v3 key 同时让 v2 旧测试残留失效。
  const storageKey = `sidebar-group-v3-${group.label}`

  // 命中当前路由 → 强制展开(用户在用该分组的某个页面时,不应被折叠隐藏)
  // 性能修复:使用预计算的 activeHref 替代 pathname，避免每次路由变化遍历所有子项。
  const groupActive = activeHref
    ? group.items.some(
        (item) => item.href === activeHref || item.children?.some((c) => c.href === activeHref),
      )
    : false

  // hydration-safe 持久化展开(2026-08-28 根因修复):
  // 旧实现(2026-07-22)用 useState lazy initializer 读 localStorage,看似"首帧即持久化值",
  // 实际是 hydration 陷阱:SSR HTML 固定为 defaultOpen(如「管理」默认折叠),
  // client hydration 时 React 对不一致的属性只警告不 patch(suppressHydrationWarning 连警告也压制),
  // 且后续 re-render diff 的是 client vdom(已是 open=true),DOM 永远停留在服务端折叠版本——
  // 用户持久化的展开偏好在首屏永不生效。
  // 正确方案:首帧(hydration)用 defaultOpen,与 SSR HTML 完全一致;
  // mount 后 effect 读取持久化值 setOpen → 真实 state 变化 → React diff defaultOpen→stored,DOM 被正确 patch。
  // - 默认展开分组(热门):defaultOpen=true 即持久化意图,首帧无过渡无闪烁(保留 2026-07-22 收益)
  // - 持久化展开的非默认分组:mount 后一次 0fr→1fr 过渡,属于持久化状态恢复的正确行为
  // - 本 effect 只读不写,不复发 2026-07-20 的"mount 时写 localStorage 污染测试环境"问题
  const [open, setOpen] = React.useState(defaultOpen)

  // 折叠后内容的挂载状态(G-815942):收起动画跑完才卸载,展开时立刻渲染。
  // 卸载/回退时由 cleanup 清掉定时器,所以 StrictMode 双跑 effect 也不会提前卸载或泄漏。
  //
  // 2026-10-16 CLS 修复:初值由 `!open` 改为 `open`。
  // 实测:@1280px /checkin 量到 value=0.10094@2502ms,sources 含本组件根节点
  // `div.pt-2` 144x40@8,335 -> 144x330@8,526 —— 分组本身首帧就是展开的(当时 /checkin 所在分组命中 defaultOpen 白名单),
  // grid 是 1fr 而内层是空的 ⇒ 首帧只有 40px 的分组标题,挂载后下面的 effect 才 setContentMounted(true),
  // 整组在第二帧长出 290px,把侧栏底部用户行一起顶下去,再叠上 TagsViewChevronButton 的 40px 横向位移。
  // 改成 `open` 后「展开 ⇒ 内容在场」在首帧即成立,内容高度一次到位,偏移为 0。
  // hydration 安全:初值只依赖 `open`,而 `open` 只依赖 label 派生的 `defaultOpen`(两端同值),
  // 不掺任何客户端私有状态 ⇒ SSR 与首次 hydration 渲染同形,不产生 mismatch。
  // G-815942 的可访问性约束不受影响:那只管**收起后**何时卸载,初值只决定首帧。
  const contentId = React.useId()
  const [contentMounted, setContentMounted] = React.useState(() => open)
  React.useEffect(() => {
    if (open) {
      setContentMounted(true)
      return undefined
    }
    const timer = window.setTimeout(() => setContentMounted(false), COLLAPSE_UNMOUNT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [open])

  // mount 后同步 localStorage 持久化值(见上方注释)
  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey)
      if (stored === '1') setOpen(true)
      else if (stored === '0') setOpen(false)
    } catch {
      // localStorage 不可用(隐私模式等),保持 defaultOpen
    }
  }, [storageKey])

  // 路由切换后,若新路由命中本组,强制展开(覆盖用户上次折叠的偏好)
  React.useEffect(() => {
    if (groupActive) setOpen(true)
  }, [groupActive])

  // 用户主动 toggle:切换 open + 持久化(只此处写 localStorage)
  const handleToggle = React.useCallback(() => {
    setOpen((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(storageKey, next ? '1' : '0')
      } catch {
        // localStorage 不可用
      }
      return next
    })
  }, [storageKey])

  // 渲染单个 nav item(三种分支:可展开 / 搜索行 / 普通 Link)
  // label 优先级:dynamicLabel(admin 动态加载的路由名)> t(labelKey)(i18n 翻译)
  // 性能修复:使用 activeHref 替代 pathname 计算 active 状态，减少 isHrefActive 重复遍历。
  const renderItem = (item: NavItem) => {
    const active = activeHref === item.href
    const label = item.dynamicLabel ?? t(item.labelKey)
    if (item.children && item.children.length > 0) {
      return (
        <ExpandableNavItem
          key={item.href}
          item={item}
          collapsed={collapsed}
          activeHref={activeHref}
          onCloseMobile={onCloseMobile}
          registerRef={registerRef}
          t={t}
          onBeforeNav={onBeforeNav}
          scope={scope}
        />
      )
    }
    return (
      <NavLink
        key={item.href}
        item={item}
        collapsed={collapsed}
        active={active}
        label={label}
        onCloseMobile={onCloseMobile}
        registerRef={registerRef}
        onBeforeNav={onBeforeNav}
      />
    )
  }

  // 不参与折叠:不渲染分组标题(分类标题只保留「自定义」与「热门」两处)
  if (!isCollapsible) {
    return <div className={isFirst ? '' : 'pt-2'}>{group.items.map(renderItem)}</div>
  }

  // 可折叠分组(展开态 + 有 label)
  return (
    <div className={isFirst ? '' : 'pt-2'}>
      <TapTarget
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls={contentId}
        aria-label={groupLabel}
        data-testid={`nav-group-${group.label}-toggle`}
        data-sidebar-expanded-only
        className="group/grp flex h-9 w-full items-center gap-2 rounded-md px-2.5 py-2 section-title-sm tracking-wider text-muted-foreground/60 transition-colors hover:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
      >
        <span
          className={cn(
            'min-w-0 whitespace-nowrap text-left',
            // 2026-11-15 用户要求:「热门」标题与右侧箭头用主题红突出,其余分组保持灰阶
            group.label === 'hotGroupLabel' && 'text-destructive',
          )}
        >
          {groupLabel}
        </span>
        <ChevronDown
          className={cn(
            'ml-auto h-4 w-4 shrink-0 transition-all',
            group.label === 'hotGroupLabel'
              ? 'text-destructive'
              : 'text-muted-foreground/40 group-hover/grp:text-muted-foreground',
            COLLAPSE_DURATION_CLASS,
            !open && '-rotate-90',
          )}
          aria-hidden="true"
        />
      </TapTarget>
      {/*
        分组折叠动画(2026-07-20 立):用 CSS grid-template-rows 0fr↔1fr 现代方案。
        优势 vs max-height:
          - 内容自适应高度,无需设固定 max-height 值(避免内容少时"快进-慢停")
          - transition-[grid-template-rows] 浏览器原生支持,流畅无抖动
        实现:外层 grid 容器过渡 rows,内层 overflow-hidden 裁剪 0fr 时的内容。
        折叠态(grid-rows-[0fr]):内容高度 0,被 overflow-hidden 裁剪不可见。
        展开态(grid-rows-[1fr]):内容高度自适应,可见。
        G-815942 补:裁剪只解决"看不见",不解决"摸得着" —— 收起动画跑完后内容整体卸载,
        于是组内链接撤出 Tab 序;卸载后不留 visibility/opacity 假隐藏(那只是把问题藏起来)。
        header 与本容器由同一个 useId 配对(aria-controls ↔ id),屏幕阅读器能跟着折叠状态走。
      */}
      <div
        id={contentId}
        className={cn(
          'grid transition-[grid-template-rows]',
          COLLAPSE_DURATION_CLASS,
          'ease-out',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden">
          {/* 2026-11-15 用户要求:展开后的所属菜单整体右缩进 8px,与分组标题形成层级 */}
          {contentMounted ? (
            <div className="flex flex-col gap-0.5 pl-2">{group.items.map(renderItem)}</div>
          ) : null}
        </div>
      </div>
    </div>
  )
})

export { NavGroupSection }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
