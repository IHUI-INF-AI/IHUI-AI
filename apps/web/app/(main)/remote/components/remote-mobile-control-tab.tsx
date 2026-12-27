// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Hand, MousePointer2, MousePointerClick } from 'lucide-react'

import { TOUCH_MODE_OPTIONS, type TouchMode } from '../remote-shared'
import type { MobileTabProps } from './remote-mobile-types'
import { KeyTile, SectionTitle, StackTile } from './remote-mobile-ui'

const MODE_ICONS: Record<TouchMode, React.ReactNode> = {
  direct: <Hand />,
  trackpad: <MousePointer2 />,
  vpointer: <MousePointerClick />,
}

const MODE_HINT_KEYS: Record<
  TouchMode,
  'touchHintDirect' | 'touchHintTrackpad' | 'touchHintVpointer'
> = {
  direct: 'touchHintDirect',
  trackpad: 'touchHintTrackpad',
  vpointer: 'touchHintVpointer',
}

/** 操作页：三种鼠标模式 + 六个最常用按键，点完即回到画面。 */
export function ControlTab({
  phase,
  touchMode,
  onTouchModeChange,
  onSendCombo,
  onSendKey,
  onPanelOpenChange,
  flashHint,
}: MobileTabProps) {
  const t = useTranslations('remoteUi')
  const streaming = phase === 'streaming'

  const pickMode = (mode: TouchMode, label: string) => {
    onTouchModeChange(mode)
    flashHint(label)
    onPanelOpenChange(false)
  }

  const quickKeys: Array<{ label: string; run: () => void; close: boolean }> = [
    { label: t('showDesktop'), run: () => onSendCombo('KeyD'), close: true },
    { label: t('switchWindow'), run: () => onSendCombo('Tab'), close: true },
    { label: 'Esc', run: () => onSendKey('Escape'), close: false },
    { label: t('keyEnter'), run: () => onSendKey('Enter'), close: false },
    { label: t('keyBackspace'), run: () => onSendKey('Backspace'), close: false },
    { label: 'Tab', run: () => onSendKey('Tab'), close: false },
  ]

  return (
    <div className="flex flex-col gap-3">
      <div>
        <SectionTitle>{t('mouseOperation')}</SectionTitle>
        <div className="grid grid-cols-3 gap-1.5">
          {TOUCH_MODE_OPTIONS.map((opt) => (
            <StackTile
              key={opt.value}
              icon={MODE_ICONS[opt.value]}
              label={t(opt.labelKey)}
              active={touchMode === opt.value}
              tall
              onClick={() => pickMode(opt.value, t(opt.labelKey))}
            />
          ))}
        </div>
        <p className="mt-1.5 px-0.5 text-size-badge leading-relaxed text-white/40">
          {t(MODE_HINT_KEYS[touchMode])}
        </p>
      </div>

      <div>
        <SectionTitle>{t('quickActions')}</SectionTitle>
        <div className="grid grid-cols-3 gap-1.5">
          {quickKeys.map((key) => (
            <KeyTile
              key={key.label}
              label={key.label}
              disabled={!streaming}
              onClick={() => {
                key.run()
                flashHint(key.label)
                if (key.close) onPanelOpenChange(false)
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
