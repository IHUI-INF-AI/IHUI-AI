// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Bot, Loader2, MessageSquarePlus, X } from 'lucide-react'

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'

import { useAgentChat } from './agent-chat-model'
import type { AgentChatTarget } from './agent-chat-types'
import { TapTarget } from '@ihui/ui-react'

export type { AgentChatTarget }

export function MasterAgentChatDrawer({
  agent,
  onClose,
}: {
  agent: AgentChatTarget
  onClose: () => void
}) {
  const displayName = agent.displayName?.trim() || agent.name?.trim() || '这个智能体'
  const {
    abortRef,
    messages,
    sendMessage,
    sending,
    sessionIdRef,
    setMessages,
    setSessionId,
    storageKey,
  } = useAgentChat({ agent, displayName })

  const empty = (
    <div className="mx-auto flex max-w-[420px] flex-col items-center px-4 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Bot className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{displayName}</h3>
      {agent.description && (
        <p className="mt-1.5 text-size-label leading-5 text-master-ink-subtle">
          {agent.description}
        </p>
      )}
      <p className="mt-4 rounded-md border border-master-soft-4 bg-master-canvas px-3 py-2 text-size-caption leading-5 text-master-ink-muted">
        这是单独对话，不派单、不改配置。要它干活，回总管下达任务。
      </p>
    </div>
  )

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
        role="dialog"
        aria-modal="true"
        aria-label={`与${displayName}对话`}
        className="relative flex h-full w-full max-w-[560px] flex-col border-l border-master-line-3 bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-master-soft-3 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
            <Bot className="h-4 w-4 text-master-gold" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-size-body font-semibold text-master-ink">{displayName}</p>
            <p className="truncate text-size-caption text-master-ink-subtle">
              单独对话 · 能直接动手 · 治理与发布回总管
            </p>
          </div>
          {sending && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-master-ink-faint" />}
          <TapTarget
            type="button"
            onClick={() => {
              // 新开一段：清掉本地记住的会话 ID，下一轮由服务端生成新的 agent- 前缀 ID。
              abortRef.current?.abort()
              sessionIdRef.current = undefined
              setSessionId(undefined)
              setMessages([])
              try {
                window.localStorage.removeItem(storageKey)
              } catch {
                // 清不掉只影响下次打开时是否续上，不影响现在重开
              }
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
