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
import {
  MasterApprovalsScreen as SharedMasterApprovalsScreen,
  type MasterApprovalSummary,
} from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'

interface RawApproval {
  id: string
  action?: string
  status: string
  definitionName?: string | null
  reason?: string | null
  expiresAt?: string | null
  requestedAt?: string | null
  impactSnapshot?: { findings?: Array<{ domain?: string; count?: number; hint?: string }> }
}

interface ApprovalListPayload {
  items?: RawApproval[]
  total?: number
}

function toSummary(row: RawApproval): MasterApprovalSummary {
  return {
    id: row.id,
    action: row.action,
    status: row.status,
    definitionName: row.definitionName ?? '',
    reason: row.reason ?? null,
    expiresAt: row.expiresAt ?? null,
    requestedAt: row.requestedAt ?? null,
    impactFindings: row.impactSnapshot?.findings ?? [],
  }
}

export function MasterApprovalsScreen() {
  const navigation = useNavigation()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [items, setItems] = useState<MasterApprovalSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<ApprovalListPayload>(
        `${WEB_BASE_URL}/api/agent-registry/approvals`,
        { params: { status: 'pending', limit: 20 } },
      )
      if (!res.success) throw new Error(res.error)
      setItems((res.data?.items ?? []).map(toSummary))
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

  const decide = async (id: string, path: 'approve' | 'reject', body: Record<string, unknown>) => {
    const res = await fetchApi(
      `${WEB_BASE_URL}/api/agent-registry/approvals/${encodeURIComponent(id)}/${path}`,
      { method: 'POST', body: JSON.stringify(body) },
    )
    if (!res.success) throw new Error(res.error)
    await load()
  }

  return (
    <SharedMasterApprovalsScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      // 玻璃页头的返回键:导航栈 headerShown:false,不给 onBack 就没有返回入口。
      onBack={() => navigation.goBack()}
      items={items}
      loading={loading}
      error={error}
      onRefresh={() => void load()}
      onApprove={(id, typedName, reason) => decide(id, 'approve', { typedName, reason })}
      onReject={(id, reason) => decide(id, 'reject', { reason })}
      testID="master-approvals-screen"
    />
  )
}

export default MasterApprovalsScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
