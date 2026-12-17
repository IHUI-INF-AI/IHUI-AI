// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { History, Loader2, MessageSquarePlus, Sparkles, Trash2, X } from 'lucide-react'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'
import { toast } from '@/components/common/Toaster'

import { AgentAvatar } from './agent-avatar'
import { useAgentChat } from './agent-chat-model'
import type { AgentChatTarget } from './agent-chat-types'
import { MasterButton } from './master-button'
import { prefillMasterDispatch } from './prefill-master-dispatch'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { TapTarget } from '@ihui/ui-react'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

export type { AgentChatTarget }

const stampFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** 历史列表里的时间列：解析不了就留空，不显示 Invalid Date。 */
function timeText(raw?: string | null): string {
  if (!raw) return ''
  const parsed = Date.parse(raw)
  if (Number.isNaN(parsed)) return ''
  return stampFormatter.format(new Date(parsed))
}

export function MasterAgentChatDrawer({
  agent,
  onClose,
}: {
  agent: AgentChatTarget
  onClose: () => void
}) {
  const displayName = agent.displayName?.trim() || agent.name?.trim() || '这个智能体'
  const [historyOpen, setHistoryOpen] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState('')
  const confirmTimer = useRef<number | undefined>(undefined)
  const {
    abortRef,
    deleteSession,
    historyLoading,
    messages,
    reloadSessions,
    sendMessage,
    sending,
    sessionId,
    sessions,
    sessionsFailed,
    sessionsLoading,
    startNewSession,
    switchSession,
  } = useAgentChat({ agent, displayName })

  // 单聊抽屉同样是盖住整页的模态：Esc 只退栈顶这一层，Tab 不跑到背后的清单上，关掉后焦点还给触发按钮。
  const panelRef = useRef<HTMLElement | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const stackId = `agent-chat:${useId()}`
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    pushOverlay(stackId)
    triggerRef.current = document.activeElement as HTMLElement | null
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isTopOverlay(stackId)) return
        abortRef.current?.abort()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )
      if (focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      popOverlay(stackId)
      triggerRef.current?.focus()
    }
  }, [abortRef, stackId])

  useEffect(
    () => () => {
      window.clearTimeout(confirmTimer.current)
    },
    [],
  )

  const clearDeleteConfirm = () => {
    window.clearTimeout(confirmTimer.current)
    setConfirmDeleteId('')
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
        这是单独对话，不派单、不改配置。要它干活，点右上角「交给总管」下达任务。
      </p>
    </div>
  )

  const requestDelete = (sid: string) => {
    if (confirmDeleteId === sid) {
      clearDeleteConfirm()
      void deleteSession(sid).then((ok) => {
        if (!ok) toast.error('没删掉', { description: '稍后再试一次' })
      })
      return
    }
    window.clearTimeout(confirmTimer.current)
    setConfirmDeleteId(sid)
    confirmTimer.current = window.setTimeout(() => {
      setConfirmDeleteId((current) => (current === sid ? '' : current))
    }, 3000)
  }

  return (
    <div className="fixed inset-0 z-modal flex justify-end">
      <button
        type="button"
        aria-label="关闭对话"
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
        aria-label={`与${displayName}对话`}
        className="relative flex h-full w-full max-w-[560px] flex-col border-l border-stroke-subtle bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-stroke-subtle px-4 py-3">
          <AgentAvatar name={displayName} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-size-body font-semibold text-master-ink">{displayName}</p>
            <p className="truncate text-size-caption text-master-ink-subtle">
              单独对话 · 能直接动手 · 治理与发布回总管
            </p>
          </div>
          {sending && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-master-ink-faint" />}
          {/* 交给总管（2026-12-16）：单聊里聊清楚了、该派活了，不用自己再开面板敲 @名字 ——
              预填「@名字 」到总管输入框，把「要它干什么」留给用户补完再发。 */}
          <MasterButton
            tone="line3"
            size="caption"
            className="h-8 shrink-0 gap-1 px-2"
            aria-label={`交给总管派活给${displayName}`}
            onClick={() => {
              abortRef.current?.abort()
              prefillMasterDispatch(displayName)
              onClose()
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-master-gold" aria-hidden />
            交给总管
          </MasterButton>
          <TapTarget
            type="button"
            onClick={() => setHistoryOpen((value) => !value)}
            aria-label="历史对话"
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
            aria-label="新对话"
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
            aria-label="关闭"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <X className="h-4 w-4" />
          </TapTarget>
        </header>

        {/* 历史对话（2026-12-16）：从服务端按 `agent-<定义ID>-` 前缀列出来的旧会话。
            点一行切回那段对话，右边垃圾桶点两下才删（第一下变成「确认删除」）。 */}
        {historyOpen && (
          <div
            data-testid="agent-chat-history-panel"
            className="max-h-60 shrink-0 overflow-y-auto border-b border-stroke-subtle bg-master-canvas px-3 py-2"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-size-caption font-medium text-master-ink-muted">
                历史对话{sessions.length ? `（${sessions.length}）` : ''}
              </p>
              {(sessionsLoading || historyLoading) && (
                <Loader2 className="h-3 w-3 animate-spin text-master-ink-faint" aria-hidden />
              )}
            </div>
            {sessionsFailed && !sessionsLoading ? (
              <div className="flex items-center justify-between gap-2 rounded-md bg-master-red-soft px-2 py-1.5">
                <span className="text-size-caption text-master-red">历史对话没读出来</span>
                <TapTarget
                  type="button"
                  onClick={() => void reloadSessions()}
                  className="shrink-0 rounded px-1.5 py-0.5 text-size-caption text-master-red hover:bg-master-soft-2"
                >
                  重新读取
                </TapTarget>
              </div>
            ) : null}
            {sessions.length === 0 && !sessionsLoading && !sessionsFailed ? (
              <p className="px-1 py-2 text-size-caption text-master-ink-faint">
                还没有历史对话，发第一句就会自动存下来。
              </p>
            ) : sessions.length === 0 ? null : (
              <ul className="space-y-1">
                {sessions.map((item) => {
                  const active = sessionId === item.session_id
                  const title =
                    (item.title || item.last_message || '未命名对话').trim() || '未命名对话'
                  const confirming = confirmDeleteId === item.session_id
                  const stamp = timeText(item.updated_at)
                  return (
                    <li
                      key={item.session_id}
                      data-testid="agent-chat-history-item"
                      className={`flex items-center gap-1 rounded-md px-1 transition ${
                        active ? 'bg-master-soft-2' : 'hover:bg-master-soft'
                      }`}
                    >
                      <TapTarget
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          clearDeleteConfirm()
                          switchSession(item.session_id)
                          setHistoryOpen(false)
                        }}
                        aria-current={active ? 'true' : undefined}
                        aria-label={`打开历史对话「${title}」`}
                        className="min-w-0 flex-1 rounded px-1.5 py-1.5 text-left disabled:opacity-50"
                      >
                        <span className="block truncate text-size-label text-master-ink">
                          {title}
                        </span>
                        <span className="mt-0.5 block truncate text-size-badge text-master-ink-faint">
                          {[stamp, item.last_message].filter(Boolean).join(' · ')}
                        </span>
                      </TapTarget>
                      <TapTarget
                        type="button"
                        disabled={sending}
                        onClick={() => requestDelete(item.session_id)}
                        aria-label={
                          confirming ? `确认删除对话「${title}」` : `删除对话「${title}」`
                        }
                        className={`flex h-7 shrink-0 items-center justify-center rounded-md px-1.5 text-size-badge transition disabled:opacity-50 ${
                          confirming
                            ? 'bg-master-red-soft text-master-red'
                            : 'text-master-ink-faint hover:bg-master-soft-2 hover:text-master-red'
                        }`}
                      >
                        {confirming ? '确认删除' : <Trash2 className="h-3.5 w-3.5" />}
                      </TapTarget>
                    </li>
                  )
                })}
              </ul>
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
            placeholder={`问${displayName}任何事，它按自己的专长回答`}
            model="auto"
            onModelChange={() => undefined}
          />
        </div>
      </section>
    </div>
  )
}
