// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 ·「待你确认」(mobile-rn 宿主, 2026-12-09 立)。
 *
 * 屏体在 `@ihui/rn-app` 的 `MasterApprovalsScreen`（与小程序同一份），
 * 本文件只做宿主该做的事：取待确认审批、提交批准/驳回、成功后刷新。
 *
 * 契约与 Web 审批页同一条后端：列表 `/api/agent-registry/approvals?status=pending`，
 * 批准必须带逐字 `typedName`（后端同一道闸），驳回带 `reason`。
 */
import { useCallback, useState } from 'react'
import { useFocusEffect, useNavigation } from '@react-navigation/native'

import { fetchApi } from '@ihui/api-client'
import { MasterApprovalsScreen as SharedMasterApprovalsScreen } from '@ihui/rn-app'
import {
  normalizeMasterPendingQueue,
  type MasterPendingItem,
} from '@ihui/shared/utils/master-pending'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'

/**
 * AI 总管 ·「待你确认」(mobile-rn 宿主, 2026-12-09 立；2027-01-01 接入统一待拍板队列)。
 *
 * 屏体在 `@ihui/rn-app` 的 `MasterApprovalsScreen`（与小程序同一份）：
 * 列表取 `/api/master/pending-decisions`（审批单/记忆确认/删除预检/取消定时/运行中决策），
 * 确认/驳回按条目自带端点提交（审批单仍带逐字 typedName，总管预检仍由后端重核摘要）。
 */
export function MasterApprovalsScreen() {
  const navigation = useNavigation()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [pendingItems, setPendingItems] = useState<MasterPendingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<unknown>(`${WEB_BASE_URL}/api/master/pending-decisions`, {
        params: { limit: 50 },
      })
      if (!res.success) throw new Error(res.error)
      const queue = normalizeMasterPendingQueue(res.data)
      if (!queue) throw new Error('bad payload')
      setPendingItems(queue.items)
    } catch {
      setError(t('masterApprovals.failed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const decidePending = async (item: MasterPendingItem, action: 'confirm' | 'reject') => {
    const endpoint = action === 'confirm' ? item.confirmEndpoint : item.rejectEndpoint
    if (!item.confirmable || !endpoint) throw new Error('not actionable')
    const body = (action === 'confirm' ? item.confirmBody : item.rejectBody) ?? {}
    const res = await fetchApi(`${WEB_BASE_URL}${endpoint}`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
    if (!res.success) throw new Error(res.error)
    await load()
  }

  const openRuntime = (item: MasterPendingItem) => {
    const nav = navigation as unknown as {
      navigate: (name: string, params?: Record<string, unknown>) => void
    }
    nav.navigate('Chat', item.sessionId ? { conversationId: item.sessionId } : undefined)
  }

  return (
    <SharedMasterApprovalsScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      items={[]}
      unifiedItems={pendingItems}
      loading={loading}
      error={error}
      onRefresh={() => void load()}
      onApprove={async () => {}}
      onReject={async () => {}}
      onConfirmPending={(item) => decidePending(item, 'confirm')}
      onRejectPending={(item) => decidePending(item, 'reject')}
      onOpenRuntime={openRuntime}
      testID="master-approvals-screen"
    />
  )
}

export default MasterApprovalsScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
