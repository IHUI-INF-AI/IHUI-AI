// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Send, Power, Pencil } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Loading, Card, CardContent, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/hooks/use-confirm'
import type { WebhookItem } from './types'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface Props {
  list: WebhookItem[]
  isLoading: boolean
  dateFmt: Intl.DateTimeFormat
  testPending: boolean
  onTest: (id: string) => void
  onToggle: (wh: WebhookItem) => void
  onEdit: (wh: WebhookItem) => void
  onDelete: (id: string) => void
}

export function WebhooksList({
  list,
  isLoading,
  dateFmt,
  testPending,
  onTest,
  onToggle,
  onEdit,
  onDelete,
}: Props) {
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  return (
    <Card>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            加载中...
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2">
            <p className="py-8 text-center text-body text-muted-foreground">暂无 Webhook 配置</p>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'developer.webhooks_empty' }} />
          </div>
        ) : (
          <div className="space-y-2">
            {list.map((wh) => (
              <div key={wh.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-body font-medium">{wh.url}</p>
                      <span
                        className={cn(
                          'shrink-0 rounded-md px-1.5 py-0.5 text-label font-medium',
                          wh.enabled
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {wh.enabled ? '启用' : '停用'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {wh.events.map((ev) => (
                        <span
                          key={ev}
                          className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                    <p className="mt-0.5 text-label text-muted-foreground">
                      创建于 {dateFmt.format(new Date(wh.createdAt))}
                      {wh.lastTriggeredAt &&
                        ` · 最近触发 ${dateFmt.format(new Date(wh.lastTriggeredAt))}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      aria-label="测试 Webhook"
                      size="icon-sm"
                      variant="outline"
                      onClick={() => onTest(wh.id)}
                      disabled={testPending}
                    >
                      <Send className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      aria-label="切换 Webhook 启用状态"
                      size="icon-sm"
                      variant="outline"
                      onClick={() => onToggle(wh)}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      aria-label="编辑 Webhook"
                      size="icon-sm"
                      variant="outline"
                      onClick={() => onEdit(wh)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <RowDeleteButton
                      aria-label="删除 Webhook"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void confirm({ title: '确认删除?', variant: 'destructive' }).then((ok) => {
                          if (ok) onDelete(wh.id)
                        })
                      }}
                      className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                      tone="default"
                      iconClassName="h-3.5 w-3.5"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <ConfirmDialogRenderer />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
