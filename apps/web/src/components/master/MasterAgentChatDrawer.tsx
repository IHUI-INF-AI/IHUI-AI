// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { History, Loader2, MessageSquarePlus, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import { toast } from '@/components/common/Toaster'

import { AgentAvatar } from './agent-avatar'
import { AgentChatManageMenu, type AgentChatManageItem } from './agent-chat-manage-menu'
import { useAgentChat } from './agent-chat-model'
import type { AgentChatTarget } from './agent-chat-types'
import { MasterButton } from './master-button'
import { SearchInput, TapTarget } from '@ihui/ui-react'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterSessionList } from './master-session-list'
import { prefillMasterDispatch } from './prefill-master-dispatch'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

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
  const t = useTranslations('agentChatDrawer')
  const displayName = agent.displayName?.trim() || agent.name?.trim() || t('defaultAgentName')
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
      if (!ok) toast.error(t('deleteFailed'), { description: t('retryLater') })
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
        toast.error(t('renameFailed'), { description: t('retryLater') })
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
      <p className="mt-4 rounded-md border border-stroke-subtle bg-master-canvas px-3 py-2 text-size-caption leading-5 text-master-ink-muted">
        {t('emptyTip')}
      </p>
    </div>
  )

  return (
    <div className="fixed inset-0 z-modal flex justify-end">
      <button
        type="button"
        aria-label={t('closeAria')}
        className="absolute inset-0 bg-black/35"
        onClick={() => {
          abortRef.current?.abort()
          onClose()
        }}
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('chatAria', { name: displayName })}
        className="relative flex h-full w-full max-w-[560px] flex-col border-l border-stroke-subtle bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-stroke-subtle px-4 py-3">
          <AgentAvatar name={displayName} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="truncate text-size-body font-semibold text-master-ink">{displayName}</p>
              <AgentChatManageMenu items={manageItems ?? []} />
            </div>
            <p className="truncate text-size-caption text-master-ink-subtle">
              {t('badge')}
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
            onClick={() => {
              abortRef.current?.abort()
              prefillMasterDispatch(displayName)
              onClose()
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-master-gold" aria-hidden />
            {t('handoff')}
          </MasterButton>
          <TapTarget
            type="button"
            onClick={() => setHistoryOpen((value) => !value)}
            aria-label={t('historyAria')}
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
            onClick={() => {
              clearDeleteConfirm()
              startNewSession()
              setHistoryOpen(false)
            }}
            aria-label={t('newChatAria')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </TapTarget>
          <TapTarget
            type="button"
            onClick={() => {
              abortRef.current?.abort()
              onClose()
            }}
            aria-label={t('closeX')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <X className="h-4 w-4" />
          </TapTarget>
        </header>

        {/* 历史对话（2026-12-18）：复用总管同一套会话列表能力（搜索 / 改名 / 两段式删除 /
            继续加载更早）；服务端仍按 `agent-<定义ID>-` 前缀隔离，标题以 session_title 行承载。 */}
        {historyOpen && (
          <div
            data-testid="agent-chat-history-panel"
            className="max-h-72 shrink-0 overflow-y-auto border-b border-stroke-subtle bg-master-canvas px-3 py-2"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-size-caption font-medium text-master-ink-muted">
                {sessionsTotal
                  ? t('historyWithCount', { count: sessionsTotal })
                  : t('historyAria')}
              </p>
              {(sessionsLoading || historyLoading) && (
                <Loader2 className="h-3 w-3 animate-spin text-master-ink-faint" aria-hidden />
              )}
            </div>
            {sessionsFailed && !sessionsLoading ? (
              <MasterInlineNotice
                tone="error"
                action={
                  <MasterButton size="badge" type="button" onClick={() => void reloadSessions()}>
                    {t('reload')}
                  </MasterButton>
                }
              >
                {t('historyFailed')}
              </MasterInlineNotice>
            ) : null}
            {sessions.length === 0 && !sessionsLoading && !sessionsFailed ? (
              <p className="px-1 py-2 text-size-caption text-master-ink-faint">
                {t('historyEmpty')}
              </p>
            ) : sessions.length === 0 ? null : (
              <>
                <SearchInput
                  value={sessionFilter}
                  onChange={(event) => setSessionFilter(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && sessionFilter) {
                      event.stopPropagation()
                      setSessionFilter('')
                    }
                  }}
                  placeholder={t('searchPlaceholder')}
                  aria-label={t('searchAria')}
                  clearAriaLabel={t('clearSearch')}
                  wrapperClassName="mb-1.5 w-full"
                />
                <MasterSessionList
                  sessions={visibleSessions}
                  sessionId={sessionId}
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
                />
                {sessions.length < sessionsTotal ? (
                  <div className="mt-1 rounded-md bg-master-surface px-2 py-1.5 text-center">
                    <TapTarget
                      type="button"
                      disabled={sessionsLoading || sending}
                      onClick={() => void loadMoreSessions()}
                      className="rounded-md px-2 py-0.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft disabled:opacity-60"
                    >
                      {sessionsLoading ? t('loadingMore') : t('loadMore')}
                    </TapTarget>
                    <p className="text-size-badge text-master-ink-faint">
                      {t('loadedCount', { loaded: sessions.length, total: sessionsTotal })}
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1">
          <ChatStreamPanel
            messages={messages}
            isStreaming={sending}
            empty={empty}
            onSend={sendMessage}
            onStop={() => abortRef.current?.abort()}
            placeholder={t('inputPlaceholder', { name: displayName })}
            model="auto"
            onModelChange={() => undefined}
          />
        </div>
      </section>
    </div>
  )
}
