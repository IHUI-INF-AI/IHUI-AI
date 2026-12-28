// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Ticket } from 'lucide-react'

import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { Loading, Badge, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { api, STATUS_LABEL, STATUS_BADGE } from './helpers'
import type { Ticket as TicketType } from './types'
import { TicketDetailDialog } from './TicketDetailDialog'
import { formatDate } from '@/lib/date-utils'
import { AiAssistButton } from '@/components/ai/ai-assist'

export function TicketList({ onSwitchToNew }: { onSwitchToNew: () => void }) {
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [selected, setSelected] = React.useState<TicketType | null>(null)
  const [open, setOpen] = React.useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['cs-tickets'],
    queryFn: () => api<{ list: TicketType[]; total: number }>(`/api/customer-service/tickets`),
    enabled: allow,
  })

  const list = data?.list ?? []

  function openDetail(t: TicketType) {
    setSelected(t)
    setOpen(true)
  }

  return (
    <>
      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          加载中...
        </div>
      ) : error ? (
        <div className="form-error-box">{toUserFriendlyMessage(error)}</div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <Ticket className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-body text-muted-foreground">暂无工单</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'support.tickets_empty' }} />
          <Button size="sm" variant="outline" onClick={onSwitchToNew} className="mt-1">
            提交第一个工单
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((t) => (
            <Button
              variant="bare"
              key={t.id}
              onClick={() => openDetail(t)}
              className="flex w-full items-center gap-3 rounded-md border border-line-container bg-card p-3 text-left transition-colors hover:bg-accent/50"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                <Ticket className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="break-words text-body font-medium">{t.title}</p>
                <p className="mt-0.5 text-label text-muted-foreground">
                  {t.ticketNo} · {formatDate(t.createdAt)}
                </p>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'inline-flex shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                    STATUS_BADGE[t.status],
                  ),
                )}
              >
                {STATUS_LABEL[t.status]}
              </Badge>
            </Button>
          ))}
        </div>
      )}

      {selected && (
        <TicketDetailDialog
          ticket={selected}
          open={open}
          onOpenChange={(o) => {
            setOpen(o)
            if (!o) setSelected(null)
          }}
        />
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
