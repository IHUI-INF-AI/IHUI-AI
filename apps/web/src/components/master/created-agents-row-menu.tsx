// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { TapTarget } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterButton } from './master-button'
import { moveMenuFocus } from './menu-arrow-keys'
import { useMasterLayerEscape } from './use-master-layer-escape'

/**
 * 「全部（三套）」每张智能体卡片的「更多」菜单（2026-12-18）。
 *
 * 卡面原先每张要铺 5～6 枚同款按钮（派活/对话/查看/复制/停用/删除），一屏 10 张卡就是一面
 * 「按钮墙」，真正高频的只有前两枚。这里把主操作留在卡面，其余低频动作收进「管理」下拉（词条与抽屉头同一组 agentChatManage，不另造新键）；
 * 动作本体仍走调用方传进来的回调（查看/编辑、复制、停用/启用、删除），不在菜单里另写接口。
 * 手感对齐单聊抽屉头的「管理」菜单：Esc 收起并把焦点还给触发钮、点外面收起、方向键/Home/End 移焦点。
 */
export interface RowMenuItem {
  key: string
  label: string
  testId: string
  /** 兼容 lucide-react 图标与 lucide-safe 内联图标两种组件签名。 */
  icon: (props: { className?: string; 'aria-hidden'?: boolean }) => ReactNode
  onSelect: () => void
  disabled?: boolean
  tone?: 'danger'
}

export function CreatedAgentsRowMenu({ items }: { items: RowMenuItem[] }) {
  const t = useTranslations('agentChatManage')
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
      // 焦点还在菜单里时还给「管理」按钮，别让键盘焦点落到页面根部。
      const hadFocus = wrapRef.current?.contains(document.activeElement)
      setOpen(false)
      if (hadFocus) buttonRef.current?.focus()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // 焦点已 Tab 到页面别处时，方向键不该被这个菜单截走。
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

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <MasterButton
        ref={buttonRef}
        type="button"
        data-testid="unified-row-more"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="px-2"
      >
        {t('manage')}
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </MasterButton>
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label={t('manageAria')}
        data-testid="unified-row-more-menu"
        hidden={!open}
        className="absolute right-0 top-full z-50 mt-1 w-[168px] rounded-xl border border-line-container bg-master-surface p-1 shadow-elevation-xl"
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
                  // 先还焦点再执行动作：后续抽屉/确认框关闭时焦点能回到「管理」按钮。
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
