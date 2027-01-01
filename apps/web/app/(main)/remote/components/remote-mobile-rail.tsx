// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { Ellipsis, Keyboard } from 'lucide-react'

import { Button } from '@ihui/ui-react'

const MOBILE_TRIGGER_BASE =
  'pointer-events-auto absolute z-[82] flex items-center justify-center rounded-lg shadow-elevation-xl ring-1 ring-line-inverse transition-[background-color,color,transform] duration-150 active:scale-90 '
const MOBILE_TRIGGER_IDLE = 'bg-[#0b0e14] text-white/90 hover:bg-[#171b24] hover:text-white'
const MOBILE_TRIGGER_ACTIVE = 'bg-white text-black ring-line-inverse hover:bg-white/90'

interface MobileDockTriggerProps {
  onOpen: () => void
}

/**
 * 移动端远控菜单按钮（全屏远控日常态的小方控件之一）。
 *
 * 设计取舍：旧版右侧 56px 竖向工具栏常驻遮住画面；现在默认只保留贴右上角的
 * 32px 小方按钮（三点菜单图标），避开画面中央与右侧中段；所有操作（操作/画面/工具/
 * 连接/退出远控）统一收进点开后的控制中心，点画面即收起。
 */
export function MobileDockTrigger({ onOpen }: MobileDockTriggerProps) {
  const t = useTranslations('remoteUi')
  return (
    <Button
      variant="tertiary"
      size="icon"
      type="button"
      aria-label={t('controlCenter')}
      aria-expanded={false}
      data-testid="remote-mobile-menu-trigger"
      onClick={onOpen}
      className={`${MOBILE_TRIGGER_BASE}right-3 top-3 ${MOBILE_TRIGGER_IDLE}`}
    >
      <Ellipsis strokeWidth={2.5} />
    </Button>
  )
}

/**
 * 移动端远控键盘快捷按钮：单独放在右侧中部，点一下直接开/关底部输入坞，
 * 不用先展开控制中心再进「工具」页，方便随时打字。
 */
export function MobileKeyboardTrigger({
  active,
  onToggle,
}: {
  active: boolean
  onToggle: () => void
}) {
  const t = useTranslations('remoteUi')
  return (
    <Button
      variant="tertiary"
      size="icon"
      type="button"
      aria-label={active ? t('closeKeyboard') : t('keyboard')}
      aria-pressed={active}
      data-testid="remote-mobile-keyboard-trigger"
      onClick={onToggle}
      className={`${MOBILE_TRIGGER_BASE}right-3 top-1/2 -translate-y-1/2 ${
        active ? MOBILE_TRIGGER_ACTIVE : MOBILE_TRIGGER_IDLE
      }`}
    >
      <Keyboard />
    </Button>
  )
}
