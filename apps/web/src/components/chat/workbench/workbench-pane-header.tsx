// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 工作台主区顶栏(2026-10-28 片3):标题 + 上下文用量环。
 *
 * 上下文环直接挂内核件 ContextUsageRing(票60 步序四起窗格寻址 ⇒ 在本壳的
 * ChatPaneProvider 内读的是**本工作台 pane** 的 messages/usageByMessageId,
 * 不是根侧栏的);用量判据/压缩交互全部在那一件内核里,本件不另算第二份(§0.6)。
 * 模型与流式态取自 useChat()(同 Provider 寻址),本件只负责把它们递给环。
 */
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'

import { ContextUsageRing } from '@/components/ai/context-usage-ring'
import { useChat } from '@/hooks/use-chat'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

interface WorkbenchPaneHeaderProps {
  /** 当前会话标题(新任务态由壳传 t('newConversation')) */
  title: string
  /** 大屏模式当前态(布局由壳负责,顶栏只负责开关) */
  immersive?: boolean
  onToggleImmersive?: () => void
  /** 返回普通对话工作面(2026-12-24 页面体检 9.20：全屏工作台不能成了只进不出的孤岛) */
  onExit?: () => void
}

export function WorkbenchPaneHeader({
  title,
  immersive = false,
  onToggleImmersive,
  onExit,
}: WorkbenchPaneHeaderProps) {
  // 性能(2026-12-17 对标 Chrome):顶栏只需要模型与流式态,不再订阅 messages,
  // 否则流式每来一个 token 整个顶栏(含上下文环)都会跟着重渲染。
  const { currentModel, isStreaming } = useChat({ subscribeMessages: false })
  const t = useTranslations('chat')
  return (
    <header
      className="flex h-11 shrink-0 items-center justify-between gap-3 px-4"
      data-workbench-header=""
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {onExit && (
          <Tooltip content={t('workbenchBackToChat')}>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onExit}
              aria-label={t('workbenchBackToChat')}
              data-workbench-exit=""
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </Tooltip>
        )}
        <Tooltip content={title}>
          <span className="min-w-0 truncate text-body font-medium">{title}</span>
        </Tooltip>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ContextUsageRing model={currentModel ?? ''} isStreaming={isStreaming} />
        {onToggleImmersive && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onToggleImmersive}
            aria-pressed={immersive}
            aria-label={immersive ? t('workbenchImmersiveExit') : t('workbenchImmersiveEnter')}
            data-workbench-immersive-toggle={immersive ? 'on' : 'off'}
          >
            {immersive ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden />
            )}
          </Button>
        )}
      </div>
    </header>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠