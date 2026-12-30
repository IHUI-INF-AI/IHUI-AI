// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

import { MasterSessionList } from './master-session-list'
import type { MasterSessionSummary } from './master-chat-panel-types'

/**
 * 总管会话历史下拉浮层（2026-12-19 拆分自 master-session-bar）：
 * 加载 / 读失败重试 / 空态 / 搜索 / 会话列表 / 加载更早。
 */
export function MasterSessionHistoryDropdown({
  isPending,
  isError,
  onRetry,
  allSessions,
  visibleSessions,
  totalSessions,
  sessionId,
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
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  isPending: boolean
  isError: boolean
  onRetry: () => void
  allSessions: MasterSessionSummary[]
  visibleSessions: MasterSessionSummary[]
  totalSessions: number
  sessionId?: string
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
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
}) {
  const t = useTranslations('masterChat')
  const rootRef = useRef<HTMLDivElement>(null)
  const autoFocusedRef = useRef(false)
  // 会话读回来后把焦点交给搜索框：打开历史对话就能直接输入标题/关键词筛选。
  useEffect(() => {
    if (autoFocusedRef.current) return
    const input = rootRef.current?.querySelector<HTMLInputElement>('input')
    if (!input) return
    autoFocusedRef.current = true
    input.focus()
  })

  if (isPending) {
    return (
      <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
        {t('sessionLoading')}
      </p>
    )
  }
  if (isError) {
    return (
      <div className="px-3 py-5 text-center">
        <p className="font-[weight:inherit] text-label text-master-ink-muted">
          {t('sessionListFailed')}
        </p>
        <Button size="auto"
          variant="bare"
          type="button"
          onClick={onRetry}
          className="mt-1.5 rounded-md border border-line-container px-2.5 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
        >
          {t('sessionRetry')}
        </Button>
      </div>
    )
  }
  if (allSessions.length === 0) {
    return (
      <p className="font-[weight:inherit] px-3 py-6 text-center text-label leading-5 text-master-ink-muted">
        {t('sessionEmpty')}
      </p>
    )
  }
  return (
    <div ref={rootRef}>
      <SearchInput
        value={sessionFilter}
        onChange={(event) => onSessionFilterChange(event.target.value)}
        placeholder={t('sessionSearchPlaceholder')}
        aria-label={t('sessionSearchAria')}
        clearAriaLabel={t('sessionClearSearch')}
        variant="bare"
        wrapperClassName="sticky top-0 z-10 mb-1 bg-master-surface pb-1"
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
        onSwitch={onSwitch}
      />
      {hasNextPage ? (
        <div className="mt-1 rounded-md bg-master-canvas px-2 py-1.5 text-center">
          <Button size="auto"
            variant="bare"
            type="button"
            disabled={isFetchingNextPage}
            onClick={onLoadMore}
            className="rounded-md px-2 py-0.5 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink disabled:opacity-60"
          >
            {isFetchingNextPage ? t('sessionLoadingMore') : t('sessionLoadMore')}
          </Button>
          <p className="font-[weight:inherit] mt-0.5 text-size-caption text-master-ink-faint">
            {t('sessionLoadedCount', { loaded: allSessions.length, total: totalSessions })}
          </p>
        </div>
      ) : null}
    </div>
  )
}