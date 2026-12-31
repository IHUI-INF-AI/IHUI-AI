// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { MessagesSquare, ArrowRight } from 'lucide-react'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { AgentMessage } from '@ihui/shared/subagents/index'
import { formatDateTimeFields } from '@/lib/format'

const MESSAGE_TYPE_BADGE: Record<AgentMessage['messageType'], string> = {
  task: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  review: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  critique: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  vote: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  result: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
}

const MESSAGE_TYPE_KEY: Record<AgentMessage['messageType'], string> = {
  task: 'messageTypeTask',
  review: 'messageTypeReview',
  critique: 'messageTypeCritique',
  vote: 'messageTypeVote',
  result: 'messageTypeResult',
}

interface AgentMessageListProps {
  messages: AgentMessage[] | undefined
  isLoading: boolean
}

export function AgentMessageList({ messages, isLoading }: AgentMessageListProps) {
  const t = useTranslations('subagentsPage')
  const list = messages ?? []

  return (
    <Card>
      <CardHeader className="p-3">
        <CardTitle className="font-[weight:inherit] flex items-center gap-2 text-body">
          <MessagesSquare className="h-4 w-4 text-muted-foreground" />
          {t('interAgentMessages')}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-[640px]:p-3 p-3 pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : list.length === 0 ? (
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            {t('noMessages')}
          </p>
        ) : (
          <ul className="space-y-2">
            {list.map((msg) => (
              <li key={msg.id} className="rounded-md bg-muted-soft p-2.5">
                <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                  <span className="font-medium text-foreground">{msg.fromAgent}</span>
                  <ArrowRight className="h-3 w-3" />
                  <span className="font-medium text-foreground">{msg.toAgent}</span>
                  <span
                    className={`ml-auto rounded-md px-1.5 py-0.5 text-size-badge font-medium ${MESSAGE_TYPE_BADGE[msg.messageType]}`}
                  >
                    {t(MESSAGE_TYPE_KEY[msg.messageType])}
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

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠