// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { rnGeometry } from '@ihui/design-tokens'
import { cn } from '../lib/utils'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { TapTarget } from './tap-target'

const SidebarContext = React.createContext<boolean>(false)
const useSidebarCollapsed = () => React.useContext(SidebarContext)

function SidebarScrollHideStyles() {
  return (
    <style>{`
      [data-sidebar] .sidebar-scroll-hide {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      [data-sidebar] .sidebar-scroll-hide::-webkit-scrollbar {
        display: none;
        width: 0;
        height: 0;
      }
    `}</style>
  )
}

export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  collapsed?: boolean
  onToggle?: () => void
}

export const Sidebar = React.forwardRef<HTMLElement, SidebarProps>(
  ({ collapsed = false, onToggle: _onToggle, children, className, style, ...props }, ref) => {
    return (
      <SidebarContext.Provider value={collapsed}>
        <aside
          ref={ref}
          data-sidebar=""
          data-collapsed={collapsed || undefined}
          // 宽度取几何档(2026-11-07 收口):此前这里是 `w-[54px]/w-[200px]`,
          // 54 正是 geometry.js 注释里点名的历史漂移值,200 也不是三端任何一档。
          // 不用 `w-[${...}px]` 模板类:Tailwind JIT 只扫字面量,动态类名会失效。
          className={cn(
            'flex h-screen flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-300 ease-in-out',
            className,
          )}
          style={{
            width: collapsed ? rnGeometry.sidebarCollapsedWidth : rnGeometry.drawerWidth,
            ...style,
          }}
          {...props}
        >
          <SidebarScrollHideStyles />
          <nav className="sidebar-scroll-hide flex-1 overflow-y-auto overflow-x-hidden px-1.5 py-2">
            {children}
          </nav>
        </aside>
      </SidebarContext.Provider>
    )
  },
)
Sidebar.displayName = 'Sidebar'

interface SidebarGroupProps {
  title?: string
  children: React.ReactNode
  className?: string
}

export const SidebarGroup = React.forwardRef<HTMLDivElement, SidebarGroupProps>(
  ({ title, children, className }, ref) => {
    const collapsed = useSidebarCollapsed()
    return (
      <div ref={ref} className={cn('flex flex-col gap-0.5', className)}>
        {title && !collapsed && (
          <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
            {title}
          </div>
        )}
        {children}
      </div>
    )
  },
)
SidebarGroup.displayName = 'SidebarGroup'

interface SidebarItemProps {
  icon?: React.ReactNode
  label: string
  href?: string
  active?: boolean
  level?: 0 | 1 | 2
  onClick?: () => void
  children?: React.ReactNode
  className?: string
}

const levelPadding = ['pl-3', 'pl-8', 'pl-[calc(var(--spacing-5xl)_+_var(--spacing-xs))]']

function setRef<T extends HTMLElement>(ref: React.Ref<T>, element: T | null) {
  if (element === null) return
  if (typeof ref === 'function') ref(element)
  else if (ref && 'current' in ref) ref.current = element
}

export const SidebarItem = React.forwardRef<HTMLElement, SidebarItemProps>(
  ({ icon, label, href, active = false, level = 0, onClick, children, className }, ref) => {
    const collapsed = useSidebarCollapsed()
    const [expanded, setExpanded] = React.useState(false)
    const hasChildren = React.Children.count(children) > 0

    const baseClass = cn(
      'flex h-9 min-w-0 items-center gap-2 rounded-md pr-3 text-sm font-medium whitespace-nowrap transition-colors',
      levelPadding[level] ?? levelPadding[0],
      active
        ? 'bg-sidebar-active text-sidebar-foreground'
        : 'text-sidebar-foreground/70 hover:bg-sidebar-hover hover:text-sidebar-foreground',
      collapsed && 'justify-center px-0',
      className,
    )

    const content = (
      <>
        {icon && <span className="flex h-4 w-4 shrink-0 items-center justify-center">{icon}</span>}
        {!collapsed && <span className="truncate">{label}</span>}
      </>
    )

    if (collapsed) {
      const trigger = href ? (
        <TapTarget asChild><a
          ref={(el) => setRef(ref, el)}
          href={href}
          onClick={onClick}
          aria-label={label}
          aria-current={active ? 'page' : undefined}
          className={baseClass}
        >
          {content}
        </a></TapTarget>
      ) : (
        <TapTarget asChild><button
          ref={(el) => setRef(ref, el)}
          onClick={onClick}
          aria-label={label}
          aria-current={active ? 'page' : undefined}
          className={baseClass}
        >
          {content}
        </button></TapTarget>
      )
      return (
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>{trigger}</TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )
    }

    if (hasChildren) {
      return (
        <div ref={(el) => setRef(ref, el)} className="flex flex-col">
          <TapTarget asChild><button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            className={cn(baseClass, 'w-full')}
          >
            {content}
            <svg
              className={cn(
                'ml-auto h-3.5 w-3.5 shrink-0 transition-transform',
                expanded && 'rotate-180',
              )}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button></TapTarget>
          {expanded && <div className="flex flex-col gap-0.5">{children}</div>}
        </div>
      )
    }

    if (href) {
      return (
        <TapTarget asChild><a
          ref={(el) => setRef(ref, el)}
          href={href}
          onClick={onClick}
          aria-current={active ? 'page' : undefined}
          className={baseClass}
        >
          {content}
        </a></TapTarget>
      )
    }

    return (
      <TapTarget asChild><button
        ref={(el) => setRef(ref, el)}
        type="button"
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        className={baseClass}
      >
        {content}
      </button></TapTarget>
    )
  },
)
SidebarItem.displayName = 'SidebarItem'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠