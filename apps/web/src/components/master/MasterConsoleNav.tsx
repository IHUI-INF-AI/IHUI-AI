// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管控制台的唯一导航渲染（2026-12-09 立，M-10 层级收敛）。
 *
 * 原先同一个「五视图」在侧栏和嵌入式横向 tab 里各写一份 map，两套 active 样式、
 * 两套计数点，改一处忘一处就是两套切换语义。这里收成一份：侧栏与 tab 只决定
 * 外观（variant），选中状态与计数徽章同源。
 */
'use client'

import { useTranslations } from 'next-intl'
import { Bot } from 'lucide-react'
import {
  Fragment,
  useEffect,
  useRef,
  type ComponentType,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { TapTarget, Button } from '@ihui/ui-react'

export interface MasterConsoleNavItem<K extends string> {
  key: K
  label: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  /** 有东西等你处理：侧栏在行尾点一个金点 */
  attention?: boolean
  /** 待确认数量：横向 tab 用数字徽章 */
  count?: number
  /** 横向 tab 分组：在这一项前画一条细分隔线（工作区 / 运营两组之间用） */
  separatorBefore?: boolean
}

interface MasterConsoleNavProps<K extends string> {
  items: Array<MasterConsoleNavItem<K>>
  view: K
  onSelect: (key: K) => void
  variant: 'sidebar' | 'tabs'
}

export function MasterConsoleNav<K extends string>({
  items,
  view,
  onSelect,
  variant,
}: MasterConsoleNavProps<K>) {
  const t = useTranslations('masterCockpit')
  const navRef = useRef<HTMLElement | null>(null)

  // 2026-12-19：工作区页签多于一个屏宽时会横向滚动（工作区三项 + 运营四屏），
  // 深链/外部入口切到靠后的页签时把它滚进可见区，不让人对着半个裁掉的选中项找。
  useEffect(() => {
    if (variant !== 'tabs') return
    const tab = navRef.current?.querySelector<HTMLElement>(`[data-master-console-tab="${view}"]`)
    if (tab && typeof tab.scrollIntoView === 'function') {
      try {
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      } catch {
        // 旧环境不认配置对象：滚不动也不影响页签切换。
      }
    }
  }, [variant, view, items])

  // 2026-12-19：横向页签支持方向键 / Home / End，焦点跟着走并即时切换，
  // 与「更多」菜单、命令面板的键盘模型同款；不改变原生 button 角色与测试口径。
  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const target = event.target as HTMLElement
    const current = target.closest<HTMLButtonElement>('[data-master-console-tab]')
    if (!current) return
    if (
      event.key !== 'ArrowRight' &&
      event.key !== 'ArrowLeft' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return
    }
    const buttons = Array.from(
      navRef.current?.querySelectorAll<HTMLButtonElement>('[data-master-console-tab]') ?? [],
    )
    if (buttons.length === 0) return
    event.preventDefault()
    const index = Math.max(0, buttons.indexOf(current))
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % buttons.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + buttons.length) % buttons.length
          : event.key === 'Home'
            ? 0
            : buttons.length - 1
    const next = buttons[nextIndex]
    if (!next) return
    next.focus()
    const nextKey = next.dataset.masterConsoleTab as K | undefined
    if (nextKey) onSelect(nextKey)
  }

  if (variant === 'tabs') {
    return (
      <nav
        ref={navRef}
        aria-label={t('workspaceTabsAria')}
        className="flex min-w-0 items-center gap-0.5 overflow-x-auto text-size-label"
      >
        {items.map((item) => {
          const active = view === item.key
          return (
            <Fragment key={item.key}>
              {item.separatorBefore ? (
                <span
                  data-testid="master-console-tab-separator"
                  aria-hidden
                  className="mx-1 h-4 shrink-0"
                />
              ) : null}
              <Button
                variant="bare"
                type="button"
                data-master-console-tab={item.key}
                onClick={() => onSelect(item.key)}
                onKeyDown={onTabKeyDown}
                aria-current={active ? 'page' : undefined}
                className={`h-auto inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 transition ${
                  active
                    ? 'bg-master-ink font-medium text-master-ink-foreground'
                    : 'text-master-ink-muted hover:bg-master-soft-2 hover:text-master-ink'
                }`}
              >
                {item.label}
                {item.count ? (
                  <span
                    className={`inline-flex h-4 min-w-4 items-center justify-center rounded-md px-1 pt-[calc(var(--spacing-2xs)_-_1px)] text-size-badge leading-none tabular-nums ${
                      active
                        ? 'bg-master-soft-4 text-master-ink'
                        : 'bg-master-gold-soft text-master-gold'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </Button>
            </Fragment>
          )
        })}
      </nav>
    )
  }

  return (
    <nav className="mt-1 space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon
        const active = view === item.key
        const isMaster = item.key === 'chat'
        return (
          <TapTarget
            key={item.key}
            type="button"
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(item.key)}
            className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-size-strong transition ${
              active
                ? 'bg-master-soft-4 font-medium text-master-ink'
                : 'text-master-ink-muted hover:bg-master-soft-4 hover:text-master-ink'
            }`}
          >
            {isMaster ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-master-avatar">
                <Bot className="h-4 w-4 text-master-green-soft" />
              </span>
            ) : (
              <Icon className="h-[18px] w-[18px] shrink-0 text-master-ink-muted" />
            )}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.attention ? (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-master-gold" />
            ) : null}
          </TapTarget>
        )
      })}
    </nav>
  )
}

export default MasterConsoleNav
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
