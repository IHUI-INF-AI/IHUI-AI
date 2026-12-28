// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Globe } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button } from '@ihui/ui-react'
import { getDefaultBrowserStatus, openDefaultBrowserSettings } from '@/lib/tauri-bridge'

/**
 * 「默认浏览器」设置行(2026-12-15 立)。
 *
 * 立因:这一项原先只存在于**托盘菜单顶部**,而且是 `build_tray()` 里硬插入的一条 ——
 * 不受 `tray_menu_items` 控制,用户既关不掉也搬不走。李总定档"设置里有的不必在托盘里"
 * 之后,托盘只剩偏好里勾选的项,这条系统集成能力就落到这里(托盘里的那份已移除)。
 *
 * 为什么不给"一键设为默认":Windows 10/11 起没有任何允许程序静默指定自己为默认浏览器的
 * 接口(系统刻意封掉了这种抢占)。可行路径只有一条 —— 先写 HKCU 注册 ProgID,再拉起
 * 系统「默认应用」页让用户点确认。所以按钮文案说的是"去系统设置",不承诺"点了就变默认"。
 *
 * 状态来源是宿主真值(`default_browser_status`),不是本地猜测;窗口重新获得焦点时重读一次
 * —— 用户去系统设置点完回来,这里要立刻显示"已是默认"。
 */
export function DesktopBrowserRow({ disabled }: { disabled: boolean }) {
  const t = useTranslations('settings')
  const [isDefault, setIsDefault] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const refresh = React.useCallback(() => {
    let cancelled = false
    void getDefaultBrowserStatus().then((status) => {
      if (!cancelled && status) setIsDefault(status.isDefault)
    })
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    const cancel = refresh()
    // 从系统设置切回来时同步一次(宿主状态可能已变)
    window.addEventListener('focus', refresh)
    return () => {
      cancel()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  const handleClick = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      const ok = await openDefaultBrowserSettings()
      if (!ok) {
        toast.error(t('desktopBrowserFailed'))
        return
      }
      toast.success(t('desktopBrowserOpened'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-body font-medium">
        <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="whitespace-nowrap">{t('desktopBrowserTitle')}</span>
      </div>
      <p className="line-clamp-2 text-size-caption text-muted-foreground">
        {t('desktopBrowserDesc')}
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled || busy || isDefault}
        onClick={() => {
          void handleClick()
        }}
        className="flex shrink-0 flex-nowrap items-center gap-1.5"
      >
        <Globe className="h-3.5 w-3.5 shrink-0" />
        <span className="whitespace-nowrap text-label">
          {isDefault ? t('desktopBrowserAlready') : t('desktopBrowserSet')}
        </span>
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
