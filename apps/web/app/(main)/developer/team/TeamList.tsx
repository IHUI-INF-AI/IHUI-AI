// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Pencil } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Loading, Card, CardContent, Button } from '@ihui/ui-react'
import { Avatar } from '@/components/data/Avatar'
import { TruncatedText } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'
import { cn } from '@/lib/utils'
import { ROLE_CONFIG } from './types'
import type { TeamMember } from './types'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface Props {
  list: TeamMember[]
  isLoading: boolean
  dateFmt: Intl.DateTimeFormat
  removePending: boolean
  onEdit: (m: TeamMember) => void
  onRemove: (id: string) => void
}

export function TeamList({ list, isLoading, dateFmt, removePending, onEdit, onRemove }: Props) {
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
            <p className="py-8 text-center text-body text-muted-foreground">暂无团队成员</p>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'developer.team_empty' }} />
          </div>
        ) : (
          <div className="space-y-2">
            {list.map((m) => {
              const cfg = ROLE_CONFIG[m.role]
              return (
                <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar src={m.avatar} name={m.nickname} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-body font-medium">{m.nickname}</p>
                      <span className={cn('rounded px-1.5 py-0.5 text-label font-medium', cfg.cls)}>
                        {cfg.label}
                      </span>
                    </div>
                    <p className="flex items-center gap-1 text-label text-muted-foreground">
                      <TruncatedText value={m.email} className="min-w-0 flex-1" />
                      <span className="shrink-0 whitespace-nowrap tabular-nums">
                        · 加入于 {dateFmt.format(new Date(m.joinedAt))}
                      </span>
                    </p>
                  </div>
                  {m.role !== 'owner' && (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        aria-label="编辑成员"
                        size="icon-sm"
                        variant="outline"
                        onClick={() => onEdit(m)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <RowDeleteButton
                        aria-label="移除成员"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void confirm({
                            title: '确认移除该成员?',
                            variant: 'destructive',
                          }).then((ok) => {
                            if (ok) onRemove(m.id)
                          })
                        }}
                        disabled={removePending}
                        className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                        tone="default"
                        iconClassName="h-3.5 w-3.5"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>

      <ConfirmDialogRenderer />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
