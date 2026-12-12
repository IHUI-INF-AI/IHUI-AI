// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale } from 'next-intl'
import { Loader2, MessageSquare } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { CloseButton, SearchInput, TapTarget } from '@ihui/ui-react'

import { BackButton } from '@/components/common'
import { AiAlert } from '@/components/ai/ai-assist'

/**
 * clawdbot 会话消息(管理后台审计视图)。
 * 与 @ihui/types 的 MessageItem(私信列表项)语义不同 —— 此处是 clawdbot 业务消息
 * 含 sessionId / role / intent / timestamp 字段,非通用私信字段。
 * 命名为 ClawdbotMessageItem 避免与 @ihui/types MessageItem 命名冲突。
 */
interface ClawdbotMessageItem {
  id: string
  sessionId: string
  role: string
  content: string
  intent?: string
  timestamp: number
}

type MessagesData = { list: ClawdbotMessageItem[] } | ClawdbotMessageItem[]

export default function ClawdbotMessagesPage() {
  const locale = useLocale()
  const [messages, setMessages] = React.useState<ClawdbotMessageItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [keyword, setKeyword] = React.useState('')
  const [intentFilter, setIntentFilter] = React.useState('')
  const [selected, setSelected] = React.useState<ClawdbotMessageItem | null>(null)
  const timeFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const load = React.useCallback(async () => {
    const params = new URLSearchParams()
    if (keyword.trim()) params.set('q', keyword.trim())
    if (intentFilter) params.set('intent', intentFilter)
    const qs = params.toString()
    const res = await fetchApi<MessagesData>(`/api/admin/clawdbot/messages${qs ? `?${qs}` : ''}`)
    if (res.success && res.data) {
      const d = res.data
      setMessages(Array.isArray(d) ? d : (d.list ?? []))
    } else if (!res.success) {
      setError(res.error)
    }
    setLoading(false)
  }, [keyword, intentFilter])

  React.useEffect(() => {
    void load()
  }, [load])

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
          ctx={{ channel: 'list', errorCode: 'page.clawdbot.messages.error' }}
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
        <MessageSquare className="h-6 w-6 text-primary" /> 消息记录
      </h1>

      <div className="flex gap-2">
        <SearchInput
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索消息内容..."
          wrapperClassName="flex-1 min-w-0"
        />
        <select
          className="h-9 rounded-md border bg-background px-3 text-body"
          value={intentFilter}
          onChange={(e) => setIntentFilter(e.target.value)}
        >
          <option value="">全部意图</option>
          <option value="chat">chat</option>
          <option value="question">question</option>
          <option value="command">command</option>
          <option value="search">search</option>
          <option value="tool_request">tool_request</option>
          <option value="task">task</option>
        </select>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="space-y-2">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-body text-muted-foreground">
              暂无消息
            </div>
          ) : (
            messages.map((m) => (
              <TapTarget
                key={m.id}
                type="button"
                onClick={() => setSelected(m)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
              >
                <div
                  className={cn(
                    'mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-label',
                    m.role === 'user'
                      ? 'bg-primary/10 text-primary'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {m.role}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body">{m.content}</p>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {timeFmt.format(new Date(m.timestamp))}
                    {m.intent ? ` · ${m.intent}` : ''}
                  </p>
                </div>
              </TapTarget>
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
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg overflow-hidden rounded-lg border bg-card"
          >
            <div className="flex items-center justify-between px-4 py-2.5">
              <p className="text-body font-medium">消息详情</p>
              <CloseButton aria-label="关闭" onClick={() => setSelected(null)} />
            </div>
            <div className="space-y-3 p-3 text-body">
              <div>
                <span className="text-muted-foreground">ID:</span> {selected.id}
              </div>
              <div>
                <span className="text-muted-foreground">会话:</span> {selected.sessionId}
              </div>
              <div>
                <span className="text-muted-foreground">角色:</span> {selected.role}
              </div>
              {selected.intent && (
                <div>
                  <span className="text-muted-foreground">意图:</span> {selected.intent}
                </div>
              )}
              <div>
                <span className="text-muted-foreground">时间:</span>{' '}
                {timeFmt.format(new Date(selected.timestamp))}
              </div>
              <div>
                <span className="text-muted-foreground">内容:</span>
                <p className="mt-1 rounded bg-muted/50 p-2">{selected.content}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
