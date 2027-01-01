// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw } from 'lucide-react'
import {
  normalizeMasterPendingQueue,
  type MasterPendingQueue as MasterPendingQueueData,
} from '@ihui/shared/utils/master-pending'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Button, Card, CardContent, Loading } from '@ihui/ui-react'

import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { masterApi } from './master-api'
import { MasterPendingQueue } from './MasterPendingQueue'

type Filter = 'all' | 'actionable' | 'runtime'

/**
 * 总管待拍板统一列表（Y1-Q2-01）：审批单 / 记忆确认 / 删除预检 / 取消定时
 * 与运行中决策都走这一张列表。确认与驳回都在行内一键完成，后端仍按各自
 * 原有安全链路执行（审批单带精确 typedName、预检重跑对比摘要、受限令牌）。
 */
export function SharedMasterApprovalsView() {
  const tPending = useTranslations('masterPending')
  const [queue, setQueue] = useState<MasterPendingQueueData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    try {
      const raw = await masterApi('/api/master/pending-decisions?limit=50')
      const normalized = normalizeMasterPendingQueue(raw)
      if (!normalized) throw new Error('MASTER_PENDING_BAD_PAYLOAD')
      setQueue(normalized)
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const items = useMemo(() => {
    const all = queue?.items ?? []
    if (filter === 'actionable') return all.filter((item) => item.confirmable)
    if (filter === 'runtime') return all.filter((item) => !item.confirmable)
    return all
  }, [filter, queue])

  const counts = queue?.counts ?? { registry: 0, master: 0, runtime: 0 }
  const filters: Array<{ key: Filter; label: string; count: number }> = [
    { key: 'all', label: tPending('filterAll'), count: queue?.total ?? 0 },
    {
      key: 'actionable',
      label: tPending('filterActionable'),
      count: counts.registry + counts.master,
    },
    { key: 'runtime', label: tPending('filterRuntime'), count: counts.runtime },
  ]

  return (
    <div className="space-y-4" data-testid="master-approvals-view">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={tPending('filterAll')}>
          {filters.map((tab) => {
            const active = filter === tab.key
            return (
              <Button
                key={tab.key}
                variant={active ? 'secondary' : 'ghost'}
                size="xs"
                role="tab"
                aria-selected={active}
                data-testid={`master-approvals-filter-${tab.key}`}
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
                <span className="ml-1 tabular-nums text-master-ink-muted">{tab.count}</span>
              </Button>
            )
          })}
        </div>
        <Button
          variant="ghost"
          size="xs"
          disabled={loading || refreshing}
          data-testid="master-approvals-refresh"
          onClick={() => void load(true)}
        >
          <RefreshCw className={refreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden />
          {tPending('refresh')}
        </Button>
      </div>

      {loading && !queue ? (
        <div className="flex justify-center py-10">
          <Loading />
        </div>
      ) : loadFailed && !queue ? (
        <ErrorState
          message={toUserFriendlyMessage(new Error('MASTER_PENDING_LOAD_FAILED'))}
          onRetry={() => void load()}
        />
      ) : (
        <Card>
          <CardContent className="p-3.5">
            {items.length === 0 ? (
              <Empty title={tPending('emptyTitle')} description={tPending('emptyHint')} />
            ) : (
              <MasterPendingQueue
                items={items}
                onChanged={() => void load(true)}
                testIdPrefix="master-approvals-item"
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default SharedMasterApprovalsView
