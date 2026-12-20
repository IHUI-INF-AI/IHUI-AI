// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Fragment, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { TapTarget } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterButton } from './master-button'
import { moveMenuFocus } from './menu-arrow-keys'
import { useMasterLayerEscape } from './use-master-layer-escape'

export interface MasterManageMenuItem {
  key: string
  label: string
  testId: string
  /** 兼容 lucide-react 图标与 lucide-safe 内联图标两种组件签名。 */
  icon: (props: { className?: string; 'aria-hidden'?: boolean }) => ReactNode
  onSelect: () => void
  disabled?: boolean
  tone?: 'danger'
}

interface MasterManageMenuProps {
  items: MasterManageMenuItem[]
  buttonLabel: ReactNode
  buttonTestId: string
  buttonClassName?: string
  triggerVariant: 'tap' | 'master'
  menuTestId: string
  menuAriaLabel: string
  menuClassName: string
}

/** 智能体「管理」下拉共用逻辑：Esc 收起还焦点、点外收起、方向键/Home/End 移焦点。 */
export function MasterManageMenu({
  items,
  buttonLabel,
  buttonTestId,
  buttonClassName,
  triggerVariant,
  menuTestId,
  menuAriaLabel,
  menuClassName,
}: MasterManageMenuProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const menuId = useId()

  useMasterLayerEscape(open, menuId, () => {
    setOpen(false)
    buttonRef.current?.focus()
  })
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return
      const hadFocus = wrapRef.current?.contains(document.activeElement)
      setOpen(false)
      if (hadFocus) buttonRef.current?.focus()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (!wrapRef.current?.contains(document.activeElement)) return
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

  const triggerProps = {
    type: 'button' as const,
    'data-testid': buttonTestId,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': open,
    'aria-controls': menuId,
    onClick: () => setOpen((value) => !value),
  }
  const chevron = (
    <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
  )

  return (
    <div ref={wrapRef} className="relative shrink-0">
      {triggerVariant === 'master' ? (
        <MasterButton ref={buttonRef} {...triggerProps} className={buttonClassName}>
          {buttonLabel}
          {chevron}
        </MasterButton>
      ) : (
        <TapTarget ref={buttonRef} {...triggerProps} className={buttonClassName}>
          {buttonLabel}
          {chevron}
        </TapTarget>
      )}
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label={menuAriaLabel}
        data-testid={menuTestId}
        hidden={!open}
        className={menuClassName}
      >
        {items.map((item, index) => {
          const Icon = item.icon
          const danger = item.tone === 'danger'
          return (
            <Fragment key={item.key}>
              {danger && index > 0 ? (
                <div role="separator" className="my-1 h-px bg-master-soft-3" />
              ) : null}
              <TapTarget
                type="button"
                role="menuitem"
                data-testid={item.testId}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  buttonRef.current?.focus()
                  item.onSelect()
                }}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-size-caption transition ${
                  danger
                    ? 'text-master-red hover:bg-master-red-soft focus-visible:bg-master-red-soft'
                    : 'text-master-ink-muted hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink'
                } ${MASTER_FOCUS_RING}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {item.label}
              </TapTarget>
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
