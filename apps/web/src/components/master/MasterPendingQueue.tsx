// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

/**
 * 总管统一待拍板队列列表（Y1-Q2-01）。
 *
 * 首屏（今日待你拍板）与 /master/approvals 共用这一份列表渲染：
 * - 可确认项：直接显示「确认 / 驳回」，点一下走统一动作出口；
 * - 运行中决策（工具审批/权限/补充信息）：显示「去处理」，切到对应对话；
 * - 不自己另开轮询：数据由调用方从 useMasterPendingQueue 或页面加载传入。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Check, X } from 'lucide-react'
import { masterPendingKindKey, type MasterPendingItem } from '@ihui/shared/utils/master-pending'
import { Button } from '@ihui/ui-react'
import { useChatStore } from '@/stores/chat'

import {
  masterPendingErrorKey,
  submitMasterPendingAction,
  type MasterPendingAction,
} from './master-pending-actions'

export interface MasterPendingQueueProps {
  items: MasterPendingItem[]
  /** 最多展示几条；不传则全展示。 */
  limit?: number
  /** 首屏紧凑态：弱底圆角块，贴合卡片底色。 */
  compact?: boolean
  /** 操作成功后通知宿主刷新数据。 */
  onChanged?: () => void
  /** 测试用前缀，默认 master-pending-item。 */
  testIdPrefix?: string
}

export function MasterPendingQueue({
  items,
  limit,
  compact = false,
  onChanged,
  testIdPrefix = 'master-pending-item',
}: MasterPendingQueueProps) {
  const t = useTranslations('masterPending')
  const router = useRouter()
  const setConversationId = useChatStore((s) => s.setConversationId)
  const [busyId, setBusyId] = React.useState('')
  const [failure, setFailure] = React.useState<{ id: string; key: string } | null>(null)
  const [dismissed, setDismissed] = React.useState<ReadonlySet<string>>(() => new Set())

  const remaining = items.filter((item) => !dismissed.has(item.id))
  const visible = typeof limit === 'number' ? remaining.slice(0, limit) : remaining
  if (visible.length === 0) return null

  const run = async (item: MasterPendingItem, action: MasterPendingAction) => {
    if (busyId) return
    setBusyId(item.id)
    setFailure(null)
    try {
      await submitMasterPendingAction(item, action)
      setDismissed((prev) => new Set(prev).add(item.id))
      onChanged?.()
    } catch (error) {
      setFailure({ id: item.id, key: masterPendingErrorKey(error) })
    } finally {
      setBusyId('')
    }
  }

  const openRuntime = (item: MasterPendingItem) => {
    if (item.sessionId) setConversationId(item.sessionId)
    router.push('/chat')
  }

  return (
    <ul className={compact ? 'mt-3 space-y-1.5' : 'space-y-2.5'} data-testid={`${testIdPrefix}-list`}>
      {visible.map((item) => {
        const busy = busyId === item.id
        const failedKey = failure?.id === item.id ? failure.key : null
        return (
          <li
            key={item.id}
            data-testid={`${testIdPrefix}-${item.id}`}
            className={
              compact
                ? 'rounded-lg border border-line-divider bg-master-surface px-3 py-2'
                : 'rounded-xl border border-line-divider bg-card px-3.5 py-3 shadow-elevation-sm'
            }
          >
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-caption text-muted-foreground">
                    {t(masterPendingKindKey(item.kind) as never)}
                  </span>
                  <span className="truncate text-size-label font-medium text-master-ink">
                    {item.title}
                  </span>
                </div>
                {item.summary ? (
                  <p className="mt-1 line-clamp-2 text-size-caption text-master-ink-muted">
                    {item.summary}
                  </p>
                ) : null}
                {item.detail && !compact ? (
                  <p className="mt-0.5 line-clamp-1 text-size-caption text-master-ink-muted">
                    {item.detail}
                  </p>
                ) : null}
                {failedKey ? (
                  <p className="mt-1 text-size-caption text-destructive" role="alert">
                    {t(failedKey as never)}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {item.confirmable ? (
                  <>
                    <Button
                      variant="tertiary"
                      size="xs"
                      disabled={Boolean(busyId)}
                      data-testid={`${testIdPrefix}-reject`}
                      onClick={() => void run(item, 'reject')}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                      {t('reject')}
                    </Button>
                    <Button
                      variant="default"
                      size="xs"
                      disabled={Boolean(busyId)}
                      data-testid={`${testIdPrefix}-confirm`}
                      onClick={() => void run(item, 'confirm')}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      {busy ? t('processing') : t('confirm')}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="xs"
                    data-testid={`${testIdPrefix}-open`}
                    onClick={() => openRuntime(item)}
                  >
                    {t('openRuntime')}
                  </Button>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
