// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { History, Loader2, MessageSquarePlus, Sparkles, X } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'
import { AgentAvatar } from './agent-avatar'
import { AgentChatManageMenu, type AgentChatManageItem } from './agent-chat-manage-menu'
import { MasterButton } from './master-button'

/**
 * 子智能体单聊抽屉顶栏（2026-12-19 拆分自 MasterAgentChatDrawer）：
 * 头像 + 名字 + 管理菜单 + 交给总管 + 历史对话 / 新对话 / 关闭。
 */
export function AgentChatDrawerHeader({
  displayName,
  manageItems,
  sending,
  historyOpen,
  onHandoff,
  onToggleHistory,
  onNewSession,
  onClose,
}: {
  displayName: string
  manageItems?: AgentChatManageItem[]
  sending: boolean
  historyOpen: boolean
  onHandoff: () => void
  onToggleHistory: () => void
  onNewSession: () => void
  onClose: () => void
}) {
  const t = useTranslations('masterChat')
  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-line-divider px-4 py-3">
      <AgentAvatar name={displayName} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <p className="truncate text-size-body font-semibold text-master-ink">{displayName}</p>
          <AgentChatManageMenu items={manageItems ?? []} />
        </div>
        <p className="truncate text-size-caption text-master-ink-subtle">
          {t('drawerSubtitle')}
        </p>
      </div>
      {sending && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-master-ink-faint" />}
      {/* 交给总管（2026-12-16）：单聊里聊清楚了、该派活了，不用自己再开面板敲 @名字 ——
          预填「@名字 」到总管输入框，把「要它干什么」留给用户补完再发。 */}
      <MasterButton
        tone="line3"
        size="caption"
        className="h-8 shrink-0 gap-1 px-2"
        aria-label={t('handoffAria', { name: displayName })}
        onClick={onHandoff}
      >
        <Sparkles className="h-3.5 w-3.5 text-master-gold" aria-hidden />
        {t('handoff')}
      </MasterButton>
      <TapTarget
        type="button"
        onClick={onToggleHistory}
        aria-label={t('historyTitle')}
        aria-expanded={historyOpen}
        aria-pressed={historyOpen}
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition ${
          historyOpen
            ? 'bg-master-soft-2 text-master-ink'
            : 'text-master-ink-muted hover:bg-master-soft-2'
        }`}
      >
        <History className="h-4 w-4" />
      </TapTarget>
      <TapTarget
        type="button"
        onClick={onNewSession}
        aria-label={t('newChat')}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
      >
        <MessageSquarePlus className="h-4 w-4" />
      </TapTarget>
      <TapTarget
        type="button"
        onClick={onClose}
        aria-label={t('close')}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
      >
        <X className="h-4 w-4" />
      </TapTarget>
    </header>
  )
}