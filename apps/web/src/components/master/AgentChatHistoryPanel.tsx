// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { Loader2 } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'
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
  return (
    <div
      data-testid="agent-chat-history-panel"
      className="max-h-72 shrink-0 overflow-y-auto border-b border-line-divider bg-master-canvas px-3 py-2"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-size-caption font-medium text-master-ink-muted">
          历史对话{sessionsTotal ? `（${sessionsTotal}）` : ''}
        </p>
        {(sessionsLoading || historyLoading) && (
          <Loader2 className="h-3 w-3 animate-spin text-master-ink-faint" aria-hidden />
        )}
      </div>
      {sessionsFailed && !sessionsLoading ? (
        <MasterInlineNotice
          tone="error"
          action={
            <MasterButton size="badge" type="button" onClick={onReload}>
              重新读取
            </MasterButton>
          }
        >
          历史对话没读出来
        </MasterInlineNotice>
      ) : null}
      {sessions.length === 0 && !sessionsLoading && !sessionsFailed ? (
        <p className="px-1 py-2 text-size-caption text-master-ink-faint">
          还没有历史对话，发第一句就会自动存下来。
        </p>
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
            placeholder="搜索对话标题或内容"
            aria-label="搜索历史对话"
            clearAriaLabel="清空搜索"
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
              <TapTarget
                type="button"
                disabled={sessionsLoading || sending}
                onClick={onLoadMore}
                className="rounded-md px-2 py-0.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft disabled:opacity-60"
              >
                {sessionsLoading ? '正在读取更早的对话…' : '加载更早的对话'}
              </TapTarget>
              <p className="text-size-badge text-master-ink-faint">
                已加载 {sessions.length} / 共 {sessionsTotal} 条
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
