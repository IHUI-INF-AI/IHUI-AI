// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Webhook, Plus } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button } from '@ihui/ui-react'

import { WebhooksList } from './WebhooksList'
import { WebhookDialog } from './WebhookDialog'
import type { WebhookItem } from './types'
import { ErrorState } from '@/components/common/ErrorState'
import { PageShell } from '@/components/common'
import { createDateFormatter } from '@/lib/date-format'

export default function WebhooksPage() {
  const locale = useLocale()
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<WebhookItem | null>(null)
  const [url, setUrl] = React.useState('')
  const [events, setEvents] = React.useState<string[]>([])

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['developer', 'webhooks'],
    queryFn: () => apiOrThrow<WebhookItem[]>('/api/developer/webhooks/subscriptions'),
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = JSON.stringify({ url, events })
      return editing
        ? apiOrThrow(`/api/developer/webhooks/subscriptions/${editing.id}`, {
            method: 'PATCH',
            body,
          })
        : apiOrThrow('/api/developer/webhooks/subscriptions', { method: 'POST', body })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] })
      closeDialog()
      toast.success(editing ? 'Webhook 已更新' : 'Webhook 已创建')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const delMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/developer/webhooks/subscriptions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] })
      toast.success('Webhook 已删除')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: (wh: WebhookItem) =>
      apiOrThrow(`/api/developer/webhooks/subscriptions/${wh.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !wh.enabled }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const testMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/developer/webhooks/subscriptions/${id}/test`, { method: 'POST' }),
    onSuccess: () => toast.success('测试消息已发送'),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function closeDialog() {
    setOpen(false)
    setEditing(null)
    setUrl('')
    setEvents([])
  }

  function openEdit(wh: WebhookItem) {
    setEditing(wh)
    setUrl(wh.url)
    setEvents(wh.events)
    setOpen(true)
  }

  function toggleEvent(ev: string) {
    setEvents((prev) => (prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]))
  }

  return (
    <PageShell className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <Webhook className="h-5 w-5 text-primary" />
            Webhook 配置
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">接收平台事件回调通知</p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            closeDialog()
            setOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          新建 Webhook
        </Button>
      </div>

      {error ? (
        <ErrorState
          message="Webhook 列表加载失败"
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel="重试"
        />
      ) : (
        <WebhooksList
          list={list}
          isLoading={isLoading}
          dateFmt={dateFmt}
          testPending={testMut.isPending}
          onTest={(id) => testMut.mutate(id)}
          onToggle={(wh) => toggleMut.mutate(wh)}
          onEdit={openEdit}
          onDelete={(id) => delMut.mutate(id)}
        />
      )}

      <WebhookDialog
        open={open}
        isEdit={!!editing}
        url={url}
        events={events}
        isPending={saveMut.isPending}
        onOpenChange={(v) => !v && closeDialog()}
        onUrlChange={setUrl}
        onToggleEvent={toggleEvent}
        onSave={() => saveMut.mutate()}
        onCancel={closeDialog}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
