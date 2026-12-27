// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 历史对话下拉里的「行」（2026-12-10 O76 第三十七刀），从 master-session-bar 抽出。
 *
 * 一行有三种形态：正常（点开/改名/两段式删除）、行内改名输入、以及"没有匹配"的提示。
 * 抽出来只为一件事：让会话工具条保持"一条横栏"的体量，而不是把列表渲染也塞进去。
 */
import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Check, Pencil, Trash2, X } from 'lucide-react'

import { MASTER_FOCUS_RING } from './master-form-fields'
import { formatSessionTime, type MasterSessionSummary } from './master-chat-panel-types'
import { TapTarget, Input, Button } from '@ihui/ui-react'

function SessionRenameEditor({
  sessionId,
  value,
  busy,
  onChange,
  onCancel,
  onSave,
}: {
  sessionId: string
  value: string
  busy: boolean
  onChange: (text: string) => void
  onCancel: () => void
  onSave: (sid: string, title: string) => void
}) {
  const t = useTranslations('masterChat')
  const inputRef = useRef<HTMLInputElement>(null)
  // 进入改名态时自动聚焦并全选旧名（不用 autoFocus 属性，避免整页渲染时抢焦点）。
  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])
  return (
    <div className="flex items-center gap-1 rounded-md bg-master-soft px-2 py-1.5">
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) onSave(sessionId, value)
          if (event.key === 'Escape') {
            // 先只退出改名，别让 Esc 继续冒泡把整个历史下拉也关了。
            event.stopPropagation()
            onCancel()
          }
        }}
        maxLength={60}
        aria-label={t('sessionRenameAria')}
        className={`font-[weight:inherit] w-full rounded-md border border-line-container bg-master-surface px-1.5 py-0.5 text-label text-master-ink ${MASTER_FOCUS_RING} h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
      />
      <Button
        variant="bare"
        size="icon-3xs"
        type="button"
        disabled={busy}
        onClick={() => onSave(sessionId, value)}
        aria-label={t('sessionSaveNameAria')}
        className="shrink-0 text-master-green transition-colors hover:bg-master-green-soft disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" aria-hidden />
      </Button>
      <Button
        variant="bare"
        size="icon-3xs"
        type="button"
        onClick={onCancel}
        aria-label={t('sessionCancelRenameAria')}
        className="shrink-0 text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </div>
  )
}

interface MasterSessionListProps {
  sessions: MasterSessionSummary[]
  sessionId?: string
  renamingId: string | null
  renamingText: string
  renameBusy: boolean
  pendingDeleteId: string | null
  onRenamingTextChange: (text: string) => void
  onStartRename: (item: MasterSessionSummary) => void
  onCancelRename: () => void
  onRename: (sid: string, title: string) => void
  onPendingDelete: (sid: string) => void
  onDelete: (sid: string) => void
  onSwitch: (sid: string) => void
}

export function MasterSessionList({
  sessions,
  sessionId,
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
}: MasterSessionListProps) {
  const t = useTranslations('masterChat')
  const triggerRefs = useRef(new Map<string, HTMLButtonElement>())
  const prevRenamingIdRef = useRef<string | null>(renamingId)
  // 退出改名（取消 / Esc / 保存成功）后，输入框会随改名态卸载；把焦点还给该行的重命名按钮，
  // 避免焦点掉到 body，键盘用户重新摸回历史列表。
  useEffect(() => {
    const previous = prevRenamingIdRef.current
    prevRenamingIdRef.current = renamingId
    if (previous && !renamingId) triggerRefs.current.get(previous)?.focus()
  }, [renamingId])

  if (sessions.length === 0) {
    return (
      <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
        {t('sessionNoMatch')}
      </p>
    )
  }

  return (
    <ul className="space-y-0.5">
      {sessions.map((item) => (
        <li key={item.session_id} className="relative">
          {renamingId === item.session_id ? (
            <SessionRenameEditor
              sessionId={item.session_id}
              value={renamingText}
              busy={renameBusy}
              onChange={onRenamingTextChange}
              onCancel={onCancelRename}
              onSave={onRename}
            />
          ) : (
            <>
              <TapTarget
                type="button"
                onClick={() => onSwitch(item.session_id)}
                className={`w-full rounded-md px-2 py-1.5 pr-12 text-left transition-colors hover:bg-master-soft ${
                  item.session_id === sessionId ? 'bg-master-soft' : ''
                }`}
              >
                <span className="block truncate text-label font-medium text-master-ink">
                  {item.title}
                </span>
                <span className="font-[weight:inherit] mt-0.5 flex items-center gap-1 text-label text-master-ink-muted">
                  <span className="truncate">{item.last_message}</span>
                  <span className="shrink-0">{formatSessionTime(item.updated_at)}</span>
                </span>
              </TapTarget>
              <Button
                variant="bare"
                size="icon-3xs"
                ref={(node) => {
                  if (node) triggerRefs.current.set(item.session_id, node)
                  else triggerRefs.current.delete(item.session_id)
                }}
                type="button"
                data-session-rename-trigger={item.session_id}
                onClick={() => onStartRename(item)}
                aria-label={t('sessionRenameItemAria', { title: item.title })}
                className="absolute right-7 top-1 text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                <Pencil className="h-3 w-3" aria-hidden />
              </Button>
              <TapTarget
                type="button"
                onClick={() =>
                  pendingDeleteId === item.session_id
                    ? onDelete(item.session_id)
                    : onPendingDelete(item.session_id)
                }
                aria-label={
                  pendingDeleteId === item.session_id
                    ? t('sessionDeleteConfirmAria', { title: item.title })
                    : t('sessionDeleteAria', { title: item.title })
                }
                className="absolute right-1 top-1 rounded p-1 text-master-ink-faint transition-colors hover:bg-master-red-soft hover:text-master-red"
              >
                {pendingDeleteId === item.session_id ? (
                  <span className="text-size-badge font-medium">{t('sessionConfirm')}</span>
                ) : (
                  <Trash2 className="h-3 w-3" aria-hidden />
                )}
              </TapTarget>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
