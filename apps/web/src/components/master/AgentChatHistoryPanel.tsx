// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'

import { Button, Loading } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterSessionList } from './master-session-list'
import type { MasterSessionSummary } from './master-chat-panel-types'

/**
 * 子智能体单聊抽屉里的「历史对话」面板（2026-12-19 拆分自 MasterAgentChatDrawer）：
 * 复用总管同一套会话列表能力（搜索 / 改名 / 两段式删除 / 继续加载更早）；
 * 服务端仍按 `agent-<定义ID>-` 前缀隔离，标题以 session_title 行承载。
 */
export function AgentChatHistoryPanel({
  sessions,
  visibleSessions,
  sessionsTotal,
  sessionId,
  sending,
  sessionsLoading,
  historyLoading,
  sessionsFailed,
  sessionFilter,
  onSessionFilterChange,
  renamingId,
  renamingText,
  renameBusy,
  pendingDeleteId,
  onRenamingTextChange,
  onStartRename,
  onCancelRename,
  onRename,
  onPendingDelete,
  onDelete,
  onSwitch,
  onReload,
  onLoadMore,
}: {
  sessions: MasterSessionSummary[]
  visibleSessions: MasterSessionSummary[]
  sessionsTotal: number
  sessionId?: string
  sending: boolean
  sessionsLoading: boolean
  historyLoading: boolean
  sessionsFailed: boolean
  sessionFilter: string
  onSessionFilterChange: (value: string) => void
  renamingId: string | null
  renamingText: string
  renameBusy: boolean
  pendingDeleteId: string | null
  onRenamingTextChange: (value: string) => void
  onStartRename: (item: MasterSessionSummary) => void
  onCancelRename: () => void
  onRename: (sid: string, title: string) => void
  onPendingDelete: (sid: string) => void
  onDelete: (sid: string) => void
  onSwitch: (sid: string) => void
  onReload: () => void
  onLoadMore: () => void
}) {
  const t = useTranslations('masterChat')
  return (
    <div
      data-testid="agent-chat-history-panel"
      className="max-h-72 shrink-0 overflow-y-auto bg-master-canvas px-3 py-2"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-size-caption font-medium text-master-ink-muted">
          {sessionsTotal ? t('historyTitleCount', { count: sessionsTotal }) : t('historyTitle')}
        </p>
        {(sessionsLoading || historyLoading) && (
          <Loading iconOnly size="md" className="h-3 w-3 text-master-ink-faint" />
        )}
      </div>
      {sessionsFailed && !sessionsLoading ? (
        <MasterInlineNotice
          tone="error"
          action={
            <MasterButton size="badge" type="button" onClick={onReload}>
              {t('sessionRetry')}
            </MasterButton>
          }
        >
          {t('historyFailed')}
        </MasterInlineNotice>
      ) : null}
      {sessions.length === 0 && !sessionsLoading && !sessionsFailed ? (
        <p className="px-1 py-2 text-size-caption text-master-ink-faint">{t('historyEmpty')}</p>
      ) : sessions.length === 0 ? null : (
        <>
          <SearchInput
            value={sessionFilter}
            onChange={(event) => onSessionFilterChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && sessionFilter) {
                event.stopPropagation()
                onSessionFilterChange('')
              }
            }}
            placeholder={t('sessionSearchPlaceholder')}
            aria-label={t('sessionSearchAria')}
            clearAriaLabel={t('sessionClearSearch')}
            wrapperClassName="mb-1.5 w-full"
          />
          <MasterSessionList
            sessions={visibleSessions}
            sessionId={sessionId}
            renamingId={renamingId}
            renamingText={renamingText}
            renameBusy={renameBusy}
            pendingDeleteId={pendingDeleteId}
            onRenamingTextChange={onRenamingTextChange}
            onStartRename={onStartRename}
            onCancelRename={onCancelRename}
            onRename={onRename}
            onPendingDelete={onPendingDelete}
            onDelete={onDelete}
            onSwitch={(sid) => {
              if (sending) return
              onSwitch(sid)
            }}
          />
          {sessions.length < sessionsTotal ? (
            <div className="mt-1 rounded-md bg-master-surface px-2 py-1.5 text-center">
              <Button variant="ghost" size="auto" padX="2" padY="0.5"
                type="button"
                disabled={sessionsLoading || sending}
                onClick={onLoadMore}
                className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal rounded-md .5 text-size-caption text-master-ink-muted transition hover:bg-master-soft disabled:opacity-60"
              >
                {sessionsLoading ? t('sessionLoadingMore') : t('sessionLoadMore')}
              </Button>
              <p className="text-size-badge text-master-ink-faint">
                {t('sessionLoadedCount', { loaded: sessions.length, total: sessionsTotal })}
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
