// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useState } from 'react'
import { ChevronRight, ShieldAlert, Terminal } from 'lucide-react'

import { MacFirstRunGuide } from './MacFirstRunGuide'
import { WindowsFirstRunGuide } from './WindowsFirstRunGuide'

/** 是否 macOS 访客：客户端挂载后判定，SSR 首帧保持 Windows 默认以兼容既有测试与页面结构。 */
function useIsMac(): boolean {
  const [isMac, setIsMac] = useState(false)
  useEffect(() => {
    const platform = typeof navigator === 'undefined' ? '' : navigator.platform || ''
    const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent || ''
    setIsMac(/Mac/i.test(platform) || /Mac OS X/i.test(ua))
  }, [])
  return isMac
}

/** 下载资源列表上方的首次运行预告条：按访问者系统显示对应端文案与锚点。 */
export function DesktopFirstRunNotice({ t }: { t: (key: string) => string }) {
  const isMac = useIsMac()
  const NoticeIcon = isMac ? Terminal : ShieldAlert
  return (
    <a
      href={isMac ? '#macos-first-run' : '#windows-first-run'}
      className="mb-3 flex items-center gap-3 rounded-lg border border-line-container bg-card px-3.5 py-3 transition-colors hover:bg-muted/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
        <NoticeIcon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-label leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">
          {t(isMac ? 'downloadMacNoticeLead' : 'downloadWinNoticeLead')}
        </span>
        {t(isMac ? 'downloadMacNotice' : 'downloadWinNotice')}
      </span>
      <span className="hidden shrink-0 items-center gap-0.5 text-label font-medium text-foreground tablet:inline-flex">
        {t(isMac ? 'downloadMacNoticeCta' : 'downloadWinNoticeCta')}
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </a>
  )
}

/** 桌面端首次运行引导：按访问者系统只展示对应端的一份说明。 */
export function DesktopFirstRunGuides({ t }: { t: (key: string) => string }) {
  const isMac = useIsMac()
  return isMac ? <MacFirstRunGuide t={t} /> : <WindowsFirstRunGuide t={t} />
}
