// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale } from 'next-intl'
import { MessageSquare, Loader2, Eye } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { Button, CloseButton } from '@ihui/ui-react'

import { BackButton } from '@/components/common'
import { AiAlert } from '@/components/ai/ai-assist'

interface SessionItem {
  id: string
  botId: string
  userId: string
  status: 'active' | 'paused' | 'closed'
  createdAt: number
  lastActiveAt: number
  context?: { messages: Array<{ id: string; role: string; content: string; timestamp: number }> }
}

type SessionsData = { list: SessionItem[] } | SessionItem[]

const STATUS_CLS: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-600',
  paused: 'bg-amber-500/10 text-amber-600',
  closed: 'bg-muted text-muted-foreground',
}

/** 层栈 id(见 @/lib/overlay-stack):会话详情遮罩的 Esc 只在栈顶时被消费 */
const SESSIONS_DETAIL_OVERLAY_ID = 'admin-clawdbot-sessions-detail'

export default function ClawdbotSessionsPage() {
  const locale = useLocale()
  const [sessions, setSessions] = React.useState<SessionItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<SessionItem | null>(null)
  const timeFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const load = React.useCallback(async () => {
    const res = await fetchApi<SessionsData>('/api/admin/clawdbot/sessions')
    if (res.success && res.data) {
      const d = res.data
      setSessions(Array.isArray(d) ? d : (d.list ?? []))
    } else if (!res.success) {
      setError(res.error)
    }
    setLoading(false)
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  // 层栈:详情遮罩打开即入栈为栈顶,Esc 只由栈顶消费(多层同开时不再一起关)
  React.useEffect(() => {
    if (!selected) return
    pushOverlay(SESSIONS_DETAIL_OVERLAY_ID)
    return () => {
      popOverlay(SESSIONS_DETAIL_OVERLAY_ID)
    }
  }, [selected])

  const viewDetail = async (s: SessionItem) => {
    const res = await fetchApi<SessionItem>(`/api/admin/clawdbot/sessions/${s.id}`)
    if (res.success && res.data) setSelected(res.data)
    else setSelected(s)
  }

  if (loading) {
    return (
      <div className="px-4 flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 加载中...
      </div>
    )
  }
  if (error) {
    return (
      <div className="p-3">
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.clawdbot.sessions.error' }}
          variant="danger"
          title="加载失败"
          description={error}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
        <MessageSquare className="h-6 w-6 text-primary" /> 会话管理
      </h1>

      <div className="rounded-lg border bg-card">
        <div className="space-y-2">
          {sessions.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-body text-muted-foreground">
              暂无会话
            </div>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-body font-medium">{s.id}</p>
                    <span className={cn('rounded px-1.5 py-0.5 text-label', STATUS_CLS[s.status])}>
                      {s.status}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-label text-muted-foreground">
                    Bot: {s.botId} · 用户: {s.userId} · {timeFmt.format(new Date(s.lastActiveAt))}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => viewDetail(s)}>
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-3"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null)
          }}
        >
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 弹窗容器统一承接 Escape 关闭，交互由内部控件冒泡至此 */}
          <div
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            className="max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-lg border bg-card"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (!isTopOverlay(SESSIONS_DETAIL_OVERLAY_ID)) return
                setSelected(null)
              }
            }}
          >
            <div className="flex items-center justify-between px-4 py-2.5">
              <p className="text-body font-medium">会话详情 · {selected.id}</p>
              <CloseButton aria-label="关闭" onClick={() => setSelected(null)} />
            </div>
            <div className="max-h-[60vh] space-y-2 overflow-y-auto p-3">
              <div className="grid grid-cols-1 gap-2 text-label min-[768px]:grid-cols-2">
                <div>
                  Bot: <span className="font-medium">{selected.botId}</span>
                </div>
                <div>
                  用户: <span className="font-medium">{selected.userId}</span>
                </div>
                <div>
                  状态: <span className="font-medium">{selected.status}</span>
                </div>
                <div>
                  创建:{' '}
                  <span className="font-medium">
                    {timeFmt.format(new Date(selected.createdAt))}
                  </span>
                </div>
              </div>
              <div className="mt-3 pt-3">
                <p className="mb-2 text-label font-medium text-muted-foreground">消息记录</p>
                {(selected.context?.messages ?? []).length === 0 ? (
                  <p className="text-body text-muted-foreground">暂无消息</p>
                ) : (
                  (selected.context?.messages ?? []).map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        'mb-2 rounded p-2 text-body',
                        m.role === 'user' ? 'bg-primary/5' : 'bg-muted/50',
                      )}
                    >
                      <span className="text-label text-muted-foreground">
                        {m.role} · {timeFmt.format(new Date(m.timestamp))}
                      </span>
                      <p className="mt-0.5">{m.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
