// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管记忆透明提示（2026-12-16）。
 *
 * 总管每轮会自动把值得长期记住的话沉淀为长期记忆（确定性规则抽取，零费用）。
 * 以前这个过程只进日志：用户不知道它刚记了什么、记错了也没法撤。现在本轮确有
 * 沉淀时在输入框上方亮一条「刚记住 N 条长期记忆」；真新增的条目给「撤销」一键删掉。
 */

import { useState } from 'react'
import { Sparkles, X } from 'lucide-react'

import { Button, TapTarget } from '@ihui/ui-react'
import { deleteLongTermMemory } from '@ihui/api-client'
import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'

import { describeMasterError } from './master-error-text'
import type { MasterMemoryDistilled } from './master-chat-panel-types'

export interface MasterMemoryNoticeProps {
  /** 本轮沉淀结果；null / total=0 不渲染。 */
  notice: MasterMemoryDistilled | null
  onDismiss: () => void
  /** 撤销成功后通知外层收起。 */
  onUndone?: () => void
  className?: string
}

export function MasterMemoryNotice({
  notice,
  onDismiss,
  onUndone,
  className,
}: MasterMemoryNoticeProps) {
  const [busy, setBusy] = useState(false)
  if (!notice || (notice.total ?? 0) <= 0) return null

  const added = notice.added ?? 0
  const merged = notice.merged ?? 0
  const addedIds = notice.added_ids ?? []
  const canUndo = added > 0 && addedIds.length > 0
  const text =
    added > 0 ? `刚记住 ${added} 条长期记忆` : `已更新 ${merged} 条长期记忆`

  async function undo() {
    if (busy || addedIds.length === 0) return
    setBusy(true)
    try {
      for (const id of addedIds) await deleteLongTermMemory(id)
      toast.success(`已撤销刚才记住的 ${addedIds.length} 条`)
      onUndone?.()
    } catch (err) {
      toast.error('撤销没成功', { description: describeMasterError(err, '稍后再试') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn('px-4 pb-1.5', className)}>
      <div className="flex items-center gap-1.5 rounded-lg border border-master-soft-4 bg-master-canvas px-2.5 py-1.5">
        <Sparkles className="h-3 w-3 shrink-0 text-master-gold" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-size-caption leading-none text-master-ink-muted">
          {text}
        </span>
        {canUndo ? (
          <Button
            type="button"
            variant="ghost"
            size="2xs"
            disabled={busy}
            onClick={() => void undo()}
            className="shrink-0"
          >
            {busy ? '撤销中…' : '撤销'}
          </Button>
        ) : null}
        <TapTarget
          type="button"
          onClick={onDismiss}
          aria-label="收起记忆提示"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink"
        >
          <X className="h-3 w-3" aria-hidden />
        </TapTarget>
      </div>
    </div>
  )
}
