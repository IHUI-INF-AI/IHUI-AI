// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 子智能体单聊抽屉（含「历史对话」面板）。
 * 2026-12-19 拆分：历史对话面板进 AgentChatHistoryPanel，本文件只留会话状态与抽屉骨架。
 */
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import { toast } from '@/components/common/Toaster'

import { AgentAvatar } from './agent-avatar'
import { AgentChatDrawerHeader } from './AgentChatDrawerHeader'
import type { AgentChatManageItem } from './agent-chat-manage-menu'
import { AgentChatHistoryPanel } from './AgentChatHistoryPanel'
import { useAgentChat } from './agent-chat-model'
import type { AgentChatTarget } from './agent-chat-types'
import { prefillMasterDispatch } from './prefill-master-dispatch'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { TapTarget } from '@ihui/ui-react'

export type { AgentChatTarget }

export function MasterAgentChatDrawer({
  agent,
  onClose,
  manageItems,
}: {
  agent: AgentChatTarget
  onClose: () => void
  /** 2026-12-18：列表那一侧传入的管理项（看履历/配置/停用启用/删除）；不传就不显示「管理」。 */
  manageItems?: AgentChatManageItem[]
}) {
  const t = useTranslations('masterChat')
  const displayName = agent.displayName?.trim() || agent.name?.trim() || t('subAgentDefaultName')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [sessionFilter, setSessionFilter] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renamingText, setRenamingText] = useState('')
  const [renameBusy, setRenameBusy] = useState(false)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const confirmTimer = useRef<number | undefined>(undefined)
  const {
    abortRef,
    deleteSession,
    historyLoading,
    loadMoreSessions,
    messages,
    reloadSessions,
    renameSession,
    sendMessage,
    sending,
    sessionId,
    sessions,
    sessionsFailed,
    sessionsLoading,
    sessionsTotal,
    startNewSession,
    switchSession,
  } = useAgentChat({ agent, displayName })
  const sessionKeyword = sessionFilter.trim().toLowerCase()
  const visibleSessions = sessionKeyword
    ? sessions.filter((item) =>
        `${item.title} ${item.last_message} ${item.search_text ?? ''}`
          .toLowerCase()
          .includes(sessionKeyword),
      )
    : sessions

  // 搜索时若还有更早的单聊会话没加载，自动一页页补齐，保证搜索覆盖全部历史。
  useEffect(() => {
    if (!historyOpen || !sessionKeyword) return
    if (sessions.length >= sessionsTotal || sessionsLoading) return
    void loadMoreSessions()
  }, [
    historyOpen,
    sessionKeyword,
    sessions.length,
    sessionsLoading,
    sessionsTotal,
    loadMoreSessions,
  ])

  // 单聊抽屉同样是盖住整页的模态：Esc 只退栈顶这一层，Tab 不跑到背后的清单上，关掉后焦点还给触发按钮。
  // 2026-12-18 收口到共享 useMasterOverlayTrap：Esc 在捕获阶段截断，关抽屉不再连带关掉底层 AI 面板。
  const panelRef = useRef<HTMLElement | null>(null)
  const stackId = `agent-chat:${useId()}`
  useMasterOverlayTrap(stackId, panelRef, () => {
    abortRef.current?.abort()
    onClose()
  })

  useEffect(
    () => () => {
      window.clearTimeout(confirmTimer.current)
    },
    [],
  )

  const clearDeleteConfirm = () => {
    window.clearTimeout(confirmTimer.current)
    setPendingDeleteId(null)
  }

  const requestDelete = (sid: string) => {
    window.clearTimeout(confirmTimer.current)
    setPendingDeleteId(sid)
    confirmTimer.current = window.setTimeout(() => {
      setPendingDeleteId((current) => (current === sid ? null : current))
    }, 3000)
  }

  const handleDelete = (sid: string) => {
    clearDeleteConfirm()
    void deleteSession(sid).then((ok) => {
      if (!ok) toast.error(t('subAgentDeleteFailedTitle'), { description: t('retryLaterDesc') })
    })
  }

  const submitRename = async (sid: string, title: string) => {
    const text = title.trim()
    if (!text || renameBusy) return
    setRenameBusy(true)
    try {
      const ok = await renameSession(sid, text)
      if (ok) {
        setRenamingId(null)
        setRenamingText('')
      } else {
        toast.error(t('subAgentRenameFailedTitle'), { description: t('retryLaterDesc') })
      }
    } finally {
      setRenameBusy(false)
    }
  }

  const empty = (
    <div className="mx-auto flex max-w-[420px] flex-col items-center px-4 py-10 text-center">
      <AgentAvatar name={displayName} size="lg" />
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{displayName}</h3>
      {agent.description && (
        <p className="mt-1.5 text-size-label leading-5 text-master-ink-subtle">
          {agent.description}
        </p>
      )}
      <p className="mt-4 rounded-md border border-line-divider bg-master-canvas px-3 py-2 text-size-caption leading-5 text-master-ink-muted">
        {t('subAgentSoloInfo')}
      </p>
    </div>
  )

  return (
    <div className="fixed inset-0 z-modal flex justify-end">
      <TapTarget asChild><button
        
        
        type="button"
        aria-label={t('closeChatAria')}
        className="absolute inset-0 rounded-none bg-black/35"
        onClick={() => {
          abortRef.current?.abort()
          onClose()
        }}
      /></TapTarget>
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('chatWithAgentAria', { name: displayName })}
        className="relative flex h-full w-full max-w-[560px] flex-col bg-master-surface shadow-elevation-xl"
      >
        <AgentChatDrawerHeader
          displayName={displayName}
          manageItems={manageItems}
          sending={sending}
          historyOpen={historyOpen}
          onHandoff={() => {
            abortRef.current?.abort()
            prefillMasterDispatch(displayName)
            onClose()
          }}
          onToggleHistory={() => setHistoryOpen((value) => !value)}
          onNewSession={() => {
            clearDeleteConfirm()
            startNewSession()
            setHistoryOpen(false)
          }}
          onClose={() => {
            abortRef.current?.abort()
            onClose()
          }}
        />

        {/* 历史对话（2026-12-18）：复用总管同一套会话列表能力（搜索 / 改名 / 两段式删除 /
            继续加载更早）；服务端仍按 `agent-<定义ID>-` 前缀隔离，标题以 session_title 行承载。 */}
        {historyOpen && (
          <AgentChatHistoryPanel
            sessions={sessions}
            visibleSessions={visibleSessions}
            sessionsTotal={sessionsTotal}
            sessionId={sessionId}
            sending={sending}
            sessionsLoading={sessionsLoading}
            historyLoading={historyLoading}
            sessionsFailed={sessionsFailed}
            sessionFilter={sessionFilter}
            onSessionFilterChange={setSessionFilter}
            renamingId={renamingId}
            renamingText={renamingText}
            renameBusy={renameBusy}
            pendingDeleteId={pendingDeleteId}
            onRenamingTextChange={setRenamingText}
            onStartRename={(item) => {
              setRenamingId(item.session_id)
              setRenamingText(item.title)
              setPendingDeleteId(null)
            }}
            onCancelRename={() => {
              setRenamingId(null)
              setRenamingText('')
            }}
            onRename={(sid, title) => void submitRename(sid, title)}
            onPendingDelete={requestDelete}
            onDelete={handleDelete}
            onSwitch={(sid) => {
              if (sending) return
              clearDeleteConfirm()
              switchSession(sid)
              setHistoryOpen(false)
            }}
            onReload={() => void reloadSessions()}
            onLoadMore={() => void loadMoreSessions()}
          />
        )}

        <div className="min-h-0 flex-1">
          <ChatStreamPanel
            messages={messages}
            isStreaming={sending}
            empty={empty}
            onSend={sendMessage}
            onStop={() => abortRef.current?.abort()}
            placeholder={t('askAgentPlaceholder', { name: displayName })}
            model="auto"
            onModelChange={() => undefined}
          />
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
