// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 ·「待你确认」小程序页（2026-12-09 立）。
 *
 * 屏体在 `@ihui/rn-app`（与 RN 同一份），本页只做宿主：取待确认审批、
 * 提交批准/驳回、成功后刷新。后端契约与 Web 审批页完全一致。
 */
import { useCallback, useEffect, useState } from 'react'

import { fetchApi } from '@ihui/api-client'
import { MasterApprovalsScreen as SharedMasterApprovalsScreen } from '@ihui/rn-app/features/master/MasterApprovalsScreen'
import type { MasterApprovalSummary } from '@ihui/rn-app/features/master/MasterApprovalsScreen'

import ThemeRoot from '@/components/ThemeRoot'
import { useI18n } from '@/i18n'
import { useTheme } from '@/rn-compat/theme'
import { BASE_URL } from '@/utils/api-config'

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

function MasterApprovalsShell() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [items, setItems] = useState<MasterApprovalSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<ApprovalListPayload>(`${BASE_URL}/agent-registry/approvals`, {
        params: { status: 'pending', limit: 20 },
      })
      if (!res.success) throw new Error()
      setItems((res.data?.items ?? []).map(toSummary))
    } catch {
      setError(t('masterApprovals.failed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const decide = async (id: string, path: 'approve' | 'reject', body: Record<string, unknown>) => {
    const res = await fetchApi(
      `${BASE_URL}/agent-registry/approvals/${encodeURIComponent(id)}/${path}`,
      { method: 'POST', body: JSON.stringify(body) },
    )
    if (!res.success) throw new Error(res.error)
    await load()
  }

  return (
    <SharedMasterApprovalsScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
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

export default function MasterApprovalsPage() {
  return (
    <ThemeRoot>
      <MasterApprovalsShell />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
