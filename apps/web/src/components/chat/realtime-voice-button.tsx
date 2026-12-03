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
import { AudioLines } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { RealtimeVoiceDialog } from './realtime-voice-dialog'

import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { ICON_BUTTON_ACTION_BASE_CLASS } from '@ihui/design-tokens'

interface RealtimeVoiceButtonProps {
  disabled?: boolean
  className?: string
}

export function RealtimeVoiceButton({ disabled, className }: RealtimeVoiceButtonProps) {
  const t = useTranslations('chat')
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <Tooltip content={t('voiceRealtime')} side="top">
        <button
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
      {open && <RealtimeVoiceDialog open onClose={() => setOpen(false)} />}
    </>
  )
}

export default RealtimeVoiceButton
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
