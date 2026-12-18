// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { TapTarget } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { moveMenuFocus } from './menu-arrow-keys'

/**
 * 单聊抽屉头部的「管理」菜单（2026-12-18）。
 *
 * 单聊里最常冒出的念头是「这只最近靠谱吗 / 想改改它 / 先停掉」，
 * 以前必须关掉抽屉、回到清单里再找一遍。这里把「看履历 / 编辑配置 / 停用启用 / 删除」
 * 收进一个轻量下拉，动作本身仍复用「我的智能体」那一套（不在抽屉里另写接口）。
 */
export interface AgentChatManageItem {
  key: 'brief' | 'config' | 'toggle' | 'delete'
  label: string
  testId: string
  /** 兼容 lucide-react 图标与 lucide-safe 内联图标两种组件签名。 */
  icon: (props: { className?: string; 'aria-hidden'?: boolean }) => ReactNode
  onSelect: () => void
  tone?: 'danger'
}

export function AgentChatManageMenu({ items }: { items: AgentChatManageItem[] }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
        buttonRef.current?.focus()
        return
      }
      if (moveMenuFocus(menuRef.current, event.key)) event.preventDefault()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (items.length === 0) return null

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <TapTarget
        ref={buttonRef}
        type="button"
        data-testid="agent-chat-manage"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 hover:text-master-ink aria-expanded:bg-master-soft-2 aria-expanded:text-master-ink"
      >
        管理
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </TapTarget>
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label="管理这个智能体"
        data-testid="agent-chat-manage-menu"
        hidden={!open}
        className="absolute left-0 top-full z-50 mt-1 w-[168px] rounded-xl border border-stroke-default bg-master-surface p-1 shadow-elevation-xl"
      >
        {items.map((item) => {
          const Icon = item.icon
          return (
            <TapTarget
              key={item.key}
              type="button"
              role="menuitem"
              data-testid={item.testId}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-size-caption transition hover:bg-master-soft ${
                item.tone === 'danger'
                  ? 'text-master-red'
                  : 'text-master-ink-muted hover:text-master-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {item.label}
            </TapTarget>
          )
        })}
      </div>
    </div>
  )
}
