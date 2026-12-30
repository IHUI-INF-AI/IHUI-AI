// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { Ellipsis } from 'lucide-react'

import { Button } from '@ihui/ui-react'

interface MobileDockTriggerProps {
  onOpen: () => void
}

/**
 * 移动端远控菜单按钮（全屏远控日常态唯一常驻控件）。
 *
 * 设计取舍：旧版右侧 56px 竖向工具栏常驻遮住一条画面；现在默认只保留贴右缘居中的
 * 32px 小方按钮（三点菜单图标），所有操作（操作/画面/工具/连接/退出远控）统一收进
 * 点开后的控制中心，点画面即收起，日常看屏不再被按钮栏占位。
 */
export function MobileDockTrigger({ onOpen }: MobileDockTriggerProps) {
  const t = useTranslations('remoteUi')
  return (
    <Button
      variant="bare"
      size="icon"
      type="button"
      aria-label={t('controlCenter')}
      aria-expanded={false}
      data-testid="remote-mobile-menu-trigger"
      onClick={onOpen}
      className="pointer-events-auto absolute right-1.5 top-1/2 z-[82] flex -translate-y-1/2 items-center justify-center rounded-lg bg-[#0b0e14]/75 text-white/90 shadow-elevation-xl ring-1 ring-white/15 backdrop-blur-sm transition-[background-color,transform,color] duration-150 hover:bg-[#171b24]/90 hover:text-white active:scale-90"
    >
      <Ellipsis strokeWidth={2.5} />
    </Button>
  )
}
