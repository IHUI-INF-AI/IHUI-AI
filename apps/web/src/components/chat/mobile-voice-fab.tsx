// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * MobileVoiceFab —— 移动端实时语音对话的常驻入口(2026-12-03)。
 *
 * 为什么单独做一个 FAB,而不是复用桌面工具栏里的 RealtimeVoiceButton:
 *   1. 桌面版输入框整片挂在 `.ai-panel-root`,该类带 `hidden min-[640px]:block`
 *      —— 手机宽度(<640px)下整个面板 display:none,里面的按钮再正确也看不见;
 *   2. 手机 `/chat` 可见的是工作区那套输入框,与桌面面板是两棵树,
 *      把入口挂在任何一侧的工具栏里都会在另一侧漏掉;
 *   3. 语音对话是时间敏感动作,常驻悬浮位比塞进工具栏更容易一键直达。
 *
 * 与桌面入口共享同一个 <RealtimeVoiceDialog>,不复制协议与状态机。
 *
 * 2026-12-04:入口本身也做成"有厚度"的一枚——底下一层同色柔光,按钮本体带
 * 一圈内描边,按下去有回弹;不引新图标、不引 emoji。
 */

import * as React from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { AudioLines } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 移动端语音入口可见范围（单一判据）：
 * - `/chat` 深链会话页保持常驻；
 * - 首页打开 AI 面板后就是会话输入区（裸 `/chat` 已回到 `/`），也必须给出语音入口；
 * - 其他内容页不挂，避免悬浮球压住卡片操作。
 */
export function shouldShowMobileVoiceFab(pathname: string | null, panelOpen: boolean): boolean {
  if (pathname?.startsWith('/chat')) return true
  return panelOpen && (pathname === '/' || pathname === '/en')
}

// 2026-12-14 首屏瘦身：这个 FAB 被 GlobalShell 静态引入（每页都在），而它静态 import
// 实时语音对话框，等于把 311KB 语音栈挂到所有页面的首屏上；该 FAB 本身还是
// `min-[640px]:hidden`，桌面端连按钮都看不见却照样下载。改为点开才加载。
const RealtimeVoiceDialog = dynamic(
  () => import('./realtime-voice-dialog').then((m) => m.RealtimeVoiceDialog),
  { ssr: false },
)

export function MobileVoiceFab({ className }: { className?: string }) {
  const t = useTranslations('chat')
  const pathname = usePathname()
  const panelOpen = useAiPanelStore((s) => s.open)
  const [open, setOpen] = React.useState(false)
  const fabRef = React.useRef<HTMLButtonElement | null>(null)

  // 2026-12-04:只在会话页常驻。它是会话输入框的语音替代入口;挂全局时在通知、
  // 应用市场等内容页会压住卡片正文/操作按钮(390 宽实测遮住右侧一行),而这些页面的
  // 语音能力由底栏「AI」/面板输入区承接,不需要再悬浮一枚黑球。
  if (!shouldShowMobileVoiceFab(pathname, panelOpen)) return null

  return (
    <>
      <Button
        variant="bare"
        size="2xl"
        ref={fabRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('voiceRealtime')}
        data-testid="realtime-voice-entry-mobile"
        className={cn(
          // 2026-12-03 真机实测:bottom-24(96px)在已登录工作区正好压在 AI 面板的
          // 底部输入框里 —— 桌面浏览器视口下测不出来(那种页面底部没有输入框),
          // 手机真机上一眼就是「输入框右下角多了个黑圆」而不是语音入口。
          // 抬到 11rem(176px,高于输入框 160px 的顶边)+ z-50,保证浮在输入框之上。
          'group fixed bottom-[11rem] right-4 z-50 flex aspect-square items-center justify-center rounded-md',
          'min-[640px]:hidden',
          className,
        )}
      >
        {/* 底下那层柔光:不抢眼,但让黑圆"浮"起来,不是贴纸 */}
        <span
          aria-hidden
          className="absolute inset-0 rounded-md bg-cta/25 blur-md transition-opacity duration-200 group-active:opacity-60"
        />
        <span className="relative flex h-12 w-12 items-center justify-center rounded-md bg-cta text-cta-foreground shadow-elevation-lg ring-1 ring-line-divider transition-transform duration-200 group-active:scale-95">
          <AudioLines className="h-5 w-5" aria-hidden="true" />
        </span>
      </Button>
      {open && <RealtimeVoiceDialog open anchorRef={fabRef} onClose={() => setOpen(false)} />}
    </>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
