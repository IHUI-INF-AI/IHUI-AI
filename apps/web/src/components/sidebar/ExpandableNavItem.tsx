// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { NAV_ITEM_BASE_CLASS, NAV_ITEM_EXPANDED_CLASS, NAV_CHILD_CLASS } from '@/lib/nav-styles'
import { Dropdown } from '@/components/feedback'
import { Button, UnreadCountBadge } from '@ihui/ui-react'
import { useNavigateWithProgress, useOptimisticNavStore } from '@/stores/navigation'
import { useNotificationStore } from '@/stores/notification'
import { isPlainNavClick } from './nav-click'
import { useFullPrefetch } from './use-nav-prefetch'
import type { NavItem, RegisterRef } from './types'

interface ExpandableNavItemProps {
  item: NavItem
  collapsed: boolean
  activeHref: string | undefined
  onCloseMobile: () => void
  registerRef: RegisterRef
  t: (key: string) => string
  /** 点击子项时立即更新乐观高亮/进度条（与 NavLink 同一出口） */
  onBeforeNav?: (href: string) => void
  /**
   * 桌面 / 移动 aside 各自独立 ID 空间,避免 DOM 重复 id。
   * 派生 listId 必须含 scope 才能保证 HTML5 id 唯一性 + SSR/CSR 完全一致(不依赖 useId)。
   */
  scope: 'desktop' | 'mobile'
}

const ExpandableNavItem = React.memo(function ExpandableNavItem({
  item,
  collapsed,
  activeHref,
  onCloseMobile,
  registerRef,
  t,
  onBeforeNav,
  scope,
}: ExpandableNavItemProps) {
  const navigate = useNavigateWithProgress()
  // 子项预取与 NavLink/快捷入口同一口径：首屏不自动预取、悬停/聚焦显式 full 预取。
  const prefetch = useFullPrefetch()
  const children = item.children ?? []
  // 性能修复:使用预计算的 activeHref 替代 pathname，避免 isHrefActive 遍历 ALL_NAV_HREFS。
  const realParentActive = activeHref ? children.some((child) => child.href === activeHref) : false

  // 乐观高亮(2026-09-13):与 NavLink 同策略 —— 只订阅**值稳定**的结果,让未受影响的
  // ExpandableNavItem 选择器输出保持不变、从而零重渲染。
  // 返回值语义:null = 当前无导航中(回落真实态);'' = 导航中去往别处、且本项原本有
  // 激活子项(需熄灭旧高亮);否则 = 命中的目标子 href。
  // 若本项原本就无激活子项则返回 null(与导航前一致),避免"其余项"被无谓唤醒。
  const optimisticTarget = useOptimisticNavStore((s) => {
    if (s.href === null) return null
    if (children.some((child) => child.href === s.href)) return s.href
    return realParentActive ? '' : null
  })
  // 生效的激活 href:导航中优先用乐观目标,否则用真实 activeHref
  const effActiveHref = optimisticTarget === null ? activeHref : optimisticTarget
  const parentActive = effActiveHref
    ? children.some((child) => child.href === effActiveHref)
    : false
  const storageKey = `sidebar-expand-${item.href}`
  // hydration-safe 持久化展开(2026-08-28 根因修复,与 NavGroupSection 同模式):
  // 旧实现(2026-07-22)用 lazy initializer 读 localStorage,存在两个问题:
  //   1. hydration 陷阱:子菜单是条件渲染({open && childList}),SSR 固定 false,
  //      client lazy initializer 为 true 时产生结构性 mismatch,React 走 recoverable error 路径整体重渲;
  //      aria-expanded 属性 mismatch 则被 suppressHydrationWarning 压制且永不 patch。
  //   2. mount 写污染:persist effect 在首次挂载就写 localStorage('0'),
  //      复发 2026-07-20 已在分组侧根除的"首挂载写 localStorage 污染测试环境"问题。
  // 新方案:首帧(hydration)固定 false 与 SSR 一致;mount 后 effect 只读同步;
  // 持久化只在用户主动 toggle 时写入。
  const [open, setOpen] = React.useState(false)

  // mount 后同步 localStorage 持久化值(只读不写)
  React.useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) === '1') setOpen(true)
    } catch {
      // localStorage 不可用(隐私模式等),保持默认折叠
    }
  }, [storageKey])
  // 静态派生 listId(不含 useId),保证 SSR/CSR 字节级一致 + DOM 唯一 id。
  // React 18 useId 在两个 React 树(桌面/移动 aside)间偶发漂移会导致 hydration mismatch + Radix aria-controls 失效。
  const listId = `exp-list-${scope}-${item.href.replace(/[^a-z0-9]+/gi, '-')}`

  // 未读数 badge:/messages 子项显示未读私信/通知数(从 useNotificationStore 获取)
  const notifUnread = useNotificationStore((s) => s.unreadCount)
  const msgUnread = useNotificationStore(
    (s) => s.notifications.filter((n) => n.type === 'message').length,
  )
  const getBadgeCount = (badge?: 'messages' | 'notification'): number => {
    if (badge === 'messages') return msgUnread
    if (badge === 'notification') return notifUnread
    return 0
  }

  // 2026-07-22 简化:删除原 useEffect 延迟读取(open 已由 lazy initializer 同步设置)。
  // 仅在 parentActive 变化时同步处理(URL 命中子项时父菜单应展开)。
  React.useEffect(() => {
    if (parentActive && !open) setOpen(true)
  }, [parentActive, open])

  // 2026-08-28 修复:持久化只在用户主动 toggle 时写入(handleToggleOpen),
  // 不再挂在 effect 上 —— 旧写法首次挂载(open=false)就写 '0',污染 localStorage,
  // 且与只读同步 effect 形成"读自己刚写的值"的混乱时序。
  const handleToggleOpen = React.useCallback(() => {
    setOpen((prev) => {
      const next = !prev
      try {
        localStorage.setItem(storageKey, next ? '1' : '0')
      } catch {
        // localStorage 不可用
      }
      return next
    })
  }, [storageKey])

  const Icon = item.icon
  // label 优先级:dynamicLabel(admin 动态加载的路由名)> t(labelKey)(i18n 翻译)
  const label = item.dynamicLabel ?? t(item.labelKey)

  // 二态优先级:父项自身激活(子级路由命中)用反色；仅"展开"仍用浅绿主色区分展开态；
  // 其余为未选中 muted + hover 回升前景色。
  const toneClassName = parentActive
    ? 'bg-cta text-cta-foreground font-semibold'
    : open
      ? 'bg-primary/10 text-primary font-semibold'
      : 'text-muted-foreground hover:bg-sidebar-item-hover-bg hover:text-foreground'
  const parentClassName = cn(
    // group/exp:精简高级的二级菜单指示样式(GitHub/Linear/Notion 风格)
    //   - 闭合态:与普通 NavLink 一致,前景色 70% + hover 反馈
    //   - 展开 / 父级激活(子路由命中):统一为微弱主色背景(bg-primary/10)+ 主色文本(text-primary)+ 文本加粗
    //     **根因(2026-07-19 二次修复)**:旧逻辑 parentActive → bg-primary + 子级 active → bg-primary
    //     两者同色,父级深绿底白字 + 子级深绿底白字 = 视觉上"两个绿色容器"垂直堆叠。
    //     根治:parentActive 状态不再用满色,改用 bg-primary/10(浅薄荷绿)+ text-primary 主色文字;
    //     满色 bg-primary 仅保留给叶子级(active 子级),保证视觉上只有一个绿色块。
    //   - focus-visible ring 保留键盘可访问性指示
    // 指示符是 lucide ChevronDown 图标(absolute 定位在按钮底部居中),不是 border/hr/divide-*
    // 不违反项目"禁止分割线"硬约束(规则禁止的是 <hr>、divide-*、单边 border 分隔,不禁止图标指示符)
    'group/exp relative',
    NAV_ITEM_BASE_CLASS,
    ' focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
    toneClassName,
    NAV_ITEM_EXPANDED_CLASS,
  )

  const childClassName = (active: boolean) =>
    cn(
      NAV_CHILD_CLASS,
      // 2026-11-11 用户最终定稿:选中态改反色(亮色黑底白字 / 暗色白底黑字),与 NavLink 同档
      active
        ? 'bg-cta text-cta-foreground font-semibold'
        : 'text-muted-foreground hover:bg-sidebar-item-hover-bg hover:text-foreground',
    )

  const childList = (
    <div id={listId} role="group" aria-label={label} className="flex flex-col gap-0.5">
      {children.map((child) => {
        const ChildIcon = child.icon
        const active = effActiveHref === child.href
        const childLabel = child.dynamicLabel ?? t(child.labelKey)
        const badgeCount = getBadgeCount(child.badge)
        const refCb = (el: HTMLElement | null) => registerRef(child.href, el)
        return (
          <Link
            key={child.href}
            data-testid={`nav-${child.labelKey}`}
            href={child.href}
            ref={refCb}
            prefetch={false}
            onPointerEnter={() => prefetch(child.href)}
            onFocus={() => prefetch(child.href)}
            onClick={(e) => {
              // 修饰键/中键交给浏览器开新标签，当前页不导航：不点乐观高亮、不关抽屉
              if (!isPlainNavClick(e)) return
              onBeforeNav?.(child.href)
              onCloseMobile()
            }}
            aria-current={active ? 'page' : undefined}
            className={childClassName(active)}
          >
            <ChildIcon className="h-4 w-4 shrink-0" />
            <span className="min-w-0 truncate text-left">{childLabel}</span>
            {badgeCount > 0 && <UnreadCountBadge count={badgeCount} className="ml-auto shrink-0" />}
          </Link>
        )
      })}
    </div>
  )

  if (collapsed) {
    return (
      <Dropdown
        side="right"
        align="start"
        items={children.map((child) => ({
          key: child.href,
          label: child.dynamicLabel ?? t(child.labelKey),
          icon: child.icon,
          onSelect: () => {
            onBeforeNav?.(child.href)
            navigate(child.href)
            onCloseMobile()
          },
        }))}
        trigger={
          <Button
            variant="bare"
            size="icon-lg"
            data-testid={`nav-${item.labelKey}`}
            aria-label={label}
            aria-controls={listId}
            className={cn('mx-auto', toneClassName)}
          >
            <Icon className="shrink-0" />
          </Button>
        }
      />
    )
  }

  return (
    <div>
      <Button
        variant="bare"
        size="auto"
        type="button"
        data-testid={`nav-${item.labelKey}`}
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={listId}
        className={parentClassName}
      >
        <Icon className="h-5 w-5 shrink-0" />
        {/*
          文字 span 故意**不**用 `flex-1`(同 NavLink 约束):
          - flex-1 会让内容宽度 100% 占用剩余空间,一旦祖先出现 text-align:center
            会导致首字符位置偏移(实测 29px,反复出现的对齐 bug 根因)
          - 在 min-w-0/whitespace-nowrap 基础上加 self-stretch + flex items-center:
            span 高度撑满按钮 content-box(h-9 36px - py-2 16px = 20px),
            文字在其中垂直居中 —— 视觉位置与按钮直接 items-center 居中完全一致,
            同时为内部 absolute 指示符提供「贯穿按钮整个内容区」的定位参照。
        */}
        <span className="relative flex min-w-0 items-center self-stretch whitespace-nowrap">
          {label}
          {/*
            二级菜单底部指示符 — 作为文字 span 的子元素:
            水平:left-1/2 + -translate-x-1/2 自动居中在文字正下方
                 (纯 CSS,无 JS 测量,首帧无闪烁,自动跟随文字宽度变化)
            垂直:span 底 = 按钮 content-box 底(距按钮底边 8px = py-2)。
                  还原旧版 bottom-1(距按钮底边 4px)→ bottom = 4 - 8 = -4px = -bottom-1。
                  ⚠️ 若 NAV_ITEM_BASE_CLASS 的 py-2 改动,此处需同步:bottom = 4px - padding-bottom。
          */}
          <span
            aria-hidden="true"
            data-testid={`nav-${item.labelKey}-indicator`}
            className={cn(
              'pointer-events-none absolute -bottom-1 left-1/2 w-10 -translate-x-1/2 border-b-2 transition-colors duration-200',
              parentActive || open
                ? 'border-line-selected'
                : 'border-line-container-strong group-hover/exp:border-line-container-strong',
            )}
          />
        </span>
      </Button>
      {open && <div className="mt-0.5">{childList}</div>}
    </div>
  )
})

export { ExpandableNavItem }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
