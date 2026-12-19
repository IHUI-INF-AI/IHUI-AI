// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { MessagesSquare, Loader2, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import type { AgentMessage } from '@ihui/shared/subagents/index'
import { formatDateTimeFields } from '@/lib/format'

const MESSAGE_TYPE_BADGE: Record<AgentMessage['messageType'], string> = {
  task: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  review: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  critique: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  vote: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  result: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
}

const MESSAGE_TYPE_LABEL: Record<AgentMessage['messageType'], string> = {
  task: '任务',
  review: '评审',
  critique: '批评',
  vote: '投票',
  result: '结果',
}

interface AgentMessageListProps {
  messages: AgentMessage[] | undefined
  isLoading: boolean
}

export function AgentMessageList({ messages, isLoading }: AgentMessageListProps) {
  const list = messages ?? []

  return (
    <Card>
      <CardHeader className="p-3">
        <CardTitle className="font-[weight:inherit] flex items-center gap-2 text-body">
          <MessagesSquare className="h-4 w-4 text-muted-foreground" />
          Agent 间消息
        </CardTitle>
      </CardHeader>
      <CardContent className="min-[640px]:p-3 p-3 pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            加载中...
          </div>
        ) : list.length === 0 ? (
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            暂无消息
          </p>
        ) : (
          <ul className="space-y-2">
            {list.map((msg) => (
              <li key={msg.id} className="rounded-md bg-muted/40 p-2.5">
                <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                  <span className="font-medium text-foreground">{msg.fromAgent}</span>
                  <ArrowRight className="h-3 w-3" />
                  <span className="font-medium text-foreground">{msg.toAgent}</span>
                  <span
                    className={`ml-auto rounded px-1.5 py-0.5 text-size-badge font-medium ${MESSAGE_TYPE_BADGE[msg.messageType]}`}
                  >
                    {MESSAGE_TYPE_LABEL[msg.messageType]}
                  </span>
                  <span className="tabular-nums">
                    {formatDateTimeFields(
                      msg.timestamp,
                      { hour: '2-digit', minute: '2-digit', second: '2-digit' },
                      { empty: '' },
                    )}
                  </span>
                </div>
                <p className="font-[weight:inherit] mt-1.5 text-body">{msg.content}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export { MESSAGE_TYPE_BADGE, MESSAGE_TYPE_LABEL }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
