// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import type { RefObject } from 'react'
import Link from 'next/link'

import { MASTER_FOCUS_RING } from './master-form-fields'
import { Button } from '@ihui/ui-react'

interface MoreMenuLink {
  key: string
  href: string
  label: string
  testId?: string
  icon: typeof ChevronDown
}

/**
 * 总管面板快捷区右侧的「更多」分组菜单（2026-12-19 拆分自 MasterAssistantQuickLinks）：
 * 触发器 + 两组建制浮层；收起由父层的 Esc / 点外面钩子统一管。
 */
export function MasterAssistantMoreMenu({
  moreRef,
  buttonRef,
  menuRef,
  open,
  onToggle,
  onSelect,
  groups,
  moreLabel,
  moreAria,
}: {
  moreRef: RefObject<HTMLDivElement | null>
  buttonRef: RefObject<HTMLButtonElement | null>
  menuRef: RefObject<HTMLDivElement | null>
  open: boolean
  onToggle: () => void
  onSelect: () => void
  groups: Array<{ label: string; links: MoreMenuLink[] }>
  moreLabel: string
  moreAria: string
}) {
  return (
    <div ref={moreRef} className="relative shrink-0">
      <Button
        variant="ghost"
        ref={buttonRef}
        type="button"
        data-testid="master-more-links"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="master-more-menu"
        onClick={onToggle}
        padX="2"
        padY="1"
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink aria-expanded:bg-master-soft aria-expanded:text-master-ink ${MASTER_FOCUS_RING}`}
      >
        {moreLabel}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </Button>
      <div
        ref={menuRef}
        id="master-more-menu"
        role="menu"
        aria-label={moreAria}
        data-testid="master-more-menu"
        hidden={!open}
        className="absolute right-0 top-full z-popover mt-1 w-[232px] max-w-[calc(100cqw-3rem)] rounded-xl border border-line-container bg-master-surface p-1.5 shadow-elevation-xl"
      >
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label} className="pb-1 last:pb-0">
            <p className="px-2 pb-1 pt-1.5 text-size-badge text-master-ink-faint">{group.label}</p>
            {group.links.map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.key}
                  href={link.href}
                  role="menuitem"
                  data-testid={link.testId}
                  onClick={onSelect}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {link.label}
                </Link>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
