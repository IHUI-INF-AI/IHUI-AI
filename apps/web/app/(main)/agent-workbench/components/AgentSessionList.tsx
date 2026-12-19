// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2, MessageSquare } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  cn,
  TapTarget,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { truncateText } from '@ihui/shared/utils/truncate'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { ErrorState } from '@/components/common/ErrorState'

interface Session {
  id: string
  startedAt: string
  messageCount: number
  status: 'active' | 'completed' | 'failed' | 'aborted'
}

interface SessionMessage {
  role: string
  content: string
  ts: string
}

interface Props {
  agentId: string | null
}

const SESSION_STATUS: Record<Session['status'], { label: string; className: string }> = {
  active: {
    label: '进行中',
    // 2026-11-28:进行中=amber、已完成=emerald,与 background-agents-panel/agent-task-center-view 全站约定对齐
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  },
  completed: {
    label: '已完成',
    className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  },
  failed: { label: '失败', className: 'bg-destructive/10 text-destructive' },
  aborted: { label: '已中断', className: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
}

const dateFmt = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

const timeFmt = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export function AgentSessionList({ agentId }: Props) {
  const [sessions, setSessions] = React.useState<Session[]>([])
  const [loading, setLoading] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const [activeSession, setActiveSession] = React.useState<Session | null>(null)
  const [messages, setMessages] = React.useState<SessionMessage[]>([])
  const [msgLoading, setMsgLoading] = React.useState(false)
  const [msgErr, setMsgErr] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (!agentId) {
      setSessions([])
      setErr(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setErr(null)
    void (async () => {
      try {
        const res = await fetchApi<{ list?: Session[]; data?: Session[] }>(
          `/api/agents/${encodeURIComponent(agentId)}/sessions`,
        )
        if (cancelled) return
        if (res.success) {
          setSessions(res.data.list ?? res.data.data ?? [])
        } else {
          setErr(res.error || '加载失败')
          setSessions([])
        }
      } catch (e) {
        if (cancelled) return
        setErr(e instanceof Error ? e.message : '网络异常')
        setSessions([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [agentId, reloadKey])

  const openSession = async (s: Session) => {
    setActiveSession(s)
    setMessages([])
    setMsgErr(null)
    setMsgLoading(true)
    try {
      const res = await fetchApi<{ messages?: SessionMessage[]; data?: SessionMessage[] }>(
        `/api/agents/${encodeURIComponent(agentId!)}/sessions/${encodeURIComponent(s.id)}`,
      )
      if (res.success) {
        setMessages(res.data.messages ?? res.data.data ?? [])
      } else {
        setMsgErr(res.error || '加载消息失败')
      }
    } catch (e) {
      setMsgErr(e instanceof Error ? e.message : '网络异常，加载消息失败')
    } finally {
      setMsgLoading(false)
    }
  }

  if (!agentId) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg bg-card p-3 text-center text-label text-muted-foreground">
        选择 Agent 后查看会话历史
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col rounded-lg bg-card">
      <div className="px-3 py-2 text-body font-medium">
        会话历史
        <span className="ml-2 text-label font-normal text-muted-foreground">{sessions.length}</span>
      </div>
      <div className="flex-1 overflow-auto px-2 py-1">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-label text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            加载中...
          </div>
        ) : err ? (
          <ErrorState
            dense
            message="会话列表加载失败"
            hint={err}
            onRetry={() => setReloadKey((k) => k + 1)}
          />
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-2 py-8 text-center text-label text-muted-foreground">
            <span>暂无会话</span>
            <AiAssistButton
              ctx={{ channel: 'list', errorCode: 'agent_workbench.sessions_empty' }}
            />
          </div>
        ) : (
          <div className="space-y-1">
            {sessions.map((s) => {
              const badge = SESSION_STATUS[s.status] ?? SESSION_STATUS.completed
              return (
                <TapTarget
                  key={s.id}
                  type="button"
                  onClick={() => openSession(s)}
                  className="w-full rounded-md px-2 py-2 text-left transition-colors hover:bg-accent/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate font-mono text-label">
                      {truncateText(s.id, 8, { ellipsis: '...' })}
                    </span>
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                        badge.className,
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-size-caption text-muted-foreground">
                    <span>{dateFmt.format(new Date(s.startedAt))}</span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {s.messageCount}
                    </span>
                  </div>
                </TapTarget>
              )
            })}
          </div>
        )}
      </div>

      <Dialog open={!!activeSession} onOpenChange={(v) => !v && setActiveSession(null)}>
        <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>会话详情</DialogTitle>
            <DialogDescription>
              {activeSession
                ? `${truncateText(activeSession.id, 16, { ellipsis: '...' })} · ${dateFmt.format(new Date(activeSession.startedAt))}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-auto rounded-md bg-background p-3">
            {msgLoading ? (
              <div className="flex items-center justify-center py-8 text-label text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                加载消息...
              </div>
            ) : msgErr ? (
              <ErrorState
                dense
                message="消息加载失败"
                hint={msgErr}
                onRetry={() => activeSession && void openSession(activeSession)}
              />
            ) : messages.length === 0 ? (
              <div className="py-8 text-center text-label text-muted-foreground">暂无消息</div>
            ) : (
              <div className="space-y-3">
                {messages.map((m, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center gap-2 text-size-caption text-muted-foreground">
                      <span className="font-medium uppercase">{m.role}</span>
                      <span>{timeFmt.format(new Date(m.ts))}</span>
                    </div>
                    <div className="whitespace-pre-wrap break-words rounded-md bg-muted/50 px-3 py-2 text-label">
                      {m.content}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
