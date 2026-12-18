// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Switch } from '@ihui/ui-react'
import {
  DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS,
  DESKTOP_TRAY_MENU_LOCKED_KEY,
  type DesktopTrayMenuItemKey,
} from '@/lib/desktop-prefs-bridge'

/**
 * DesktopTrayMenuSection — 托盘右键菜单项开关组(2026-09-28 立)。
 *
 * 从 DesktopSettingsCard 拆出来是因为整张客户端设置卡加上偏好控件会越过 AGENTS.md §4 的
 * 「每页 < 250 行」上限;拆出去后本文件只管一件事:**哪几项出现在托盘菜单里**。
 *
 * 2026-12-15 李总定档:托盘默认菜单精简为只剩「退出」,其余项一律在这里勾选才出现。
 * 所以这一组从"可选微调"变成了托盘菜单的**唯一配置入口** —— 渲染面用
 * `DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS`(十项,排除操作员专属的 relay_switch:
 * 普通用户勾了它,点下去只会得到"号池未就绪")。
 *
 * 「退出」一项恒开且不可关(宿主契约:`trayMenuItems` 必须含 `quit`,否则托盘里只剩没有出口的
 * 菜单),所以它渲染为 checked + disabled,并给一行原因 —— 不是把它从数组里删掉。
 */
const MENU_LABEL_KEYS: Record<DesktopTrayMenuItemKey, string> = {
  master: 'desktopMenuMaster',
  new_chat: 'desktopMenuNewChat',
  show: 'desktopMenuShow',
  hide: 'desktopMenuHide',
  theme: 'desktopMenuTheme',
  settings: 'desktopMenuSettings',
  update: 'desktopMenuUpdate',
  always_on_top: 'desktopMenuAlwaysOnTop',
  device_executor: 'desktopMenuDeviceExecutor',
  quit: 'desktopMenuQuit',
  relay_switch: 'desktopMenuRelaySwitch',
}

export interface DesktopTrayMenuSectionProps {
  /** 宿主回传的有效集合(顺序按本地封闭集渲染,未知项不参与呈现) */
  items: readonly DesktopTrayMenuItemKey[]
  disabled: boolean
  onToggle: (key: DesktopTrayMenuItemKey, next: boolean) => void
}

export function DesktopTrayMenuSection({ items, disabled, onToggle }: DesktopTrayMenuSectionProps) {
  const t = useTranslations('settings')

  return (
    <div className="space-y-2">
      <p className="text-body font-medium">{t('desktopMenuTitle')}</p>
      <p className="line-clamp-2 text-size-caption text-muted-foreground">{t('desktopMenuDesc')}</p>
      <div className="grid grid-cols-1 gap-1.5">
        {DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS.map((key) => {
          const locked = key === DESKTOP_TRAY_MENU_LOCKED_KEY
          const checked = locked || items.includes(key)
          return (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-2.5 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-label">{t(MENU_LABEL_KEYS[key])}</p>
                {locked ? (
                  <p className="truncate text-size-caption text-muted-foreground">
                    {t('desktopMenuQuitLocked')}
                  </p>
                ) : null}
              </div>
              <Switch
                checked={checked}
                onCheckedChange={(next) => onToggle(key, next)}
                disabled={disabled || locked}
                aria-label={t(MENU_LABEL_KEYS[key])}
                className="shrink-0"
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
