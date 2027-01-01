// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像 packages/app/src/features/master/MasterApprovalsScreen.tsx

/**
 * AI 总管 ·「待你确认」小程序页（2026-12-09 立）。
 *
 * 屏体在 `@ihui/rn-app`（与 RN 同一份），本页只做宿主：取待确认审批、
 * 提交批准/驳回、成功后刷新。后端契约与 Web 审批页完全一致。
 */
import { useCallback, useEffect, useState } from 'react'
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import { MasterApprovalsScreen as SharedMasterApprovalsScreen } from '@ihui/rn-app/features/master/MasterApprovalsScreen'

import ThemeRoot from '@/components/ThemeRoot'
import { useI18n } from '@/i18n'
import { useTheme } from '@/rn-compat/theme'
import { BASE_URL } from '@/utils/api-config'
import {
  normalizeMasterPendingQueue,
  type MasterPendingItem,
} from '@ihui/shared/utils/master-pending'

/**
 * AI 总管 ·「待你确认」小程序页（2026-12-09 立；2027-01-01 接入统一待拍板队列）。
 * 屏体在 `@ihui/rn-app`（与 RN 同一份），本页只做宿主：取统一队列、按条目端点提交确认/驳回。
 */
function MasterApprovalsShell() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [pendingItems, setPendingItems] = useState<MasterPendingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<unknown>(`${BASE_URL}/master/pending-decisions`, {
        params: { limit: 50 },
      })
      if (!res.success) throw new Error()
      const queue = normalizeMasterPendingQueue(res.data)
      if (!queue) throw new Error()
      setPendingItems(queue.items)
    } catch {
      setError(t('masterApprovals.failed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const decidePending = async (item: MasterPendingItem, action: 'confirm' | 'reject') => {
    const endpoint = action === 'confirm' ? item.confirmEndpoint : item.rejectEndpoint
    if (!item.confirmable || !endpoint) throw new Error('not actionable')
    const body = (action === 'confirm' ? item.confirmBody : item.rejectBody) ?? {}
    // 端点自带 /api 前缀，而 BASE_URL 已是 /api，去掉重复前缀后拼接
    const path = endpoint.replace(/^\/api/, '')
    const res = await fetchApi(`${BASE_URL}${path}`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
    if (!res.success) throw new Error(res.error)
    await load()
  }

  const openRuntime = (item: MasterPendingItem) => {
    const query = item.sessionId ? `?sessionId=${encodeURIComponent(item.sessionId)}` : ''
    void Taro.navigateTo({ url: `/pkg-ai/ai/chat${query}` })
  }

  return (
    <SharedMasterApprovalsScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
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

export default function MasterApprovalsPage() {
  return (
    <ThemeRoot>
      <MasterApprovalsShell />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
