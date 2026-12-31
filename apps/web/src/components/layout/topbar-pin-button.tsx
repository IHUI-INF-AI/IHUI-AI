// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { TOPBAR_BTN_BASE } from '@/lib/nav-styles'
import { Tooltip } from '@/components/feedback'
import { PinToggleIcon } from '@/components/common/pin-toggle-icon'
import { useDesktop } from '@/hooks/use-desktop'

/**
 * TopBarPinButton — 桌面端「窗口置顶」开关（2026-11-18 立）
 *
 * 立因：用户实报「桌面端默认就在电脑上置顶，切其他程序根本看不到」。壳层已改成
 * 「默认不置顶 + 启动按真实句柄清掉 WS_EX_TOPMOST」，但置顶本身是合理诉求
 * （AI 对话悬浮场景），所以给用户一枚**显式**开关，而不是把能力整个删掉：
 * - 真值只认宿主偏好 `desktopPrefs.alwaysOnTop`（壳层落盘 desktop-behavior.json），
 *   前端不自建一份"我以为是置顶"的状态 —— 那是第二份真相；
 * - 点击走 `updateDesktopPrefs` → `set_desktop_prefs`，宿主保存后**立即应用到窗口**
 *   并把归一后的 effective 值回传，重启后按该值恢复；
 * - 宿主不支持这套偏好（旧安装包）或偏好还没读到值时**不渲染**，
 *   不给一枚点了没有任何效果的按钮。
 *
 * 平台独占：web 端（桌面壳）专属；浏览器里 isDesktop=false ⇒ null。
 */
export function TopBarPinButton() {
  const {
    isDesktop,
    desktopPrefs,
    desktopPrefsLoading,
    desktopPrefsSupported,
    updateDesktopPrefs,
  } = useDesktop()
  // 词条在 ide.topBar 下(与 GlobalTopBar 同一命名空间:它用 useTranslations('ide'))
  const t = useTranslations('ide')
  const [pending, setPending] = React.useState(false)

  if (!isDesktop || desktopPrefsLoading || !desktopPrefsSupported) return null

  const pinned = desktopPrefs.alwaysOnTop
  const label = pinned ? t('topBar.unpin') : t('topBar.pin')

  const handleClick = async (): Promise<void> => {
    if (pending) return
    setPending(true)
    try {
      await updateDesktopPrefs({ alwaysOnTop: !pinned })
    } catch (e) {
      // 宿主不可达时 updateDesktopPrefs 自己返回 null（不改本地态）；
      // 这里只兜 IPC 层异常，不能让一次失败把按钮焊在 pending 上。
      console.warn('[topbar-pin] 置顶偏好写入失败:', e)
    } finally {
      setPending(false)
    }
  }

  return (
    <Tooltip content={label} side="bottom">
      <span className="inline-flex">
        <Button
          variant="tertiary"
          size="icon-lg"
          type="button"
          data-testid="topbar-pin-button"
          onClick={() => {
            void handleClick()
          }}
          aria-label={label}
          aria-pressed={pinned}
          disabled={pending}
          // 自写 popover 同族：显式 data-state，配合 globals.css 的关闭态焦点环抑制
          data-state={pinned ? 'on' : 'off'}
          className={cn(
            TOPBAR_BTN_BASE,
            // 底色必须盖掉 TOPBAR_BTN_BASE 的 bg-card（2026-11-30 用户实报"未置顶却显示激活态
            // 背景，正好反了"）。根因不是状态位，是**亮档配色**：亮档 bg-card = 纯白 #fff，
            // 压在本就是 #f5f5f5 的顶栏上就是一块比周围都亮的白片；而紧挨着的 Min/Max/Close
            // 三枚原生钮静止态是**近乎全透明**（window_chrome.rs Palette::light hit_invisible
            // = 0x01 黑）。于是四钮一排里唯独图钉带一块白底 ⇒ 未置顶（划掉图钉）被读成"选中"，
            // 已置顶（bg-accent #f2f2f2，几乎等于顶栏底色）反而像关掉的 —— 视觉正好反过来。
            // 另注：暗档 bg-shell-panel #1a1a1a 同理也是一块实底，一起改成透明。
            'bg-transparent',
            // 静止态跟原生三钮一致（透明）；hover/焦点取原生 Palette 的 hover 实值：
            // 亮档 #E0E0E0 ≈ foreground 8% 压 #f5f5f5，暗档 #3D3D3D ≈ foreground 8% 压 #242424。
            // 已置顶（锁存态）再深一档，hover 再深一档，保证"on"看得出、且比 hover 更沉。
            pinned
              ? 'bg-foreground/12 text-foreground hover:bg-foreground/16 focus-visible:bg-foreground/16'
              : 'hover:bg-foreground/8 focus-visible:bg-foreground/8',
            pending && 'opacity-60',
          )}
        >
          {/* 状态式图标（2026-11-21）：已置顶=实心图钉、未置顶=划掉图钉。
              旧写法 `pinned ? PinOff : Pin` 画的是"点击动作"，而这枚按钮带高亮 + aria-pressed，
              又与 Min/Max/Close 同簇 ⇒ 用户把"划掉的图钉"读成"未置顶"，与高亮态正好相反。 */}
          <PinToggleIcon pressed={pinned} />
        </Button>
      </span>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
