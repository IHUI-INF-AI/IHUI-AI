// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * RealtimeVoiceButton — 实时语音对话的一击入口(2026-12-03)。
 *
 * 为什么不再走「+ → 更多工具 → 语音输入 → 实时语音」:
 *   1. 那条路要 4 击,而实时对话是时间敏感动作,不该住在抽屉第三层;
 *   2. VoiceToolbar 只在抽屉展开时挂载,抽屉一收 <RealtimeVoiceDialog> 连同 WS 一起被卸载
 *      ——说到一半鼠标移开就断线。浮层状态必须住在常驻工具栏上,与抽屉开合解耦。
 *
 * 与 VoiceToolbar(语音输入 / 朗读 / 免提)的分工:
 *   · 这里 = 全双工实时语音对话(边说边听、可打断、字幕跟着走)
 *   · 那里 = 传统录音转文字,把话写进输入框
 */

import * as React from 'react'
import dynamic from 'next/dynamic'
import { AudioLines } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { ICON_BUTTON_ACTION_BASE_CLASS } from '@ihui/design-tokens'

// 2026-12-14 首屏瘦身：此前静态 import 传播到全局壳，把实时语音那套（对话框 +
// 语音状态机 + WS 客户端）打成 311KB 的 chunk，首屏无条件下载——用户不点这个按钮
// 就白付 311KB 与对应解析/编译时间。改成按需加载：按钮在，代码等到点开才来。
// ssr:false 因为对话框只在交互后出现，服务端渲染它毫无意义还会拖 HTML。
const RealtimeVoiceDialog = dynamic(
  () => import('./realtime-voice-dialog').then((m) => m.RealtimeVoiceDialog),
  { ssr: false },
)

interface RealtimeVoiceButtonProps {
  disabled?: boolean
  className?: string
  /** 当前输入区窗格;语音胶囊读取草稿时按它门控,避免多窗格串稿 */
  paneId?: string | null
}

export function RealtimeVoiceButton({ disabled, className, paneId }: RealtimeVoiceButtonProps) {
  const t = useTranslations('chat')
  const [open, setOpen] = React.useState(false)
  const entryRef = React.useRef<HTMLButtonElement | null>(null)

  return (
    <>
      <Tooltip content={t('voiceRealtime')} side="top">
        <button
          ref={entryRef}
          type="button"
          onClick={() => setOpen(true)}
          disabled={disabled}
          aria-label={t('voiceRealtime')}
          data-testid="realtime-voice-entry"
          className={cn(
            ICON_BUTTON_ACTION_BASE_CLASS,
            'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            'disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
        >
          <AudioLines className="h-4 w-4" />
        </button>
      </Tooltip>
      {open && (
        <RealtimeVoiceDialog
          open
          anchorRef={entryRef}
          paneId={paneId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
